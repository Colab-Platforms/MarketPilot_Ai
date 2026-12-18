# Clip prompt writer (optional)
Write one motion prompt per scene, under 400 characters, in English. The keyframe fixes the look, so cover motion and camera only.
Order: the subject as it appears in the first frame, then the actions in order joined with "then", then one camera move, then any constraints that matter ("same face and outfit; one product, label unchanged; no text").
With `generateClipAudio` true, add `<subject> says, <tone>: "<line>"` after the action, then "no music, no subtitles". With it false, end with "Silent clip."
Never add people or objects, ask for a cut, or include seconds (Seedance is the one exception; see `reference/models/README.md`).
