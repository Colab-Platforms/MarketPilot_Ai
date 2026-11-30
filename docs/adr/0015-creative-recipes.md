# ADR 0015: Creative director step and design recipes for post images

Status: accepted, 2026-11-30. Builds on ADR 0008 (image generation), 0010 (feedback) and 0014 (learning loop).

## Context
Generated posts looked alike: the same headline on top, product in the middle, "Shop now" pill at the bottom. The cause was our own prompt: seven fixed layouts, one "promotional post" direction with badges and buttons, and style references that pull new images toward old ones. The image model went straight from the owner's brief to its default advert look.

Taking references from Pinterest or similar sites was considered and rejected. Scraping breaks their terms, and sending another designer's post to the image model as a reference invites close copies of a specific work. Styles and patterns are free to use; specific works are not.

## Decision
- **Design recipes** (`modules/ai/tasks/image-concept/recipes.ts`): our own library of ways real people make posts (handwritten tag, sticky note, polaroid collage, chalkboard menu, festive frame with real diyas and marigolds, magazine cover, phone snapshot, hands at work, and more), written as direction, never as reference images. Each has the design styles it fits, category words and occasion words. It starts with 24 and grows by editing the file.
- **Picking candidates** (`studio/images/recipe-picker.ts`, deterministic): only recipes that fit the design style; points for matching the business category and the occasion in the request; a smoothed like rate from this brand's ratings of images made with each recipe; a penalty for the brand's last 6 recipes; a little randomness. The top `max(4, options + 2)` go to the creative director.
- **Creative director** (`image.concept@1`, writing tier, one structured call): for each option it picks a different recipe and writes a concrete scene, a text treatment and, only when the owner gave no headline and the design shows text, a headline of up to six words. The JSON schema restricts `recipeId` to the candidates; normalisation drops duplicates and unknown recipes. Learned image guidance (ADR 0014) goes into this call too.
- **Image prompt `image.generate@7`**: a concept replaces the fixed layout and option direction. The designed style no longer asks for badges, patterns or frames. A new rule asks for a made-by-a-person look (real surfaces, natural light and shadows, slight imperfection, no plastic gloss or floating products). Buttons appear only when the owner asks for one; the copilot tool now says so.
- **Fallback**: if the creative director fails or the text model is unavailable, the job carries on with the fixed layouts. It is never a reason for an image to fail.
- **Tracking**: `studio_output.recipe_id` records the recipe each image followed, and `studio_generation.concepts` stores the concepts with their prompt version. Ratings of those images feed the like rate above, so each brand drifts toward the recipes it likes.

## Consequences
- One extra text call per image request (about one cent or less on the writing tier) and a few seconds before images start.
- An owner's headline is never replaced. A concept headline is in English, like the previous default.
- Not built yet: owner-chosen inspiration. The owner uploads an image they like, a vision model turns it into a text style description, and only that text reaches the prompt, never the image.
- The recipe name is not shown in the UI yet. Showing it ("Style: Polaroid collage") would help owners say what they like.
