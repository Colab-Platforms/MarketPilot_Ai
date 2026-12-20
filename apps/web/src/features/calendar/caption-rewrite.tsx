'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CaptionRewrite, Post } from '@marketpilot/contracts';
import { Alert, Button, Field, Textarea } from '@marketpilot/ui';
import { useCaptionRewrite, usePostCommand } from './calendar-api';

const MAX_INSTRUCTION = 300;

// Plan my week posts only. The owner asks for a new caption, sees it, and applies it through the post's own
// update, which checks the version. Until Apply, the saved caption is untouched.
export function CaptionRewrite({ post }: { post: Post }) {
  const t = useTranslations('calendar.post');
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [preview, setPreview] = useState<CaptionRewrite | null>(null);
  const rewrite = useCaptionRewrite();
  const command = usePostCommand();
  const busy = rewrite.isPending || command.isPending;
  const trimmed = instruction.trim();

  const generate = () => {
    if (!trimmed) return;
    rewrite.mutate({ postId: post.id, version: post.version, instruction: trimmed, requestId: crypto.randomUUID() }, { onSuccess: setPreview });
  };

  const apply = () => {
    if (!preview) return;
    command.mutate(
      {
        type: 'save',
        post,
        schedule: null,
        content: {
          assetIds: post.media.map((item) => item.assetId),
          platforms: post.targets.map((target) => target.platform),
          title: post.title,
          caption: preview.caption,
          hashtags: preview.hashtags,
          linkUrl: post.linkUrl,
          firstComment: post.firstComment,
          version: post.version,
        },
      },
      {
        onSuccess: () => {
          setPreview(null);
          setInstruction('');
          setOpen(false);
        },
      },
    );
  };

  const discard = () => {
    setPreview(null);
    setOpen(false);
  };

  if (!open) {
    return (
      <Button variant="secondary" size="sm" className="self-start" onClick={() => setOpen(true)}>
        {t('rewriteAction')}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-line p-4">
      <p className="text-label font-semibold text-ink">{t('rewriteTitle')}</p>
      <Field label={t('rewriteInstruction')}>
        <Textarea
          rows={2}
          maxLength={MAX_INSTRUCTION}
          value={instruction}
          disabled={busy}
          onChange={(event) => setInstruction(event.target.value)}
        />
      </Field>
      {rewrite.isError ? <Alert tone="danger">{rewrite.error.message}</Alert> : null}
      {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}

      {preview ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-semibold uppercase tracking-wide text-ink-tertiary">{t('rewritePreview')}</p>
          <p className="whitespace-pre-wrap break-words rounded-md bg-subtle p-4 text-body">{preview.caption}</p>
          {preview.hashtags.length ? <p className="break-words text-body text-accent">{preview.hashtags.map((tag) => `#${tag}`).join(' ')}</p> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={discard}>
          {t('rewriteDiscard')}
        </Button>
        {preview ? (
          <>
            <Button variant="secondary" disabled={busy || !trimmed} onClick={generate}>
              {t('rewriteTryAgain')}
            </Button>
            <Button loading={command.isPending} disabled={busy} onClick={apply}>
              {t('rewriteApply')}
            </Button>
          </>
        ) : (
          <Button loading={rewrite.isPending} disabled={busy || !trimmed} onClick={generate}>
            {t('rewriteGenerate')}
          </Button>
        )}
      </div>
    </div>
  );
}
