// Background jobs add this to their brand filter, so nothing is published, drafted or charged for an
// account that is waiting to be deleted.
export const LIVE_BRAND = { workspace: { isDeleted: false } } as const;
