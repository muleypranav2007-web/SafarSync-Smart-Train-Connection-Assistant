import {
  Bell,
  CloudCog,
  CloudFog,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  Route,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CloudPipelineView } from './components/CloudPipelineView';
import { JourneyHistoryView } from './components/JourneyHistoryView';
import { JourneyPlannerView } from './components/JourneyPlannerView';
import { NotificationsView } from './components/NotificationsView';
import { OverviewView } from './components/OverviewView';
import { api } from './lib/api';
import type {
  DashboardPayload,
  FogSeverity,
  JourneyFormPayload,
  NavSection,
} from './lib/types';

interface ToastMessage {
  id: number;
  tone: 'info' | 'success' | 'error';
  text: string;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'planner', label: 'Planner', icon: Route },
  { id: 'history', label: 'Journey History', icon: History },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'cloud', label: 'Cloud Pipeline', icon: CloudCog },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [selectedJourneyId, setSelectedJourneyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getDashboard();
      setDashboard(data);
      setError(null);
      setSelectedJourneyId((prev) => {
        if (prev && data.journeys.some((j) => j.id === prev)) return prev;
        return (
          data.journeys.find((j) => j.evaluation.status === 'MISSED')?.id ??
          data.journeys.find((j) => j.evaluation.status === 'AT RISK')?.id ??
          data.journeys[0]?.id ??
          null
        );
      });
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to load railway dashboard data.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  // Refresh quietly while automated EventBridge demo schedule is enabled.
  useEffect(() => {
    if (!dashboard?.scheduler.enabled) return;
    const refresh = setInterval(() => {
      loadDashboard(true);
    }, 5000);
    return () => clearInterval(refresh);
  }, [dashboard?.scheduler.enabled, loadDashboard]);

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setMobileNavOpen(false);
  };

  const handleInspectJourney = (id: string) => {
    setSelectedJourneyId(id);
    setSection('overview');
    setMobileNavOpen(false);
  };

  const handleCreateJourney = async (payload: JourneyFormPayload) => {
    setBusyAction('create');
    try {
      const res = await api.createJourney(payload);
      await loadDashboard(true);
      setSelectedJourneyId(res.journey.id);
      setSection('overview');
      showToast(
        res.journey.evaluation.status === 'SAFE'
          ? `Journey saved · Status: SAFE`
          : `Journey saved · ${res.journey.evaluation.status} alert dispatched`,
        res.journey.evaluation.status === 'SAFE' ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save journey.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateDelay = async (
    journeyId: string,
    payload: {
      firstTrainDelayMinutes: number;
      connectingTrainDelayMinutes?: number;
      fogSeverity?: FogSeverity;
    }
  ) => {
    setBusyAction('simulate');
    try {
      const res = await api.simulateDelay(journeyId, payload);
      await loadDashboard(true);
      showToast(
        res.notification
          ? `Status updated to ${res.journey.evaluation.status} · SNS alert sent`
          : `Recalculated · Status remains ${res.journey.evaluation.status}`,
        res.journey.evaluation.status === 'SAFE' ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Simulation failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRebook = async (journeyId: string, alternativeTrainId: string) => {
    setBusyAction(`rebook-${alternativeTrainId}`);
    try {
      const res = await api.rebookAlternative(journeyId, alternativeTrainId);
      await loadDashboard(true);
      showToast(
        `Switched to train ${res.journey.connectingTrain.trainNumber} · Projected ${res.journey.evaluation.status}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to switch train.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleMonitor = async (id: string, isMonitored: boolean) => {
    try {
      await api.toggleMonitor(id, isMonitored);
      await loadDashboard(true);
      showToast(isMonitored ? 'Added to scheduled monitoring' : 'Monitoring paused', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update monitoring.', 'error');
    }
  };

  const handleDeleteJourney = async (id: string) => {
    try {
      await api.deleteJourney(id);
      await loadDashboard(true);
      showToast('Journey removed from history', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete journey.', 'error');
    }
  };

  const handleAcknowledge = async (id: string) => {
    try {
      await api.acknowledgeNotification(id);
      await loadDashboard(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to acknowledge alert.', 'error');
    }
  };

  const handleSendTestAlert = async () => {
    setBusyAction('test-alert');
    try {
      await api.sendTestAlert(selectedJourneyId ?? undefined);
      await loadDashboard(true);
      showToast('Simulated SNS test alert dispatched', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send test alert.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunMonitor = async () => {
    setBusyAction('monitor');
    try {
      const res = await api.runMonitorCheck();
      setDashboard(res.dashboard);
      showToast(
        `Checked ${res.run.journeysEvaluated} journeys · ${res.alertsCreated} new alert${res.alertsCreated === 1 ? '' : 's'}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Monitor check failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateScheduler = async (patch: { enabled?: boolean; intervalSeconds?: number }) => {
    try {
      await api.updateMonitorConfig(patch);
      await loadDashboard(true);
      showToast('EventBridge simulator schedule updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update schedule.', 'error');
    }
  };

  const handleResetDemo = async () => {
    setBusyAction('reset');
    try {
      const res = await api.resetDemoData();
      setDashboard(res.dashboard);
      setSelectedJourneyId(res.dashboard.journeys[0]?.id ?? null);
      showToast('Demo journeys and alerts reset to defaults', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reset demo data.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#060D1A] text-[#F1F5F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col border-r border-slate-800/80 bg-[#081222]">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-800/80">
          <CloudFog className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Safar<span className="text-blue-400">Sync</span>
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badge =
              item.id === 'notifications' && dashboard?.summary.unreadAlerts
                ? dashboard.summary.unreadAlerts
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/15 text-blue-300 border border-blue-500/30'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </span>
                {badge !== null && (
                  <span className="font-mono text-[11px] tabular-nums text-amber-300">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-slate-800/80 space-y-1.5 text-xs">
          <p className="font-medium text-slate-300">Simulated Demo Mode</p>
          <p className="text-slate-500 leading-relaxed">
            No live railway feed connected. All train schedules, delays, and alerts use demo data.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#081222] border-r border-slate-800 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-base font-bold tracking-tight text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                <CloudFog className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
                <span>
                  Safar<span className="text-blue-400">Sync</span>
                </span>
              </span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-blue-600/15 text-blue-300 border border-blue-500/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800/80 bg-[#060D1A]/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                Smart Train Connection Assistant
              </span>
              <span className="hidden sm:inline text-slate-700" aria-hidden="true">/</span>
              <span className="font-medium text-white truncate whitespace-nowrap">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-amber-300/90 whitespace-nowrap shrink-0">
              Simulated Demo Data
            </span>
            <button
              type="button"
              onClick={() => handleNavigate('planner')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Journey
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {loading ? (
            <div className="space-y-6">
              <div className="h-44 rounded-xl bg-[#0B1628] border border-slate-800/80 animate-pulse" />
              <div className="h-24 rounded-xl bg-[#0B1628] border border-slate-800/80 animate-pulse" />
              <div className="h-96 rounded-xl bg-[#0B1628] border border-slate-800/80 animate-pulse" />
            </div>
          ) : error || !dashboard ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-8 text-center space-y-3">
              <p className="text-base font-semibold text-rose-300">
                Could not connect to the SafarSync backend
              </p>
              <p className="text-sm text-slate-300">{error || 'Please try again.'}</p>
              <button
                type="button"
                onClick={() => loadDashboard(false)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : section === 'overview' ? (
            <OverviewView
              dashboard={dashboard}
              selectedJourneyId={selectedJourneyId}
              onSelectJourney={setSelectedJourneyId}
              onNavigate={handleNavigate}
              onSimulateDelay={handleSimulateDelay}
              onRebook={handleRebook}
              onRunMonitor={handleRunMonitor}
              busyAction={busyAction}
            />
          ) : section === 'planner' ? (
            <JourneyPlannerView
              stations={dashboard.stations}
              timetable={dashboard.timetable}
              onCreateJourney={handleCreateJourney}
              saving={busyAction === 'create'}
            />
          ) : section === 'history' ? (
            <JourneyHistoryView
              journeys={dashboard.journeys}
              onInspectJourney={handleInspectJourney}
              onToggleMonitor={handleToggleMonitor}
              onDeleteJourney={handleDeleteJourney}
              onCreateClick={() => handleNavigate('planner')}
            />
          ) : section === 'notifications' ? (
            <NotificationsView
              notifications={dashboard.notifications}
              onAcknowledge={handleAcknowledge}
              onSendTestAlert={handleSendTestAlert}
              onInspectJourney={handleInspectJourney}
              busyAction={busyAction}
            />
          ) : (
            <CloudPipelineView
              mode={dashboard.mode}
              awsServices={dashboard.awsServices}
              scheduler={dashboard.scheduler}
              recentRuns={dashboard.recentMonitorRuns}
              onRunMonitor={handleRunMonitor}
              onUpdateScheduler={handleUpdateScheduler}
              onResetDemo={handleResetDemo}
              busyAction={busyAction}
            />
          )}
        </main>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-all ${
            toast.tone === 'error'
              ? 'border-rose-500/40 bg-[#1A0D14] text-rose-200'
              : toast.tone === 'success'
              ? 'border-emerald-500/40 bg-[#0A1E1B] text-emerald-200'
              : 'border-blue-500/40 bg-[#0B1C34] text-blue-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
