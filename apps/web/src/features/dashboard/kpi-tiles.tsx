import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, Heart, Minus, UserPlus, type LucideIcon } from 'lucide-react';
import { Sparkline, cn } from '@marketpilot/ui';
import type { Kpi } from './dashboard-types';
import { formatNumber, formatPercent } from './format';

const FLAT = 0.005;
const ICONS: Record<Kpi['id'], LucideIcon> = {
  reach: BarChart3,
  interactions: Heart,
  followers: UserPlus,
  posts: CalendarDays,
};

function Delta({ value }: { value: number }) {
  const direction = value > FLAT ? 'up' : value < -FLAT ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  const words = direction === 'flat' ? 'No change' : `${direction === 'up' ? 'Up' : 'Down'} ${formatPercent(Math.abs(value))}`;
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-caption font-semibold tabular-nums',
        direction === 'up' && 'bg-success-subtle text-success',
        direction === 'down' && 'bg-danger-subtle text-danger',
        direction === 'flat' && 'bg-subtle text-ink-secondary',
      )}
    >
      <Icon className="size-3" strokeWidth={2.6} aria-hidden="true" />
      <span className="sr-only">{words} versus the previous period</span>
      <span aria-hidden="true">{direction === 'flat' ? '0%' : formatPercent(Math.abs(value))}</span>
    </span>
  );
}

export function KpiTiles({ kpis }: { kpis: Kpi[] }) {
  return (
    <ul className="col-span-12 grid list-none grid-cols-2 gap-3 p-0 md:gap-4 xl:grid-cols-4" aria-label="Key numbers">
      {kpis.map((kpi) => {
        const Icon = ICONS[kpi.id];
        return (
          <li
            key={kpi.id}
            title={kpi.hint}
            className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-surface p-4 md:p-6"
          >
            <span className="flex items-center gap-3">
              <span aria-hidden="true" className="hidden size-8 shrink-0 items-center justify-center rounded-md bg-subtle text-ink-secondary md:flex">
                <Icon className="size-4" strokeWidth={2} />
              </span>
              <h3 className="text-body font-semibold text-ink-secondary">{kpi.label}</h3>
            </span>
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-metric font-bold tabular-nums md:text-display">{formatNumber(kpi.value)}</span>
              <Delta value={kpi.delta} />
            </span>
            <Sparkline values={kpi.trend} className="mt-auto" />
          </li>
        );
      })}
    </ul>
  );
}
