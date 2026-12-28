'use client';

import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';
import { useCopilotStore, type SelectedImage } from './copilot-store';

interface EditInCopilotButtonProps {
  imageId: string;
  url: string;
  label: string;
  kind?: SelectedImage['kind'];
  // Small, for places with little room. The Create page keeps the full-width button.
  compact?: boolean;
}

export function EditInCopilotButton({ imageId, url, label, kind, compact = false }: EditInCopilotButtonProps) {
  const t = useTranslations('copilot.images');
  const editImage = useCopilotStore((s) => s.editImage);
  return (
    <Button
      type="button"
      variant="secondary"
      {...(compact ? { size: 'sm' as const, className: 'self-start' } : { className: 'min-h-touch w-full' })}
      onClick={() => editImage({ id: imageId, url, label, ...(kind && { kind }) })}
    >
      <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
      {t('editInCopilot')}
    </Button>
  );
}
