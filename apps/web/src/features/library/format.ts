import { toLocale } from '@marketpilot/contracts';
import { useLocale } from 'next-intl';

export function useFormatDate(): (iso: string) => string {
  const tag = toLocale(useLocale()) === 'hi' ? 'hi-IN' : 'en-IN';
  const format = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric' });
  return (iso) => format.format(new Date(iso));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}
