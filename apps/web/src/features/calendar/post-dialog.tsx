'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Facebook,
  Film,
  Image as ImageIcon,
  Images,
  Instagram,
  type LucideIcon,
} from 'lucide-react';
import type { Post, PostFormat, PostPlatform } from '@marketpilot/contracts';
import { Alert, Button, Field, PanelDialog, Textarea, cn } from '@marketpilot/ui';
import { usePostCommand, type PostCommand } from './calendar-api';
import { CaptionRewrite } from './caption-rewrite';
import { useDayFormat } from './dates';
import { MediaThumb, StatusBadge, isFrozen } from './post-display';
import { PostResults } from './post-results';
import { usePostText } from './post-text';

interface PostDialogProps {
  post: Post;
  canEdit: boolean;
  canApprove: boolean;
  position: { index: number; total: number };
  onStep: (delta: -1 | 1) => void;
  onEdit: () => void;
  onClose: () => void;
}

const PLATFORM_ICON: Record<PostPlatform, LucideIcon> = {
  instagram: Instagram,
  facebook: Facebook,
};
const FORMAT_ICON: Record<PostFormat, LucideIcon> = {
  image: ImageIcon,
  carousel: Images,
  reel: Film,
};

function Chip({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1 text-label text-ink-secondary">
      <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
      {children}
    </span>
  );
}

function Pager({ position, onStep }: Pick<PostDialogProps, 'position' | 'onStep'>) {
  const t = useTranslations('calendar.post');
  if (position.index < 0 || position.total < 2) return null;
  const arrow =
    'inline-flex size-control-sm items-center justify-center rounded-full text-ink-secondary hover:bg-subtle disabled:text-ink-tertiary disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';
  return (
    <div className="flex items-center gap-1 rounded-full border border-line px-1">
      <button
        type="button"
        aria-label={t('previousPost')}
        disabled={position.index === 0}
        onClick={() => onStep(-1)}
        className={arrow}
      >
        <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
      <span className="px-1 text-label tabular-nums" aria-live="polite">
        {position.index + 1} / {position.total}
      </span>
      <button
        type="button"
        aria-label={t('nextPost')}
        disabled={position.index === position.total - 1}
        onClick={() => onStep(1)}
        className={arrow}
      >
        <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}

export function PostDialog({
  post,
  canEdit,
  canApprove,
  position,
  onStep,
  onEdit,
  onClose,
}: PostDialogProps) {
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
        <Button
          variant="ghost"
          onClick={() =>
            confirmingRemove ? run({ type: 'remove', post }) : setConfirmingRemove(true)
          }
        >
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
        <Button
          variant="secondary"
          onClick={() => (rejecting ? run({ type: 'reject', post, note }) : setRejecting(true))}
        >
          {rejecting ? t('sendBack') : t('reject')}
        </Button>
      ) : null}
      {canApprove && awaiting ? (
        <Button loading={command.isPending} onClick={() => run({ type: 'approve', post })}>
          {t('approve')}
        </Button>
      ) : null}
    </div>
  ) : post.targets.some((target) => target.permalink) ? (
    <div className="flex flex-wrap justify-end gap-2">
      {post.targets.map((target) =>
        target.permalink ? (
          <Button key={target.platform} variant="secondary" asChild>
            <a href={target.permalink} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {t('viewOn', { platform: text.platform(target.platform) })}
            </a>
          </Button>
        ) : null,
      )}
    </div>
  ) : undefined;

  const when =
    post.day && post.time
      ? t('dayAtTime', { day: longDay(post.day), time: timeLabel(post.time) })
      : t('notOnCalendar');

  return (
    <PanelDialog
      title={text.name(post)}
      description={when}
      leading={<StatusBadge status={post.status} />}
      actions={<Pager position={position} onStep={onStep} />}
      showTitle={false}
      wide
      onClose={onClose}
      footer={footer}
    >
      <div className="grid gap-6 p-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:p-6">
        <ul
          aria-label={t('files')}
          className={cn(
            'grid content-start gap-2 rounded-lg bg-subtle p-4 md:self-start',
            post.media.length > 1 ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          {post.media.map((media) => (
            <li
              key={media.assetId}
              className="relative aspect-portrait overflow-hidden rounded-md bg-muted shadow-1"
            >
              <MediaThumb media={media} />
            </li>
          ))}
        </ul>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-2">
            <h3 className="break-words text-title">{text.name(post)}</h3>
            <p className="flex items-center gap-2 text-label text-ink-secondary">
              <Clock className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {when}
            </p>
            <div className="flex flex-wrap gap-2">
              {post.targets.map((target) => (
                <Chip key={target.platform} icon={PLATFORM_ICON[target.platform]}>
                  {text.platform(target.platform)}
                </Chip>
              ))}
              <Chip icon={FORMAT_ICON[post.format]}>{text.format(post.format)}</Chip>
            </div>
          </div>
          {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}
          {post.status === 'needs_approval' ? (
            <Alert tone="warning">{t('needsApproval')}</Alert>
          ) : null}
          {post.status === 'rejected' && post.rejectionNote ? (
            <Alert tone="danger" title={t('notApproved')}>
              {post.rejectionNote}
            </Alert>
          ) : null}
          {post.status === 'missed' ? <Alert tone="danger">{t('missed')}</Alert> : null}
          {post.targets.map((target) =>
            target.errorMessage ? (
              <Alert
                key={target.platform}
                tone="danger"
                title={t('didNotPost', { platform: text.platform(target.platform) })}
              >
                {target.errorMessage}
              </Alert>
            ) : null,
          )}
          <PostResults targets={post.targets} />
          {rejecting ? (
            <Field label={t('whatChange')} optional>
              <Textarea
                autoFocus
                rows={3}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>
          ) : null}

          <div className="flex flex-col gap-2">
            <p className="text-caption font-semibold uppercase tracking-wide text-ink-tertiary">
              {t('caption')}
            </p>
            <p className="whitespace-pre-wrap break-words rounded-md bg-subtle p-4 text-body">
              {post.caption || t('noCaption')}
            </p>
            {canEdit && post.fromPlanner ? <CaptionRewrite post={post} /> : null}
          </div>
          {post.hashtags.length ? (
            <p className="break-words text-body text-accent">
              {post.hashtags.map((tag) => `#${tag}`).join(' ')}
            </p>
          ) : null}
          {post.linkUrl ? (
            <p className="break-all text-caption text-ink-secondary">
              {t('link', { url: post.linkUrl })}
            </p>
          ) : null}
          {post.firstComment ? (
            <p className="break-words text-caption text-ink-secondary">
              {t('firstComment', { text: post.firstComment })}
            </p>
          ) : null}
        </div>
      </div>
    </PanelDialog>
  );
}
