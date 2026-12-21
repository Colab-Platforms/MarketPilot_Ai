'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Textarea } from '@marketpilot/ui';

interface CaptionStagingProps {
  // The copilot's latest finished answer, offered as a suggestion.
  latest: string;
  // What the caption holds now, and what is saved on the post ('' for a new post).
  caption: string;
  savedCaption: string;
  canUndo: boolean;
  onApply(mode: 'insert' | 'replace', text: string): void;
  onUndo(): void;
}

// A suggestion from the copilot waits here, editable, until the owner puts it in the caption.
// Nothing is applied automatically, and nothing is saved from here.
export function CaptionStaging({ latest, caption, savedCaption, canUndo, onApply, onUndo }: CaptionStagingProps) {
  const t = useTranslations('calendar.composer.staging');
  const [staged, setStaged] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Replacing text the owner has typed but not saved needs a second click.
  const unsaved = caption !== savedCaption;

  const apply = (mode: 'insert' | 'replace') => {
    const text = staged?.trim();
    if (!text) return;
    if (mode === 'replace' && unsaved && !confirming) {
      setConfirming(true);
      return;
    }
    onApply(mode, text);
    setStaged(null);
    setConfirming(false);
  };

  return (
    <div role="group" aria-label={t('help')} className="flex flex-col gap-3 rounded-lg border border-line bg-subtle p-3">
      <p className="text-label text-ink-secondary">{t('help')}</p>
      {staged === null ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setStaged(latest)}>
            {t('useLatest')}
          </Button>
          {canUndo ? (
            <Button variant="ghost" size="sm" onClick={onUndo}>
              {t('undo')}
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <Textarea rows={4} value={staged} onChange={(event) => setStaged(event.target.value)} />
          {confirming ? (
            <Alert tone="warning">
              <p className="font-semibold">{t('confirmTitle')}</p>
              <p>{t('confirmBody')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => apply('replace')}>
                  {t('confirm')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  {t('cancel')}
                </Button>
              </div>
            </Alert>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => apply('insert')} disabled={!staged.trim()}>
              {t('insert')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => apply('replace')} disabled={!staged.trim()}>
              {t('replace')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setStaged(null)}>
              {t('discard')}
            </Button>
            {canUndo ? (
              <Button size="sm" variant="ghost" onClick={onUndo}>
                {t('undo')}
              </Button>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
