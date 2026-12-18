# Video director skill: integration notes

For the backend developer. The model does not read this file.

## Storyboard trial

Set `REEL_STORYBOARD_DIRECTOR_ENABLED=true` in the API environment and restart it. The trial loads the storyboard guides and the UGC style on startup, while keeping the approved idea, language and timing plan. Set the flag to `false` and restart to use the baseline prompt. Idea generation and scene rewrites still use their existing prompts.

For each test product, compare the same brief, selected idea, model and output budget. Record completion, truncation and any scene warnings before rendering representative cuts. Successful trial requests log as `reel.storyboard.director`, including model, latency and token usage.

## Prompt bundles

Only the storyboard bundle is wired into the trial.
| Task | System prompt |
|---|---|
| `reel.ideas` | SKILL.md + producer + writer + hooks |
| `reel.storyboard` | SKILL.md + all 5 roles + shots-and-moves + dialogue-timing + `styles/<style>` |
| `reel.scene.rewrite` | SKILL.md + writer + director + continuity + dialogue-timing |

The trial appends stable guidance to the storyboard system prompt. Keep the existing brand, brief and idea blocks in the user message. The loader includes only the files listed for the storyboard task.

## Contract
The API uses its existing schema in `reel-output.ts` and normalizes into the shared scene contract. The JSON schema in this folder is a reference.

The producer follows the app's fixed 15 s plan in the request (5+5+5 or 4+3+4+4).

## Free checks in code (instead of an LLM critic)
The storyboard normalizer requires scene durations to add up to the reel length. Scene cards show advisory warnings for spoken lines over the estimated word budget, on-screen text over six words, repeated shots and camera moves, cast changes across connected cuts, and dialogue without a cast member when clip audio is enabled. These checks also apply to storyboards from the baseline prompt.

## Motion-graphic
`styles/motion-graphic.md` is a visual style guide only. Animated text and product layers need a separate template and renderer.
