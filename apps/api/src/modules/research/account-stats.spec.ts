import { accountStats, postingGrid } from './account-stats';

const post = (likes: number | null, comments: number, format: 'reel' | 'image' = 'reel') => ({
  format,
  likes,
  comments,
  postedAt: new Date('2027-01-01T10:00:00Z'),
});
const snapshot = (day: string, followers: number) => ({ day: new Date(day), followers });

describe('accountStats', () => {
  it('compares engagement with the latest follower count', () => {
    const stats = accountStats([post(90, 10), post(190, 10, 'image')], [snapshot('2027-01-01', 900), snapshot('2027-01-02', 1000)], 30);
    expect(stats).toMatchObject({ followers: 1000, followersGained: 100, averageLikes: 140, engagementRate: 15 });
    expect(stats.formats).toEqual({ reel: 1, carousel: 0, image: 1 });
  });

  it('leaves growth unknown after a single reading', () => {
    expect(accountStats([], [snapshot('2027-01-01', 900)], 30).followersGained).toBeNull();
  });

  it('leaves hidden likes out of the average', () => {
    expect(accountStats([post(null, 4), post(100, 0)], [snapshot('2027-01-01', 1000)], 30).averageLikes).toBe(100);
  });
});

describe('postingGrid', () => {
  it('places a post by India time, Monday first', () => {
    // Friday 04:00 UTC is Friday 9:30 am in India.
    expect(postingGrid([new Date('2027-01-01T04:00:00Z')])[4]).toEqual([0, 1, 0, 0, 0, 0]);
  });

  it('skips posts before 6 am', () => {
    expect(postingGrid([new Date('2026-12-31T20:00:00Z')]).flat().every((n) => n === 0)).toBe(true);
  });
});
