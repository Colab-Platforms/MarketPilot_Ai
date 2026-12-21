'use client';

import { useState } from 'react';

// Matches the `lg` breakpoint of the preset. Below it, dialogs stay modal and the Copilot is a bottom sheet.
const DESKTOP_QUERY = '(min-width: 1024px)';

// Whether a dialog that asked to dock beside the Copilot panel can do so. Decided once, when the dialog opens.
export function useDesktopDock(requested: boolean): boolean {
  const [docked] = useState(
    () => requested && typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches,
  );
  return docked;
}
