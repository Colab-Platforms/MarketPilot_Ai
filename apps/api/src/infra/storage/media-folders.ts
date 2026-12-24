// Every file a workspace stores sits under one of these roots, in a folder named by its id.
// Account deletion empties all of them, so a new root must be added here.
export const MEDIA_ROOTS = {
  library: 'marketpilot_library',
  products: 'marketpilot_products',
  brand: 'marketpilot_brand',
  posts: 'marketpilot_posts',
  generated: 'marketpilot_generated',
} as const;

export const workspaceFolders = (workspaceId: string): string[] =>
  Object.values(MEDIA_ROOTS).map((root) => `${root}/${workspaceId}`);
