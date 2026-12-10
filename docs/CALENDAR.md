# Calendar, scheduling and publishing

Status: **calendar built** (build steps 1 and 2, 2026-12-05); caption writing built (build step 3); scheduler and connectors not built. Section 1 describes the state before that work. Covers M5 (calendar) now and M6 (Facebook and Instagram publishing) once Meta is connected. UI reference: `docs/design/MarketPilot-netlify (22)/app/calendar`.

## 1. What exists today

| Piece | State |
|---|---|
| `modules/calendar`, `modules/publishing` | Empty Nest modules |
| Web calendar page | Title only; `features/calendar`, `features/publishing` are empty |
| Post, schedule or publish tables | None |
| Platform adapters, OAuth token storage | None (`brand_social_account` holds profile URLs only) |
| Caption and hashtag generation | No AI task |
| BullMQ | Queue names only; the worker boots nothing |
| Reusable | `asset` library, DB-lease scanners (`idea.scanner.ts`), occasion calendar in contracts, brand time zone |

## 2. Model

One **post** is one intent: "this content, at this time". It has one **target** per place it goes. Instagram can succeed while Facebook fails, so publish state lives on the target.

```
post 1 ── n post_media  (asset, in order)
post 1 ── n post_target (instagram | facebook) 1 ── n publish_attempt
post 1 ── n post_event  (append-only: edits, approvals, moves)
social_connection 1 ── n post_target
```

All tables carry `workspace_id`, `brand_id`, RLS, and composite foreign keys, like the existing schema.

### post (the central table)

| Column | Notes |
|---|---|
| id, workspace_id, brand_id, created_by_user_id | |
| idempotency_key | unique per workspace |
| format | `image`, `carousel`, `reel`, `story`, `text`, `link` (the last two are Facebook only) |
| title | internal name shown on the chip |
| caption | default for all targets |
| hashtags | text[], stored apart, joined when publishing |
| link_url | clickable on Facebook; not clickable in an Instagram caption |
| first_comment | optional |
| scheduled_at | UTC, null = not on the calendar ("Ready to schedule") |
| time_zone | copied from the brand when scheduled |
| approval | `pending`, `approved`, `rejected` |
| approved_by_user_id, approved_at, approved_version, rejection_note | |
| version | increases on every edit |
| source, source_id | `manual`, `studio`, `reel`, `idea`, `copilot`, `planner` |
| cancelled_at, deleted_at, created_at, updated_at | |

### post_media

`post_id`, `position`, `asset_id`, `alt_text`, `cover_url` (reel cover), `thumb_offset_ms`. An asset used by a scheduled post cannot be removed from the library without a warning.

### post_target

| Column | Notes |
|---|---|
| post_id, platform | unique together |
| social_connection_id | null until Meta is connected |
| caption_override, hashtags_override | |
| options | Zod-validated JSON: `shareToFeed`, `locationId`, `userTags`, `collaborators` |
| due_at | copy of `post.scheduled_at`, moved by retries |
| status | see section 3 |
| attempts, lease_until | |
| container_id | Instagram media container, kept so a retry resumes instead of recreating |
| platform_post_id, permalink, published_at | |
| error_code, error_class, error_message | |

Index `(status, due_at)` for the scanner and `(brand_id, scheduled_at)` on post for the calendar.

### publish_attempt, post_event, social_connection

- `publish_attempt`: target, number, started and finished, step, outcome, platform error, request id. Never tokens.
- `post_event`: type, actor, before and after, version. This is the audit trail and the history behind learning.
- `social_connection` (M6): platform, external account id, Page id, envelope-encrypted token, scopes, expires_at, status.

## 3. Status

Approval and publishing are separate columns, so moving or retrying a post never loses who approved what.

`post_target.status`: `waiting`, `publishing`, `verifying`, `retry_wait`, `published`, `failed`, `missed`, `cancelled`.

The chip the user sees is derived, never stored:

| Chip | Rule |
|---|---|
| Ready to schedule | `scheduled_at` is null |
| Needs approval | scheduled, approval `pending` |
| Not approved | approval `rejected` |
| Scheduled | approved, all targets `waiting` or `retry_wait` |
| Publishing | any target `publishing` or `verifying` |
| Posted | all targets `published` |
| Partly posted | some published, some failed |
| Failed / Missed | targets `failed` / `missed` |

Rules:
- Editing caption, hashtags, link, media or targets after approval resets approval to `pending`. Changing only the time keeps it.
- A published target is immutable. "Post again" creates a new post.
- A post cannot be edited or moved while a target is `publishing`.

## 4. The scheduler

Not a cron that calls an API. A scanner in the process every 60 seconds, claiming rows from the database, which stays the schedule of record.

```sql
SELECT t.id FROM post_target t JOIN post p ON p.id = t.post_id
WHERE p.approval = 'approved' AND p.approved_version = p.version
  AND p.cancelled_at IS NULL AND p.deleted_at IS NULL
  AND t.status IN ('waiting','retry_wait') AND t.due_at <= now()
ORDER BY t.due_at
LIMIT 20 FOR UPDATE SKIP LOCKED;
```

1. Claim: set `publishing` and `lease_until`. Several servers can run safely.
2. Re-check: connection valid, media reachable, platform limits, account quota.
3. If `platform_post_id` exists, mark published and stop.
4. Call the connector; save `container_id` as soon as it exists; save the post id with the state change.
5. Video containers process asynchronously: set `due_at` a little later and poll, without holding the worker.
6. Unknown outcome (timeout after publish was sent): `verifying`, look for the post on the platform, never blindly resend.
7. Retries: transient and rate limit back off; auth, policy and validation fail at once and notify.
8. Late posts: more than a set window overdue (proposal: 2 hours) becomes `missed`, so an outage does not fire a stale offer.

Start with this database-lease pattern, which the codebase already uses. `ARCHITECTURE.md` section 7 has the scanner enqueue to BullMQ; adopt that when publish volume needs it. The claim and the state machine do not change.

Until Meta is connected a `FakeConnector` runs the same path in development. In production the scanner stays off, and the UI must not promise that a post will go out.

## 5. API

| Endpoint | Purpose |
|---|---|
| `GET /v1/calendar?from&to` | scheduled posts in a range of brand-local days |
| `GET /v1/calendar/ready` | unscheduled posts and unused library files |
| `POST /v1/posts` | create, with `Idempotency-Key` |
| `POST /v1/posts/caption` | three caption and hashtag proposals (`caption.generate`); saves nothing; 30 per workspace per hour; no credits yet |
| `PATCH /v1/posts/:id`, `DELETE /v1/posts/:id` | edit, remove |
| `PUT /v1/posts/:id/schedule`, `POST /v1/posts/:id/unschedule` | place, move, take off |
| `POST /v1/posts/:id/approve`, `/reject` | role-checked |

Changes send `version`; a stale one gets 409. Retry of a failed target comes with the scheduler.

A caption is written about the post, not the business: the model is sent up to three of its pictures (a video's first frame), the brief and concept a generated file was made from, and only that product from the catalogue. The brand profile sets voice and audience.

## 6. Validation

One rules file in `packages/contracts`, used by the form and again before publishing: caption length, hashtag count, media type, size, aspect ratio, duration, carousel count, targets that support the format, time in the future.

Check against Meta's official documentation before building the connector. From third-party guides only, unverified:
- Instagram images must be JPEG (convert through media storage).
- Daily API publishing cap reported as 25, 50 or 100: read `content_publishing_limit` at runtime.
- Media containers expire after 24 hours, so create them close to the due time.
- Hashtags: the app is reported to allow 5; the API limit is unclear. Default to 5.
- Carousels up to 10 items. Instagram publishing needs a professional account and app review.

## 7. UI (from the design)

- Month, week and list views; phone gets list and month.
- Click a day: day panel with its posts and "Schedule for <date>".
- Click a post: detail dialog with previous and next; actions depend on status.
- Schedule sheet: what to post, day, time, places.
- Ready to schedule tray, drag to a day on desktop, with a keyboard alternative.
- Status legend as filter, festival days, empty-week nudge, loading, empty and error states.

Gaps in the design to add: caption, hashtag, link and first-comment editor with per-platform preview; Reject with a note; custom time (the design offers four); Partly posted, Missed and Not approved chips.

"Best time" needs analytics. Until then label it a suggested time, not a follower insight.

## 8. Also decide or handle

- Two posts close together on one account: warn.
- Product removed or price changed after scheduling: flag the post.
- Guardrail check (banned words, claims) blocks approval.
- Disconnected or expiring token: warn on the calendar days ahead.
- Post deleted or created directly on the platform: daily reconciliation.
- Role removed or workspace suspended: scanner skips.
- Notifications: needs approval, due soon and still unapproved, failed, missed.
- Unapproved at its time: never publishes; becomes `missed`.
- Media URLs must be public and stable at publish time.
- Credits: publishing costs nothing unless the owner says otherwise.

## 9. Build order

1. Tables, contracts, calendar and posts API, approval, tests (including cross-tenant).
2. Calendar UI.
3. Caption and hashtag generation task.
4. Scanner with `FakeConnector`.
5. Meta connection, Facebook and Instagram connectors, reconciliation.

## 10. Open questions

1. Must the owner's own posts also be approved, or does scheduling by an approver count as approval? Proposal: it counts; posts from AI or other roles need approval.
2. How late may a post still go out? Proposal: 2 hours.
3. Which formats first? Proposal: image, carousel, reel.
4. Do stories and WhatsApp belong in this phase? Proposal: no.

## 11. Decisions and what is left

The owner accepted the four proposals in section 10 on 2026-12-05.

Built: tables `post`, `post_media`, `post_target`, `post_event`; API; approval rules; month, week and list views; day, post and edit dialogs; Ready to schedule; drag to a day; status filter; festival days.

Not yet: `publish_attempt`, `social_connection` and the media columns beyond asset and order; per-platform caption editing (the column exists); reject and due-soon notifications; platform and format filters; previous and next in the post dialog; empty-week nudge; "Post again"; cross-tenant integration tests.
