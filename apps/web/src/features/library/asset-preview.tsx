'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { ExternalLink, Trash2 } from 'lucide-react';
import type { Asset } from '@marketpilot/contracts';
import { Alert, Button, Dialog } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useAssetLabel } from './asset-tile';
import { FeedbackBar } from './feedback-bar';
import { formatBytes, formatDuration, useFormatDate } from './format';
import { useDeleteAsset } from './library-api';

interface AssetPreviewProps {
  asset: Asset | null;
  canManage: boolean;
  onClose: () => void;
}

export function AssetPreview({ asset, canManage, onClose }: AssetPreviewProps) {
  const t = useTranslations('library.preview');
  const assetLabel = useAssetLabel();
  const formatDate = useFormatDate();
  const remove = useDeleteAsset();
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    setConfirming(false);
    remove.reset();
    onClose();
  };

  function details(item: Asset): [string, string][] {
    const rows: [string, string | null][] = [
      [t('source'), item.source === 'generated' ? t('madeWithAi') : t('uploaded')],
      [t('type'), item.kind === 'video' ? t('video') : t('image')],
      [t('size'), item.width && item.height ? `${item.width} × ${item.height}` : null],
      [t('length'), item.durationSeconds !== null ? formatDuration(item.durationSeconds) : null],
      [t('fileSize'), item.bytes !== null ? formatBytes(item.bytes) : null],
      [t('added'), formatDate(item.createdAt)],
    ];
    return rows.flatMap(([label, value]) => (value ? [[label, value] as [string, string]] : []));
  }

  return (
    <Dialog
      open={asset !== null}
      onOpenChange={(open) => (open ? undefined : close())}
      title={asset ? assetLabel(asset) : ''}
      description={asset?.source === 'generated' ? t('aiNote') : undefined}
    >
      {asset ? (
        <div className="flex flex-col gap-4">
          <div className="flex justify-center overflow-hidden rounded-md bg-subtle">
            {asset.kind === 'video' ? (
              <video src={asset.url} controls playsInline preload="metadata" className="max-h-preview w-full">
                <track kind="captions" />
              </video>
            ) : (
              <Image
                src={asset.url}
                alt={assetLabel(asset)}
                width={asset.width ?? 1080}
                height={asset.height ?? 1080}
                unoptimized
                className="h-auto max-h-preview w-auto max-w-full object-contain"
              />
            )}
          </div>

          {asset.kind === 'image' ? (
            <FeedbackBar
              assetId={asset.id}
              rateable={asset.source === 'generated'}
              styleReference={asset.styleReference}
              feedback={asset.feedback}
            />
          ) : null}

          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 md:grid-cols-3">
            {details(asset).map(([label, value]) => (
              <div key={label}>
                <dt className="text-caption text-ink-secondary">{label}</dt>
                <dd className="text-body text-ink">{value}</dd>
              </div>
            ))}
          </dl>

          {remove.isError ? (
            <Alert tone="danger">
              {remove.error instanceof ApiError ? remove.error.message : t('removeFailed')}
            </Alert>
          ) : null}

          {confirming ? (
            <div className="flex flex-col gap-3 rounded-md border border-line p-3 md:flex-row md:items-center md:justify-between">
              <p className="text-body">{t('confirm')}</p>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setConfirming(false)}>
                  {t('cancel')}
                </Button>
                <Button
                  variant="danger"
                  loading={remove.isPending}
                  onClick={() => remove.mutate(asset.id, { onSuccess: close })}
                >
                  {t('remove')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary">
                <a href={asset.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  {t('openFull')}
                  <span className="sr-only">{t('newTab')}</span>
                </a>
              </Button>
              {canManage ? (
                <Button variant="ghost" onClick={() => setConfirming(true)}>
                  <Trash2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  {t('removeFromLibrary')}
                </Button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </Dialog>
  );
}
