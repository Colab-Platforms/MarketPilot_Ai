'use client';

import type { Occasion, Post } from '@marketpilot/contracts';
import { Alert, Button, PanelDialog } from '@marketpilot/ui';
import { longDay } from './dates';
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
  return (
    <PanelDialog
      title={longDay(day)}
      description={posts.length === 1 ? '1 post' : `${posts.length} posts`}
      onClose={onClose}
      footer={canAdd && !past ? <Button onClick={onAdd}>Schedule for this day</Button> : undefined}
    >
      <div className="flex flex-col gap-3 p-4 md:p-6">
        {occasions.map((occasion) => (
          <Alert key={occasion.id} tone="info" title={occasion.name}>
            {occasion.note}
          </Alert>
        ))}
        {posts.length === 0 ? (
          <p className="text-body text-ink-secondary">{past ? 'Nothing was planned on this day.' : 'Nothing planned yet.'}</p>
        ) : (
          posts.map((post) => <PostRow key={post.id} post={post} onOpen={onOpenPost} />)
        )}
      </div>
    </PanelDialog>
  );
}
