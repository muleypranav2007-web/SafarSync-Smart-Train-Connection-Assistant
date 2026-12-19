export type ConnectionStatus = 'SAFE' | 'AT RISK' | 'MISSED';
export type FogSeverity = 'CLEAR' | 'MODERATE' | 'DENSE' | 'SEVERE';
export type NotificationChannel = 'SMS' | 'EMAIL' | 'PUSH';
export type NotificationSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type DataMode = 'demo' | 'aws';

export interface FirstTrainInput {
  trainNumber: string;
  trainName: string;
  origin: string;
  transferStation: string;
  platform: string;
  scheduledArrival: string; // HH:MM (24h)
  delayMinutes: number;
}

export interface ConnectingTrainInput {
  trainNumber: string;
  trainName: string;
  destination: string;
  platform: string;
  scheduledDeparture: string; // HH:MM (24h)
  delayMinutes: number;
}

export interface TransferConfig {
  platformTransferMinutes: number;
  safetyBufferMinutes: number;
  fogSeverity: FogSeverity;
  alertChannel: NotificationChannel;
  recipientLabel: string;
}

export interface AlternativeTrain {
  id: string;
  trainNumber: string;
  trainName: string;
  transferStation: string;
  destination: string;
  platform: string;
  scheduledDeparture: string;
  estimatedDelayMinutes: number;
  effectiveDeparture: string;
  waitMinutesAfterArrival: number;
  windowAfterTransferMinutes: number;
  projectedStatus: ConnectionStatus;
  seatAvailability: 'Available' | 'Limited' | 'Waitlist';
  trainType: string;
  isSimulated: true;
}

export interface RiskEvaluation {
  estimatedArrival: string;
  effectiveDeparture: string;
  arrivalDayOffset: number;
  departureDayOffset: number;
  rawConnectionMinutes: number;
  platformTransferMinutes: number;
  safetyBufferMinutes: number;
  fogBufferAdjustmentMinutes: number;
  effectiveSafetyBufferMinutes: number;
  requiredTransferMinutes: number;
  netSlackMinutes: number;
  status: ConnectionStatus;
  riskReason: string;
  recommendedAction: string;
  fogAdvisory: string;
  alertTriggered: boolean;
  evaluatedAt: string;
  engineSource: 'lambda-local-simulator' | 'aws-lambda';
  alternatives: AlternativeTrain[];
}

export interface JourneyRecord {
  id: string;
  label: string;
  passengerName: string;
  pnrCode: string;
  isMonitored: boolean;
  isSimulated: true;
  firstTrain: FirstTrainInput;
  connectingTrain: ConnectingTrainInput;
  transfer: TransferConfig;
  evaluation: RiskEvaluation;
  rebookedFromTrainNumber?: string;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt: string;
  lastAlertedStatus?: ConnectionStatus;
}

export interface NotificationRecord {
  id: string;
  journeyId: string;
  journeyLabel: string;
  trainPair: string;
  status: ConnectionStatus;
  severity: NotificationSeverity;
  channel: NotificationChannel;
  recipientLabel: string;
  headline: string;
  message: string;
  suggestedTrain?: string;
  provider: 'sns-local-simulator' | 'aws-sns';
  deliveryState: 'DELIVERED' | 'ACKNOWLEDGED';
  isSimulated: true;
  createdAt: string;
  acknowledgedAt?: string;
}

export interface MonitorRunRecord {
  id: string;
  trigger: 'SCHEDULED_EVENTBRIDGE' | 'MANUAL_CHECK' | 'JOURNEY_UPDATE' | 'DELAY_SIMULATION';
  journeysEvaluated: number;
  statusChanges: number;
  alertsDispatched: number;
  durationMs: number;
  ruleName: string;
  executedAt: string;
}

export interface SchedulerConfig {
  enabled: boolean;
  intervalSeconds: number;
  ruleName: string;
  scheduleExpression: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  totalRuns: number;
}

export interface TimetableOption {
  id: string;
  trainNumber: string;
  trainName: string;
  origin: string;
  transferStation: string;
  destination: string;
  platform: string;
  scheduledDeparture: string;
  estimatedDelayMinutes: number;
  seatAvailability: 'Available' | 'Limited' | 'Waitlist';
  trainType: string;
  isSimulated: true;
}

export interface StationInfo {
  code: string;
  name: string;
  city: string;
  defaultTransferMinutes: number;
  platforms: number;
  typicalWinterFog: FogSeverity;
}

export interface AwsServiceStatus {
  service: 'EventBridge' | 'Lambda' | 'DynamoDB' | 'SNS';
  role: string;
  mode: DataMode;
  providerLabel: string;
  resourceName: string;
  readyForAws: boolean;
  details: string;
}

export interface DashboardPayload {
  mode: DataMode;
  isSimulatedData: true;
  summary: {
    totalJourneys: number;
    monitoredCount: number;
    safeCount: number;
    atRiskCount: number;
    missedCount: number;
    unreadAlerts: number;
    averageSlackMinutes: number;
  };
  journeys: JourneyRecord[];
  notifications: NotificationRecord[];
  scheduler: SchedulerConfig;
  recentMonitorRuns: MonitorRunRecord[];
  stations: StationInfo[];
  timetable: TimetableOption[];
  awsServices: AwsServiceStatus[];
}

export interface StoreSchema {
  journeys: JourneyRecord[];
  notifications: NotificationRecord[];
  monitorRuns: MonitorRunRecord[];
  scheduler: {
    enabled: boolean;
    intervalSeconds: number;
    lastRunAt: string | null;
    totalRuns: number;
  };
}
