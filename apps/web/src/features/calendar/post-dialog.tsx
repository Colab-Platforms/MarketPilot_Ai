'use client';

import { useState } from 'react';
import type { Post } from '@marketpilot/contracts';
import { Alert, Button, Field, PanelDialog, Textarea } from '@marketpilot/ui';
import { usePostCommand, type PostCommand } from './calendar-api';
import { longDay, timeLabel } from './dates';
import { MediaThumb, PLATFORM_LABEL, StatusBadge, isFrozen, postName } from './post-display';

interface PostDialogProps {
  post: Post;
  canEdit: boolean;
  canApprove: boolean;
  onEdit: () => void;
  onClose: () => void;
}

export function PostDialog({ post, canEdit, canApprove, onEdit, onClose }: PostDialogProps) {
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
          {confirmingRemove ? 'Yes, delete this post' : 'Delete'}
        </Button>
      ) : null}
      {canEdit && post.day ? (
        <Button variant="ghost" onClick={() => run({ type: 'unschedule', post })}>
          Unschedule
        </Button>
      ) : null}
      {canEdit ? (
        <Button variant="secondary" onClick={onEdit}>
          {post.status === 'ready' || post.status === 'missed' ? 'Schedule' : 'Edit'}
        </Button>
      ) : null}
      {canApprove && post.status === 'needs_approval' ? (
        <Button variant="secondary" onClick={() => (rejecting ? run({ type: 'reject', post, note }) : setRejecting(true))}>
          {rejecting ? 'Send back' : 'Reject'}
        </Button>
      ) : null}
      {canApprove && awaiting ? (
        <Button loading={command.isPending} onClick={() => run({ type: 'approve', post })}>
          Approve
        </Button>
      ) : null}
    </div>
  ) : undefined;

  return (
    <PanelDialog
      title={postName(post)}
      description={post.day && post.time ? `${longDay(post.day)} at ${timeLabel(post.time)}` : 'Not on the calendar yet'}
      onClose={onClose}
      footer={footer}
    >
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={post.status} />
          <span className="text-caption text-ink-secondary">{post.targets.map((t) => PLATFORM_LABEL[t.platform]).join(' + ')}</span>
        </div>
        {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}
        {post.status === 'needs_approval' ? <Alert tone="warning">It cannot go out until it is approved.</Alert> : null}
        {post.status === 'rejected' && post.rejectionNote ? (
          <Alert tone="danger" title="Not approved">
            {post.rejectionNote}
          </Alert>
        ) : null}
        {post.status === 'missed' ? <Alert tone="danger">Its time has passed. Pick a new time.</Alert> : null}
        {post.targets.map((t) =>
          t.errorMessage ? (
            <Alert key={t.platform} tone="danger" title={`${PLATFORM_LABEL[t.platform]} did not post`}>
              {t.errorMessage}
            </Alert>
          ) : null,
        )}
        {rejecting ? (
          <Field label="What should change?" optional>
            <Textarea autoFocus rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        ) : null}

        <ul className="grid grid-cols-3 gap-2" aria-label="Files in this post">
          {post.media.map((media) => (
            <li key={media.assetId} className="relative aspect-portrait overflow-hidden rounded-md bg-muted">
              <MediaThumb media={media} />
            </li>
          ))}
        </ul>
        <p className="whitespace-pre-wrap break-words text-body">{post.caption || 'No caption yet.'}</p>
        {post.hashtags.length ? <p className="break-words text-body text-accent">{post.hashtags.map((tag) => `#${tag}`).join(' ')}</p> : null}
        {post.linkUrl ? <p className="break-all text-caption text-ink-secondary">Link: {post.linkUrl}</p> : null}
        {post.firstComment ? <p className="break-words text-caption text-ink-secondary">First comment: {post.firstComment}</p> : null}
        {post.targets.map((t) =>
          t.permalink ? (
            <a key={t.platform} href={t.permalink} target="_blank" rel="noreferrer" className="text-body text-accent underline underline-offset-2">
              View on {PLATFORM_LABEL[t.platform]}
            </a>
          ) : null,
        )}
      </div>
    </PanelDialog>
  );
}
