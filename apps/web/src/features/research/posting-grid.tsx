'use client';

import { useTranslations } from 'next-intl';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const SLOTS = ['s6', 's9', 's12', 's15', 's18', 's21'] as const;

const tone = (count: number, busiest: number) => {
  if (count === 0) return 'border border-dashed border-line text-ink-tertiary';
  return count > busiest / 2 ? 'bg-accent-subtle font-bold text-accent' : 'bg-subtle text-ink';
};

export function PostingGrid({ grid }: { grid: number[][] }) {
  const t = useTranslations('research.times');
  const busiest = Math.max(0, ...grid.flat());
  if (busiest === 0) return <p className="text-body text-ink-secondary">{t('empty')}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-fixed text-center text-caption">
        <caption className="sr-only">{t('caption')}</caption>
        <thead>
          <tr className="text-ink-secondary">
            <td />
            {SLOTS.map((slot) => (
              <th key={slot} scope="col" className="font-normal">
                {t(slot)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day, row) => (
            <tr key={day}>
              <th scope="row" className="text-left font-normal text-ink-secondary">
                {t(day)}
              </th>
              {SLOTS.map((slot, column) => {
                const count = grid[row]?.[column] ?? 0;
                return (
                  <td key={slot} className="p-1">
                    <span className={`block rounded-md py-1 ${tone(count, busiest)}`}>{count}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
