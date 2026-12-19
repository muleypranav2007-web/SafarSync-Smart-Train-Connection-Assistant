import { ArrowRight, Clock, Footprints, ShieldCheck } from 'lucide-react';
import type { ConnectingTrainInput, FirstTrainInput, RiskEvaluation } from '../lib/types';
import { getStatusMeta } from './StatusIndicator';

interface TransferTimelineProps {
  firstTrain: FirstTrainInput;
  connectingTrain: ConnectingTrainInput;
  evaluation: RiskEvaluation;
}

export function TransferTimeline({
  firstTrain,
  connectingTrain,
  evaluation,
}: TransferTimelineProps) {
  const meta = getStatusMeta(evaluation.status);
  const required = evaluation.requiredTransferMinutes;
  const available = Math.max(0, evaluation.rawConnectionMinutes);
  const scaleMax = Math.max(required + 15, available + 10, 45);

  const walkPct = Math.min(100, (evaluation.platformTransferMinutes / scaleMax) * 100);
  const bufferPct = Math.min(
    100 - walkPct,
    (evaluation.effectiveSafetyBufferMinutes / scaleMax) * 100
  );
  const availablePct = Math.min(100, (available / scaleMax) * 100);

  return (
    <div className="space-y-5">
      {/* Endpoints Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-slate-400">
            First Train Arrival · Platform {firstTrain.platform}
          </p>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-white">
              {evaluation.estimatedArrival}
              {evaluation.arrivalDayOffset > 0 ? (
                <sup className="ml-0.5 text-xs text-amber-400">+{evaluation.arrivalDayOffset}d</sup>
              ) : null}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              Sched {firstTrain.scheduledArrival}
              {firstTrain.delayMinutes > 0 ? ` (+${firstTrain.delayMinutes}m delay)` : ' (On time)'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-300">
            {firstTrain.trainName} · <span className="font-mono text-xs text-slate-400">{firstTrain.trainNumber}</span>
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 pb-4">
          <span>{firstTrain.transferStation}</span>
          <ArrowRight className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
          <span>Transfer Window</span>
        </div>

        <div className="sm:text-right">
          <p className="text-xs text-slate-400">
            Connecting Departure · Platform {connectingTrain.platform}
          </p>
          <div className="mt-1 flex items-baseline gap-2.5 sm:justify-end">
            <span className="font-mono text-2xl font-semibold tabular-nums text-white">
              {evaluation.effectiveDeparture}
              {evaluation.departureDayOffset > 0 ? (
                <sup className="ml-0.5 text-xs text-blue-400">+{evaluation.departureDayOffset}d</sup>
              ) : null}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              Sched {connectingTrain.scheduledDeparture}
              {connectingTrain.delayMinutes > 0 ? ` (+${connectingTrain.delayMinutes}m delay)` : ' (On time)'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-300">
            {connectingTrain.trainName} · <span className="font-mono text-xs text-slate-400">{connectingTrain.trainNumber}</span>
          </p>
        </div>
      </div>

      {/* Horizontal Time Window Bar */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>0 min (Arrival)</span>
          <span className="font-mono tabular-nums text-slate-300">
            Available: {evaluation.rawConnectionMinutes} min vs Required: {required} min
          </span>
        </div>

        <div className="relative h-9 rounded-lg bg-[#060D1A] border border-slate-800/80 overflow-hidden">
          {/* Required Platform Walk Segment */}
          <div
            className="absolute inset-y-0 left-0 bg-blue-500/20 border-r border-blue-400/50 flex items-center px-2 overflow-hidden"
            style={{ width: `${walkPct}%` }}
            title={`Platform transfer walk: ${evaluation.platformTransferMinutes} min`}
          >
            <span className="font-mono text-[11px] text-blue-200 whitespace-nowrap truncate">
              Walk {evaluation.platformTransferMinutes}m
            </span>
          </div>

          {/* Required Safety + Fog Buffer Segment */}
          <div
            className="absolute inset-y-0 bg-slate-600/25 border-r border-dashed border-slate-400/60 flex items-center px-2 overflow-hidden"
            style={{ left: `${walkPct}%`, width: `${bufferPct}%` }}
            title={`Safety & fog buffer: ${evaluation.effectiveSafetyBufferMinutes} min`}
          >
            <span className="font-mono text-[11px] text-slate-300 whitespace-nowrap truncate">
              Buffer {evaluation.effectiveSafetyBufferMinutes}m
            </span>
          </div>

          {/* Available Connection Window Fill Line (top track) */}
          <div
            className={`absolute top-0 left-0 h-1.5 transition-all duration-300 ${meta.barClass}`}
            style={{ width: `${availablePct}%` }}
          />

          {/* Connecting Departure Marker */}
          {evaluation.rawConnectionMinutes > 0 && (
            <div
              className={`absolute inset-y-0 w-0.5 ${meta.barClass}`}
              style={{ left: `${Math.min(99.5, availablePct)}%` }}
              aria-hidden="true"
            />
          )}
        </div>

        {/* Formula Legend Row */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Footprints className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            Platform walk: <strong className="text-slate-200 font-medium">{evaluation.platformTransferMinutes} min</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
            Safety buffer: <strong className="text-slate-200 font-medium">{evaluation.safetyBufferMinutes} min</strong>
            {evaluation.fogBufferAdjustmentMinutes > 0 && (
              <span className="text-amber-300">
                (+{evaluation.fogBufferAdjustmentMinutes}m fog)
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            Net margin:{' '}
            <strong className={`font-mono font-semibold ${meta.textClass}`}>
              {evaluation.netSlackMinutes >= 0
                ? `+${evaluation.netSlackMinutes} min spare`
                : `${evaluation.netSlackMinutes} min short`}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
