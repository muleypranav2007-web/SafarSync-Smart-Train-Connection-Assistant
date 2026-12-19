import crypto from 'node:crypto';
import type { AppConfig } from '../config.ts';
import type {
  JourneyRecord,
  NotificationChannel,
  NotificationRecord,
  NotificationSeverity,
} from '../types.ts';
import type { DynamoRepository } from './dynamoRepository.ts';

export interface PublishAlertInput {
  journey: JourneyRecord;
  headline: string;
  message: string;
  severity: NotificationSeverity;
  channel?: NotificationChannel;
  recipientLabel?: string;
}

/**
 * Amazon SNS-compatible notification dispatcher.
 * Records simulated deliveries locally in Demo Mode; swap publish() with
 * @aws-sdk/client-sns PublishCommand when DATA_MODE=aws.
 */
export class SnsNotifier {
  private readonly repo: DynamoRepository;
  private readonly config: AppConfig;

  constructor(repo: DynamoRepository, config: AppConfig) {
    this.repo = repo;
    this.config = config;
  }

  publish(input: PublishAlertInput): NotificationRecord {
    const { journey } = input;
    const topAlt = journey.evaluation.alternatives[0];
    const record: NotificationRecord = {
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      journeyId: journey.id,
      journeyLabel: journey.label,
      trainPair: `${journey.firstTrain.trainNumber} → ${journey.connectingTrain.trainNumber}`,
      status: journey.evaluation.status,
      severity: input.severity,
      channel: input.channel ?? journey.transfer.alertChannel,
      recipientLabel: input.recipientLabel ?? journey.transfer.recipientLabel,
      headline: input.headline,
      message: input.message,
      suggestedTrain:
        journey.evaluation.status !== 'SAFE' && topAlt
          ? `${topAlt.trainNumber} ${topAlt.trainName} · Dep ${topAlt.effectiveDeparture}`
          : undefined,
      provider: this.config.dataMode === 'aws' ? 'aws-sns' : 'sns-local-simulator',
      deliveryState: 'DELIVERED',
      isSimulated: true,
      createdAt: new Date().toISOString(),
    };
    return this.repo.putNotification(record);
  }

  publishForRiskStatus(journey: JourneyRecord, reasonPrefix?: string): NotificationRecord | null {
    const { status, estimatedArrival, effectiveDeparture, rawConnectionMinutes, riskReason } =
      journey.evaluation;
    const prefix = reasonPrefix ? `${reasonPrefix} ` : '';

    if (status === 'MISSED') {
      return this.publish({
        journey,
        severity: 'CRITICAL',
        headline: `Connection missed at ${journey.firstTrain.transferStation}`,
        message: `${prefix}${journey.firstTrain.trainName} (${journey.firstTrain.trainNumber}) ETA ${estimatedArrival} vs ${journey.connectingTrain.trainName} (${journey.connectingTrain.trainNumber}) Dep ${effectiveDeparture}. ${riskReason}`,
      });
    }

    if (status === 'AT RISK') {
      return this.publish({
        journey,
        severity: 'WARNING',
        headline: `Tight transfer warning at ${journey.firstTrain.transferStation}`,
        message: `${prefix}Only ${rawConnectionMinutes} min remain before departure at Platform ${journey.connectingTrain.platform}. ${riskReason}`,
      });
    }

    return null;
  }
}
