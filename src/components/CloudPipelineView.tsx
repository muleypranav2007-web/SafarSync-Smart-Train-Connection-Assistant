import { ArrowRight, BellRing, Clock, Cpu, Database, Play, RotateCcw } from 'lucide-react';
import { formatRelativeTime } from '../lib/api';
import type { AwsServiceStatus, MonitorRunRecord, SchedulerConfig } from '../lib/types';

interface CloudPipelineViewProps {
  mode: 'demo' | 'aws';
  awsServices: AwsServiceStatus[];
  scheduler: SchedulerConfig;
  recentRuns: MonitorRunRecord[];
  onRunMonitor: () => Promise<void>;
  onUpdateScheduler: (patch: { enabled?: boolean; intervalSeconds?: number }) => Promise<void>;
  onResetDemo: () => Promise<void>;
  busyAction: string | null;
}

const SERVICE_ICONS = {
  EventBridge: Clock,
  Lambda: Cpu,
  DynamoDB: Database,
  SNS: BellRing,
};

export function CloudPipelineView({
  mode,
  awsServices,
  scheduler,
  recentRuns,
  onRunMonitor,
  onUpdateScheduler,
  onResetDemo,
  busyAction,
}: CloudPipelineViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">AWS-Ready Cloud Pipeline</h1>
          <p className="mt-1 text-xs text-slate-400">
            Running in {mode === 'aws' ? 'AWS Connected Mode' : 'Local Demo Mode'} with swappable service adapters
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busyAction === 'reset'}
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1628] px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Demo Data
          </button>
          <button
            type="button"
            disabled={busyAction === 'monitor'}
            onClick={onRunMonitor}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {busyAction === 'monitor' ? 'Running Sweep...' : 'Run Monitor Check'}
          </button>
        </div>
      </div>

      {/* 4-Stage Architecture Flow */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {awsServices.map((svc, idx) => {
          const Icon = SERVICE_ICONS[svc.service];
          return (
            <div
              key={svc.service}
              className="relative rounded-xl border border-slate-800/80 bg-[#0B1628] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">0{idx + 1}</span>
                </div>

                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Amazon {svc.service}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">{svc.role}</p>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{svc.details}</p>
              </div>

              <div className="border-t border-slate-800/80 pt-3 space-y-1">
                <div className="text-[11px] text-slate-500">
                  Adapter: <span className="text-blue-300">{svc.providerLabel}</span>
                </div>
                <div className="font-mono text-[11px] text-slate-400 truncate" title={svc.resourceName}>
                  {svc.resourceName}
                </div>
              </div>

              {idx < 3 && (
                <ArrowRight
                  className="hidden xl:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-5 h-5 text-blue-400/70 bg-[#060D1A] rounded-full p-0.5"
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </section>

      {/* Scheduler Control + Recent Monitor Runs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-5">
          <div className="border-b border-slate-800/80 pb-3.5">
            <h2 className="text-sm font-semibold text-white">EventBridge Schedule Control</h2>
            <p className="mt-1 text-xs text-slate-400">
              Toggle automated background risk sweeps during your live demo
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-200">Automated Monitoring Rule</p>
                <p className="text-xs text-slate-400 font-mono">{scheduler.ruleName}</p>
              </div>
              <button
                type="button"
                onClick={() => onUpdateScheduler({ enabled: !scheduler.enabled })}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  scheduler.enabled
                    ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30'
                    : 'bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {scheduler.enabled ? 'Schedule Enabled' : 'Enable Schedule'}
              </button>
            </div>

            <div>
              <label htmlFor="schedule-interval" className="block text-xs text-slate-300 font-medium mb-1.5">
                Sweep Interval (Demo Simulator)
              </label>
              <select
                id="schedule-interval"
                value={scheduler.intervalSeconds}
                onChange={(e) => onUpdateScheduler({ intervalSeconds: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-[#060D1A] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value={15}>Every 15 seconds (fast demo)</option>
                <option value={30}>Every 30 seconds (default demo)</option>
                <option value={60}>Every 1 minute</option>
                <option value={300}>Every 5 minutes (production rate)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-4 text-xs">
              <div>
                <span className="text-slate-400">Expression</span>
                <p className="mt-1 font-mono text-slate-200">{scheduler.scheduleExpression}</p>
              </div>
              <div>
                <span className="text-slate-400">Total Sweeps</span>
                <p className="mt-1 font-mono text-slate-200 tabular-nums">{scheduler.totalRuns}</p>
              </div>
              <div>
                <span className="text-slate-400">Last Execution</span>
                <p className="mt-1 text-slate-200 tabular-nums">
                  {formatRelativeTime(scheduler.lastRunAt)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Next Scheduled</span>
                <p className="mt-1 text-slate-200 tabular-nums">
                  {scheduler.enabled && scheduler.nextRunAt
                    ? new Date(scheduler.nextRunAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })
                    : 'Paused'}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="xl:col-span-7 rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-4">
          <div className="border-b border-slate-800/80 pb-3.5">
            <h2 className="text-sm font-semibold text-white">Recent Monitor Executions</h2>
            <p className="mt-1 text-xs text-slate-400">
              Each run evaluates active journeys through the Lambda risk handler
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="py-2.5 pr-4">Trigger</th>
                  <th className="py-2.5 px-3 text-right">Checked</th>
                  <th className="py-2.5 px-3 text-right">Changes</th>
                  <th className="py-2.5 px-3 text-right">Alerts</th>
                  <th className="py-2.5 pl-3 text-right">Ran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {recentRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-4 font-medium text-slate-200 whitespace-nowrap">
                      {run.trigger === 'SCHEDULED_EVENTBRIDGE'
                        ? 'EventBridge Schedule'
                        : 'Manual Monitor Check'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                      {run.journeysEvaluated}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                      {run.statusChanges}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-300">
                      {run.alertsDispatched}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-400 tabular-nums whitespace-nowrap">
                      {formatRelativeTime(run.executedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Future AWS Configuration Reference */}
      <section className="rounded-xl border border-slate-800/80 bg-[#0B1628] p-6 space-y-3">
        <h2 className="text-sm font-semibold text-white">Environment Variables for AWS Deployment</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          No AWS credentials are required to run this demo. When deploying to AWS, configure these server-side environment variables and attach an IAM role with scoped DynamoDB, Lambda, EventBridge, and SNS permissions.
        </p>
        <pre className="rounded-lg border border-slate-800 bg-[#060D1A] p-4 font-mono text-xs text-blue-200 overflow-x-auto leading-relaxed">
{`DATA_MODE=aws
AWS_REGION=ap-south-1
DYNAMODB_JOURNEYS_TABLE=safarsync-journeys
DYNAMODB_NOTIFICATIONS_TABLE=safarsync-notifications
LAMBDA_FUNCTION_NAME=safarsync-risk-evaluator
EVENTBRIDGE_RULE_NAME=safarsync-connection-monitor
SNS_TOPIC_ARN=arn:aws:sns:ap-south-1:<account-id>:safarsync-alerts`}
        </pre>
      </section>
    </div>
  );
}
