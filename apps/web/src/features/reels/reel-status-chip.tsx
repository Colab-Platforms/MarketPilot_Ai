import { CircleCheck, Lightbulb } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReelStatus } from '@marketpilot/contracts';
import { Badge, Spinner } from '@marketpilot/ui';

const WORKING = { ideating: 'ideating', storyboarding: 'storyboarding' } as const;

export function ReelStatusChip({ status }: { status: ReelStatus }) {
  const t = useTranslations('reels.status');
  const working = status === 'ideating' || status === 'storyboarding' ? WORKING[status] : null;
  if (working) {
    return (
      <Badge tone="info">
        <Spinner className="size-3" />
        {t(working)}
      </Badge>
    );
  }
  if (status === 'storyboard_ready') {
    return (
      <Badge tone="success">
        <CircleCheck className="size-3" strokeWidth={1.5} aria-hidden="true" />
        {t('storyboardReady')}
      </Badge>
    );
  }
  return (
    <Badge tone="accent">
      <Lightbulb className="size-3" strokeWidth={1.5} aria-hidden="true" />
      {t('pickIdea')}
    </Badge>
  );
}
