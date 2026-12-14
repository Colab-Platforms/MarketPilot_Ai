# MarketPilot Video Module Statement of Work

**Draft for review · 4 December 2026**

## Objective

Give users a way to turn a product brief into a vertical reel they can review, edit, and export. Preserve product and brand details, let users revise one scene at a time, and reuse existing clips when they edit on-screen text or styling.

This SOW covers Reel Studio from storyboard and keyframes through clip generation, audio, and final export. The existing Reel Studio design and ADRs provide background. The current implementation below reflects the working tree reviewed for this draft. [Reel Studio design](REEL_STUDIO.md) · [Video generation](adr/0011-reel-video-generation.md) · [FFmpeg assembly](adr/0012-reel-assembly-ffmpeg.md) · [Music and voiceover](adr/0013-reel-music-and-voiceover.md)

## Work implemented in the project

| Area | Current capability |
| --- | --- |
| Reel planning and preview | The user can choose an idea, edit the storyboard, review scene keyframes in an animatic, and generate clips for individual scenes. |
| Image-to-video | Each clip starts from the selected keyframe and uses a motion prompt built from the scene action, camera direction, and duration. The OpenRouter adapter requests vertical 720p video. |
| Provider integration | A shared video interface supports OpenRouter and Higgsfield. `VIDEO_MODELS` defines the ordered model chain. Eligible failures can move a clip to the next configured route. |
| Background jobs and storage | A database scanner submits and polls clip jobs, stores completed clips, and records timing and provider-reported cost where available. The reel visual service applies a configurable workspace limit on generated video seconds. |
| Scene-level editing | Clips are tracked as takes. The clip inputs include the selected keyframe and motion brief. On-screen text is passed separately to assembly, so a text-only edit can reuse the selected clip. |
| Final reel export | FFmpeg trims and joins selected clips, burns in on-screen text, and mixes audio. The final H.264 MP4 is 1080 × 1920 and is saved as a reel asset. The export dimensions describe the final file. OpenRouter clip generation currently requests 720p source footage. |

The implementation is documented in the [clip prompt](../apps/api/src/modules/ai/tasks/reel/reel-clip-prompt.ts), [video service](../apps/api/src/modules/ai/video.service.ts), [video configuration](../apps/api/src/config/env.ts), [clip scanner](../apps/api/src/modules/studio/reels/visuals/clip.scanner.ts), [assembly inputs](../apps/api/src/modules/studio/reels/assembly/assembly-inputs.ts), and [export worker](../apps/api/src/modules/studio/reels/assembly/assembly.scanner.ts).

## Current work in progress

The working tree adds scene-level audio choices. A scene can request spoken dialogue or ambience from the video model, or use a separately generated voiceover during assembly. The changes span storyboard generation, the scene editor, model routing, clip preview, and the FFmpeg mix. The working tree also adds a specific error for incompatible keyframes on the OpenRouter video route. [Scene editor](../apps/web/src/features/reels/scene-form.tsx) · [Clip preview](../apps/web/src/features/reels/visual-frame.tsx) · [FFmpeg assembly](../apps/api/src/infra/media-assembly/ffmpeg-assembly.adapter.ts)

Native audio routing still needs a decision and end-to-end validation. The working-tree configuration includes OpenRouter Seedance 2.5 Flash, and the adapter can pass an audio request. The service currently allows only OpenRouter Veo 3.1 Fast and Higgsfield Seedance 2.5 for scenes requesting native audio. Veo is absent from the default list in the reviewed working tree. As a result, the default chain relies on the Higgsfield Seedance route for these scenes when that adapter is configured. Confirm the intended routes and align the service, defaults, and tests before release. [Video configuration](../apps/api/src/config/env.ts) · [Video service](../apps/api/src/modules/ai/video.service.ts) · [OpenRouter adapter](../apps/api/src/infra/llm-providers/openrouter-video.adapter.ts)

**Verification baseline.** The focused run passed 47 of 48 tests across six suites. The failing test expects OpenRouter Seedance 2.5 to handle native audio, while the service selects Higgsfield Seedance. Live provider generation and final playback remain to be verified. [Routing test](../apps/api/src/modules/ai/video.service.spec.ts#L98)

## Proposed delivery plan

| Phase | Deliverables | Acceptance criteria |
| --- | --- | --- |
| 1. Stabilize video and audio | Align model configuration and routing. Validate model-specific duration, aspect ratio, and audio support. Verify provider fallback, stored clips, and final assembly. | An image-to-video scene completes and exports. A native-audio scene reaches an eligible route or shows an actionable error. A short clip requests a supported duration and is trimmed to the scene length. The final reel plays with captions in sync and each scene uses its chosen audio source. |
| 2. Add animated on-screen text | Add a per-scene `Text animation` option with `Static` and `Fade in`. Render it in the existing assembly layer and include it in the final-render inputs. | Existing scenes default to `Static`. A fade appears at the correct scene time and stays inside the vertical safe area. Editing the text or animation creates an updated export using the same clip take and makes zero new video-generation requests. Verify English and Hindi text in the exported reel. |
| 3. Pilot AI-generated motion graphics | Add a `Motion Graphics` scene option. Use a designed first frame and a prompt describing graphic movement. Pilot a product reveal and an abstract animated background. Render exact offer text and calls to action during assembly. | Compare Seedance 2.5 Flash and Veo 3.1 Fast using the same keyframes and prompts where supported. Review product appearance, unwanted changes, motion quality, room for overlays, latency, and cost. Use the pilot results to choose a model for this scene style. |
| 4. Optimize quality and cost | Track generation results by model and scene type. Use the results to tune model order, duration, and resolution. Consider reusable logo and end-card templates once the first overlay is validated. | Record acceptance rate, retries per accepted clip, time to an exportable reel, and cost per accepted clip. Compare against the baseline before changing defaults. Verify that a single-scene regeneration preserves the other selected clips. |

## Scope and decisions

- **First planned release** covers stable clip and audio routing plus animated text in the existing Reel Studio export. AI motion graphics come next as a pilot.
- **Deferred from this SOW** are a full timeline editor, a template marketplace, publishing changes, and a replacement rendering stack.
- **Dependencies** include configured provider access for live tests, representative product keyframes and brand assets, and an environment with FFmpeg and the bundled caption fonts.
- **Open decisions** include the supported native-audio model order, the sample set and budget for paid pilot runs, and quality and latency thresholds for changing defaults. Owners, dates, and budget commitments are pending review.
