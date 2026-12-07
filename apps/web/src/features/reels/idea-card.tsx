'use client';

import { CircleCheck, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReelIdea } from '@marketpilot/contracts';
import { Badge, Button, Card } from '@marketpilot/ui';

interface IdeaCardProps {
  idea: ReelIdea;
  chosen: boolean;
  // Null while the reel is busy, so no second step can start.
  onChoose: (() => void) | null;
  choosing: boolean;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption text-ink-tertiary">{label}</dt>
      <dd className="text-body text-ink">{children}</dd>
    </div>
  );
}

export function IdeaCard({ idea, chosen, onChoose, choosing }: IdeaCardProps) {
  const t = useTranslations('reels.idea');
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-heading">{idea.title}</h3>
          <span className="text-caption text-ink-secondary">
            {t('scenes', { format: idea.format, count: idea.sceneCount, mood: idea.musicMood })}
          </span>
        </div>
        {chosen ? (
          <Badge tone="success">
            <CircleCheck className="size-3" strokeWidth={1.5} aria-hidden="true" />
            {t('inUse')}
          </Badge>
        ) : null}
      </div>

      <dl className="flex flex-col gap-3">
        <Detail label={t('hook')}>{idea.hook}</Detail>
        <Detail label={t('story')}>{idea.story}</Detail>
        <Detail label={t('onScreen')}>{idea.persona}</Detail>
        <Detail label={t('cta')}>{idea.cta}</Detail>
      </dl>

      {idea.trend ? (
        <div className="flex gap-2 rounded-md bg-accent-subtle px-3 py-2">
          <TrendingUp
            className="mt-0.5 size-4 shrink-0 text-accent"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <p className="text-caption text-ink">
            <span className="text-label">{t('rides', { name: idea.trend.name })}</span> {idea.trend.why}
          </p>
        </div>
      ) : null}

      {!chosen ? (
        <Button
          variant="secondary"
          className="self-start"
          loading={choosing}
          disabled={!onChoose}
          onClick={() => onChoose?.()}
        >
          {t('use')}
        </Button>
      ) : null}
    </Card>
  );
}
