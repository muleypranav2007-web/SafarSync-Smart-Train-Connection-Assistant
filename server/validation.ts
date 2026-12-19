import type {
  ConnectingTrainInput,
  FirstTrainInput,
  FogSeverity,
  NotificationChannel,
  TransferConfig,
} from './types.ts';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const VALID_FOG: FogSeverity[] = ['CLEAR', 'MODERATE', 'DENSE', 'SEVERE'];
const VALID_CHANNELS: NotificationChannel[] = ['SMS', 'EMAIL', 'PUSH'];

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

function asString(value: unknown, field: string, minLen = 1, maxLen = 80): string {
  if (typeof value !== 'string') {
    throw new ValidationError(`${field} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    throw new ValidationError(`${field} must be between ${minLen} and ${maxLen} characters.`);
  }
  return trimmed;
}

function asTime(value: unknown, field: string): string {
  const str = asString(value, field, 5, 5);
  if (!TIME_PATTERN.test(str)) {
    throw new ValidationError(`${field} must use 24-hour HH:MM format.`);
  }
  return str;
}

function asInt(value: unknown, field: string, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < min || num > max) {
    throw new ValidationError(`${field} must be a whole number between ${min} and ${max}.`);
  }
  return num;
}

export function validateFirstTrain(input: unknown): FirstTrainInput {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('First train details are required.');
  }
  const obj = input as Record<string, unknown>;
  return {
    trainNumber: asString(obj.trainNumber, 'First train number', 2, 12),
    trainName: asString(obj.trainName, 'First train name', 2, 60),
    origin: asString(obj.origin, 'Origin station', 2, 50),
    transferStation: asString(obj.transferStation, 'Transfer station', 2, 50),
    platform: asString(obj.platform, 'Arrival platform', 1, 8),
    scheduledArrival: asTime(obj.scheduledArrival, 'Scheduled arrival'),
    delayMinutes: asInt(obj.delayMinutes ?? 0, 'First train delay', 0, 720),
  };
}

export function validateConnectingTrain(input: unknown): ConnectingTrainInput {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Connecting train details are required.');
  }
  const obj = input as Record<string, unknown>;
  return {
    trainNumber: asString(obj.trainNumber, 'Connecting train number', 2, 12),
    trainName: asString(obj.trainName, 'Connecting train name', 2, 60),
    destination: asString(obj.destination, 'Destination station', 2, 50),
    platform: asString(obj.platform, 'Departure platform', 1, 8),
    scheduledDeparture: asTime(obj.scheduledDeparture, 'Scheduled departure'),
    delayMinutes: asInt(obj.delayMinutes ?? 0, 'Connecting train delay', 0, 720),
  };
}

export function validateTransferConfig(input: unknown): TransferConfig {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Transfer settings are required.');
  }
  const obj = input as Record<string, unknown>;
  const fogSeverity = asString(obj.fogSeverity ?? 'MODERATE', 'Fog severity', 3, 12).toUpperCase() as FogSeverity;
  if (!VALID_FOG.includes(fogSeverity)) {
    throw new ValidationError('Invalid fog severity level.');
  }
  const alertChannel = asString(obj.alertChannel ?? 'SMS', 'Alert channel', 3, 10).toUpperCase() as NotificationChannel;
  if (!VALID_CHANNELS.includes(alertChannel)) {
    throw new ValidationError('Invalid alert channel.');
  }
  return {
    platformTransferMinutes: asInt(obj.platformTransferMinutes ?? 12, 'Platform transfer time', 1, 90),
    safetyBufferMinutes: asInt(obj.safetyBufferMinutes ?? 10, 'Safety buffer', 0, 120),
    fogSeverity,
    alertChannel,
    recipientLabel: asString(obj.recipientLabel || 'Demo Alert Channel', 'Alert recipient', 2, 60),
  };
}

export function validateJourneyCreatePayload(input: unknown): {
  label: string;
  passengerName: string;
  isMonitored: boolean;
  firstTrain: FirstTrainInput;
  connectingTrain: ConnectingTrainInput;
  transfer: TransferConfig;
} {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Request payload is required.');
  }
  const obj = input as Record<string, unknown>;
  const firstTrain = validateFirstTrain(obj.firstTrain);
  const connectingTrain = validateConnectingTrain(obj.connectingTrain);
  const transfer = validateTransferConfig(obj.transfer);
  const passengerName =
    typeof obj.passengerName === 'string' && obj.passengerName.trim().length > 0
      ? asString(obj.passengerName, 'Passenger name', 2, 60)
      : 'Demo Passenger';
  const defaultLabel = `${firstTrain.transferStation} to ${connectingTrain.destination}`;
  const label =
    typeof obj.label === 'string' && obj.label.trim().length > 0
      ? asString(obj.label, 'Journey label', 2, 80)
      : defaultLabel;

  return {
    label,
    passengerName,
    isMonitored: typeof obj.isMonitored === 'boolean' ? obj.isMonitored : true,
    firstTrain,
    connectingTrain,
    transfer,
  };
}

export function validateDelaySimulation(input: unknown): {
  firstTrainDelayMinutes: number;
  connectingTrainDelayMinutes?: number;
  fogSeverity?: FogSeverity;
} {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Delay simulation payload is required.');
  }
  const obj = input as Record<string, unknown>;
  const result: {
    firstTrainDelayMinutes: number;
    connectingTrainDelayMinutes?: number;
    fogSeverity?: FogSeverity;
  } = {
    firstTrainDelayMinutes: asInt(obj.firstTrainDelayMinutes, 'First train delay', 0, 720),
  };
  if (obj.connectingTrainDelayMinutes !== undefined) {
    result.connectingTrainDelayMinutes = asInt(
      obj.connectingTrainDelayMinutes,
      'Connecting train delay',
      0,
      720
    );
  }
  if (obj.fogSeverity !== undefined) {
    const fog = asString(obj.fogSeverity, 'Fog severity', 3, 12).toUpperCase() as FogSeverity;
    if (!VALID_FOG.includes(fog)) {
      throw new ValidationError('Invalid fog severity level.');
    }
    result.fogSeverity = fog;
  }
  return result;
}

export function validateSchedulerConfig(input: unknown): {
  enabled?: boolean;
  intervalSeconds?: number;
} {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Scheduler configuration is required.');
  }
  const obj = input as Record<string, unknown>;
  const out: { enabled?: boolean; intervalSeconds?: number } = {};
  if (obj.enabled !== undefined) {
    if (typeof obj.enabled !== 'boolean') {
      throw new ValidationError('enabled must be a boolean.');
    }
    out.enabled = obj.enabled;
  }
  if (obj.intervalSeconds !== undefined) {
    out.intervalSeconds = asInt(obj.intervalSeconds, 'Check interval', 10, 3600);
  }
  return out;
}

export function validateId(value: unknown, field = 'ID'): string {
  const id = asString(value, field, 2, 64);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new ValidationError(`Invalid ${field} format.`);
  }
  return id;
}

export function sanitizeCsvCell(value: string | number | undefined): string {
  const raw = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${trimmed.replace(/"/g, '""')}"`;
}
