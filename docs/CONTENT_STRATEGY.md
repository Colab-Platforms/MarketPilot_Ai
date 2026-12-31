# Content strategy

Status: phase 1 built, 2026-12-28 (proposed 2026-12-25). Section 13 says what is left; section 14 records the decisions.

Read this before building `modules/strategy` or changing how ideas, captions, hashtags, chat or the planner choose what to make.

## 1. Problem

The Brand Brain knows each business, but nothing decides what mix of content that business needs. Every brand gets the same shape, 4 post ideas and 4 reel ideas a day (`docs/DAILY_IDEAS.md`), filled with its own products. One owner wants awareness, another product pictures, another multi-picture posts.

A content strategy says, for one brand: which pillars to post about, in which formats, how often, and in what voice and look. Once approved, the platform follows it by default. The owner can change it at any time.

## 2. Principles

1. **Structured data first.** The screen and the PDF are views of the stored strategy. Generation reads the data, never the PDF.
2. **AI proposes, code decides.** Code sets the allowed ranges (pillar count, mix, volume, credits). AI chooses inside them and explains why.
3. **Only recommend what can be made and afforded.** Formats the platform cannot generate, and volumes the plan's credits cannot cover, are left out.
4. **No invented facts.** No invented testimonials, offers, claims, follower counts or competitor numbers.
5. **Default, not a cage.** A direct request ("make a flash sale post today") is carried out, even outside the strategy.
6. **No promised results.** No follower, reach or sales targets presented as expected outcomes.

## 3. User journey

1. **Popup on Create**, the first time: "Build your content strategy", with "Later". After "Later", a card on Create keeps the entry point.
2. **Short form**, mostly pre-filled from onboarding and the profile.
3. **Generating** (a background job, with loading and failure states).
4. **Review the draft.** Change pillar names, themes, counts and posting days, then save. No AI is used. Changing the goal builds a new draft.
5. **Approve** (owner or admin). The platform follows it from then on.
6. **View or download** as a PDF.
7. **Update** at any time. A review reminder appears after 30 days.

Until a strategy is approved, everything behaves as it does today.

## 4. Intake form

Show each known answer filled in for the owner to confirm. Changes are saved to the profile field, so nothing is asked twice.

| Question | Pre-filled from | New |
|---|---|---|
| Main goal of your content | `primaryObjective` | |
| Other goals | `secondaryObjectives` | |
| Who you want to reach, and where | `audienceSummary`, `customerReach` | |
| Where you post | `preferredChannels`, connected accounts | |
| Social profile links | profile social fields | |
| Followers on each | connected account, else typed | yes |
| How often you post now | | yes |
| What has worked for you (optional) | | yes |
| What you can provide: product photos, customer reviews, someone on camera, shop or behind-the-scenes photos, none | partly from products and library | yes |
| How many posts a week you can review | | yes |
| Tone (language comes from the profile) | `toneOfVoice` | |
| Topics to avoid | `topicsToAvoid` | |

Each follower count is stored with its source (`connected` or `typed`) and date. Reading the count from a connected account is not built yet; check current Meta documentation for the fields and permissions first.

## 5. Current standing

Calculated in code from the intake, not by AI. Starting thresholds, to tune with real users:

| Stage | Followers (largest account) | Emphasis |
|---|---|---|
| New | under 500 | Awareness and a regular habit |
| Growing | 500 to 5,000 | Awareness plus trust and engagement |
| Established | over 5,000 | Room for more product and offer content |

## 6. Pillars

A strategy has 3 to 5 pillars. Each takes a different category and together they cover at least three of the four groups. The catalogue the model is given is `packages/contracts/src/strategy/categories.ts`.

| Group | Category | Id |
|---|---|---|
| Brand building | Brand storytelling | `brand_story` |
| Brand building | Lifestyle and brand identity | `lifestyle` |
| Brand building | Culture and behind the scenes | `behind_the_scenes` |
| Educational | Educational and informative | `educational` |
| Educational | Industry insights and thought leadership | `insights` |
| Educational | Tips and problem solving | `tips` |
| Product and sales | Product and service showcase | `showcase` |
| Product and sales | Promotion and conversion | `promotion` |
| Product and sales | Social proof and testimonials | `social_proof` |
| Engagement and community | Interactive and engagement | `interactive` |
| Engagement and community | Community and user-generated content | `community` |
| Engagement and community | Entertainment and trending | `entertainment` |

| Part | Meaning |
|---|---|
| Name | A name of its own for this business, not the category name |
| Category | One of the twelve above |
| Themes | 3 to 5 narrow subjects naming real products, questions or occasions |
| Examples | 3 posts the business could publish next week |
| Formats and counts | Image posts by the week, reels by the month |
| Messaging and creative direction | Angle, call to action and look |
| Needs | What the owner must provide before the pillar can run |
| State | `active` or `paused` |

Code adds needs whatever the model says: `social_proof` and `community` need real customer reviews, `behind_the_scenes` needs real photos. A pillar whose needs are not met is paused and says what is missing.

Selling categories (`showcase`, `promotion`) are capped at 40% of the week for a new brand and 50% otherwise.

Format (image, carousel, reel) and purpose (pillar) are separate. Any pillar can use any format that suits it.

Strategies written with the earlier four types are mapped to categories when read.

## 7. Volume and credits

Approximate cost, from `docs/PRICING_COSTS.md`: single image 1 credit, carousel 1 credit a picture, product reel about 32 credits (measured range about 16 to 50). A month is 4.3 weeks.

Images are planned by the week and **reels by the month**: one reel a week costs about 138 credits a month, so weekly whole numbers would allow Starter either none or too many.

The example above is about 170 credits a month, which is over Starter's 150. With 3 reels a month and an image in the fourth week it is about 130, leaving a little for chat and retakes.

Code must:

- Estimate monthly credits for every draft and every edit, and show the number.
- Fit the recommendation to the plan, leaving headroom for chat and retakes.
- Recommend no reels on Free (`videoGeneration: false`).
- Warn, and allow, when an owner's edit goes over the monthly credits.
- Cap the weekly total at what the owner said they can review.

## 8. What the strategy contains

1. Current standing: stage, followers with their source, posting habit, gaps.
2. Goal and audience.
3. Positioning: the brand's.
4. Competitors' positioning, from verified `brand_competitor` rows. Their follower counts and posting mix appear only when we actually have them.
5. Pillars and themes.
6. Content mix across the four groups.
7. Recommended formats and a four-week schedule (day, pillar, format).
8. Messaging and storytelling approach.
9. Creative direction and visual references.
10. Which pieces suit boosting as ads (the platform does not run ads yet).
11. Estimated monthly credits.
12. What the owner should provide.

**PDF:** a print-styled page saved from the browser, as invoices do (`/invoice/[id]`). No new library. The web page is the primary view.

## 9. How the platform follows it

| Feature | Change |
|---|---|
| Daily ideas | Code picks the pillar and format for each slot from today's schedule; AI writes within the pillar's themes |
| Ideas row | Still 4 and 4. Today's scheduled ideas come first, marked "Planned today"; the rest are alternatives from other pillars. Cards show the pillar |
| Create | "Use" carries the pillar into the image or reel brief, including its creative direction |
| Captions and hashtags | Receive the pillar's messaging and the brand's voice |
| Chat | Receives a short strategy summary in its brand context; can explain it and suggest changes |
| Plan my week | Fills the week from the schedule |
| Calendar | Phase 4: posts keep their pillar; manual posts may pick one or none |

All reads go through `MemoryService`. Keep the context summary short (about 200 tokens) because chat input is most of its cost. Check during implementation that each caption, hashtag and chat path goes through brand context.

When a strategy is approved, today's ideas are rebuilt if none has been used; otherwise it applies from the next batch.

Chat does not change an approved strategy by itself. It proposes a change and the owner approves it.

## 10. Data model

This changes the Brand Brain, so it needs approval before building (`CLAUDE.md`, working agreements). All tables carry `workspace_id` and `brand_id` with row-level security.

**`brand_strategy`**: one row per version.

- `version`, `status` (`generating`, `failed`, `draft`, `approved`, `superseded`)
- `intake`: the answers used, with follower counts and sources
- `document`: stage, positioning, competitor summary, mix, weekly schedule, messaging, creative direction (validated by a Zod schema)
- `estimated_credits`, `approved_by_user_id`, `approved_at`, model, cost, idempotency key
- At most one `approved` and one open draft per brand

Pillars are stored inside `document` rather than in a table of their own. Each has a `key` that stays the same across versions so results can be compared.

**Added columns:** `pillar_key`, `pillar_name` and `planned` on `daily_idea`. A pillar on `post` comes with phase 4.

Approved versions are never edited. A change makes a new version that applies to new content only; existing drafts and scheduled posts stay as they are.

## 11. API and code

| Endpoint | Does |
|---|---|
| `GET /strategy` | Current approved strategy and any draft |
| `GET /strategy/intake` | The form with pre-filled answers |
| `POST /strategy` (`Idempotency-Key`) | Saves answers and builds a draft |
| `PATCH /strategy/:id` | Edits a draft (with `version`) |
| `POST /strategy/:id/approve` | Approves it |
| `POST /strategy/revise` | Makes an editable copy of the approved version |

- Contracts: `packages/contracts/src/strategy`.
- AI: task `strategy.generate` in `modules/ai/tasks/strategy`, one structured call; output validated, then checked by code against the ranges.
- API: `modules/strategy` for the form, job and approval; the table is read and written only by `StrategyStore` in `modules/memory`. The rules code enforces are in `modules/strategy/plan-content.ts`, and the choice of pillar for each idea in `modules/studio/ideas/strategy-slots.ts`. The planned strategist agent (`docs/COPILOT_AGENT.md`) uses this service rather than adding a second one.
- Web: `features/strategy`, including the popup, form, review screen and print page. All screens need loading, empty, error and success states and a 360 px layout.

**Cost to the owner:** the first strategy is free. Rebuilds are limited (proposed: 3 a month).

## 12. Generation support needed

| Format | Today | Work |
|---|---|---|
| Single image with a product | Works | None |
| Single image without a product | Works. Product-free instructions and brand creative recipes; a pillar's `usesProduct` covers its pictures only, so a brand pillar with reels keeps brand pictures | Better layouts for quotes, tips and questions |
| Carousel | Can be published, not generated | New flow: slide plan (cover, points, closing), then 3 to 5 pictures in one consistent style; review and redo per slide |
| Product reel | Works | None |
| Brand reel (no product) | Not possible: creating a reel requires a product | New brief and storyboard path without a product |
| Stories and polls | Not supported | Later; check Meta's API first |

## 13. Phases

**Phase 1: strategy drives content.** Data model, intake, generation, review, approval, PDF; ideas, captions, hashtags and chat follow it. Recommends only single images and product reels.

Done when:

- An owner can go from popup to approved strategy and download it.
- Over a week, scheduled ideas match the approved pillar counts.
- A brand with no reviews gets no testimonial content.
- A Free workspace is never recommended reels.
- With no approved strategy, behaviour is unchanged.
- Cross-tenant tests cover the new tables.

**Carousels (built, ahead of phase 2).** Create > Images > Carousel makes 3 to 7 slides: `carousel.plan` writes them, the cover is drawn, and the other slides are drawn with the cover as their reference. It is one `studio_generation` with `input.slides` set; output order is `created_at`. A pillar has `carouselsPerMonth` (counted in credits as 5 images each). On a scheduled carousel day one daily post idea carries `prefill.slides`, so Use, Plan my week and the planner all make a carousel from it; the copilot's `image.generate` takes `slides` when the owner asks. Plan my week also gives each of its posts a pillar.

**Phase 2: new formats.** Carousel generation, better no-product images, brand reels. Each one becomes recommendable when it ships, and owners are offered an updated strategy.

**Phase 3: weekly execution.** "Plan my week" follows the schedule, with carousel and reel handlers (it makes single images only today).

**Phase 4: learning.** Planned against published per pillar, suggested changes from results, and uploading the owner's own strategy.

## 14. Decisions (2026-12-28)

| Question | Decision |
|---|---|
| Daily ideas once a strategy exists? | Keep 4 and 4; scheduled ideas first |
| Free plan? | Gets a strategy, without reels |
| Creator accounts? | Businesses first. Reels need a product today, so creators would get images only until brand reels ship |
| Approval required before it applies? | Yes |
| Who approves? | Owner or admin |
| Rebuild limit? | 3 a month |

## 15. Risks

- **Generic strategies.** Test generation against a set of different businesses and compare the results.
- **Thin profiles.** Ask for the missing facts instead of guessing.
- **Claims in regulated categories** (health, supplements, finance). Use only claims the owner has confirmed.
- **Carousel consistency and Indian-language text** on images. Prove these early in phase 2.
- **Owners ignoring the plan.** Measure how many scheduled ideas are used.
