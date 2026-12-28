'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { canvaKey, useCanvaStatus, useConnectCanva } from './canva-api';
import { listenForCanvaReturn, openCanvaPopup, type CanvaResult } from './canva-popup';

// Starts the Canva connection in a popup, so the composer stays open. Returns false when the browser blocked the popup.
export function useCanvaConnect() {
  const queryClient = useQueryClient();
  const status = useCanvaStatus();
  const connect = useConnectCanva();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CanvaResult | null>(null);

  useEffect(
    () =>
      listenForCanvaReturn((value) => {
        setResult(value);
        void queryClient.invalidateQueries({ queryKey: canvaKey });
      }),
    [queryClient],
  );

  const start = async (): Promise<boolean> => {
    setResult(null);
    const popup = openCanvaPopup();
    if (!popup) return false;
    setBusy(true);
    try {
      const { url } = await connect.mutateAsync();
      popup.location.href = url;
    } catch (error) {
      popup.close();
      setBusy(false);
      throw error;
    }
    // Closed without finishing: check the real status once more.
    const timer = window.setInterval(() => {
      if (!popup.closed) return;
      window.clearInterval(timer);
      setBusy(false);
      void queryClient.invalidateQueries({ queryKey: canvaKey });
    }, 1000);
    return true;
  };

  return { status, start, busy, result, connectError: connect.error };
}
