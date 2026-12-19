import { Calculator, CheckCircle2, CloudFog, Save, TrainFront } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, formatMinutesLabel } from '../lib/api';
import type {
  FogSeverity,
  JourneyFormPayload,
  NotificationChannel,
  RiskEvaluation,
  StationInfo,
  TimetableOption,
} from '../lib/types';
import { getStatusMeta, StatusText } from './StatusIndicator';
import { TransferTimeline } from './TransferTimeline';

interface JourneyPlannerViewProps {
  stations: StationInfo[];
  timetable: TimetableOption[];
  onCreateJourney: (payload: JourneyFormPayload) => Promise<void>;
  saving: boolean;
}

const DEFAULT_FORM: JourneyFormPayload = {
  label: 'Kanpur Winter Transfer to Howrah',
  passengerName: 'Demo Passenger',
  isMonitored: true,
  firstTrain: {
    trainNumber: '12418',
    trainName: 'Prayagraj Express',
    origin: 'New Delhi',
    transferStation: 'Kanpur Central',
    platform: '4',
    scheduledArrival: '21:15',
    delayMinutes: 25,
  },
  connectingTrain: {
    trainNumber: '12302',
    trainName: 'Howrah Rajdhani Express',
    destination: 'Howrah Jn',
    platform: '3',
    scheduledDeparture: '22:05',
    delayMinutes: 0,
  },
  transfer: {
    platformTransferMinutes: 12,
    safetyBufferMinutes: 10,
    fogSeverity: 'DENSE',
    alertChannel: 'SMS',
    recipientLabel: 'Demo SMS · +91 ••••• 5402',
  },
};

export function JourneyPlannerView({
  stations,
  timetable,
  onCreateJourney,
  saving,
}: JourneyPlannerViewProps) {
  const [form, setForm] = useState<JourneyFormPayload>(DEFAULT_FORM);
  const [preview, setPreview] = useState<RiskEvaluation | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // Live preview evaluated by the same Lambda-style backend endpoint.
  useEffect(() => {
    const timer = setTimeout(async () => {
      setEvaluating(true);
      setPreviewError(null);
      try {
        const res = await api.evaluateJourney(form);
        setPreview(res.evaluation);
      } catch (err) {
        setPreviewError(err instanceof Error ? err.message : 'Unable to evaluate connection.');
      } finally {
        setEvaluating(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [form]);

  const applyPreset = (stationName: string) => {
    const station = stations.find((s) => s.name === stationName);
    const matchingTrain = timetable.find((t) => t.transferStation === stationName);
    if (!station) return;
    setForm((prev) => ({
      ...prev,
      label: matchingTrain
        ? `${station.city} Transfer to ${matchingTrain.destination}`
        : `${station.city} Connection Check`,
      firstTrain: {
        ...prev.firstTrain,
        transferStation: station.name,
      },
      connectingTrain: matchingTrain
        ? {
            trainNumber: matchingTrain.trainNumber,
            trainName: matchingTrain.trainName,
            destination: matchingTrain.destination,
            platform: matchingTrain.platform,
            scheduledDeparture: matchingTrain.scheduledDeparture,
            delayMinutes: matchingTrain.estimatedDelayMinutes,
          }
        : prev.connectingTrain,
      transfer: {
        ...prev.transfer,
        platformTransferMinutes: station.defaultTransferMinutes,
        fogSeverity: station.typicalWinterFog,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (previewError) return;
    await onCreateJourney(form);
  };

  const previewMeta = preview ? getStatusMeta(preview.status) : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Form Column */}
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-7 rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Plan & Evaluate Connection</h1>
            <p className="mt-1 text-xs text-slate-400">
              Enter simulated first train and connecting train details to calculate transfer risk.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {stations.slice(0, 3).map((st) => (
              <button
                key={st.code}
                type="button"
                onClick={() => applyPreset(st.name)}
                className="rounded-md border border-slate-700 bg-[#060D1A] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-blue-500/60 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {st.code} preset
              </button>
            ))}
          </div>
        </div>

        {/* Journey Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="journey-label" className="block text-xs font-medium text-slate-300 mb-1.5">
              Journey Label
            </label>
            <input
              id="journey-label"
              type="text"
              required
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="passenger-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Passenger Name (Demo)
            </label>
            <input
              id="passenger-name"
              type="text"
              required
              value={form.passengerName}
              onChange={(e) => setForm({ ...form, passengerName: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* First Train */}
        <div className="space-y-4 border-t border-slate-800/80 pt-5">
          <div className="flex items-center gap-2">
            <TrainFront className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">1. First Train Details</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="first-number" className="block text-xs text-slate-400 mb-1">
                Train Number
              </label>
              <input
                id="first-number"
                type="text"
                required
                value={form.firstTrain.trainNumber}
                onChange={(e) =>
                  setForm({ ...form, firstTrain: { ...form.firstTrain, trainNumber: e.target.value } })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="first-name" className="block text-xs text-slate-400 mb-1">
                Train Name
              </label>
              <input
                id="first-name"
                type="text"
                required
                value={form.firstTrain.trainName}
                onChange={(e) =>
                  setForm({ ...form, firstTrain: { ...form.firstTrain, trainName: e.target.value } })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="first-origin" className="block text-xs text-slate-400 mb-1">
                Origin Station
              </label>
              <input
                id="first-origin"
                type="text"
                required
                value={form.firstTrain.origin}
                onChange={(e) =>
                  setForm({ ...form, firstTrain: { ...form.firstTrain, origin: e.target.value } })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="transfer-station" className="block text-xs text-slate-400 mb-1">
                Transfer Junction
              </label>
              <input
                id="transfer-station"
                type="text"
                list="station-options"
                required
                value={form.firstTrain.transferStation}
                onChange={(e) =>
                  setForm({
                    ...form,
                    firstTrain: { ...form.firstTrain, transferStation: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
              <datalist id="station-options">
                {stations.map((s) => (
                  <option key={s.code} value={s.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="first-arr" className="block text-xs text-slate-400 mb-1">
                Sched. Arrival
              </label>
              <input
                id="first-arr"
                type="time"
                required
                value={form.firstTrain.scheduledArrival}
                onChange={(e) =>
                  setForm({
                    ...form,
                    firstTrain: { ...form.firstTrain, scheduledArrival: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="first-delay" className="block text-xs text-slate-400 mb-1">
                Delay (min)
              </label>
              <input
                id="first-delay"
                type="number"
                min={0}
                max={720}
                required
                value={form.firstTrain.delayMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    firstTrain: { ...form.firstTrain, delayMinutes: Number(e.target.value) || 0 },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="first-platform" className="block text-xs text-slate-400 mb-1">
                Platform
              </label>
              <input
                id="first-platform"
                type="text"
                required
                value={form.firstTrain.platform}
                onChange={(e) =>
                  setForm({
                    ...form,
                    firstTrain: { ...form.firstTrain, platform: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Connecting Train */}
        <div className="space-y-4 border-t border-slate-800/80 pt-5">
          <div className="flex items-center gap-2">
            <TrainFront className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">2. Connecting Train Details</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="conn-number" className="block text-xs text-slate-400 mb-1">
                Train Number
              </label>
              <input
                id="conn-number"
                type="text"
                required
                value={form.connectingTrain.trainNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    connectingTrain: { ...form.connectingTrain, trainNumber: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="conn-name" className="block text-xs text-slate-400 mb-1">
                Train Name
              </label>
              <input
                id="conn-name"
                type="text"
                required
                value={form.connectingTrain.trainName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    connectingTrain: { ...form.connectingTrain, trainName: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="conn-dest" className="block text-xs text-slate-400 mb-1">
                Destination
              </label>
              <input
                id="conn-dest"
                type="text"
                required
                value={form.connectingTrain.destination}
                onChange={(e) =>
                  setForm({
                    ...form,
                    connectingTrain: { ...form.connectingTrain, destination: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="conn-dep" className="block text-xs text-slate-400 mb-1">
                Sched. Dep
              </label>
              <input
                id="conn-dep"
                type="time"
                required
                value={form.connectingTrain.scheduledDeparture}
                onChange={(e) =>
                  setForm({
                    ...form,
                    connectingTrain: {
                      ...form.connectingTrain,
                      scheduledDeparture: e.target.value,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="conn-delay" className="block text-xs text-slate-400 mb-1">
                Delay (min)
              </label>
              <input
                id="conn-delay"
                type="number"
                min={0}
                max={720}
                required
                value={form.connectingTrain.delayMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    connectingTrain: {
                      ...form.connectingTrain,
                      delayMinutes: Number(e.target.value) || 0,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="conn-platform" className="block text-xs text-slate-400 mb-1">
                Platform
              </label>
              <input
                id="conn-platform"
                type="text"
                required
                value={form.connectingTrain.platform}
                onChange={(e) =>
                  setForm({
                    ...form,
                    connectingTrain: { ...form.connectingTrain, platform: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Buffer & Alert Settings */}
        <div className="space-y-4 border-t border-slate-800/80 pt-5">
          <div className="flex items-center gap-2">
            <CloudFog className="w-4 h-4 text-blue-300" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">3. Transfer Buffer & Alert Settings</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="walk-min" className="block text-xs text-slate-400 mb-1">
                Platform Transfer (min)
              </label>
              <input
                id="walk-min"
                type="number"
                min={1}
                max={90}
                required
                value={form.transfer.platformTransferMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transfer: {
                      ...form.transfer,
                      platformTransferMinutes: Number(e.target.value) || 1,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="buffer-min" className="block text-xs text-slate-400 mb-1">
                Safety Buffer (min)
              </label>
              <input
                id="buffer-min"
                type="number"
                min={0}
                max={120}
                required
                value={form.transfer.safetyBufferMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transfer: {
                      ...form.transfer,
                      safetyBufferMinutes: Number(e.target.value) || 0,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 font-mono text-sm text-white focus:border-blue-500 focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="fog-severity" className="block text-xs text-slate-400 mb-1">
                Fog Severity
              </label>
              <select
                id="fog-severity"
                value={form.transfer.fogSeverity}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transfer: {
                      ...form.transfer,
                      fogSeverity: e.target.value as FogSeverity,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="CLEAR">Clear (+0 min)</option>
                <option value="MODERATE">Moderate (+0 min)</option>
                <option value="DENSE">Dense Fog (+4 min)</option>
                <option value="SEVERE">Severe Fog (+8 min)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="alert-channel" className="block text-xs text-slate-400 mb-1">
                SNS Alert Channel (Demo)
              </label>
              <select
                id="alert-channel"
                value={form.transfer.alertChannel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transfer: {
                      ...form.transfer,
                      alertChannel: e.target.value as NotificationChannel,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="SMS">SMS Alert</option>
                <option value="EMAIL">Email Alert</option>
                <option value="PUSH">Mobile Push Alert</option>
              </select>
            </div>
            <div>
              <label htmlFor="alert-recipient" className="block text-xs text-slate-400 mb-1">
                Recipient Label
              </label>
              <input
                id="alert-recipient"
                type="text"
                required
                value={form.transfer.recipientLabel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    transfer: { ...form.transfer, recipientLabel: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.isMonitored}
              onChange={(e) => setForm({ ...form, isMonitored: e.target.checked })}
              className="h-4 w-4 rounded border-slate-600 bg-[#060D1A] accent-blue-600"
            />
            Include in scheduled EventBridge monitoring checks
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800/80 pt-5">
          <button
            type="button"
            onClick={() => setForm(DEFAULT_FORM)}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer"
          >
            Reset Form
          </button>
          <button
            type="submit"
            disabled={saving || Boolean(previewError)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Saving Journey...' : 'Save & Monitor Journey'}
          </button>
        </div>
      </form>

      {/* Live Preview Panel */}
      <aside className="xl:col-span-5 rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-5 xl:sticky xl:top-20">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3.5">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Live Risk Preview</h2>
          </div>
          <span className="text-xs text-slate-400">
            {evaluating ? 'Calculating...' : 'Lambda Simulator'}
          </span>
        </div>

        {previewError ? (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
            {previewError}
          </p>
        ) : preview && previewMeta ? (
          <div className="space-y-5">
            <div
              className={`flex items-center justify-between rounded-lg border p-4 ${previewMeta.borderClass} ${previewMeta.surfaceClass}`}
            >
              <div>
                <p className="text-xs text-slate-300">Projected Connection Status</p>
                <div className="mt-1">
                  <StatusText status={preview.status} size="lg" />
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-300">Remaining Time</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-white">
                  {formatMinutesLabel(preview.rawConnectionMinutes)}
                </p>
              </div>
            </div>

            <TransferTimeline
              firstTrain={form.firstTrain}
              connectingTrain={form.connectingTrain}
              evaluation={preview}
            />

            <div className="border-t border-slate-800/80 pt-4 space-y-2 text-xs text-slate-300 leading-relaxed">
              <p>{preview.riskReason}</p>
              <p className="text-slate-400">{preview.fogAdvisory}</p>
            </div>

            {preview.alternatives.length > 0 && (
              <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-200">
                  Suggested Backups ({preview.alternatives.length} simulated)
                </p>
                <div className="divide-y divide-slate-800/60">
                  {preview.alternatives.slice(0, 3).map((alt) => (
                    <div key={alt.id} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <p className="text-slate-200 font-medium">{alt.trainName}</p>
                        <p className="text-slate-400 font-mono tabular-nums">
                          {alt.trainNumber} · Dep {alt.effectiveDeparture} · Plat {alt.platform}
                        </p>
                      </div>
                      <StatusText status={alt.projectedStatus} size="sm" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
              <span>Saving automatically stores in the DynamoDB-compatible demo store and dispatches an SNS alert if at risk or missed.</span>
            </div>
          </div>
        ) : (
          <div className="h-64 rounded-lg bg-[#060D1A] animate-pulse" />
        )}
      </aside>
    </div>
  );
}
