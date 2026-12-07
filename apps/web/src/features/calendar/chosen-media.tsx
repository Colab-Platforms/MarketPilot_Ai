'use client';

import { useTranslations } from 'next-intl';
import { POST_MEDIA_MAX, type PostMedia } from '@marketpilot/contracts';
import { Button } from '@marketpilot/ui';
import { useReadyToSchedule } from './calendar-api';
import { MediaThumb } from './post-display';
import { usePostText } from './post-text';

interface ChosenMediaProps {
  assetIds: string[];
  knownMedia: PostMedia[];
  onChange: () => void;
}

// Shown instead of the whole library when the post starts from something already picked.
export function ChosenMedia({ assetIds, knownMedia, onChange }: ChosenMediaProps) {
  const t = useTranslations('calendar.chosen');
  const text = usePostText();
  const ready = useReadyToSchedule();
  const pool = [...knownMedia, ...(ready.data?.assets ?? [])];
  const chosen = assetIds.map((id) => pool.find((media) => media.assetId === id));

  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-ink-secondary">{text.mediaSummary(chosen.map((media) => media?.kind), POST_MEDIA_MAX)}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t('files')}>
        {chosen.map((media, index) => (
          <li key={assetIds[index]} className="relative h-thumb w-thumb overflow-hidden rounded-md border border-line bg-muted">
            <MediaThumb media={media} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {chosen.every((media) => media?.kind === 'image') && chosen.length < POST_MEDIA_MAX ? (
          <Button variant="secondary" size="sm" onClick={onChange}>
            {t('addMore')}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onChange}>
          {t('change')}
        </Button>
      </div>
    </div>
  );
}
