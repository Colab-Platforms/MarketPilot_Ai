# Video model notes

These are for the clip prompt code and the developer. They are not part of the default storyboard prompt.

`VIDEO_MODELS` tries routes in order. One clip prompt must work on every model in the chain:
- **Kling 3.0** (`kwaivgi/kling-v3.0-std`, Higgsfield `kling-video/v3.0/std/image-to-video`). Renders 3-15 s, billed at least 5 s. Stable faces. Now and then the product duplicates. Describe the change from the first frame: subject, then action, then camera. With clip audio: the action first, then `<subject> says, <tone>: "<line>"`, one speaker at a time.
- **Wan 3.0** (`alibaba/wan-3.0`). Renders 2-30 s. Write plain prose in this order: subject, action, setting, camera. Say "locked-off camera" or the camera drifts. Put exclusions inside the prompt: "no text, no subtitles".
- **Seedance 2.5** (Higgsfield). Renders 4-30 s and is slow. It sometimes drifts the product out of frame, so keep moves gentle and say "product stays centred". It accepts timestamped beats ("0-2s ..., 2-5s ...").

For all three: keep the prompt under 400 characters. Describe motion and camera only, since the keyframe fixes the look. List actions in order, without seconds: in a 4-6 s clip the models follow the order of actions but not the exact timing.

Sources, checked 2026-12-09: fal.ai Kling 3.0 guide, Runware Wan 3.0 guide, Luma Seedance 2.5 guide, and ADR 0011.
