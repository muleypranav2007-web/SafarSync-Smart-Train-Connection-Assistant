import { Download, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRelativeTime } from '../lib/api';
import type { ConnectionStatus, JourneyRecord } from '../lib/types';
import { StatusText } from './StatusIndicator';

interface JourneyHistoryViewProps {
  journeys: JourneyRecord[];
  onInspectJourney: (id: string) => void;
  onToggleMonitor: (id: string, nextValue: boolean) => Promise<void>;
  onDeleteJourney: (id: string) => Promise<void>;
  onCreateClick: () => void;
}

type StatusFilter = 'ALL' | ConnectionStatus;

function escapeCsvCell(value: string | number | undefined): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function JourneyHistoryView({
  journeys,
  onInspectJourney,
  onToggleMonitor,
  onDeleteJourney,
  onCreateClick,
}: JourneyHistoryViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return journeys.filter((j) => {
      if (filter !== 'ALL' && j.evaluation.status !== filter) return false;
      if (!q) return true;
      return (
        j.label.toLowerCase().includes(q) ||
        j.passengerName.toLowerCase().includes(q) ||
        j.pnrCode.toLowerCase().includes(q) ||
        j.firstTrain.trainNumber.toLowerCase().includes(q) ||
        j.connectingTrain.trainNumber.toLowerCase().includes(q) ||
        j.firstTrain.transferStation.toLowerCase().includes(q) ||
        j.connectingTrain.destination.toLowerCase().includes(q)
      );
    });
  }, [journeys, filter, query]);

  const handleExportCsv = () => {
    const headers = [
      'Journey Label',
      'Passenger',
      'Reference',
      'Transfer Station',
      'First Train',
      'First Delay (min)',
      'Est. Arrival',
      'Connecting Train',
      'Effective Departure',
      'Window (min)',
      'Required (min)',
      'Margin (min)',
      'Status',
      'Fog Severity',
      'Monitored',
    ];
    const rows = filtered.map((j) => [
      j.label,
      j.passengerName,
      j.pnrCode,
      j.firstTrain.transferStation,
      `${j.firstTrain.trainNumber} ${j.firstTrain.trainName}`,
      j.firstTrain.delayMinutes,
      j.evaluation.estimatedArrival,
      `${j.connectingTrain.trainNumber} ${j.connectingTrain.trainName}`,
      j.evaluation.effectiveDeparture,
      j.evaluation.rawConnectionMinutes,
      j.evaluation.requiredTransferMinutes,
      j.evaluation.netSlackMinutes,
      j.evaluation.status,
      j.transfer.fogSeverity,
      j.isMonitored ? 'Yes' : 'No',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'safarsync-journey-history.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Journey History</h1>
          <p className="mt-1 text-xs text-slate-400">
            Stored in DynamoDB-compatible demo persistence · All records labeled simulated
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0B1628] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onCreateClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Journey
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between rounded-xl border border-slate-800/80 bg-[#0B1628] p-4">
        <div className="inline-flex items-center gap-1 rounded-lg bg-[#060D1A] p-1 border border-slate-800/80 overflow-x-auto">
          {(['ALL', 'SAFE', 'AT RISK', 'MISSED'] as StatusFilter[]).map((item) => {
            const active = filter === item;
            const label =
              item === 'ALL'
                ? 'All'
                : item === 'SAFE'
                ? 'Safe'
                : item === 'AT RISK'
                ? 'At Risk'
                : 'Missed';
            return (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative md:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search train, station, or passenger..."
            className="w-full rounded-lg border border-slate-700 bg-[#060D1A] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Data Table */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-200">No matching journeys found</p>
            <p className="text-xs text-slate-400">
              Try clearing your filter or add a new train connection to monitor.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 bg-[#0F1D34]/60 text-xs font-medium text-slate-400">
                  <th className="py-3 px-5">Journey & Passenger</th>
                  <th className="py-3 px-3">Train Pair</th>
                  <th className="py-3 px-3">ETA / Dep</th>
                  <th className="py-3 px-3 text-right">Buffer Check</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Monitor</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filtered.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => onInspectJourney(j.id)}
                        className="text-left group cursor-pointer"
                      >
                        <div className="font-medium text-slate-100 group-hover:text-blue-300 transition-colors">
                          {j.label}
                        </div>
                        <div className="text-xs text-slate-400">
                          {j.passengerName} · {j.pnrCode} · {j.firstTrain.transferStation}
                        </div>
                        {j.rebookedFromTrainNumber && (
                          <div className="text-[11px] text-blue-300 mt-0.5">
                            Switched from train {j.rebookedFromTrainNumber}
                          </div>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                      <div>
                        {j.firstTrain.trainNumber}{' '}
                        <span className="text-slate-500">(+{j.firstTrain.delayMinutes}m)</span>
                      </div>
                      <div className="text-slate-400">
                        → {j.connectingTrain.trainNumber}{' '}
                        <span className="text-slate-500">(+{j.connectingTrain.delayMinutes}m)</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                      <div>Arr {j.evaluation.estimatedArrival}</div>
                      <div className="text-slate-400">Dep {j.evaluation.effectiveDeparture}</div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <div className="text-slate-200">
                        {j.evaluation.rawConnectionMinutes}m / {j.evaluation.requiredTransferMinutes}m
                      </div>
                      <div
                        className={
                          j.evaluation.netSlackMinutes >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        {j.evaluation.netSlackMinutes >= 0
                          ? `+${j.evaluation.netSlackMinutes}m spare`
                          : `${j.evaluation.netSlackMinutes}m short`}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusText status={j.evaluation.status} size="sm" />
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatRelativeTime(j.lastCheckedAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleMonitor(j.id, !j.isMonitored)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          j.isMonitored
                            ? 'border-blue-500/40 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20'
                            : 'border-slate-700 bg-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {j.isMonitored ? (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            On
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            Paused
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === j.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteJourney(j.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectJourney(j.id)}
                            className="rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-blue-500/60 hover:text-white cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${j.label}`}
                            onClick={() => setConfirmDeleteId(j.id)}
                            className="rounded-md p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
