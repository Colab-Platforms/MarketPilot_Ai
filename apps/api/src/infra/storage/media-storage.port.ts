import type { MediaUploadTicket } from '@marketpilot/contracts';

export type MediaKind = 'image' | 'video';

export interface StoredImage {
  url: string;
  width: number | null;
  height: number | null;
}

// Owner-uploaded and generated media (ADR 0006). The browser uploads straight to the provider
// with a short-lived ticket; generated images are uploaded by the server. We only ever store
// the resulting public URL.
export abstract class MediaStoragePort {
  abstract isAvailable(): boolean;
  // `folder` is a path such as "marketpilot_products/<workspaceId>".
  abstract createUploadTicket(folder: string, kind?: MediaKind): MediaUploadTicket;
  // True only for URLs this storage issued under `folder` for that kind of file, so a client
  // cannot attach arbitrary links as if they were uploads.
  abstract ownsUrl(url: string, folder: string, kind?: MediaKind): boolean;
  abstract uploadImage(bytes: Buffer, mediaType: string, folder: string): Promise<StoredImage>;
  // Copies a finished video from a provider. A URL without headers is fetched by storage
  // itself; one that needs credentials is downloaded by us first, within a size limit.
  // Bytes are for videos we made ourselves, such as an assembled reel.
  abstract uploadVideo(source: VideoSource, folder: string): Promise<StoredVideo>;
  // Removes every image and video under `folder`. Safe to repeat.
  abstract deleteFolder(folder: string): Promise<void>;
  // Reads a stored image back for an outside service. Refuses any URL that is not under `folder`, and
  // takes the media type from the bytes rather than the URL or the stored record.
  abstract downloadImage(url: string, folder: string, maxBytes: number): Promise<DownloadedImage>;
}

export type VideoSource = { url: string; headers: Record<string, string> | null } | { bytes: Buffer };

export type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface DownloadedImage {
  bytes: Buffer;
  mediaType: ImageMediaType;
}

export type MediaDownloadFailure = 'not_owned' | 'too_large' | 'unsupported_format' | 'unreachable' | 'rejected';

export class MediaDownloadError extends Error {
  constructor(readonly reason: MediaDownloadFailure, readonly status: number | null) {
    super(`Media download failed: ${reason}${status ? ` (HTTP ${status})` : ''}`);
    this.name = 'MediaDownloadError';
  }
}

export interface StoredVideo extends StoredImage {
  durationSeconds: number | null;
}
