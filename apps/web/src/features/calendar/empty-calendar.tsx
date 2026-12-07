import Link from 'next/link';
import { CalendarPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';

interface EmptyCalendarProps {
  canEdit: boolean;
  onSchedule: () => void;
}

export function EmptyCalendar({ canEdit, onSchedule }: EmptyCalendarProps) {
  const t = useTranslations('calendar.empty');
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-line bg-surface p-6 text-center">
      <CalendarPlus className="size-8 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
      <h2 className="font-display text-title font-bold">{t('title')}</h2>
      <p className="max-w-prose text-body text-ink-secondary">
        {t('body')}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {canEdit ? <Button onClick={onSchedule}>{t('schedule')}</Button> : null}
        <Button asChild variant="secondary">
          <Link href="/create">{t('create')}</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/create">{t('ideas')}</Link>
        </Button>
      </div>
    </div>
  );
}
