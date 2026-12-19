import crypto from 'node:crypto';
import type { AppConfig } from '../config.ts';
import type { MonitorRunRecord, SchedulerConfig } from '../types.ts';
import type { DynamoRepository } from './dynamoRepository.ts';
import { evaluateConnectionRisk } from './lambdaRiskEngine.ts';
import type { SnsNotifier } from './snsNotifier.ts';

/**
 * Amazon EventBridge-compatible scheduled monitor.
 * Periodically evaluates all monitored journeys via the Lambda risk engine
 * and triggers SNS alerts when connection status deteriorates or crosses risk thresholds.
 */
export class EventBridgeScheduler {
  private readonly repo: DynamoRepository;
  private readonly notifier: SnsNotifier;
  private readonly config: AppConfig;
  private timer: NodeJS.Timeout | null = null;
  private nextRunTimestamp: number | null = null;

  constructor(repo: DynamoRepository, notifier: SnsNotifier, config: AppConfig) {
    this.repo = repo;
    this.notifier = notifier;
    this.config = config;
    const saved = this.repo.getSchedulerState();
    if (saved.enabled) {
      this.startTimer(saved.intervalSeconds);
    }
  }

  private startTimer(intervalSeconds: number): void {
    this.stopTimer();
    const ms = Math.max(10, intervalSeconds) * 1000;
    this.nextRunTimestamp = Date.now() + ms;
    this.timer = setInterval(() => {
      this.runCheck('SCHEDULED_EVENTBRIDGE');
      this.nextRunTimestamp = Date.now() + ms;
    }, ms);
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.nextRunTimestamp = null;
  }

  getConfig(): SchedulerConfig {
    const saved = this.repo.getSchedulerState();
    return {
      enabled: saved.enabled,
      intervalSeconds: saved.intervalSeconds,
      ruleName: this.config.eventBridgeRuleName,
      scheduleExpression:
        saved.intervalSeconds >= 60
          ? `rate(${Math.round(saved.intervalSeconds / 60)} minute${Math.round(saved.intervalSeconds / 60) === 1 ? '' : 's'})`
          : `rate(${saved.intervalSeconds} seconds · demo)`,
      lastRunAt: saved.lastRunAt,
      nextRunAt:
        saved.enabled && this.nextRunTimestamp
          ? new Date(this.nextRunTimestamp).toISOString()
          : null,
      totalRuns: saved.totalRuns,
    };
  }

  updateConfig(patch: { enabled?: boolean; intervalSeconds?: number }): SchedulerConfig {
    const current = this.repo.getSchedulerState();
    const nextEnabled = patch.enabled ?? current.enabled;
    const nextInterval = patch.intervalSeconds ?? current.intervalSeconds;
    this.repo.updateSchedulerState({
      enabled: nextEnabled,
      intervalSeconds: nextInterval,
    });
    if (nextEnabled) {
      this.startTimer(nextInterval);
    } else {
      this.stopTimer();
    }
    return this.getConfig();
  }

  runCheck(trigger: MonitorRunRecord['trigger'] = 'MANUAL_CHECK'): {
    run: MonitorRunRecord;
    alertsCreated: number;
  } {
    const startMs = Date.now();
    const journeys = this.repo.listJourneys().filter((j) => j.isMonitored);
    let statusChanges = 0;
    let alertsDispatched = 0;

    for (const journey of journeys) {
      const previousStatus = journey.evaluation.status;
      const evaluation = evaluateConnectionRisk(
        {
          firstTrain: journey.firstTrain,
          connectingTrain: journey.connectingTrain,
          transfer: journey.transfer,
          currentTrainNumber: journey.connectingTrain.trainNumber,
        },
        this.config.dataMode === 'aws' ? 'aws-lambda' : 'lambda-local-simulator'
      );

      const changed = previousStatus !== evaluation.status;
      if (changed) {
        statusChanges += 1;
      }

      const nowIso = new Date().toISOString();
      const updated = {
        ...journey,
        evaluation,
        lastCheckedAt: nowIso,
        updatedAt: changed ? nowIso : journey.updatedAt,
      };

      // Dispatch SNS alert on transition to AT RISK / MISSED or when manual check finds unalerted risk.
      const shouldAlert =
        evaluation.status !== 'SAFE' &&
        (changed || journey.lastAlertedStatus !== evaluation.status);

      if (shouldAlert) {
        const sent = this.notifier.publishForRiskStatus(
          updated,
          trigger === 'SCHEDULED_EVENTBRIDGE'
            ? 'Scheduled EventBridge monitor detected:'
            : 'Monitor check detected:'
        );
        if (sent) {
          alertsDispatched += 1;
          updated.lastAlertedStatus = evaluation.status;
        }
      } else if (evaluation.status === 'SAFE' && changed) {
        updated.lastAlertedStatus = undefined;
      }

      this.repo.putJourney(updated);
    }

    const durationMs = Math.max(1, Date.now() - startMs);
    const run: MonitorRunRecord = {
      id: `run-${crypto.randomUUID().slice(0, 8)}`,
      trigger,
      journeysEvaluated: journeys.length,
      statusChanges,
      alertsDispatched,
      durationMs,
      ruleName: this.config.eventBridgeRuleName,
      executedAt: new Date().toISOString(),
    };
    this.repo.appendMonitorRun(run);
    return { run, alertsCreated: alertsDispatched };
  }

  shutdown(): void {
    this.stopTimer();
  }
}
