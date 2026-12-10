# Weekly auto planning

"Plan my week" turns today's daily ideas into picture posts with captions, spread over the next 7 days. Each one waits on Home for approval.

Read this before touching `modules/planner` or the Home approval cards.

## Decisions (2026-12-10)

| Question | Decision |
|---|---|
| How many? | 3 image posts a week. No reels (video costs much more). The number is expected to change. |
| Where do they come from? | The daily post ideas (docs/DAILY_IDEAS.md), so trends, research and occasions are covered once. |
| Who gets it? | Off until an owner, admin or manager presses **Plan my week**. That plans the first week and keeps planning each week until turned off. |
| When is the picture made? | With the draft, so the owner approves the real post. |
| Later | "Plan my month". |

## One run

1. Take today's post ideas (queued now if missing) that are not used or dismissed.
2. Choose days: free days of the next 7, spread out. An occasion idea goes on its day or the closest free day before it. Time is 18:00, a suggested time until analytics exist.
3. For each: one image from the idea's prefill (the same path as Create), then a caption written from that picture, then a post on the calendar with `source = planner`.
4. The post is always `pending`, even when the plan was asked for by someone who can approve.

All the pictures are made at the same time, without taking up Create's limit of two at once, and each draft is saved as its picture finishes.

Places to post are the connected accounts, or Instagram when none is connected.

## Spend guards

Every drafted post costs one image and one caption call, approved or not.

- One unfinished plan per brand (partial unique index), and images and posts keyed by plan item.
- No new plan while 3 or more planned drafts wait for an answer.
- Weekly runs skip a workspace nobody has signed in to for 7 days.
- `STUDIO_DAILY_IMAGE_LIMIT` applies as for Create.
- A plan gives up after 30 minutes.

## Data and API

`planner_setting`, `post_plan`, `post_plan_item` in `apps/api/prisma/schema/planner.prisma`.

- `GET /planner`: setting, drafts waiting and the latest run. The client polls while it is queued or running.
- `POST /planner/week`: turn on and plan now.
- `PUT /planner` `{ enabled }`: turn weekly planning on or off.

The scanner (`plan.scanner.ts`) moves each open plan one step every 5 seconds under a database lease, and queues weekly runs.

## Not yet

Reels, monthly planning, choosing how many posts or which days, notifications that drafts are waiting, and cross-tenant integration tests for these tables.
