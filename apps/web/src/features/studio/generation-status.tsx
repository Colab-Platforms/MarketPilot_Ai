import { CircleAlert, CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ImageFormat, ImageGeneration } from '@marketpilot/contracts';
import { Badge, Spinner } from '@marketpilot/ui';
import { isActive } from './studio-api';

// Each format's real ratio, so a tile has height before and after its image loads.
export const ASPECT: Record<ImageFormat, string> = {
  square: 'aspect-square',
  portrait: 'aspect-portrait',
  story: 'aspect-story',
};

export function StatusChip({ generation }: { generation: ImageGeneration }) {
  const t = useTranslations('create.status');
  if (isActive(generation)) {
    return (
      <Badge tone="info">
        <Spinner className="size-3" />
        {t('creating')}
      </Badge>
    );
  }
  if (generation.status === 'succeeded') {
    return (
      <Badge tone="success">
        <CircleCheck className="size-3" strokeWidth={1.5} aria-hidden="true" />
        {t('ready')}
      </Badge>
    );
  }
  return (
    <Badge tone="danger">
      <CircleAlert className="size-3" strokeWidth={1.5} aria-hidden="true" />
      {t('failed')}
    </Badge>
  );
}
