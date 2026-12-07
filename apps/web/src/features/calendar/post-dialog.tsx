'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Post } from '@marketpilot/contracts';
import { Alert, Button, Field, PanelDialog, Textarea } from '@marketpilot/ui';
import { usePostCommand, type PostCommand } from './calendar-api';
import { useDayFormat } from './dates';
import { MediaThumb, StatusBadge, isFrozen } from './post-display';
import { usePostText } from './post-text';

interface PostDialogProps {
  post: Post;
  canEdit: boolean;
  canApprove: boolean;
  onEdit: () => void;
  onClose: () => void;
}

export function PostDialog({ post, canEdit, canApprove, onEdit, onClose }: PostDialogProps) {
  const t = useTranslations('calendar.post');
  const text = usePostText();
  const { longDay, timeLabel } = useDayFormat();
  const command = usePostCommand();
  const [rejecting, setRejecting] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [note, setNote] = useState('');
  const open = !isFrozen(post);
  const run = (next: PostCommand) => command.mutate(next, { onSuccess: onClose });
  const awaiting = post.status === 'needs_approval' || post.status === 'rejected';

  const footer = open ? (
    <div className="flex flex-wrap justify-end gap-2">
      {canEdit ? (
        <Button variant="ghost" onClick={() => (confirmingRemove ? run({ type: 'remove', post }) : setConfirmingRemove(true))}>
          {confirmingRemove ? t('confirmDelete') : t('delete')}
        </Button>
      ) : null}
      {canEdit && post.day ? (
        <Button variant="ghost" onClick={() => run({ type: 'unschedule', post })}>
          {t('unschedule')}
        </Button>
      ) : null}
      {canEdit ? (
        <Button variant="secondary" onClick={onEdit}>
          {post.status === 'ready' || post.status === 'missed' ? t('schedule') : t('edit')}
        </Button>
      ) : null}
      {canApprove && post.status === 'needs_approval' ? (
        <Button variant="secondary" onClick={() => (rejecting ? run({ type: 'reject', post, note }) : setRejecting(true))}>
          {rejecting ? t('sendBack') : t('reject')}
        </Button>
      ) : null}
      {canApprove && awaiting ? (
        <Button loading={command.isPending} onClick={() => run({ type: 'approve', post })}>
          {t('approve')}
        </Button>
      ) : null}
    </div>
  ) : undefined;

  return (
    <PanelDialog
      title={text.name(post)}
      description={post.day && post.time ? t('dayAtTime', { day: longDay(post.day), time: timeLabel(post.time) }) : t('notOnCalendar')}
      onClose={onClose}
      footer={footer}
    >
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={post.status} />
          <span className="text-caption text-ink-secondary">{text.platforms(post)}</span>
        </div>
        {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}
        {post.status === 'needs_approval' ? <Alert tone="warning">{t('needsApproval')}</Alert> : null}
        {post.status === 'rejected' && post.rejectionNote ? (
          <Alert tone="danger" title={t('notApproved')}>
            {post.rejectionNote}
          </Alert>
        ) : null}
        {post.status === 'missed' ? <Alert tone="danger">{t('missed')}</Alert> : null}
        {post.targets.map((target) =>
          target.errorMessage ? (
            <Alert key={target.platform} tone="danger" title={t('didNotPost', { platform: text.platform(target.platform) })}>
              {target.errorMessage}
            </Alert>
          ) : null,
        )}
        {rejecting ? (
          <Field label={t('whatChange')} optional>
            <Textarea autoFocus rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        ) : null}

        <ul className="grid grid-cols-3 gap-2" aria-label={t('files')}>
          {post.media.map((media) => (
            <li key={media.assetId} className="relative aspect-portrait overflow-hidden rounded-md bg-muted">
              <MediaThumb media={media} />
            </li>
          ))}
        </ul>
        <p className="whitespace-pre-wrap break-words text-body">{post.caption || t('noCaption')}</p>
        {post.hashtags.length ? <p className="break-words text-body text-accent">{post.hashtags.map((tag) => `#${tag}`).join(' ')}</p> : null}
        {post.linkUrl ? <p className="break-all text-caption text-ink-secondary">{t('link', { url: post.linkUrl })}</p> : null}
        {post.firstComment ? <p className="break-words text-caption text-ink-secondary">{t('firstComment', { text: post.firstComment })}</p> : null}
        {post.targets.map((target) =>
          target.permalink ? (
            <a key={target.platform} href={target.permalink} target="_blank" rel="noreferrer" className="text-body text-accent underline underline-offset-2">
              {t('viewOn', { platform: text.platform(target.platform) })}
            </a>
          ) : null,
        )}
      </div>
    </PanelDialog>
  );
}
