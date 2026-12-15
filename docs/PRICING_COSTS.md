# AI cost per step, for pricing

Data: development database, test usage up to 11 December 2026. Prices: OpenRouter public catalogue, 11 December 2026.

**Rupee figures** use ₹95 per US dollar (assumption, check the live rate) plus OpenRouter's roughly 5.5% fee on credit purchases.

**How to read the "Basis" column**
- **Measured**: provider-reported cost stored in our database.
- **Estimate**: token sizes × list price. Our database does not record this step.
- **List**: published price, never charged to us in the data.

## 1. Models in use

| Job | Model | Price (USD) |
|---|---|---|
| Copilot chat, reel ideas and storyboard, competitor ranking | Claude Sonnet 5.5 | $2 in / $10 out per 1M tokens |
| Website reading, daily ideas, captions, image concept, screening, search reading | Claude Haiku 5.5 | $0.10 in / $0.50 out per 1M tokens |
| Images, portraits, keyframes | Gemini Nano Banana 2.1 (fallbacks: Gemini 3.1 Flash Image, 3 Pro Image) | about $0.04 to $0.06 per image |
| Video clips | see section 4 | per second |
| Reel music | Lyria 3 clip preview | about $0.04 per track (estimate) |
| Reel voiceover | Sarvam Bulbul v4 Flash | ₹2 per 1,000 characters |
| Search embeddings | OpenAI text-embedding-3-large | about $0.13 per 1M tokens |
| Web search | Exa, through OpenRouter | about $0.007 per search |
| Web scraping | our own fetcher | no API fee |

Firecrawl is not used (ADR 0003), even though `.env` still has `CRAWLER_PROVIDER=firecrawl`.

## 2. One-time cost when a business signs up

| Step | USD | ₹ | Basis |
|---|---|---|---|
| Website scraping (about 6 pages) | 0 | 0 | Own server |
| Website reading: 3 profile calls and 1 product call | 0.01 | 1 | Estimate |
| Embedding the website text | 0.002 | 0.2 | Estimate (114k tokens across 9 brands) |
| Competitor discovery: 3 to 4 web searches and ranking | 0.059 (0.055 to 0.064) | 6 | Measured, 8 runs |
| Competitor research, per competitor opened | 0.003 | 0.3 | Estimate |
| **Total with 3 competitors** | **about 0.08** | **about 8** | |

## 3. Recurring actions

| Action | USD | ₹ | Basis |
|---|---|---|---|
| Daily ideas, one batch of 4 (posts or reels) | 0.0017 | 0.17 | Measured, 80 batches |
| Daily ideas, per active brand per month (2 batches a day) | 0.10 | 10 | Measured × 60 |
| Chat message, average | 0.034 | 3.4 | Measured, 57 runs |
| Chat message, no tool | 0.017 | 1.7 | Measured, 15 runs |
| Chat message using brand memory or profile (RAG) | 0.033 to 0.037 | 3.3 to 3.7 | Measured |
| Chat message, 90th percentile / most expensive | 0.049 / 0.070 | 4.9 / 7 | Measured |
| Chat message that also makes an image (chat + image) | about 0.11 | about 11 | Measured (0.042 + 0.068) |
| Image post, 1 option (concept + picture) | 0.050 | 5 | Measured, 38 jobs |
| Image post, 2 options | 0.100 | 10 | Measured, 18 jobs |
| Image post, 3 options | 0.166 | 17 | Measured, 1 job |
| Caption for a post | under 0.001 | 0.1 | Estimate |
| Reel trend search (cached 7 days per category and city, shared) | 0.009 | 1 | Estimate |
| Plan my week (3 image posts with captions) | 0.14 to 0.15 | 14 to 15 | Measured images (0.047 each) |
| Publishing and analytics | 0 AI cost | 0 | No model calls |

The chat figures include the system prompt, brand context, history, screening and follow-up suggestions. Input is about 13,000 tokens per message and is most of the cost. Images made from chat are billed separately.

## 4. Reels

### What a finished reel has cost so far (measured)

13 finished reels with every clip priced, about 18 seconds each, retakes included:
**median $1.58 (₹158), average $1.66, range $0.79 to $2.43.** They used a mix of video models.

### Step by step: one real reel (latest finished one)

| # | Step | USD | ₹ | Basis |
|---|---|---|---|---|
| 0 | Trend search (cached 7 days, shared) | 0.009 | 1 | Estimate |
| 1 | 3 reel ideas, one call | 0.040 | 4 | Measured |
| 2 | Storyboard, all 6 scenes in one call | about 0.056 | 6 | Derived from measured total |
| 3 | Cast portraits, 2 | 0.083 | 8 | Measured |
| 4 | Scene images, 6 | 0.268 | 27 | Measured |
| 5 | Scene video clips, 6 | 1.080 | 108 | Measured |
| 6 | Voiceover, 235 characters | 0.006 | 1 | List |
| 7 | Music | 0.04 | 4 | Estimate, may be missing from stored totals |
| 8 | Combining into one video (ffmpeg, our server) | 0 | 0 | No AI fee |
| | **Total** | **about 1.58** | **about 158** | |

Extras when the owner uses them: 3 more ideas $0.04, rewriting one scene under $0.001, redrawing an image about $0.045, re-rendering a clip at the video model's rate.

Parts that do not depend on the video model, for a typical reel (about 6 images): **about $0.43**.

### Whole reel by video model (20 billed seconds, no retakes)

| Video model | Per second (720p, no audio) | Whole reel USD | ₹ | Our history |
|---|---|---|---|---|
| Grok Imagine 1.5 Lite | $0.032 | 1.07 | 107 | 60 clips |
| Veo 3.1 Fast | $0.08 | 2.03 | 203 | 1 clip |
| Wan 3.0 | $0.10 list ($0.072 measured) | 2.43 | 243 | 31 clips, latest in use |
| Grok Imagine 1.5 | $0.14 | 3.23 | 324 | 1 clip |
| Kling 3.0 Std (Higgsfield) | about $0.16 in the 20 Nov test; list may now be about $0.07 | 3.63 | 364 | 18 clips, cost not recorded |
| Seedance 2.5 | about $0.23 to $0.26 | 5.05 | 506 | 12 clips, cost not recorded |

Notes:
- Retakes add cost: we averaged 1.3 clip takes per scene.
- Kling 3.0 Std on OpenRouter ($0.42 for a 3 to 5 second clip, 6 clips) is first in the default `VIDEO_MODELS` chain but is no longer in OpenRouter's video catalogue, so Wan 3.0 is effectively the default.
- Grok Lite is not in the default chain. Compare its quality before pricing on it.

## 5. Draft plans

These allowances are proposals for discussion. Cost assumes the customer uses the full allowance. Margin is after AI cost and about 2.4% payment gateway fee, on the price before GST. Hosting, database, media storage, email, support and sales are **not** included.

| | Starter | Growth | Pro |
|---|---|---|---|
| Price per month, before GST | ₹999 | ₹2,999 | ₹7,999 |
| Image posts (including Plan my week drafts) | 20 | 40 | 80 |
| Chat messages | 60 | 150 | 400 |
| Reels | 0 | 4 | 12 |
| Daily ideas | yes | yes | yes |
| AI cost, Wan 3.0 reels | ₹322 | ₹1,703 | ₹4,701 |
| Margin, Wan 3.0 reels | 65% | 41% | 39% |
| AI cost, Grok Lite reels | ₹322 | ₹1,158 | ₹3,066 |
| Margin, Grok Lite reels | 65% | 59% | 59% |

Suggested credits, roughly in line with cost: chat message 1, image 2, reel 70 on Wan 3.0 or 30 on Grok Lite. Sell extra reels as top-ups.

## 6. Risks to settle before launch

1. **Limits are far above any plan price.** Today's guards allow 40 images and 120 video seconds per workspace per day, which is up to about $60 a month in images and $360 a month in Wan video. Chat has no spend limit in these guards. Plans need credit enforcement.
2. **Some costs are not recorded.** Website reading, captions, trend search, competitor research, embeddings and Higgsfield clips have no stored cost. One usage ledger for every AI call would fix this.
3. **The sample is small and from testing.** Real customers will have longer chats and different retake rates.
4. **Chat can be made cheaper.** Prompt caching is not used; Sonnet cached input costs $0.10 against $2 per 1M tokens. Expect a meaningful saving, to be measured.
5. **Reconcile with the OpenRouter activity export** before final prices. It lists every request, including failed ones. Sarvam and Higgsfield have their own dashboards.

## 7. Final reel cost, 15 and 30 seconds (all steps combined)

Assumes 5 scenes for 15 s and 8 scenes for 30 s, 2 cast members, 720p list prices. "With redos" adds 30% on scene images and video clips.

| Step (₹) | 15 s | 30 s |
|---|---|---|
| Trend search, 3 ideas, storyboard | 11 | 13 |
| Cast images (2) | 8 | 8 |
| Scene images (5 or 8) | 23 | 36 |
| Voiceover and music | 5 | 5 |
| Combining (our server) | 0 | 0 |
| **All steps except video** | **46** | **62** |

| Video model | 15 s total ₹ | 15 s with redos ₹ | 30 s total ₹ | 30 s with redos ₹ |
|---|---|---|---|---|
| Grok Imagine 1.5 Lite | 96 | 118 | 161 | 201 |
| Wan 3.0 | 196 | 248 | 363 | 464 |
| Veo 3.1 Fast | 206 | 261 | 319 | 407 |
| Grok Imagine 1.5 | 261 | 333 | 491 | 631 |
| Kling 3.0 Std (Higgsfield) | 287 | 365 | 544 | 699 |
| Seedance 2.5 | 509 | 655 | 803 | 1,036 |

Veo and Seedance bill at least 4 seconds per clip, so their 15 s reel is billed as 20 s and their 30 s reel as 32 s.
