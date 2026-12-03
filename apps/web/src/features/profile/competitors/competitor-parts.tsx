'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check } from 'lucide-react';
import type { Competitor } from '@marketpilot/contracts';
import { Button } from '@marketpilot/ui';

export interface CompetitorActionProps {
  competitor: Competitor;
  busy: boolean;
  onKeep: () => void;
  onUndo: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const initialsOf = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : name.slice(0, 2);
  return letters.toUpperCase();
};

export function CompetitorLogo({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const [broken, setBroken] = useState(false);
  const showImage = logoUrl && !broken;
  return (
    <span
      aria-hidden="true"
      className={`relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md text-label ${
        showImage ? 'border border-line bg-surface' : 'bg-accent text-accent-on'
      }`}
    >
      {showImage ? (
        <Image src={logoUrl} alt="" fill unoptimized className="object-contain p-1" onError={() => setBroken(true)} />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}

export function CompetitorActions({ competitor, busy, onKeep, onUndo, onEdit, onRemove }: CompetitorActionProps) {
  const [confirming, setConfirming] = useState(false);
  const { name, status, source } = competitor;

  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Remove ${name}?`}>
        <span className="text-caption text-ink-secondary">Remove this competitor?</span>
        <Button variant="danger" size="sm" loading={busy} onClick={onRemove}>
          Remove
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === 'suggested' ? (
        <>
          <Button variant="secondary" loading={busy} onClick={onKeep} aria-label={`Keep ${name}`}>
            <Check className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Keep
          </Button>
          <Button variant="ghost" onClick={onRemove} disabled={busy} aria-label={`${name} is not a competitor`}>
            Not a competitor
          </Button>
        </>
      ) : source === 'search' ? (
        <Button variant="ghost" loading={busy} onClick={onUndo} aria-label={`Undo keeping ${name}`}>
          Undo
        </Button>
      ) : (
        <Button variant="ghost" onClick={() => setConfirming(true)} disabled={busy} aria-label={`Remove ${name}`}>
          Remove
        </Button>
      )}
      <Button variant="ghost" onClick={onEdit} disabled={busy} aria-label={`Edit ${name}`}>
        Edit
      </Button>
    </div>
  );
}
