# Weekly auto planning

"Plan my week" turns today's daily ideas into picture posts with captions, spread over the next 7 days. Each one waits on Home for approval.

Read this before touching `modules/planner` or the Home approval cards.

## Configured plans (2026-12-17)

"Plan my week" opens a popup. The owner chooses the settings, reviews the plan, and only then drafts are made.

- **Content format.** Picture posts: single images, and carousels where an idea has `prefill.slides` (the approved strategy schedules them; the review shows the slide count before anything is made).  Reels are registered in the contract but switched off, and there is no reel handler. A format is offered only when its handler is registered on the server and its flag is on (`PLAN_FORMATS`).
- **Period.** Week is offered. Month is accepted by the server and switched on in the contract (`PLAN_PERIODS`) when the popup is ready for it.
- **Posts per day** (1 to 4, one day's ideas batch) and **posting days** (Monday to Sunday, several allowed).
- **Products**: the owner either lets AI pick each post's product from the brand's products (AI mode), or chooses a product, or none, for every post (manual mode). In AI mode the model answers with the id of the product it chose, which must be one of the brand's. A plan keeps one idea batch per day, keyed by the plan, with one idea per post about that post's product. Changing a post's product makes its idea stale until it is made again, and confirmation waits for that. Plans saved before this use the earlier shared daily batches.
- **Times**: one time for each post a day, in the brand's time zone (1 post: one time; 2 to 4 posts: one independent time each). Two posts cannot share a time. Plans saved before this had one time, and their later posts were an hour apart; they keep that.
- **Products and services.** All, or one or more chosen ones. Ideas for a chosen selection come from a batch that holds only those products, and the ideas prompt names them. A selection never falls back to other products.
- **Platforms.** One or more connected accounts. Each post target is made for each platform. A platform that is not connected is refused.

### Review, then drafts

1. `POST /planner/plans` (Idempotency-Key required) saves the settings as `building` and starts gathering ideas.
2. The scanner queues one ideas batch per day and waits for it. Slots that already have a post at that time are skipped, and days with no idea left are reported.
3. The plan is `review`. The owner can move a draft's day or time, remove it or restore it. Each change quotes the plan `version`, so an edit from a stale screen is refused.
4. `POST /planner/plans/:id/confirm` (with the version) queues the drafts. Confirming again is harmless. Nothing is published, and each draft still waits for approval on the calendar.
5. `POST /planner/plans/:id/cancel` drops a plan that has not been confirmed.

Only one plan may be open per brand: building, review, queued or running.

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

`planner_setting`, `post_plan`, `post_plan_item` in `apps/api/prisma/schema/planner.prisma`. The plan keeps a snapshot of its settings (`config`), its days (`from_day`, `to_day`), a `version`, and an `idempotency_key` per workspace. Items keep their `format`, `product_id` and `platforms`. Ideas batches are unique per brand, day, kind and product scope (`idea_batch.scope`).

- `GET /planner`: setting, drafts waiting, the latest run, and the plan under review (`review`).
- `POST /planner/plans`: create a configured plan (settings in the body, Idempotency-Key header).
- `PATCH /planner/plans/:id/items/:itemId`: move, restore or remove a draft under review (with `version`).
- `POST /planner/plans/:id/confirm` and `POST /planner/plans/:id/cancel`: with `version`.
- `POST /planner/week` and `PUT /planner`: the original weekly plan and its on/off switch. Plans made this way have no period and keep the original path.

The scanner (`plan.scanner.ts`) moves each open plan one step every 5 seconds under a database lease, and queues weekly runs. `PlanRunner` prepares a configured plan into review items, and after confirmation sends each item to the handler for its format (`PlanFormatRegistry`). Format handlers are the only place format-specific generation lives.

## Not yet

Reels (their handler is not written), switching on the month option in the popup, notifications that drafts are waiting, retrying a draft whose generation failed (it stays failed), and cross-tenant integration tests for these tables. Those tests need Testcontainers, which the development machine cannot run yet.
