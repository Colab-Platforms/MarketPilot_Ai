# ADR 0014: Learning loop: event log, approved examples and learned preferences

Status: accepted, 2026-11-30. Owner-approved change to the memory data model. Builds ADR 0010 step 2.

## Context
The Business Brain stores and retrieves what the owner confirmed (profile, catalogue, website), but nothing the owner does with AI output reaches it, apart from image stars and likes choosing style references (ADR 0010). A brand that has used the product for six months gets about the same context as on day one. More vectors do not fix this: quality improves from feedback, distilled into a few rules the owner can see, and from the owner's own approved work used as examples (BUSINESS_BRAIN.md sections 4 and 6).

Captions do not exist yet. Everything here is generic, wired to images and reels now; the caption feature plugs in with one call.

## Decision
- **Episodic memory, `memory_event`.** Append-only (code never updates or deletes a row; brand deletion cascades). One row per thing the owner did with AI output: `image.rated`, `image.starred`, `reel.idea_chosen`, `content.reviewed`, `preference.kept`, `preference.removed`. Each carries the actor, the subject and a payload with what was generated and the decision.
- **Content reviews.** `MemoryService.recordContentReview` takes a kind (`caption`, ...), the generated text, the final text and the decision (`approved`, `edited`, `rejected`). Edits are reduced to deterministic signals (shortened, lengthened, removed or added emoji, removed or added hashtags), stored on the event.
- **Approved examples.** Approved or edited content and chosen reel ideas become `knowledge_chunk` rows (`entity_type = 'example:<kind>'`, one manual source `brand://approved-examples`), embedded by the existing pipeline. Default retrieval excludes them, so they never pose as business facts; `MemoryService.examples` retrieves them by similarity. A rejected review removes the subject's example. Images do not get text examples; their liked and starred images already act as style references.
- **Learned preferences.** After each event, a deterministic consolidator (no LLM, no queue) recounts recent signals and writes `memory_preference` rows with `source_type = 'feedback'`, a `confidence` (supporting signals over the window) and `evidence` (`{ supporting, window }`). Rules:
  - Images: a dislike reason seen at least 3 times in the brand's last 20 ratings becomes one prompt line. `not_my_style` has no line (style references handle it). If `too_busy` and `too_plain` both qualify, only the stronger one does; a tie gives neither.
  - Text, per kind: an edit signal in at least 3 of the last 10 approved or edited reviews and at least half of them becomes one prompt line. Opposite signals follow the same tie rule.
- **Statuses.** `candidate` means learned and applied, shown as "Learned from your feedback". `verified` means the owner chose Keep; it stays even if evidence fades. `rejected` means the owner chose Remove; the consolidator never brings it back. `stale` means evidence fell below the rule, so it is no longer applied.
- **Where it is applied.** Image guidance goes into `image.generate@6` as its own section. Text guidance becomes facts in `ContextBuilder`, so every text task (copilot, reels) gets it. Reel ideas get up to 3 past chosen ideas similar to the new brief (`reel.ideas@2`), as taste, not templates.
- **Owner control.** `GET /brand/learned`, `PATCH /brand/learned/:id { keep: true }`, `DELETE /brand/learned/:id`, shown in the Content preferences section. Owner, admin and manager can change them.

## Consequences
- Learned guidance is applied before the owner confirms it. That is ADR 0010's decision (visible, removable, never silent), and every image job stores its prompt, so any output can be traced to the lines it had.
- Confidence comes only from counted evidence, never from a model (BUSINESS_BRAIN.md section 6).
- The consolidator runs in the request process after commit and never fails the owner's action, like `syncEntities`. When a queue exists, it moves there unchanged.
- Performance outcomes (ADR 0010 step 3) arrive with Meta publishing and will weigh more than likes.
- Not measured yet: the like rate per prompt version before and after learned guidance is the first quality check.
