import { Check, PencilLine, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Post } from '@marketpilot/contracts';
import { Alert, Badge, Button, Skeleton, cn } from '@marketpilot/ui';
import { usePostText } from '@/features/calendar/post-text';
import { ChannelIcon } from './channel-mark';
import { DraftPreview } from './draft-preview';
import { useFormatWhen } from './format-when';
import type { Draft } from './use-home-posts';

interface ApprovalsCardProps {
  drafts: Draft[];
  isPending: boolean;
  isError: boolean;
  canEdit: boolean;
  canApprove: boolean;
  // The post whose approval or rejection is being saved.
  busyId: string | null;
  error: string | null;
  onApprove: (post: Post) => void;
  onReject: (post: Post) => void;
  onEdit: (post: Post) => void;
  className?: string;
}

export function ApprovalsCard(props: ApprovalsCardProps) {
  const { drafts, isPending, isError, canEdit, canApprove, busyId, error, onApprove, onReject, onEdit, className } = props;
  const t = useTranslations('dashboard.approvals');
  const text = usePostText();
  const formatWhen = useFormatWhen();
  const [featured, ...rest] = drafts;

  return (
    <section
      id="approve"
      aria-labelledby="approve-title"
      aria-busy={isPending}
      className={cn('flex min-w-0 scroll-mt-24 flex-col gap-5 rounded-xl border border-line bg-surface p-5 md:p-6', className)}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="approve-title" className="flex flex-wrap items-center gap-2 font-display text-title font-bold">
          {t('title')}
          {drafts.length > 0 ? (
            <Badge tone="warning" className="font-sans font-semibold">
              {t('waiting', { count: drafts.length })}
            </Badge>
          ) : null}
        </h2>
        <p className="text-body text-ink-tertiary">{t('subtitle')}</p>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {isError ? <Alert tone="danger">{t('loadError')}</Alert> : null}
      {isPending ? <Skeleton className="h-24 w-full" /> : null}

      {featured ? (
        <article aria-label={t('next', { title: text.name(featured.post) })} className="flex flex-col gap-5 md:flex-row">
          <DraftPreview
            media={featured.post.media[0]}
            alt={t('previewAlt', { title: text.name(featured.post) })}
            className="aspect-portrait w-aside shrink-0 self-center md:self-start"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <span className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink-tertiary">
              {featured.post.targets.map((target) => (
                <ChannelIcon key={target.platform} channel={target.platform} className="size-4" />
              ))}
              {text.platforms(featured.post)} · {formatWhen(featured.at)}
            </span>
            <span className="text-title font-semibold">{text.name(featured.post)}</span>
            <span className="flex flex-col gap-1 rounded-lg bg-subtle px-4 py-3">
              <span className="text-caption font-semibold text-ink-tertiary">{t('caption')}</span>
              <span className="line-clamp-4 whitespace-pre-line text-body text-ink">{featured.post.caption}</span>
              <span className="text-caption text-ink-secondary">
                {featured.post.hashtags.map((tag) => `#${tag}`).join(' ')}
              </span>
            </span>
            <span className="mt-auto flex flex-wrap items-center gap-2 pt-1">
              {canApprove ? (
                <Button className="min-h-touch flex-1 md:flex-none" loading={busyId === featured.post.id} onClick={() => onApprove(featured.post)}>
                  <Check className="size-4" strokeWidth={2.4} aria-hidden="true" />
                  {t('approve')}
                </Button>
              ) : null}
              {canEdit ? (
                <Button variant="secondary" className="min-h-touch flex-1 md:flex-none" onClick={() => onEdit(featured.post)}>
                  <PencilLine className="size-4" strokeWidth={2} aria-hidden="true" />
                  {t('edit')}
                </Button>
              ) : null}
              {canApprove ? (
                <Button variant="ghost" className="min-h-touch" disabled={busyId !== null} onClick={() => onReject(featured.post)}>
                  <X className="size-4" strokeWidth={2} aria-hidden="true" />
                  {t('reject')}
                </Button>
              ) : null}
            </span>
          </div>
        </article>
      ) : null}

      {!featured && !isPending && !isError ? (
        <div role="status" className="flex items-center gap-4 rounded-lg bg-success-subtle p-6 text-success">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success text-surface">
            <Check className="size-6" strokeWidth={2.6} aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-heading">{t('caughtUp')}</span>
            <span className="text-body">{t('caughtUpHint')}</span>
          </span>
        </div>
      ) : null}

      {rest.length > 0 ? (
        <div className="mt-auto flex flex-col">
          <span className="pb-2 text-body font-semibold text-ink-tertiary">{t('alsoWaiting')}</span>
          <ul className="flex list-none flex-col p-0">
            {rest.map(({ post, at }) => (
              <li key={post.id} className="flex items-center gap-3 border-t border-line py-3">
                <DraftPreview media={post.media[0]} alt="" className="size-12 shrink-0" />
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => onEdit(post)}
                  className="flex min-h-touch min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="w-full truncate text-body font-semibold">{text.name(post)}</span>
                  <span className="text-caption font-medium text-ink-tertiary">
                    {text.platforms(post)} · {formatWhen(at)}
                  </span>
                </button>
                {canApprove ? (
                  <Button
                    variant="secondary"
                    className="min-h-touch shrink-0 px-3"
                    aria-label={t('approveAria', { title: text.name(post) })}
                    loading={busyId === post.id}
                    onClick={() => onApprove(post)}
                  >
                    <Check className="size-4" strokeWidth={2.4} aria-hidden="true" />
                    <span className="hidden md:inline">{t('approve')}</span>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
