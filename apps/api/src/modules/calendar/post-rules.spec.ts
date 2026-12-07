import { assertChangeable, formatFor, postStatus } from './post-rules';
import { toLocal, toUtc } from './zoned-time';

const now = new Date('2026-12-05T10:00:00Z');
const later = new Date('2026-12-06T10:00:00Z');
const waiting = [{ status: 'waiting' as const }];

describe('zoned time', () => {
  it('converts the India wall clock to UTC and back', () => {
    const at = toUtc('2026-12-05', '18:00', 'Asia/Kolkata');
    expect(at.toISOString()).toBe('2026-12-05T12:30:00.000Z');
    expect(toLocal(at, 'Asia/Kolkata')).toEqual({ day: '2026-12-05', time: '18:00' });
  });
});

describe('postStatus', () => {
  it('follows the time and the approval', () => {
    expect(postStatus({ scheduledAt: null, approval: 'pending', targets: waiting }, now)).toBe('ready');
    expect(postStatus({ scheduledAt: later, approval: 'pending', targets: waiting }, now)).toBe('needs_approval');
    expect(postStatus({ scheduledAt: later, approval: 'approved', targets: waiting }, now)).toBe('scheduled');
    expect(postStatus({ scheduledAt: later, approval: 'rejected', targets: waiting }, now)).toBe('rejected');
  });

  it('calls a long overdue post missed', () => {
    const early = new Date('2026-12-05T07:00:00Z');
    expect(postStatus({ scheduledAt: early, approval: 'approved', targets: waiting }, now)).toBe('missed');
  });

  it('shows a post that reached only one place as partial', () => {
    const targets = [{ status: 'published' as const }, { status: 'failed' as const }];
    expect(postStatus({ scheduledAt: later, approval: 'approved', targets }, now)).toBe('partial');
  });
});

describe('post rules', () => {
  it('derives the format from the files', () => {
    expect(formatFor(['image'])).toBe('image');
    expect(formatFor(['video'])).toBe('reel');
    expect(formatFor(['image', 'image'])).toBe('carousel');
    expect(() => formatFor(['image', 'video'])).toThrow();
  });

  it('freezes a published post', () => {
    expect(() => assertChangeable([{ status: 'published' }])).toThrow();
    expect(() => assertChangeable(waiting)).not.toThrow();
  });
});
