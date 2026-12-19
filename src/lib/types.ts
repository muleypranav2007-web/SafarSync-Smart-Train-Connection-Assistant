export type {
  AlternativeTrain,
  AwsServiceStatus,
  ConnectingTrainInput,
  ConnectionStatus,
  DashboardPayload,
  DataMode,
  FirstTrainInput,
  FogSeverity,
  JourneyRecord,
  MonitorRunRecord,
  NotificationChannel,
  NotificationRecord,
  NotificationSeverity,
  RiskEvaluation,
  SchedulerConfig,
  StationInfo,
  TimetableOption,
  TransferConfig,
} from '../../server/types.ts';

export type NavSection = 'overview' | 'planner' | 'history' | 'notifications' | 'cloud';

export interface JourneyFormPayload {
  label: string;
  passengerName: string;
  isMonitored: boolean;
  firstTrain: {
    trainNumber: string;
    trainName: string;
    origin: string;
    transferStation: string;
    platform: string;
    scheduledArrival: string;
    delayMinutes: number;
  };
  connectingTrain: {
    trainNumber: string;
    trainName: string;
    destination: string;
    platform: string;
    scheduledDeparture: string;
    delayMinutes: number;
  };
  transfer: {
    platformTransferMinutes: number;
    safetyBufferMinutes: number;
    fogSeverity: 'CLEAR' | 'MODERATE' | 'DENSE' | 'SEVERE';
    alertChannel: 'SMS' | 'EMAIL' | 'PUSH';
    recipientLabel: string;
  };
}
