import type { PageContext } from '@marketpilot/contracts';

export interface LibraryPictureSource {
  studioOutputId: string | null;
}

// A picture picked in the calendar arrives as a library id. Only a generated picture has a studio output,
// and only that kind can be edited, so the id is swapped for it here. An uploaded picture stays a library
// picture the copilot knows is selected but cannot edit. A picture outside the workspace is dropped.
export async function resolvePageSelection(
  page: PageContext | undefined,
  lookup: (assetId: string) => Promise<LibraryPictureSource | null>,
): Promise<PageContext | undefined> {
  const selection = page?.selection;
  if (!page || !selection || selection.kind !== 'library_asset') return page;
  const found = await lookup(selection.id);
  const rest = { ...page };
  delete rest.selection;
  if (!found) return rest;
  return {
    ...rest,
    selection: {
      kind: found.studioOutputId !== null ? 'generated_image' : 'library_image',
      id: found.studioOutputId ?? selection.id,
      ...(selection.label !== undefined && { label: selection.label }),
    },
  };
}
