import { Check, Clock, ExternalLink, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge, Button } from '@marketpilot/ui';
import type { ApprovalBlock, ApprovalStatus, SourcesBlock, UiBlock } from '@marketpilot/contracts';
import { AttachedImage } from './copilot-selected-image';
import { ImageGenerationBlockView } from '@/features/studio/image-generation-block';

export function SourcesList({ block }: { block: SourcesBlock }) {
  const t = useTranslations('copilot.blocks');
  return (
    <div className="flex flex-col gap-1">
      <span className="text-caption text-ink-tertiary">{t('fromBusiness')}</span>
      <ul className="flex flex-wrap gap-1">
        {block.items.map((item) => (
          <li key={`${item.title}|${item.url ?? ''}`}>
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-sm border border-line px-2 py-0.5 text-caption text-ink-secondary hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {item.title}
                <ExternalLink className="size-3" strokeWidth={1.5} aria-hidden="true" />
              </a>
            ) : (
              <span className="inline-flex rounded-sm border border-line px-2 py-0.5 text-caption text-ink-secondary">
                {item.title}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const STATUS: Record<ApprovalStatus, { tone: 'neutral' | 'info' | 'accent' | 'success' | 'warning'; Icon: typeof Check }> = {
  pending: { tone: 'info', Icon: Clock },
  approved: { tone: 'accent', Icon: Check },
  executed: { tone: 'success', Icon: Check },
  rejected: { tone: 'neutral', Icon: X },
  failed: { tone: 'warning', Icon: X },
};

interface ApprovalCardProps {
  block: ApprovalBlock;
  busy: boolean;
  onDecide(actionId: string, decision: 'approve' | 'reject'): void;
}

// DESIGN.md "Approval card": what will change, what it costs, then the decision.
export function ApprovalCard({ block, busy, onDecide }: ApprovalCardProps) {
  const t = useTranslations('copilot.blocks');
  const status = STATUS[block.status];
  return (
    <section aria-label={block.title} className="flex flex-col gap-3 rounded-md border border-accent-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-label text-ink">{block.title}</h3>
          <p className="text-caption text-ink-secondary">{block.summary}</p>
        </div>
        <Badge tone={status.tone}>
          <status.Icon className="size-3" strokeWidth={1.5} aria-hidden="true" />
          {t(`status.${block.status}`)}
        </Badge>
      </div>
      {block.changes.length > 0 && (
        <dl className="flex flex-col gap-2 text-caption">
          {block.changes.map((change) => (
            <div key={change.label} className="flex flex-col gap-0.5">
              <dt className="text-ink-tertiary">{change.label}</dt>
              {change.before && (
                <dd className="text-ink-tertiary line-through">
                  <span className="sr-only">{t('before')}</span>
                  {change.before}
                </dd>
              )}
              <dd className="text-ink">
                <span className="sr-only">{t('after')}</span>
                {change.after ?? t('cleared')}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {block.credits > 0 && <p className="text-caption text-ink-secondary">{t('credits', { count: block.credits })}</p>}
      {block.status === 'pending' && (
        <div className="flex gap-2">
          <Button size="sm" disabled={busy} onClick={() => onDecide(block.actionId, 'approve')}>
            {t('approve')}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onDecide(block.actionId, 'reject')}>
            {t('reject')}
          </Button>
        </div>
      )}
    </section>
  );
}

export function BlockView({ block, busy, onDecide }: { block: UiBlock } & Omit<ApprovalCardProps, 'block'>) {
  switch (block.type) {
    case 'selected_image':
      return <AttachedImage url={block.url} label={block.label} />;
    case 'sources':
      return <SourcesList block={block} />;
    case 'approval':
      return <ApprovalCard block={block} busy={busy} onDecide={onDecide} />;
    case 'image_generation':
      return <ImageGenerationBlockView block={block} />;
  }
}
