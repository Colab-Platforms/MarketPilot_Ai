'use client';

import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@marketpilot/ui';
import { useCopilotStore } from './copilot-store';

// Opens the copilot from every screen. Ctrl+J (Cmd+J on Mac) toggles it.
export function CopilotTrigger() {
  const open = useCopilotStore((s) => s.open);
  const toggle = useCopilotStore((s) => s.toggle);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  return (
    <Button
      variant="ghost"
      onClick={toggle}
      aria-expanded={open}
      aria-controls="copilot-panel"
      aria-keyshortcuts="Control+J Meta+J"
      title="Ask copilot (Ctrl+J)"
      className="min-h-touch px-3 font-semibold text-accent"
    >
      <Sparkles className="size-5" strokeWidth={2} aria-hidden="true" />
      <span className="hidden lg:inline">Ask copilot</span>
      <span className="sr-only lg:hidden">Ask copilot</span>
    </Button>
  );
}
