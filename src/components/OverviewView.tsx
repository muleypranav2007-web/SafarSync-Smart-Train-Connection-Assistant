import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CloudFog,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  TrainFront,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMinutesLabel, formatRelativeTime } from '../lib/api';
import type { DashboardPayload, FogSeverity, JourneyRecord, NavSection } from '../lib/types';
import { getStatusMeta, StatusText } from './StatusIndicator';
import { TransferTimeline } from './TransferTimeline';

const HERO_BANNER_SRC = '/src/assets/images/night_railway_fog_banner_1797618929651.jpg';

interface OverviewViewProps {
  dashboard: DashboardPayload;
  selectedJourneyId: string | null;
  onSelectJourney: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  onSimulateDelay: (
    journeyId: string,
    payload: {
      firstTrainDelayMinutes: number;
      connectingTrainDelayMinutes?: number;
      fogSeverity?: FogSeverity;
    }
  ) => Promise<void>;
  onRebook: (journeyId: string, alternativeTrainId: string) => Promise<void>;
  onRunMonitor: () => Promise<void>;
  busyAction: string | null;
}

export function OverviewView({
  dashboard,
  selectedJourneyId,
  onSelectJourney,
  onNavigate,
  onSimulateDelay,
  onRebook,
  onRunMonitor,
  busyAction,
}: OverviewViewProps) {
  const [bannerError, setBannerError] = useState(false);

  const activeJourney: JourneyRecord | undefined =
    dashboard.journeys.find((j) => j.id === selectedJourneyId) ??
    dashboard.journeys.find((j) => j.evaluation.status === 'MISSED') ??
    dashboard.journeys.find((j) => j.evaluation.status === 'AT RISK') ??
    dashboard.journeys[0];

  const [simFirstDelay, setSimFirstDelay] = useState(activeJourney?.firstTrain.delayMinutes ?? 0);
  const [simConnDelay, setSimConnDelay] = useState(activeJourney?.connectingTrain.delayMinutes ?? 0);
  const [simFog, setSimFog] = useState<FogSeverity>(activeJourney?.transfer.fogSeverity ?? 'MODERATE');

  useEffect(() => {
    if (activeJourney) {
      setSimFirstDelay(activeJourney.firstTrain.delayMinutes);
      setSimConnDelay(activeJourney.connectingTrain.delayMinutes);
      setSimFog(activeJourney.transfer.fogSeverity);
    }
  }, [
    activeJourney?.id,
    activeJourney?.firstTrain.delayMinutes,
    activeJourney?.connectingTrain.delayMinutes,
    activeJourney?.transfer.fogSeverity,
  ]);

  const hasPendingSimChanges =
    activeJourney !== undefined &&
    (simFirstDelay !== activeJourney.firstTrain.delayMinutes ||
      simConnDelay !== activeJourney.connectingTrain.delayMinutes ||
      simFog !== activeJourney.transfer.fogSeverity);

  const activeMeta = activeJourney ? getStatusMeta(activeJourney.evaluation.status) : null;

  return (
    <div className="space-y-6">
      {/* Compact Atmospheric Hero Anchor */}
      <section className="relative overflow-hidden rounded-xl border border-slate-800/80 bg-[#0B1628]">
        {!bannerError && (
          <img
            src={HERO_BANNER_SRC}
            alt="Modern passenger train waiting at a foggy railway station at night"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#060D1A]/95 via-[#060D1A]/82 to-[#0B1628]/65"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-6 p-6 lg:flex-row lg:items-end lg:justify-between lg:p-8">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium text-blue-300">
              Winter Fog Corridor · Simulated Demo Dataset · AWS-Ready Backend
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
              Track connection risk before fog delays strand passengers
            </h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Adjust simulated delays, inspect platform walk and safety buffers, receive smart alerts, and switch at-risk trips to the next available train.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRunMonitor}
              disabled={busyAction === 'monitor'}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0B1628]/90 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 text-blue-400 ${busyAction === 'monitor' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Run Monitor Check
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Plan Journey
            </button>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80 rounded-xl border border-slate-800/80 bg-[#0B1628]">
        <div className="p-5">
          <p className="text-xs text-slate-400">Monitored Journeys</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
            {dashboard.summary.monitoredCount}
            <span className="ml-1.5 text-sm font-normal text-slate-500">
              / {dashboard.summary.totalJourneys}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Last check {formatRelativeTime(dashboard.scheduler.lastRunAt)}
          </p>
        </div>

        <div className="p-5 border-l border-slate-800/80 lg:border-l-0">
          <p className="text-xs text-slate-400">Safe Connections</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {dashboard.summary.safeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Full transfer + buffer preserved</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-400">At Risk Connections</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-400">
            {dashboard.summary.atRiskCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Cutting into safety margin</p>
        </div>

        <div className="p-5 border-l border-slate-800/80 lg:border-l-0">
          <p className="text-xs text-slate-400">Missed Connections</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rose-400">
            {dashboard.summary.missedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dashboard.summary.unreadAlerts} active alert{dashboard.summary.unreadAlerts === 1 ? '' : 's'}
          </p>
        </div>
      </section>

      {/* Active Journey Spotlight */}
      {!activeJourney ? (
        <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] p-10 text-center">
          <TrainFront className="mx-auto w-9 h-9 text-blue-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-white">No journeys added yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Add your first train and connecting train to evaluate transfer risk and simulate fog delays.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add First Journey
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 8 columns: Connection Assessment & Timeline */}
          <section className="xl:col-span-8 rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-6">
            {/* Journey Selector Bar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800/80 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h2 className="text-lg font-semibold text-white">{activeJourney.label}</h2>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <StatusText status={activeJourney.evaluation.status} size="sm" />
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {activeJourney.passengerName} · {activeJourney.pnrCode} · Via {activeJourney.firstTrain.transferStation} · Simulated Demo
                </p>
              </div>

              <label className="sr-only" htmlFor="spotlight-journey-select">
                Select journey to inspect
              </label>
              <select
                id="spotlight-journey-select"
                value={activeJourney.id}
                onChange={(e) => onSelectJourney(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none sm:max-w-[260px]"
              >
                {dashboard.journeys.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.evaluation.status} — {j.firstTrain.trainNumber} → {j.connectingTrain.trainNumber} ({j.firstTrain.transferStation})
                  </option>
                ))}
              </select>
            </div>

            {/* Horizontal Timeline */}
            <TransferTimeline
              firstTrain={activeJourney.firstTrain}
              connectingTrain={activeJourney.connectingTrain}
              evaluation={activeJourney.evaluation}
            />

            {/* Smart Alert Callout (No thick left accent border — clean all-around hairline tint) */}
            {activeMeta && (
              <div
                className={`rounded-lg border p-4 ${activeMeta.borderClass} ${activeMeta.surfaceClass}`}
              >
                <div className="flex items-start gap-3">
                  <activeMeta.Icon
                    className={`w-5 h-5 shrink-0 mt-0.5 ${activeMeta.textClass}`}
                    aria-hidden="true"
                  />
                  <div className="space-y-1 text-sm">
                    <p className={`font-semibold ${activeMeta.textClass}`}>
                      {activeJourney.evaluation.status === 'MISSED'
                        ? 'Smart Alert: Passenger Likely to Miss Connecting Train'
                        : activeJourney.evaluation.status === 'AT RISK'
                        ? 'Smart Alert: Tight Transfer Buffer'
                        : 'Connection Status: Transfer Window Comfortable'}
                    </p>
                    <p className="text-slate-200 leading-relaxed">
                      {activeJourney.evaluation.riskReason}
                    </p>
                    <p className="text-xs text-slate-300/90 pt-0.5">
                      {activeJourney.evaluation.recommendedAction}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Key Connection Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-800/80 pt-5">
              <div>
                <p className="text-xs text-slate-400">Remaining Time</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                  {formatMinutesLabel(activeJourney.evaluation.rawConnectionMinutes)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Platform Walk</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-200">
                  {activeJourney.evaluation.platformTransferMinutes} min
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Safety + Fog Buffer</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-200">
                  {activeJourney.evaluation.effectiveSafetyBufferMinutes} min
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Fog Level</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-base font-medium text-blue-300">
                  <CloudFog className="w-4 h-4" aria-hidden="true" />
                  {activeJourney.transfer.fogSeverity.charAt(0) +
                    activeJourney.transfer.fogSeverity.slice(1).toLowerCase()}
                </p>
              </div>
            </div>

            {/* Suggested Next Available Connecting Trains */}
            <div className="border-t border-slate-800/80 pt-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  Next Available Connecting Trains (Demo Timetable)
                </h3>
                <span className="text-xs text-slate-400">
                  From {activeJourney.firstTrain.transferStation} · Simulated availability
                </span>
              </div>

              {activeJourney.evaluation.alternatives.length === 0 ? (
                <p className="text-sm text-slate-400 py-3">
                  No later trains found in the next 12 hours in the simulated timetable for this station.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-xs text-slate-400 font-medium">
                        <th className="py-2.5 pr-4">Train</th>
                        <th className="py-2.5 px-3">Departs</th>
                        <th className="py-2.5 px-3">Wait</th>
                        <th className="py-2.5 px-3">Projected</th>
                        <th className="py-2.5 pl-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-sm">
                      {activeJourney.evaluation.alternatives.map((alt) => (
                        <tr
                          key={alt.id}
                          className="transition-colors hover:bg-slate-800/30"
                        >
                          <td className="py-3 pr-4">
                            <div className="font-medium text-slate-100">{alt.trainName}</div>
                            <div className="text-xs text-slate-400 tabular-nums">
                              {alt.trainNumber} · Platform {alt.platform} · {alt.seatAvailability}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                            {alt.effectiveDeparture}
                            {alt.estimatedDelayMinutes > 0 && (
                              <span className="block text-amber-400">
                                +{alt.estimatedDelayMinutes}m delay
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                            {formatMinutesLabel(alt.waitMinutesAfterArrival)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <StatusText status={alt.projectedStatus} size="sm" />
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={busyAction === `rebook-${alt.id}`}
                              onClick={() => onRebook(activeJourney.id, alt.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 transition-colors hover:bg-blue-500/20 hover:text-white disabled:opacity-50 cursor-pointer"
                            >
                              {busyAction === `rebook-${alt.id}` ? 'Switching...' : 'Switch Train'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Right 4 columns: Interactive Delay Simulator & Recent Alerts */}
          <div className="xl:col-span-4 space-y-6">
            <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3.5">
                <SlidersHorizontal className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Delay Simulator</h3>
                  <p className="text-xs text-slate-400">Test fog impact and trigger alerts</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <label htmlFor="sim-first-delay" className="text-slate-300 font-medium">
                      First train delay ({activeJourney.firstTrain.trainNumber})
                    </label>
                    <span className="font-mono tabular-nums text-blue-300 font-semibold">
                      +{simFirstDelay} min
                    </span>
                  </div>
                  <input
                    id="sim-first-delay"
                    type="range"
                    min={0}
                    max={120}
                    step={1}
                    value={simFirstDelay}
                    onChange={(e) => setSimFirstDelay(Number(e.target.value))}
                    className="rail-slider w-full"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>0m</span>
                    <span>60m</span>
                    <span>120m</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <label htmlFor="sim-conn-delay" className="text-slate-300 font-medium">
                      Connecting delay ({activeJourney.connectingTrain.trainNumber})
                    </label>
                    <span className="font-mono tabular-nums text-slate-200 font-semibold">
                      +{simConnDelay} min
                    </span>
                  </div>
                  <input
                    id="sim-conn-delay"
                    type="range"
                    min={0}
                    max={90}
                    step={1}
                    value={simConnDelay}
                    onChange={(e) => setSimConnDelay(Number(e.target.value))}
                    className="rail-slider w-full"
                  />
                </div>

                <div>
                  <label htmlFor="sim-fog-select" className="block text-xs text-slate-300 font-medium mb-1.5">
                    Corridor fog severity (simulated)
                  </label>
                  <select
                    id="sim-fog-select"
                    value={simFog}
                    onChange={(e) => setSimFog(e.target.value as FogSeverity)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="CLEAR">Clear (+0 min buffer)</option>
                    <option value="MODERATE">Moderate Mist (+0 min buffer)</option>
                    <option value="DENSE">Dense Fog (+4 min buffer)</option>
                    <option value="SEVERE">Severe Fog (+8 min buffer)</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyAction === 'simulate'}
                    onClick={() =>
                      onSimulateDelay(activeJourney.id, {
                        firstTrainDelayMinutes: simFirstDelay,
                        connectingTrainDelayMinutes: simConnDelay,
                        fogSeverity: simFog,
                      })
                    }
                    className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                  >
                    {busyAction === 'simulate'
                      ? 'Recalculating...'
                      : hasPendingSimChanges
                      ? 'Apply Simulation'
                      : 'Recalculate Risk'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimFirstDelay(0);
                      setSimConnDelay(0);
                      setSimFog('CLEAR');
                    }}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed border-t border-slate-800/80 pt-3.5">
                {activeJourney.evaluation.fogAdvisory}
              </p>
            </section>

            {/* Recent Alert Feed */}
            <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3.5">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-white">Recent Alerts</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('notifications')}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  View all
                </button>
              </div>

              {dashboard.notifications.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No alerts dispatched yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/60">
                  {dashboard.notifications.slice(0, 4).map((note) => (
                    <div key={note.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <StatusText status={note.status} size="sm" />
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {formatRelativeTime(note.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-200">{note.headline}</p>
                      <p className="text-xs text-slate-400 line-clamp-2">{note.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Compact All-Connections Quick Table */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">Tracked Connections</h2>
            <p className="text-xs text-slate-400">
              Select any row to inspect its timeline or simulate fog delays
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
          >
            Open full history
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                <th className="py-2.5 pr-4">Route & Station</th>
                <th className="py-2.5 px-3">Trains</th>
                <th className="py-2.5 px-3">ETA / Dep</th>
                <th className="py-2.5 px-3 text-right">Window</th>
                <th className="py-2.5 px-3 text-right">Margin</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-sm">
              {dashboard.journeys.map((j) => {
                const isSelected = activeJourney?.id === j.id;
                return (
                  <tr
                    key={j.id}
                    onClick={() => onSelectJourney(j.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-500/10' : 'hover:bg-slate-800/30'
                    }`}
                  >
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-100">{j.label}</div>
                      <div className="text-xs text-slate-400">
                        {j.firstTrain.transferStation} → {j.connectingTrain.destination}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                      {j.firstTrain.trainNumber} → {j.connectingTrain.trainNumber}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                      {j.evaluation.estimatedArrival} / {j.evaluation.effectiveDeparture}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                      {j.evaluation.rawConnectionMinutes}m
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                        j.evaluation.netSlackMinutes >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {j.evaluation.netSlackMinutes >= 0
                        ? `+${j.evaluation.netSlackMinutes}m`
                        : `${j.evaluation.netSlackMinutes}m`}
                    </td>
                    <td className="py-3 pl-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <StatusText status={j.evaluation.status} size="sm" />
                        {j.evaluation.status === 'MISSED' && (
                          <AlertTriangle className="sr-only" aria-label="Action needed" />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
