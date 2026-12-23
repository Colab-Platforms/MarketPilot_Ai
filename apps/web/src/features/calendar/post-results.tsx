import { useTranslations } from 'next-intl';
import type { PostMetrics, PostTarget } from '@marketpilot/contracts';
import { usePostText } from './post-text';

const KEYS = ['reach', 'views', 'likes', 'comments', 'shares', 'saves'] as const;

function ago(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
}

// What each platform reported for a published post. A number Meta did not report is left out
// rather than shown as zero.
export function PostResults({ targets }: { targets: PostTarget[] }) {
  const t = useTranslations('calendar.post');
  const text = usePostText();
  const published = targets.filter((target) => target.status === 'published');
  if (published.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-label={t('results')}>
      <h4 className="text-label font-medium">{t('results')}</h4>
      {published.map((target) => (
        <div key={target.platform} className="flex flex-col gap-2 rounded-md border border-line p-3">
          <p className="text-label text-ink-secondary">{text.platform(target.platform)}</p>
          {target.metrics ? <Counts metrics={target.metrics} /> : <p className="text-label text-ink-secondary">{t('resultsPending')}</p>}
        </div>
      ))}
    </section>
  );
}

function Counts({ metrics }: { metrics: PostMetrics }) {
  const t = useTranslations('calendar.post');
  const shown = KEYS.filter((key) => metrics[key] !== null);
  return (
    <>
      <dl className="grid grid-cols-3 gap-3">
        {shown.map((key) => (
          <div key={key}>
            <dd className="text-title">{metrics[key]?.toLocaleString()}</dd>
            <dt className="text-label text-ink-secondary">{t(`metric.${key}`)}</dt>
          </div>
        ))}
      </dl>
      <p className="text-label text-ink-secondary">{t('updatedMinutesAgo', { minutes: ago(metrics.fetchedAt) })}</p>
    </>
  );
}
