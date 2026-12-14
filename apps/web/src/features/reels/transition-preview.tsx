'use client';

import { useState } from 'react';
import { Button, Dialog } from '@marketpilot/ui';

const PREVIEW_SECONDS = 2;

export interface TransitionClip {
  url: string;
  durationSeconds: number;
  number: number;
}

interface TransitionPreviewProps {
  clips: readonly [TransitionClip, TransitionClip];
  onClose: () => void;
}

export function TransitionPreview({ clips, onClose }: TransitionPreviewProps) {
  const [index, setIndex] = useState<0 | 1>(0);
  const [replay, setReplay] = useState(0);
  const [finished, setFinished] = useState(false);
  const clip = clips[index];
  const start = index === 0 ? Math.max(0, clip.durationSeconds - PREVIEW_SECONDS) : 0;
  const end = index === 0 ? clip.durationSeconds : Math.min(PREVIEW_SECONDS, clip.durationSeconds);

  function finishSegment(video: HTMLVideoElement) {
    if (index === 0) setIndex(1);
    else {
      video.pause();
      setFinished(true);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Cut from scene ${clips[0].number} to scene ${clips[1].number}`}
      description="Watch the end of the first clip and the opening of the next."
    >
      <div className="flex flex-col items-center gap-3">
        <video
          key={`${index}-${replay}`}
          src={`${clip.url}#t=${start},${end}`}
          className="aspect-story h-preview rounded-md bg-subtle object-cover"
          aria-label={`Scene ${clip.number}`}
          autoPlay
          muted
          playsInline
          controls
          onPlay={({ currentTarget: video }) => {
            if (finished) {
              video.currentTime = start;
              setFinished(false);
            }
          }}
          onTimeUpdate={({ currentTarget: video }) => {
            if (!finished && video.currentTime >= end) finishSegment(video);
          }}
          onPause={({ currentTarget: video }) => {
            if (index === 0 && video.currentTime >= end) finishSegment(video);
          }}
          onEnded={({ currentTarget: video }) => finishSegment(video)}
        />
        <span className="text-caption text-ink-secondary" aria-live="polite">
          {index === 0 ? 'Ending' : 'Opening'} of scene {clip.number}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setIndex(0);
            setFinished(false);
            setReplay((value) => value + 1);
          }}
        >
          Replay cut
        </Button>
      </div>
    </Dialog>
  );
}
