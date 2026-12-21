import type { LeadStatus } from '@marketpilot/contracts';

export const STATUS_ORDER: readonly LeadStatus[] = ['new', 'contacted', 'qualified', 'converted', 'rejected'];

type Tone = 'info' | 'accent' | 'warning' | 'success' | 'neutral';

export const STATUS_TONE: Record<LeadStatus, Tone> = {
  new: 'info',
  contacted: 'accent',
  qualified: 'warning',
  converted: 'success',
  rejected: 'neutral',
};

export const STATUS_CLASS: Record<LeadStatus, string> = {
  new: 'bg-info-subtle text-info',
  contacted: 'bg-accent-subtle text-accent',
  qualified: 'bg-warning-subtle text-warning',
  converted: 'bg-success-subtle text-success',
  rejected: 'bg-subtle text-ink-secondary',
};

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => /^[A-Za-z]/.test(word))
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function hrefOf(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

export function labelOf(website: string): string {
  return website.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}
