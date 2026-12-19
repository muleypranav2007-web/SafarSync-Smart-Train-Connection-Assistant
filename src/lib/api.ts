import type {
  DashboardPayload,
  FogSeverity,
  JourneyFormPayload,
  JourneyRecord,
  MonitorRunRecord,
  NotificationRecord,
  RiskEvaluation,
  SchedulerConfig,
} from './types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getDashboard(): Promise<DashboardPayload> {
    return requestJson<DashboardPayload>('/api/dashboard');
  },

  evaluateJourney(payload: JourneyFormPayload): Promise<{ evaluation: RiskEvaluation }> {
    return requestJson<{ evaluation: RiskEvaluation }>('/api/journeys/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createJourney(
    payload: JourneyFormPayload
  ): Promise<{ journey: JourneyRecord; notification: NotificationRecord | null }> {
    return requestJson('/api/journeys', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleMonitor(id: string, isMonitored: boolean): Promise<{ journey: JourneyRecord }> {
    return requestJson(`/api/journeys/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isMonitored }),
    });
  },

  simulateDelay(
    id: string,
    payload: {
      firstTrainDelayMinutes: number;
      connectingTrainDelayMinutes?: number;
      fogSeverity?: FogSeverity;
    }
  ): Promise<{
    journey: JourneyRecord;
    notification: NotificationRecord | null;
    previousStatus: string;
  }> {
    return requestJson(`/api/journeys/${encodeURIComponent(id)}/simulate-delay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  rebookAlternative(
    id: string,
    alternativeTrainId: string
  ): Promise<{ journey: JourneyRecord; notification: NotificationRecord }> {
    return requestJson(`/api/journeys/${encodeURIComponent(id)}/rebook`, {
      method: 'POST',
      body: JSON.stringify({ alternativeTrainId }),
    });
  },

  deleteJourney(id: string): Promise<{ deleted: boolean; id: string }> {
    return requestJson(`/api/journeys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  acknowledgeNotification(id: string): Promise<{ notification: NotificationRecord }> {
    return requestJson(`/api/notifications/${encodeURIComponent(id)}/acknowledge`, {
      method: 'POST',
    });
  },

  sendTestAlert(journeyId?: string): Promise<{ notification: NotificationRecord }> {
    return requestJson('/api/notifications/test', {
      method: 'POST',
      body: JSON.stringify({ journeyId }),
    });
  },

  runMonitorCheck(): Promise<{
    run: MonitorRunRecord;
    alertsCreated: number;
    scheduler: SchedulerConfig;
    dashboard: DashboardPayload;
  }> {
    return requestJson('/api/monitor/run', { method: 'POST' });
  },

  updateMonitorConfig(patch: {
    enabled?: boolean;
    intervalSeconds?: number;
  }): Promise<{ scheduler: SchedulerConfig }> {
    return requestJson('/api/monitor/config', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  resetDemoData(): Promise<{ reset: boolean; dashboard: DashboardPayload }> {
    return requestJson('/api/demo/reset', { method: 'POST' });
  },
};

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Not run yet';
  const diffSec = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatMinutesLabel(minutes: number): string {
  if (minutes < 0) {
    return `−${Math.abs(minutes)} min`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
