import { useId } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge, cn } from '@marketpilot/ui';

interface DashboardCardProps {
  title: string;
  description?: string;
  sample?: boolean;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

// One tile of the Home bento grid.
export function DashboardCard({ title, description, sample, action, className, children }: DashboardCardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-5 md:p-6', className)}
    >
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 id={titleId} className="flex flex-wrap items-center gap-2 text-heading">
            {title}
            {sample ? <SampleBadge /> : null}
          </h3>
          {description ? <p className="text-body text-ink-tertiary">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SampleBadge({ onDark = false }: { onDark?: boolean }) {
  const t = useTranslations('dashboard.sample');
  return (
    <Badge
      title={t('badgeTitle')}
      className={cn('font-semibold', onDark && 'bg-glass text-spot-ink')}
    >
      {t('badge')}
    </Badge>
  );
}

export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-my-3 inline-flex min-h-touch shrink-0 items-center gap-1 whitespace-nowrap rounded-sm text-body font-semibold text-accent hover:text-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      {children}
      <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}
