'use client';

import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';
import { useCopilotStore } from './copilot-store';

interface EditInCopilotButtonProps {
  imageId: string;
  url: string;
  label: string;
}

export function EditInCopilotButton({ imageId, url, label }: EditInCopilotButtonProps) {
  const t = useTranslations('copilot.images');
  const editImage = useCopilotStore((s) => s.editImage);
  return (
    <Button
      type="button"
      variant="secondary"
      className="min-h-touch w-full"
      onClick={() => editImage({ id: imageId, url, label })}
    >
      <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
      {t('editInCopilot')}
    </Button>
  );
}
