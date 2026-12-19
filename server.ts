import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DynamoRepository } from './server/aws/dynamoRepository.ts';
import { EventBridgeScheduler } from './server/aws/eventBridgeScheduler.ts';
import {
  evaluateConnectionRisk,
  findAlternativeTrains,
  formatMinutesToTime,
  parseTimeToMinutes,
} from './server/aws/lambdaRiskEngine.ts';
import { SnsNotifier } from './server/aws/snsNotifier.ts';
import { buildAwsServicesStatus, loadConfig } from './server/config.ts';
import { SIMULATED_STATIONS, SIMULATED_TIMETABLE } from './server/sampleData.ts';
import type { DashboardPayload, JourneyRecord } from './server/types.ts';
import {
  ValidationError,
  validateDelaySimulation,
  validateId,
  validateJourneyCreatePayload,
  validateSchedulerConfig,
} from './server/validation.ts';

dotenv.config();

const config = loadConfig();
const repo = new DynamoRepository(config);
const notifier = new SnsNotifier(repo, config);
const scheduler = new EventBridgeScheduler(repo, notifier, config);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Security headers suitable for AI Studio iframe preview.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function buildDashboardPayload(): DashboardPayload {
  const journeys = repo.listJourneys();
  const notifications = repo.listNotifications();
  const safeCount = journeys.filter((j) => j.evaluation.status === 'SAFE').length;
  const atRiskCount = journeys.filter((j) => j.evaluation.status === 'AT RISK').length;
  const missedCount = journeys.filter((j) => j.evaluation.status === 'MISSED').length;
  const unreadAlerts = notifications.filter((n) => n.deliveryState === 'DELIVERED').length;
  const avgSlack =
    journeys.length > 0
      ? Math.round(
          journeys.reduce((sum, j) => sum + j.evaluation.netSlackMinutes, 0) / journeys.length
        )
      : 0;

  return {
    mode: config.dataMode,
    isSimulatedData: true,
    summary: {
      totalJourneys: journeys.length,
      monitoredCount: journeys.filter((j) => j.isMonitored).length,
      safeCount,
      atRiskCount,
      missedCount,
      unreadAlerts,
      averageSlackMinutes: avgSlack,
    },
    journeys,
    notifications,
    scheduler: scheduler.getConfig(),
    recentMonitorRuns: repo.listMonitorRuns().slice(0, 12),
    stations: SIMULATED_STATIONS,
    timetable: SIMULATED_TIMETABLE,
    awsServices: buildAwsServicesStatus(config),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SafarSync API',
    mode: config.dataMode,
    isSimulatedData: true,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/dashboard', (_req, res) => {
  res.json(buildDashboardPayload());
});

app.get('/api/journeys', (_req, res) => {
  res.json({ journeys: repo.listJourneys(), isSimulatedData: true });
});

app.get('/api/journeys/:id', (req, res, next) => {
  try {
    const id = validateId(req.params.id, 'Journey ID');
    const journey = repo.getJourney(id);
    if (!journey) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    res.json({ journey });
  } catch (err) {
    next(err);
  }
});

app.post('/api/journeys/evaluate', (req, res, next) => {
  try {
    const parsed = validateJourneyCreatePayload(req.body);
    const evaluation = evaluateConnectionRisk(
      {
        firstTrain: parsed.firstTrain,
        connectingTrain: parsed.connectingTrain,
        transfer: parsed.transfer,
        currentTrainNumber: parsed.connectingTrain.trainNumber,
      },
      config.dataMode === 'aws' ? 'aws-lambda' : 'lambda-local-simulator'
    );
    res.json({ evaluation, isSimulatedData: true });
  } catch (err) {
    next(err);
  }
});

app.post('/api/journeys', (req, res, next) => {
  try {
    const parsed = validateJourneyCreatePayload(req.body);
    const evaluation = evaluateConnectionRisk(
      {
        firstTrain: parsed.firstTrain,
        connectingTrain: parsed.connectingTrain,
        transfer: parsed.transfer,
        currentTrainNumber: parsed.connectingTrain.trainNumber,
      },
      config.dataMode === 'aws' ? 'aws-lambda' : 'lambda-local-simulator'
    );
    const nowIso = new Date().toISOString();
    const randomPnr = String(1000000 + crypto.randomInt(0, 8999999));
    const journey: JourneyRecord = {
      id: `jrn-${crypto.randomUUID().slice(0, 8)}`,
      label: parsed.label,
      passengerName: parsed.passengerName,
      pnrCode: `SIM-${randomPnr}`,
      isMonitored: parsed.isMonitored,
      isSimulated: true,
      firstTrain: parsed.firstTrain,
      connectingTrain: parsed.connectingTrain,
      transfer: parsed.transfer,
      evaluation,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastCheckedAt: nowIso,
      lastAlertedStatus: evaluation.status !== 'SAFE' ? evaluation.status : undefined,
    };

    repo.putJourney(journey);

    let notification = null;
    if (journey.evaluation.status !== 'SAFE') {
      notification = notifier.publishForRiskStatus(journey, 'New journey check:');
    } else {
      notification = notifier.publish({
        journey,
        severity: 'INFO',
        headline: `Monitoring started · ${journey.firstTrain.transferStation}`,
        message: `Journey saved with ${journey.evaluation.rawConnectionMinutes} min window (safe margin +${journey.evaluation.netSlackMinutes} min).`,
      });
    }

    res.status(201).json({ journey, notification });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/journeys/:id', (req, res, next) => {
  try {
    const id = validateId(req.params.id, 'Journey ID');
    const existing = repo.getJourney(id);
    if (!existing) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const isMonitored =
      typeof body.isMonitored === 'boolean' ? body.isMonitored : existing.isMonitored;

    const updated: JourneyRecord = {
      ...existing,
      isMonitored,
      updatedAt: new Date().toISOString(),
    };
    repo.putJourney(updated);
    res.json({ journey: updated });
  } catch (err) {
    next(err);
  }
});

app.post('/api/journeys/:id/simulate-delay', (req, res, next) => {
  try {
    const id = validateId(req.params.id, 'Journey ID');
    const existing = repo.getJourney(id);
    if (!existing) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    const sim = validateDelaySimulation(req.body);
    const prevStatus = existing.evaluation.status;

    const nextFirst = {
      ...existing.firstTrain,
      delayMinutes: sim.firstTrainDelayMinutes,
    };
    const nextConnecting = {
      ...existing.connectingTrain,
      delayMinutes: sim.connectingTrainDelayMinutes ?? existing.connectingTrain.delayMinutes,
    };
    const nextTransfer = {
      ...existing.transfer,
      fogSeverity: sim.fogSeverity ?? existing.transfer.fogSeverity,
    };

    const evaluation = evaluateConnectionRisk(
      {
        firstTrain: nextFirst,
        connectingTrain: nextConnecting,
        transfer: nextTransfer,
        currentTrainNumber: nextConnecting.trainNumber,
      },
      config.dataMode === 'aws' ? 'aws-lambda' : 'lambda-local-simulator'
    );

    const nowIso = new Date().toISOString();
    const updated: JourneyRecord = {
      ...existing,
      firstTrain: nextFirst,
      connectingTrain: nextConnecting,
      transfer: nextTransfer,
      evaluation,
      updatedAt: nowIso,
      lastCheckedAt: nowIso,
    };

    let notification = null;
    if (evaluation.status !== 'SAFE' && prevStatus !== evaluation.status) {
      notification = notifier.publishForRiskStatus(
        updated,
        `Simulated delay update (${prevStatus} → ${evaluation.status}):`
      );
      updated.lastAlertedStatus = evaluation.status;
    } else if (evaluation.status === 'SAFE' && prevStatus !== 'SAFE') {
      notification = notifier.publish({
        journey: updated,
        severity: 'INFO',
        headline: `Recovered to SAFE · ${updated.firstTrain.transferStation}`,
        message: `Delay simulation lowered risk. Connection window is now ${evaluation.rawConnectionMinutes} min (+${evaluation.netSlackMinutes} min buffer spare).`,
      });
      updated.lastAlertedStatus = undefined;
    }

    repo.putJourney(updated);
    res.json({ journey: updated, notification, previousStatus: prevStatus });
  } catch (err) {
    next(err);
  }
});

app.post('/api/journeys/:id/rebook', (req, res, next) => {
  try {
    const id = validateId(req.params.id, 'Journey ID');
    const existing = repo.getJourney(id);
    if (!existing) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const altId = typeof body.alternativeTrainId === 'string' ? body.alternativeTrainId.trim() : '';
    const timetableMatch = SIMULATED_TIMETABLE.find((opt) => opt.id === altId);
    if (!timetableMatch) {
      res.status(404).json({ error: 'Selected alternative train was not found in demo timetable.' });
      return;
    }

    const prevTrainNumber = existing.connectingTrain.trainNumber;
    const nextConnecting = {
      trainNumber: timetableMatch.trainNumber,
      trainName: timetableMatch.trainName,
      destination: timetableMatch.destination,
      platform: timetableMatch.platform,
      scheduledDeparture: timetableMatch.scheduledDeparture,
      delayMinutes: timetableMatch.estimatedDelayMinutes,
    };

    const evaluation = evaluateConnectionRisk(
      {
        firstTrain: existing.firstTrain,
        connectingTrain: nextConnecting,
        transfer: existing.transfer,
        currentTrainNumber: nextConnecting.trainNumber,
      },
      config.dataMode === 'aws' ? 'aws-lambda' : 'lambda-local-simulator'
    );

    const nowIso = new Date().toISOString();
    const updated: JourneyRecord = {
      ...existing,
      connectingTrain: nextConnecting,
      evaluation,
      rebookedFromTrainNumber: prevTrainNumber,
      updatedAt: nowIso,
      lastCheckedAt: nowIso,
      lastAlertedStatus: evaluation.status === 'SAFE' ? undefined : evaluation.status,
    };

    repo.putJourney(updated);

    const notification = notifier.publish({
      journey: updated,
      severity: 'INFO',
      headline: `Demo rebooking confirmed · Train ${timetableMatch.trainNumber}`,
      message: `Switched connecting train from ${prevTrainNumber} to ${timetableMatch.trainName} (${timetableMatch.trainNumber}), departing Platform ${timetableMatch.platform} at ${evaluation.effectiveDeparture}. Projected status: ${evaluation.status}.`,
    });

    res.json({ journey: updated, notification });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/journeys/:id', (req, res, next) => {
  try {
    const id = validateId(req.params.id, 'Journey ID');
    const deleted = repo.deleteJourney(id);
    if (!deleted) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

app.get('/api/notifications', (_req, res) => {
  res.json({ notifications: repo.listNotifications(), isSimulatedData: true });
});

app.post('/api/notifications/:id/acknowledge', (req, res, next) => {
  try {
    const id = validateId(req.params.id, 'Notification ID');
    const existing = repo.getNotification(id);
    if (!existing) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    const updated = repo.putNotification({
      ...existing,
      deliveryState: 'ACKNOWLEDGED',
      acknowledgedAt: new Date().toISOString(),
    });
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

app.post('/api/notifications/test', (req, res, next) => {
  try {
    const journeys = repo.listJourneys();
    const targetId =
      req.body && typeof req.body.journeyId === 'string' ? req.body.journeyId.trim() : '';
    const journey = journeys.find((j) => j.id === targetId) ?? journeys[0];
    if (!journey) {
      res.status(400).json({ error: 'Add at least one journey before sending a test alert.' });
      return;
    }
    const notification = notifier.publish({
      journey,
      severity: journey.evaluation.status === 'MISSED' ? 'CRITICAL' : 'WARNING',
      headline: `Test SNS alert · ${journey.firstTrain.transferStation}`,
      message: `Manual test alert dispatched for ${journey.firstTrain.trainNumber} → ${journey.connectingTrain.trainNumber}. Current simulated status: ${journey.evaluation.status} (${journey.evaluation.rawConnectionMinutes} min window).`,
    });
    res.status(201).json({ notification });
  } catch (err) {
    next(err);
  }
});

app.get('/api/timetable/alternatives', (req, res) => {
  const station = String(req.query.station ?? 'Kanpur Central').slice(0, 50);
  const destination = String(req.query.destination ?? 'Howrah Jn').slice(0, 50);
  const arrival = String(req.query.arrival ?? '21:43');
  const validArrival = /^([01]\d|2[0-3]):([0-5]\d)$/.test(arrival) ? arrival : '21:43';
  const transferMin = Math.min(90, Math.max(1, Number(req.query.transferMinutes ?? 12) || 12));
  const bufferMin = Math.min(120, Math.max(0, Number(req.query.bufferMinutes ?? 10) || 10));
  const arrAbs = parseTimeToMinutes(validArrival);
  const alternatives = findAlternativeTrains(station, destination, arrAbs, transferMin, bufferMin);
  res.json({
    station,
    destination,
    estimatedArrival: formatMinutesToTime(arrAbs).time,
    alternatives,
    isSimulatedData: true,
  });
});

app.get('/api/monitor/status', (_req, res) => {
  res.json({
    scheduler: scheduler.getConfig(),
    recentRuns: repo.listMonitorRuns().slice(0, 15),
    awsServices: buildAwsServicesStatus(config),
  });
});

app.post('/api/monitor/run', (_req, res) => {
  const result = scheduler.runCheck('MANUAL_CHECK');
  res.json({
    ...result,
    scheduler: scheduler.getConfig(),
    dashboard: buildDashboardPayload(),
  });
});

app.patch('/api/monitor/config', (req, res, next) => {
  try {
    const patch = validateSchedulerConfig(req.body);
    const updated = scheduler.updateConfig(patch);
    res.json({ scheduler: updated });
  } catch (err) {
    next(err);
  }
});

app.post('/api/demo/reset', (_req, res) => {
  repo.resetDemoData();
  scheduler.updateConfig({ enabled: false, intervalSeconds: 30 });
  res.json({ reset: true, dashboard: buildDashboardPayload() });
});

// JSON error handler for API routes.
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/api')) {
    next(err);
    return;
  }
  if (err instanceof ValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  console.error('[SafarSync API Error]', err);
  res.status(500).json({ error: 'Unexpected server error. Please try again.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `SafarSync server listening on http://localhost:${config.port} (mode=${config.dataMode})`
    );
  });

  process.on('SIGTERM', () => {
    scheduler.shutdown();
    server.close();
  });
  process.on('SIGINT', () => {
    scheduler.shutdown();
    server.close();
  });
}

startServer().catch((err) => {
  console.error('Failed to start SafarSync server:', err);
  process.exit(1);
});
