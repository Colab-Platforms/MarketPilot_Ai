'use client';

import { useState } from 'react';
import { useUpdateProfile } from './profile-api';

export type OfferingKind = 'products' | 'services';

// Starring and removing, with the one item that is saving and the last failure.
export function useOfferingActions() {
  const update = useUpdateProfile();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function change(
    kind: OfferingKind,
    id: string,
    patch: { remove: true } | { featured: boolean },
    failMessage: string,
    onDone?: () => void,
  ) {
    setBusy(id);
    setError(null);
    update.mutate(
      { [kind]: [{ id, ...patch }] },
      { onSuccess: onDone, onSettled: () => setBusy(null), onError: () => setError(failMessage) },
    );
  }

  return { busy, error, change };
}
