# Screenplay timing (optional)
For each scene, add the following. All times are seconds from the scene's start, and -1 means none.
`"timeline": { "textInAt": s, "textOutAt": s, "voiceStartAt": s }`
- Text shows for at least 1.5 s and is gone by duration − 0.2. Hook and CTA text can run from 0.2 s to the end.
- Voice starts at 0.2 s or later and must finish in the scene: voiceStartAt + words ÷ 2.5 ≤ duration. Start it as the action it describes happens.
- These cues are exact, because FFmpeg applies them. Motion timing is not: video models follow the order of actions in a clip, not the seconds. So never put seconds in `action`.
