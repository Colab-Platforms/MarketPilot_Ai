import { POST_MEDIA_MAX } from '@marketpilot/contracts';

// How many more pictures a post can take. A video or a full carousel takes none.
export function roomFor(current: readonly string[]): number {
  return Math.max(0, POST_MEDIA_MAX - current.length);
}

// Upload from device: the new pictures are added after the ones already there, and everything else keeps its place.
export function addPictures(current: readonly string[], added: readonly string[]): string[] {
  return [...current, ...added];
}


export function removePicture(current: readonly string[], index: number): string[] {
  return current.filter((_, position) => position !== index);
}
