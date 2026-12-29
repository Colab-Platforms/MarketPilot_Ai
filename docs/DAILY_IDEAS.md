# Daily ideas

Every brand gets 4 new post ideas and 4 new reel ideas each day, shown at the top of Create. Each idea is about a different product or service (ADR 0017), says why it fits today (a trend, an occasion, a competitor gap, the season), and fills the Create settings in one tap.

Read this before touching `modules/studio/ideas`, the `ideas.*` AI tasks or the ideas row on Create.

With an approved content strategy, each idea belongs to a pillar and today's scheduled ones come first (`docs/CONTENT_STRATEGY.md` section 9). The rules below still apply.

## Decisions (2026-12-02)

| Question | Decision |
|---|---|
| When are ideas built? | A nightly job at about 05:00 IST for workspaces active in the last 7 days. If a batch is missing when someone opens Create, it is built then (build on visit). |
| How many? | 4 post ideas and 4 reel ideas per brand per day. No refresh. |
| Which days? | Today only. No week view; weekly planning belongs to the calendar. |
| Fewer than 4 products and services? | Spare slots become brand ideas (offer, behind the scenes, occasion greeting, customer trust). None is repeated. |
| Do ideas cost credits? | No. Credits are spent when an idea becomes images or a reel. |

## How a batch is built

1. **Find work.** A scanner (the same lease pattern as `clip.scanner.ts`) lists brands whose workspace had an `auth_session.last_used_at` in the last 7 days and that have no batch for today's IST date. It creates `idea_batch` rows as `queued`. A visit to Create does the same for that one brand when today's batch is missing.
2. **Claim.** A batch is claimed with a lease (`lease_until`), so two servers never build it twice. `unique(brand_id, day, kind)` makes creation idempotent.
3. **Gather inputs** (all read through `MemoryService`):
   - **Trends:** the shared weekly `trend_digest` for the brand's category and area (`ReelTrendService`, reused for posts).
   - **Occasions:** festivals and seasons in the next 14 days from a fixed calendar in `packages/contracts` (data, not AI).
   - **Competitors:** verified `brand_competitor` rows: offerings, price range, positioning. Their recent posts need Meta and come later.
   - **Brand:** products, offers, audience, voice and goals from the profile.
   - **History:** the last 14 days of ideas with their status (used, dismissed), so ideas do not repeat and lean towards what the owner picks.
4. **Pick the slots in code** (rule 3, AI proposes and code decides):
   - Score each product and service: best seller (featured), in stock, has photos, days since it last appeared in an idea.
   - Posts take the top 4 distinct ones. Reels take the next 4 when the brand has 8 or more; otherwise reels reuse the posts' choices with a different angle.
   - Missing slots become brand-idea slots.
5. **Write the ideas.** One AI call per kind (`ideas.post.daily`, `ideas.reel.daily`) gets the slots and inputs and returns 4 ideas. Each idea must name its reason (`trend`, `occasion`, `competitor`, `season`, `evergreen`) and point at an input we supplied by its id. The output is validated with Zod; an idea whose reason points at nothing we supplied, or of the wrong type, is dropped. When ideas are dropped the call is retried once and the fuller answer kept; the batch fails only when no idea survives.
6. **Save.** The batch becomes `ready` with its ideas, or `failed` with a message. Tokens and cost are recorded on the batch, as for images and reels.

## Data

Two tenant tables with `workspace_id`, `brand_id` and row-level security like every other tenant table. Schema in `apps/api/prisma/schema/ideas.prisma`.

- `idea_batch`: one per brand, IST day, kind (`post`, `reel`) and product scope (`all`, or the chosen products of a plan). Plans for future days build their batches ahead of time, up to a month out. Status (`queued`, `running`, `ready`, `failed`), lease, attempts, an input snapshot (trend digest id, occasions, competitor ids, chosen products) so a batch can be explained later, model, tokens and cost.
- `daily_idea`: 4 per batch. Position, product id (null for a brand idea) and product name at the time, title, hook, the why-now reason and its source, format, the Create settings it fills (`prefill`), and status (`new`, `used`, `dismissed`) with links to the image job or reel project it became.

Past days stay as history; they are what step 3 reads.

## API

- `GET /studio/ideas?kind=post|reel`: today's batch and ideas. Creates the batch if it is missing (build on visit). The client polls while it is `queued` or `running`.
- `POST /studio/ideas/:id/use`: marks the idea used and returns its prefill. For a post, the prefill fills the image settings. For a reel, it fills product, goal, length, language and notes (the idea itself), and the reel flow then proposes its usual three ideas shaped by it. Skipping that step, so the daily idea becomes the reel directly, needs a seed-idea option on reel creation and comes later.
- `POST /studio/ideas/:id/dismiss`: hides the idea.

## Screen

The "Post ideas for today" / "Reel ideas for today" row on Create (design: `docs/design/MarketPilot-netlify (8)/app/create`). Four cards: reason tag, format, title, one line, **Details** and **Use**. **Use** fills the settings panel and shows "From idea: …". While a batch builds, the row shows four skeleton cards; if it failed, a short message, and Create works as before.

## Where the code is

- Contracts: `packages/contracts/src/studio/ideas.ts` (API shapes) and `occasions.ts` (the occasion calendar; lunar dates are listed per year and must be added each year).
- Memory: `IdeaContextReader` behind `MemoryService.ideaContext`.
- AI: `modules/ai/tasks/ideas` (prompt, schema and the checks on every idea), tier `ideas.daily` = writing.
- Studio: `modules/studio/ideas`: `slot-picker.ts` (which products), `idea-signals.ts` (what may be cited), `idea-batch.runner.ts` (one batch), `idea.scanner.ts` (nightly queue and lease), `ideas.service.ts` and `ideas.controller.ts`.
- Web: `features/studio/ideas-row.tsx`, `ideas-api.ts`, and the `seed` prop on the image and reel settings forms.

## Not yet

- Competitors' recent posts (needs Meta, see the deferred connection note).
- A refresh or a week view.
