import { SIMULATED_TIMETABLE } from '../sampleData.ts';
import type {
  AlternativeTrain,
  ConnectingTrainInput,
  ConnectionStatus,
  FirstTrainInput,
  FogSeverity,
  RiskEvaluation,
  TimetableOption,
  TransferConfig,
} from '../types.ts';

export interface LambdaRiskEvent {
  firstTrain: FirstTrainInput;
  connectingTrain: ConnectingTrainInput;
  transfer: TransferConfig;
  currentTrainNumber?: string;
}

const FOG_BUFFER_ADDON: Record<FogSeverity, number> = {
  CLEAR: 0,
  MODERATE: 0,
  DENSE: 4,
  SEVERE: 8,
};

const FOG_ADVISORY: Record<FogSeverity, string> = {
  CLEAR: 'Normal visibility across corridor; standard safety buffer applied.',
  MODERATE: 'Light winter mist reported (simulated); monitor first train delay periodically.',
  DENSE: 'Dense fog conditions (simulated): +4 min visibility adjustment added to safety buffer for platform crossing.',
  SEVERE: 'Severe fog advisory (simulated): +8 min added to safety buffer due to slower footbridge movement and signal delays.',
};

export function parseTimeToMinutes(hhmm: string): number {
  const [hh, mm] = hhmm.split(':').map(Number);
  return hh * 60 + mm;
}

export function formatMinutesToTime(totalMinutes: number): { time: string; dayOffset: number } {
  const dayOffset = Math.floor(totalMinutes / 1440);
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return {
    time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    dayOffset,
  };
}

/**
 * Computes signed delta (departure - arrival) in minutes, handling overnight wraps.
 * Example: arrival 23:40 (1420), departure 00:35 (35) => +55 minutes.
 */
export function computeSignedWindow(arrivalAbsMinutes: number, departureBaseMinutes: number): number {
  const arrivalMod = ((arrivalAbsMinutes % 1440) + 1440) % 1440;
  let diff = departureBaseMinutes - arrivalMod;
  if (diff < -720) diff += 1440;
  if (diff > 720) diff -= 1440;
  return diff;
}

function normalizeStationKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function matchesStation(candidate: string, target: string): boolean {
  const a = normalizeStationKey(candidate);
  const b = normalizeStationKey(target);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

export function findAlternativeTrains(
  transferStation: string,
  destination: string,
  estimatedArrivalAbsMinutes: number,
  platformTransferMinutes: number,
  effectiveSafetyBufferMinutes: number,
  excludeTrainNumber?: string
): AlternativeTrain[] {
  // Prioritize matching both transfer station and destination from simulated timetable.
  let candidates: TimetableOption[] = SIMULATED_TIMETABLE.filter(
    (opt) =>
      matchesStation(opt.transferStation, transferStation) &&
      matchesStation(opt.destination, destination) &&
      opt.trainNumber !== excludeTrainNumber
  );

  // If no exact destination match (e.g., custom user route), show departures from same station.
  if (candidates.length === 0) {
    candidates = SIMULATED_TIMETABLE.filter(
      (opt) =>
        matchesStation(opt.transferStation, transferStation) &&
        opt.trainNumber !== excludeTrainNumber
    );
  }

  // Fallback for custom hub names: show representative corridor alternatives clearly labeled.
  if (candidates.length === 0) {
    candidates = SIMULATED_TIMETABLE.filter((opt) => opt.trainNumber !== excludeTrainNumber).slice(0, 3);
  }

  const requiredMinutes = platformTransferMinutes + effectiveSafetyBufferMinutes;

  const evaluated: AlternativeTrain[] = candidates
    .map((opt) => {
      const baseDep = parseTimeToMinutes(opt.scheduledDeparture) + opt.estimatedDelayMinutes;
      const waitAfterArrival = computeSignedWindow(estimatedArrivalAbsMinutes, baseDep);
      const effectiveDep = formatMinutesToTime(baseDep);
      const windowAfterTransfer = waitAfterArrival - platformTransferMinutes;

      let projectedStatus: ConnectionStatus = 'SAFE';
      if (waitAfterArrival < platformTransferMinutes) {
        projectedStatus = 'MISSED';
      } else if (waitAfterArrival < requiredMinutes) {
        projectedStatus = 'AT RISK';
      }

      return {
        id: opt.id,
        trainNumber: opt.trainNumber,
        trainName: opt.trainName,
        transferStation: opt.transferStation,
        destination: opt.destination,
        platform: opt.platform,
        scheduledDeparture: opt.scheduledDeparture,
        estimatedDelayMinutes: opt.estimatedDelayMinutes,
        effectiveDeparture: effectiveDep.time,
        waitMinutesAfterArrival: waitAfterArrival,
        windowAfterTransferMinutes: windowAfterTransfer,
        projectedStatus,
        seatAvailability: opt.seatAvailability,
        trainType: opt.trainType,
        isSimulated: true as const,
      };
    })
    .filter((alt) => alt.waitMinutesAfterArrival >= 0 && alt.waitMinutesAfterArrival <= 720)
    .sort((a, b) => a.waitMinutesAfterArrival - b.waitMinutesAfterArrival);

  return evaluated.slice(0, 4);
}

/**
 * AWS Lambda-compatible risk evaluation handler.
 * Same signature can be packaged directly behind AWS Lambda Function Invocation.
 */
export function evaluateConnectionRisk(
  event: LambdaRiskEvent,
  engineSource: 'lambda-local-simulator' | 'aws-lambda' = 'lambda-local-simulator'
): RiskEvaluation {
  const { firstTrain, connectingTrain, transfer } = event;

  const schedArrMin = parseTimeToMinutes(firstTrain.scheduledArrival);
  const estArrAbsMin = schedArrMin + firstTrain.delayMinutes;
  const estArrFormatted = formatMinutesToTime(estArrAbsMin);

  const schedDepMin = parseTimeToMinutes(connectingTrain.scheduledDeparture);
  const estDepAbsMin = schedDepMin + connectingTrain.delayMinutes;
  const estDepFormatted = formatMinutesToTime(estDepAbsMin);

  // Align departure relative to scheduled arrival timeline first so delays past scheduled departure show negative correctly.
  const baseSchedGap = computeSignedWindow(schedArrMin, schedDepMin);
  const rawConnectionMinutes =
    baseSchedGap + connectingTrain.delayMinutes - firstTrain.delayMinutes;

  const fogBufferAdjustmentMinutes = FOG_BUFFER_ADDON[transfer.fogSeverity];
  const effectiveSafetyBufferMinutes = transfer.safetyBufferMinutes + fogBufferAdjustmentMinutes;
  const requiredTransferMinutes =
    transfer.platformTransferMinutes + effectiveSafetyBufferMinutes;
  const netSlackMinutes = rawConnectionMinutes - requiredTransferMinutes;

  let status: ConnectionStatus = 'SAFE';
  let riskReason = '';
  let recommendedAction = '';

  if (rawConnectionMinutes < transfer.platformTransferMinutes) {
    status = 'MISSED';
    const shortfall = transfer.platformTransferMinutes - rawConnectionMinutes;
    riskReason =
      rawConnectionMinutes < 0
        ? `Estimated arrival is ${Math.abs(rawConnectionMinutes)} min after the connecting train departs.`
        : `Only ${rawConnectionMinutes} min remain before departure, ${shortfall} min short of the ${transfer.platformTransferMinutes} min platform transfer.`;
    recommendedAction =
      'Switch to the next available connecting train listed below and verify platform changes before arriving.';
  } else if (rawConnectionMinutes < requiredTransferMinutes) {
    status = 'AT RISK';
    const bufferShortfall = requiredTransferMinutes - rawConnectionMinutes;
    riskReason = `${rawConnectionMinutes} min remain — enough to reach Platform ${connectingTrain.platform}, but ${bufferShortfall} min short of the ${requiredTransferMinutes} min target including safety buffer.`;
    recommendedAction =
      'Move toward the footbridge or exit coach closest to Platform ' +
      `${connectingTrain.platform} immediately on arrival, and keep a backup train ready.`;
  } else {
    status = 'SAFE';
    riskReason = `${rawConnectionMinutes} min connection window preserves both the ${transfer.platformTransferMinutes} min transfer walk and the ${effectiveSafetyBufferMinutes} min safety buffer (+${netSlackMinutes} min spare).`;
    recommendedAction =
      'Proceed normally. Scheduled monitoring will continue checking for any new fog delays.';
  }

  const alternatives = findAlternativeTrains(
    firstTrain.transferStation,
    connectingTrain.destination,
    estArrAbsMin,
    transfer.platformTransferMinutes,
    effectiveSafetyBufferMinutes,
    event.currentTrainNumber ?? connectingTrain.trainNumber
  );

  return {
    estimatedArrival: estArrFormatted.time,
    effectiveDeparture: estDepFormatted.time,
    arrivalDayOffset: estArrFormatted.dayOffset,
    departureDayOffset: estDepFormatted.dayOffset,
    rawConnectionMinutes,
    platformTransferMinutes: transfer.platformTransferMinutes,
    safetyBufferMinutes: transfer.safetyBufferMinutes,
    fogBufferAdjustmentMinutes,
    effectiveSafetyBufferMinutes,
    requiredTransferMinutes,
    netSlackMinutes,
    status,
    riskReason,
    recommendedAction,
    fogAdvisory: FOG_ADVISORY[transfer.fogSeverity],
    alertTriggered: status !== 'SAFE',
    evaluatedAt: new Date().toISOString(),
    engineSource,
    alternatives,
  };
}
