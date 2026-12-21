'use client';

import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  REWRITE_INSTRUCTION_MAX_CHARS,
  REWRITE_INSTRUCTION_MIN_CHARS,
} from '@marketpilot/contracts';
import { Alert, Button, Dialog, Field, Textarea } from '@marketpilot/ui';

const SUGGESTIONS = ['fun', 'closer', 'hook', 'simpler'] as const;

interface RewriteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sceneNumber: number;
  rewriting: boolean;
  error: string | null;
  onSubmit: (instruction: string) => void;
}

export function RewriteDialog({
  open,
  onOpenChange,
  sceneNumber,
  rewriting,
  error,
  onSubmit,
}: RewriteDialogProps) {
  const t = useTranslations('reels.rewrite');
  const [instruction, setInstruction] = useState('');
  const tooShort = instruction.trim().length < REWRITE_INSTRUCTION_MIN_CHARS;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!tooShort) onSubmit(instruction.trim());
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('title', { number: sceneNumber })}
      description={t('description')}
      className="w-[calc(100%_-_32px)] max-w-[560px] rounded-xl font-sans [&_h2]:text-[22px] [&_h2]:font-bold"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('label')}>
          <Textarea
            className="min-h-[112px] rounded-lg border-line-strong px-3 py-3 text-[15px] leading-[22px] [field-sizing:content] supports-[field-sizing:content]:resize-none"
            value={instruction}
            maxLength={REWRITE_INSTRUCTION_MAX_CHARS}
            rows={3}
            onChange={(e) => setInstruction(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <Button
              key={s}
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-full"
              aria-pressed={instruction === t(`suggestions.${s}`)}
              onClick={() => setInstruction(t(`suggestions.${s}`))}
            >
              {t(`suggestions.${s}`)}
            </Button>
          ))}
        </div>
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button
            type="button"
            variant="secondary"
            disabled={rewriting}
            onClick={() => onOpenChange(false)}
          >
            {t('cancel')}
          </Button>
          <Button type="submit" loading={rewriting} disabled={tooShort || rewriting}>
            <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
