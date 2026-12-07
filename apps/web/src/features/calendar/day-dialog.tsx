'use client';

import { useTranslations } from 'next-intl';
import type { Occasion, Post } from '@marketpilot/contracts';
import { Alert, Button, PanelDialog } from '@marketpilot/ui';
import { useDayFormat } from './dates';
import { PostRow } from './post-display';

interface DayDialogProps {
  day: string;
  posts: Post[];
  occasions: Occasion[];
  canAdd: boolean;
  past: boolean;
  onAdd: () => void;
  onOpenPost: (post: Post) => void;
  onClose: () => void;
}

export function DayDialog({ day, posts, occasions, canAdd, past, onAdd, onOpenPost, onClose }: DayDialogProps) {
  const t = useTranslations('calendar');
  const { longDay } = useDayFormat();
  return (
    <PanelDialog
      title={longDay(day)}
      description={t('count.posts', { count: posts.length })}
      onClose={onClose}
      footer={canAdd && !past ? <Button onClick={onAdd}>{t('day.schedule')}</Button> : undefined}
    >
      <div className="flex flex-col gap-3 p-4 md:p-6">
        {occasions.map((occasion) => (
          <Alert key={occasion.id} tone="info" title={occasion.name}>
            {occasion.note}
          </Alert>
        ))}
        {posts.length === 0 ? (
          <p className="text-body text-ink-secondary">{past ? t('day.nothingPast') : t('day.nothingYet')}</p>
        ) : (
          posts.map((post) => <PostRow key={post.id} post={post} onOpen={onOpenPost} />)
        )}
      </div>
    </PanelDialog>
  );
}
