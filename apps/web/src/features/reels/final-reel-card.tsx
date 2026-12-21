'use client';

import Link from 'next/link';
import { Download, Library } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReelProject } from '@marketpilot/contracts';
import { Alert, Badge, Button, Card, Spinner } from '@marketpilot/ui';

// The finished video: clips joined and cut to length with on-screen text. Assembling costs
// nothing with a provider, so it needs no confirmation.
export function FinalReelCard({ reel }: { reel: ReelProject }) {
  const t = useTranslations('reels.final');
  const { render, assembly } = reel;
  const working = render?.status === 'queued' || render?.status === 'running';
  const done = render?.status === 'succeeded' && render.url;

  if (!assembly.available) {
    return <Alert tone="info">{t('notSetUp')}</Alert>;
  }

  return (
    <Card
      id="finished-reel"
      className="flex scroll-mt-[var(--reel-toolbar-bottom,144px)] flex-col gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-label text-ink">
            {done && !render.outdated ? t('readyTitle') : t('title')}
          </h3>
          <p className="text-caption text-ink-secondary">{t('body')}</p>
        </div>
        {done && render.outdated ? <Badge tone="warning">{t('outdated')}</Badge> : null}
      </div>

      {working ? (
        <div className="flex items-center gap-2" role="status" aria-live="polite">
          <Spinner className="size-4" />
          <span className="text-body text-ink-secondary">{t('working')}</span>
        </div>
      ) : null}

      {done && !working ? (
        <div className="flex flex-col items-start gap-3">
          <video
            key={render.id}
            src={render.url ?? undefined}
            aria-label={t('videoLabel')}
            controls
            playsInline
            preload="metadata"
            className="aspect-story w-40 max-w-full rounded-md bg-subtle"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" asChild>
              <a href={render.url ?? undefined} download target="_blank" rel="noreferrer">
                <Download className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('download')}
              </a>
            </Button>
            {render.assetId ? (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/library">
                  <Library className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  {t('saved')}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {render?.status === 'failed' && !working ? (
        <Alert tone="danger">{render.message ?? t('failed')}</Alert>
      ) : null}

      {assembly.blockedBy && !working ? (
        <p className="text-caption text-ink-secondary">{assembly.blockedBy}.</p>
      ) : null}
    </Card>
  );
}
