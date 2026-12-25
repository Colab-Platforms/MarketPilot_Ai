'use client';

import { useEffect } from 'react';
import { isCanvaResult, isCanvaSessionId, sendCanvaReturn } from './canva-popup';

// The API sends the Canva tab back here with a result word, and with the session when an edit was saved. This passes
// the word to the page that opened the tab, removes the parameters from the address bar, and closes the tab. It renders
// nothing.
export function CanvaReturnHandler() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get('canva');
    if (!isCanvaResult(result)) return;
    const session = url.searchParams.get('session');
    url.searchParams.delete('canva');
    url.searchParams.delete('session');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    sendCanvaReturn(result, result === 'edited' && isCanvaSessionId(session) ? session : undefined);
    if (window.opener) window.close();
  }, []);
  return null;
}
