import { Bell, Check, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRelativeTime } from '../lib/api';
import type { NotificationRecord } from '../lib/types';
import { StatusText } from './StatusIndicator';

interface NotificationsViewProps {
  notifications: NotificationRecord[];
  onAcknowledge: (id: string) => Promise<void>;
  onSendTestAlert: () => Promise<void>;
  onInspectJourney: (journeyId: string) => void;
  busyAction: string | null;
}

type AlertFilter = 'ALL' | 'UNREAD' | 'CRITICAL' | 'WARNING';

export function NotificationsView({
  notifications,
  onAcknowledge,
  onSendTestAlert,
  onInspectJourney,
  busyAction,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<AlertFilter>('ALL');

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'UNREAD') return n.deliveryState === 'DELIVERED';
      if (filter === 'CRITICAL') return n.severity === 'CRITICAL';
      if (filter === 'WARNING') return n.severity === 'WARNING';
      return true;
    });
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => n.deliveryState === 'DELIVERED').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Notification History</h1>
          <p className="mt-1 text-xs text-slate-400">
            Simulated Amazon SNS delivery log · {unreadCount} unacknowledged alert
            {unreadCount === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          disabled={busyAction === 'test-alert'}
          onClick={onSendTestAlert}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          {busyAction === 'test-alert' ? 'Sending...' : 'Send Test Alert'}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800/80 bg-[#0B1628] p-1 overflow-x-auto">
        {(
          [
            ['ALL', 'All Alerts'],
            ['UNREAD', 'Unacknowledged'],
            ['CRITICAL', 'Missed / Critical'],
            ['WARNING', 'At Risk / Warning'],
          ] as [AlertFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === key ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Alerts List */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] divide-y divide-slate-800/70">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="mx-auto w-7 h-7 text-slate-500" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-200">No notifications match this filter</p>
            <p className="text-xs text-slate-400">
              Send a test alert or adjust a journey delay to generate a smart notification.
            </p>
          </div>
        ) : (
          filtered.map((note) => {
            const isAck = note.deliveryState === 'ACKNOWLEDGED';
            return (
              <article
                key={note.id}
                className={`p-5 transition-colors ${isAck ? 'opacity-75' : 'bg-blue-500/[0.02]'}`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <StatusText status={note.status} size="sm" />
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="font-mono text-slate-300">{note.trainPair}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{note.channel}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-500 tabular-nums">
                        {formatRelativeTime(note.createdAt)}
                      </span>
                    </div>

                    <h2 className="text-sm font-semibold text-white">{note.headline}</h2>
                    <p className="text-sm text-slate-300 leading-relaxed">{note.message}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-slate-400">
                      <span>Recipient: {note.recipientLabel}</span>
                      {note.suggestedTrain && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-blue-300">Backup: {note.suggestedTrain}</span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>{note.provider === 'aws-sns' ? 'Amazon SNS' : 'Simulated SNS'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectJourney(note.journeyId)}
                      className="rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-blue-500/60 hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      View Journey
                    </button>
                    {isAck ? (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 px-2 whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Acknowledged
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAcknowledge(note.id)}
                        className="rounded-md border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20 hover:text-white cursor-pointer whitespace-nowrap"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
