import { resolvePageSelection } from './page-selection';

const PICTURE = '22222222-2222-4222-8222-222222222222';
const STUDIO = '33333333-3333-4333-8333-333333333333';
const page = (selection?: { kind: string; id: string; label?: string }) => ({ route: '/calendar', ...(selection && { selection }) });

describe('resolvePageSelection', () => {
  it('passes a page without a library selection through unchanged', async () => {
    const lookup = jest.fn();
    expect(await resolvePageSelection(page(), lookup)).toEqual(page());
    expect(await resolvePageSelection(page({ kind: 'generated_image', id: STUDIO }), lookup)).toEqual(
      page({ kind: 'generated_image', id: STUDIO }),
    );
    expect(lookup).not.toHaveBeenCalled();
  });

  it('swaps a generated calendar picture for its studio output, the only id image.edit accepts', async () => {
    const resolved = await resolvePageSelection(page({ kind: 'library_asset', id: PICTURE, label: 'Picture 2' }), async () => ({
      studioOutputId: STUDIO,
    }));
    expect(resolved?.selection).toEqual({ kind: 'generated_image', id: STUDIO, label: 'Picture 2' });
  });

  it('keeps an uploaded picture as a library picture, never an editable generated image', async () => {
    const resolved = await resolvePageSelection(page({ kind: 'library_asset', id: PICTURE }), async () => ({ studioOutputId: null }));
    expect(resolved?.selection).toEqual({ kind: 'library_image', id: PICTURE });
  });

  it('drops the selection when the picture is not in this workspace', async () => {
    const resolved = await resolvePageSelection(page({ kind: 'library_asset', id: PICTURE }), async () => null);
    expect(resolved).toEqual(page());
    expect(resolved).not.toHaveProperty('selection');
  });

  it('does not change the page it was given', async () => {
    const original = page({ kind: 'library_asset', id: PICTURE });
    await resolvePageSelection(original, async () => ({ studioOutputId: STUDIO }));
    expect(original.selection?.kind).toBe('library_asset');
  });
});
