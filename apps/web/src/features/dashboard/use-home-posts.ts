import type { Post } from '@marketpilot/contracts';
import { useCalendar } from '@/features/calendar/calendar-api';
import { addDays, guessToday } from '@/features/calendar/dates';
import type { PostFormat, UpcomingPost } from './dashboard-types';

const DAYS_AHEAD = 30;
const FORMATS: Record<Post['format'], PostFormat> = { image: 'Image', carousel: 'Carousel', reel: 'Reel' };

export interface Draft {
  post: Post;
  at: Date;
}

// The brand's wall-clock time, so the screen shows what was picked wherever the browser is.
const timeOf = (post: Post): Date => new Date(`${post.day}T${post.time}:00`);

// The real posts behind "Needs your approval", "Up next" and the week strip.
export function useHomePosts(nameOf: (post: Post) => string) {
  const today = guessToday();
  const query = useCalendar(today, addDays(today, DAYS_AHEAD));
  const posts = query.data?.posts ?? [];

  const drafts: Draft[] = posts
    .filter((post) => post.status === 'needs_approval')
    .map((post) => ({ post, at: timeOf(post) }));
  const upNext: UpcomingPost[] = posts
    .filter((post) => post.status === 'scheduled')
    .map((post) => ({
      id: post.id,
      title: nameOf(post),
      channel: post.targets[0]?.platform ?? 'instagram',
      format: FORMATS[post.format],
      scheduledFor: timeOf(post),
    }));

  return {
    drafts,
    upNext,
    today: query.data?.today ?? today,
    // Undefined until we know, so the screen neither promises publishing nor asks to connect.
    connected: query.data?.publishingAvailable,
    isPending: query.isPending,
    isError: query.isError,
  };
}
