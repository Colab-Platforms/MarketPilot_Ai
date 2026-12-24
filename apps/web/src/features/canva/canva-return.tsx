'use client';

import { useEffect } from 'react';
import { isCanvaResult, sendCanvaReturn } from './canva-popup';

// The API sends the connection popup back here with a result word. This passes the word to the page that opened the
// popup, removes it from the address bar, and closes the popup. It renders nothing.
export function CanvaReturnHandler() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get('canva');
    if (!isCanvaResult(result)) return;
    url.searchParams.delete('canva');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    sendCanvaReturn(result);
    if (window.opener) window.close();
  }, []);
  return null;
}
