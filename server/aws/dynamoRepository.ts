import fs from 'node:fs';
import path from 'node:path';
import type { AppConfig } from '../config.ts';
import { SEED_JOURNEYS, SEED_MONITOR_RUNS } from '../sampleData.ts';
import type {
  JourneyRecord,
  MonitorRunRecord,
  NotificationRecord,
  StoreSchema,
} from '../types.ts';
import { evaluateConnectionRisk } from './lambdaRiskEngine.ts';

function buildInitialSeedStore(): StoreSchema {
  const now = Date.now();
  const journeys: JourneyRecord[] = SEED_JOURNEYS.map((seed) => {
    const evaluation = evaluateConnectionRisk({
      firstTrain: seed.firstTrain,
      connectingTrain: seed.connectingTrain,
      transfer: seed.transfer,
      currentTrainNumber: seed.connectingTrain.trainNumber,
    });
    const createdAt = new Date(now - seed.minutesAgoCreated * 60_000).toISOString();
    return {
      id: seed.id,
      label: seed.label,
      passengerName: seed.passengerName,
      pnrCode: seed.pnrCode,
      isMonitored: seed.isMonitored,
      isSimulated: true,
      firstTrain: seed.firstTrain,
      connectingTrain: seed.connectingTrain,
      transfer: seed.transfer,
      evaluation,
      createdAt,
      updatedAt: createdAt,
      lastCheckedAt: new Date(now - 5 * 60_000).toISOString(),
      lastAlertedStatus: evaluation.status === 'SAFE' ? undefined : evaluation.status,
    };
  });

  const notifications: NotificationRecord[] = [];
  for (const journey of journeys) {
    if (journey.evaluation.status === 'MISSED') {
      const topAlt = journey.evaluation.alternatives[0];
      notifications.push({
        id: `ntf-seed-${journey.id}`,
        journeyId: journey.id,
        journeyLabel: journey.label,
        trainPair: `${journey.firstTrain.trainNumber} → ${journey.connectingTrain.trainNumber}`,
        status: 'MISSED',
        severity: 'CRITICAL',
        channel: journey.transfer.alertChannel,
        recipientLabel: journey.transfer.recipientLabel,
        headline: `Connection missed at ${journey.firstTrain.transferStation}`,
        message: `${journey.firstTrain.trainName} (${journey.firstTrain.trainNumber}) is delayed by ${journey.firstTrain.delayMinutes} min (ETA ${journey.evaluation.estimatedArrival}). ${journey.evaluation.riskReason}`,
        suggestedTrain: topAlt
          ? `${topAlt.trainNumber} ${topAlt.trainName} · Dep ${topAlt.effectiveDeparture}`
          : undefined,
        provider: 'sns-local-simulator',
        deliveryState: 'DELIVERED',
        isSimulated: true,
        createdAt: new Date(now - 14 * 60_000).toISOString(),
      });
    } else if (journey.evaluation.status === 'AT RISK') {
      const topAlt = journey.evaluation.alternatives[0];
      notifications.push({
        id: `ntf-seed-${journey.id}`,
        journeyId: journey.id,
        journeyLabel: journey.label,
        trainPair: `${journey.firstTrain.trainNumber} → ${journey.connectingTrain.trainNumber}`,
        status: 'AT RISK',
        severity: 'WARNING',
        channel: journey.transfer.alertChannel,
        recipientLabel: journey.transfer.recipientLabel,
        headline: `Tight transfer alert at ${journey.firstTrain.transferStation}`,
        message: `Only ${journey.evaluation.rawConnectionMinutes} min remain between arrival (${journey.evaluation.estimatedArrival}) and ${journey.connectingTrain.trainName} (${journey.evaluation.effectiveDeparture}). ${journey.transfer.fogSeverity} fog buffer applied.`,
        suggestedTrain: topAlt
          ? `${topAlt.trainNumber} ${topAlt.trainName} · Dep ${topAlt.effectiveDeparture}`
          : undefined,
        provider: 'sns-local-simulator',
        deliveryState: 'DELIVERED',
        isSimulated: true,
        createdAt: new Date(now - 22 * 60_000).toISOString(),
      });
    }
  }

  // Add one historical resolved/info notification so notification log demonstrates full workflow.
  notifications.push({
    id: 'ntf-seed-info-mumbai',
    journeyId: 'jrn-ndls-mumbai',
    journeyLabel: 'Capital Hub to Mumbai Corridor',
    trainPair: '12006 → 12952',
    status: 'SAFE',
    severity: 'INFO',
    channel: 'EMAIL',
    recipientLabel: 'Demo Email · rohan.j@example.com',
    headline: 'Connection within safe transfer window',
    message:
      'Simulated EventBridge check confirmed Kalka Shatabdi (ETA 16:02) keeps a safe margin before Mumbai Tejas Rajdhani (Dep 16:55).',
    provider: 'sns-local-simulator',
    deliveryState: 'ACKNOWLEDGED',
    isSimulated: true,
    createdAt: new Date(now - 85 * 60_000).toISOString(),
    acknowledgedAt: new Date(now - 70 * 60_000).toISOString(),
  });

  notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    journeys,
    notifications,
    monitorRuns: [...SEED_MONITOR_RUNS].sort((a, b) => b.executedAt.localeCompare(a.executedAt)),
    scheduler: {
      enabled: false,
      intervalSeconds: 30,
      lastRunAt: SEED_MONITOR_RUNS[SEED_MONITOR_RUNS.length - 1]?.executedAt ?? null,
      totalRuns: SEED_MONITOR_RUNS.length,
    },
  };
}

/**
 * DynamoDB-compatible repository abstraction.
 * Stores items locally in JSON for Demo Mode; swap internal methods with
 * @aws-sdk/lib-dynamodb DynamoDBDocumentClient when DATA_MODE=aws.
 */
export class DynamoRepository {
  private readonly filePath: string;
  private readonly baseDir: string;
  private state: StoreSchema;

  constructor(config: AppConfig) {
    this.baseDir = path.resolve(process.cwd(), 'data');
    const candidate = path.resolve(process.cwd(), config.storeFilePath);
    if (!candidate.startsWith(this.baseDir + path.sep)) {
      throw new Error('Store file path must stay within the data directory.');
    }
    this.filePath = candidate;
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): StoreSchema {
    const legacyFilePath = path.join(this.baseDir, 'fog-mode-store.json');
    const candidatePaths = fs.existsSync(this.filePath)
      ? [this.filePath]
      : fs.existsSync(legacyFilePath)
      ? [legacyFilePath]
      : [];

    for (const candidatePath of candidatePaths) {
      try {
        const raw = fs.readFileSync(candidatePath, 'utf-8');
        const parsed = JSON.parse(raw) as StoreSchema;
        if (
          Array.isArray(parsed.journeys) &&
          Array.isArray(parsed.notifications) &&
          Array.isArray(parsed.monitorRuns) &&
          parsed.scheduler
        ) {
          if (candidatePath === legacyFilePath) {
            const migrated: StoreSchema = {
              ...parsed,
              monitorRuns: parsed.monitorRuns.map((run) => ({
                ...run,
                ruleName:
                  run.ruleName === 'fog-mode-connection-monitor'
                    ? 'safarsync-connection-monitor'
                    : run.ruleName,
              })),
            };
            this.writeToDisk(migrated);
            return migrated;
          }
          return parsed;
        }
      } catch {
        // Fall back to fresh seed data if file is missing or malformed.
      }
    }
    const seed = buildInitialSeedStore();
    this.writeToDisk(seed);
    return seed;
  }

  private writeToDisk(nextState: StoreSchema): void {
    fs.mkdirSync(this.baseDir, { recursive: true });
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(nextState, null, 2), 'utf-8');
    fs.renameSync(tempPath, this.filePath);
  }

  private persist(): void {
    this.writeToDisk(this.state);
  }

  listJourneys(): JourneyRecord[] {
    return [...this.state.journeys].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getJourney(id: string): JourneyRecord | undefined {
    return this.state.journeys.find((j) => j.id === id);
  }

  putJourney(journey: JourneyRecord): JourneyRecord {
    const idx = this.state.journeys.findIndex((j) => j.id === journey.id);
    if (idx >= 0) {
      this.state.journeys[idx] = journey;
    } else {
      this.state.journeys.unshift(journey);
    }
    this.persist();
    return journey;
  }

  deleteJourney(id: string): boolean {
    const before = this.state.journeys.length;
    this.state.journeys = this.state.journeys.filter((j) => j.id !== id);
    if (this.state.journeys.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  listNotifications(): NotificationRecord[] {
    return [...this.state.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getNotification(id: string): NotificationRecord | undefined {
    return this.state.notifications.find((n) => n.id === id);
  }

  putNotification(notification: NotificationRecord): NotificationRecord {
    const idx = this.state.notifications.findIndex((n) => n.id === notification.id);
    if (idx >= 0) {
      this.state.notifications[idx] = notification;
    } else {
      this.state.notifications.unshift(notification);
    }
    // Keep history bounded cleanly for demo responsiveness.
    if (this.state.notifications.length > 200) {
      this.state.notifications = this.state.notifications.slice(0, 200);
    }
    this.persist();
    return notification;
  }

  listMonitorRuns(): MonitorRunRecord[] {
    return [...this.state.monitorRuns].sort((a, b) => b.executedAt.localeCompare(a.executedAt));
  }

  appendMonitorRun(run: MonitorRunRecord): MonitorRunRecord {
    this.state.monitorRuns.unshift(run);
    if (this.state.monitorRuns.length > 50) {
      this.state.monitorRuns = this.state.monitorRuns.slice(0, 50);
    }
    this.state.scheduler.lastRunAt = run.executedAt;
    this.state.scheduler.totalRuns += 1;
    this.persist();
    return run;
  }

  getSchedulerState() {
    return { ...this.state.scheduler };
  }

  updateSchedulerState(patch: Partial<StoreSchema['scheduler']>) {
    this.state.scheduler = { ...this.state.scheduler, ...patch };
    this.persist();
    return { ...this.state.scheduler };
  }

  resetDemoData(): StoreSchema {
    this.state = buildInitialSeedStore();
    this.persist();
    return this.state;
  }
}
