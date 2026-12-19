import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { ConnectionStatus } from '../lib/types';

export function getStatusMeta(status: ConnectionStatus) {
  if (status === 'SAFE') {
    return {
      label: 'SAFE',
      textClass: 'text-emerald-400',
      surfaceClass: 'bg-emerald-500/10',
      borderClass: 'border-emerald-500/30',
      barClass: 'bg-emerald-500',
      Icon: CheckCircle2,
    };
  }
  if (status === 'AT RISK') {
    return {
      label: 'AT RISK',
      textClass: 'text-amber-400',
      surfaceClass: 'bg-amber-500/10',
      borderClass: 'border-amber-500/30',
      barClass: 'bg-amber-500',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'MISSED',
    textClass: 'text-rose-400',
    surfaceClass: 'bg-rose-500/10',
    borderClass: 'border-rose-500/30',
    barClass: 'bg-rose-500',
    Icon: XCircle,
  };
}

export function StatusText({
  status,
  size = 'sm',
}: {
  status: ConnectionStatus;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = getStatusMeta(status);
  const Icon = meta.Icon;
  const textSize =
    size === 'lg' ? 'text-base font-semibold tracking-wide' : size === 'md' ? 'text-sm font-semibold' : 'text-xs font-semibold tracking-wide';
  const iconSize = size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${meta.textClass} ${textSize}`}>
      <Icon className={iconSize} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
