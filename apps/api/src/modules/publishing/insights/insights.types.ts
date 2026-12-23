// A null count means Meta did not report it, which is different from zero.
export interface PostCounts {
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  reach: number | null;
  views: number | null;
}

export interface PlatformInsights {
  fetch(platformPostId: string, token: string): Promise<PostCounts>;
}
