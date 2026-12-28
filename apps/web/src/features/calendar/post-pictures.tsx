'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { POST_MEDIA_MAX, type Asset, type PostMedia } from '@marketpilot/contracts';
import { Alert, Button, Disclosure, cn } from '@marketpilot/ui';
import { CanvaEditActions } from '@/features/canva/canva-edit-actions';
import { EditInCopilotButton } from '@/features/copilot/edit-in-copilot-button';
import { useAssets, useUploadAsset } from '@/features/library/library-api';
import { IMAGE_ACCEPT, imageFileProblem } from '@/features/media/use-image-upload';
import { MediaPicker } from './media-picker';
import { MediaThumb } from './post-display';
import { addPictures, removePicture, roomFor } from './picture-list';

interface PostPicturesProps {
  assetIds: string[];
  media: PostMedia[];
  onChange(assetIds: string[]): void;
}

// The pictures of a post in carousel order. The preview is the picture Copilot and Canva work on. Thumbnails choose
// between pictures. Files from the device go through the Library upload, so they are saved there too.
export function PostPictures({ assetIds, media, onChange }: PostPicturesProps) {
  const t = useTranslations('calendar.composer.pictures');
  const tc = useTranslations('calendar.composer');
  const upload = useUploadAsset();
  const library = useAssets({ kind: null, source: null });
  const [uploaded, setUploaded] = useState<PostMedia[]>([]);
  const [active, setActive] = useState(0);
  const [uploading, setUploading] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const libraryMedia: PostMedia[] = (library.data?.pages.flatMap((page) => page.assets) ?? []).map((asset) => ({
    assetId: asset.id,
    kind: asset.kind,
    url: asset.url,
    editable: asset.editable,
  }));
  const pool = [...uploaded, ...media, ...libraryMedia];
  // The list can shrink under the selection (for example after a removal in the Library picker).
  const shown = Math.max(0, Math.min(active, assetIds.length - 1));
  const pictures = assetIds.map((id) => pool.find((item) => item.assetId === id));
  const current = pictures[shown];
  const hasVideo = pictures.some((item) => item?.kind === 'video');
  const addBlocked = uploading > 0 || roomFor(assetIds) === 0 || hasVideo;

  const addFromDevice = async (picked: File[]) => {
    setProblem(null);
    if (picked.length === 0) return;
    const fileIssue = picked.map(imageFileProblem).find((issue) => issue !== null);
    if (fileIssue) return setProblem(fileIssue);
    // A video stands alone, so pictures cannot be added beside it.
    if (hasVideo) return setProblem(t('videoStandsAlone'));
    if (picked.length > roomFor(assetIds)) return setProblem(t('limit', { max: POST_MEDIA_MAX }));

    setUploading((count) => count + picked.length);
    const results = await Promise.allSettled(picked.map((file) => upload.mutateAsync(file)));
    setUploading((count) => count - picked.length);
    const saved = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    if (saved.length < picked.length) setProblem(t('uploadFailed'));
    if (saved.length === 0) return;

    setUploaded((list) => [
      ...list,
      ...saved.map((asset) => ({ assetId: asset.id, kind: asset.kind, url: asset.url, editable: asset.editable })),
    ]);
    onChange(addPictures(assetIds, saved.map((asset) => asset.id)));
    setActive(assetIds.length);
  };

  // A picture saved from Canva becomes the selected picture. The original stays in the post. A repeat save of the same
  // copy only selects it, so the post never holds one copy twice.
  const addEditedPicture = (asset: Asset) => {
    setProblem(null);
    const position = assetIds.indexOf(asset.id);
    if (position >= 0) return setActive(position);
    if (roomFor(assetIds) === 0) return setProblem(t('limit', { max: POST_MEDIA_MAX }));
    setUploaded((list) => [
      ...list.filter((item) => item.assetId !== asset.id),
      { assetId: asset.id, kind: asset.kind, url: asset.url, editable: asset.editable },
    ]);
    onChange(addPictures(assetIds, [asset.id]));
    setActive(assetIds.length);
  };

  const remove = (index: number) => {
    onChange(removePicture(assetIds, index));
    setActive(0);
  };

  const counter = t('counter', { position: shown + 1, count: assetIds.length });

  return (
    <div className="flex flex-col gap-4">
      {current ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-start">
          <div className="flex flex-col gap-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-line bg-muted">
              <MediaThumb media={current} />
              {assetIds.length > 1 ? (
                <span className="absolute left-2 top-2 rounded-md bg-canvas/80 px-2 py-0.5 text-label text-ink">{counter}</span>
              ) : null}
            </div>

            {assetIds.length > 1 ? (
              <ul className="flex flex-wrap gap-2" aria-label={t('list')}>
                {assetIds.map((id, index) => (
                  <li key={id}>
                    <button
                      type="button"
                      aria-pressed={index === shown}
                      aria-label={t('select', { position: index + 1 })}
                      onClick={() => setActive(index)}
                      className={cn(
                        'relative block h-thumb w-thumb overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        index === shown ? 'border-2 border-accent' : 'border-line opacity-70 hover:opacity-100',
                      )}
                    >
                      <MediaThumb media={pictures[index]} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div>
              <Button type="button" variant="ghost" size="sm" onClick={() => remove(shown)}>
                {t('removeImage')}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <p className="text-body font-semibold text-ink">{tc('yourImages')}</p>
              <p className="text-caption text-ink-secondary">
                {tc('imageCount', { count: assetIds.length })}
                {current.kind === 'image' ? ` • ${tc('canEditInCanva')}` : ''}
              </p>
            </div>
            {current.kind === 'image' ? <CanvaEditActions assetId={current.assetId} onSaved={addEditedPicture} /> : null}
          </div>
        </div>
      ) : (
        <p className="text-body text-ink-secondary">{t('empty')}</p>
      )}

      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          void addFromDevice(files);
        }}
      />

      <Disclosure title={tc('imageActions')} description={tc('imageActionsHelp')}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={addBlocked} onClick={() => fileRef.current?.click()}>
              {t('addImage')}
            </Button>
            <Button type="button" variant="secondary" size="sm" aria-expanded={choosing} onClick={() => setChoosing((open) => !open)}>
              {t('chooseFromLibrary')}
            </Button>
            {current && current.kind === 'image' && current.editable ? (
              <EditInCopilotButton imageId={current.assetId} url={current.url} label={counter} kind="library_asset" compact />
            ) : null}
          </div>

          {choosing ? (
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
              <MediaPicker value={assetIds} onChange={onChange} />
              <div>
                <Button type="button" variant="ghost" size="sm" onClick={() => setChoosing(false)}>
                  {t('libraryDone')}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Disclosure>

      {uploading > 0 ? (
        <p className="text-caption text-ink-secondary" aria-live="polite">
          {t('uploading')}
        </p>
      ) : null}
      {problem ? <Alert tone="danger">{problem}</Alert> : null}

      {current && current.kind === 'image' && !current.editable ? (
        <p className="text-caption text-ink-secondary">{t('notEditable')}</p>
      ) : null}
    </div>
  );
}
