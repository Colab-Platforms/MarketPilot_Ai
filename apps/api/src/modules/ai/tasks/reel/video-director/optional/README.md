# Optional appendix: not part of the default prompt

Nothing in this folder is loaded today. Each file adds output fields or an extra call, which makes requests and responses larger. Add a file only when the pipeline actually uses what it produces.

| File | Adds | Load it when |
|---|---|---|
| `screenplay.md` | per-scene `timeline` (text in and out, voice start) | `ass-captions.ts` and `voice-timing.ts` read per-scene cues |
| `prompt-engineer.md` | an LLM-written motion prompt per scene | you decide to let the LLM write clip prompts instead of composing them in code |
| `critic.md` | a review pass before rendering | after the free code checks in the main README, if judgement issues such as claims or tone still slip through |

Fields these files propose, all optional: `timeline`, `beat` (the scene's job in the story), `transition` (cut or match cut).
