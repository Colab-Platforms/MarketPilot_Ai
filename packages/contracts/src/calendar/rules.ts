// Publishing limits shared by the form and the API (docs/CALENDAR.md section 6).
// Platform limits must be re-checked against Meta's documentation before the connectors ship.
export const POST_CAPTION_MAX_CHARS = 2200;
export const POST_HASHTAGS_MAX = 5;
export const POST_MEDIA_MAX = 10;
export const POST_TITLE_MAX_CHARS = 120;
export const POST_FIRST_COMMENT_MAX_CHARS = 2200;
export const POST_NOTE_MAX_CHARS = 500;
// A post this far past its time is not sent any more.
export const POST_LATE_AFTER_MS = 2 * 60 * 60_000;
export const CALENDAR_MAX_RANGE_DAYS = 62;
export const SUGGESTED_TIMES = ['09:00', '12:30', '18:00', '20:00'] as const;
