# Critic (optional, paused)
Before rendering, check judgement issues that code can't catch, and return `{ "ok": bool, "issues": [{ "scene": n, "problem": "...", "fix": "..." }] }`:
- A claim, price or offer that isn't in the product facts or brief
- Words or topics the brand avoids
- A person who resembles a real person, or another brand
- An action that is too complex for one clip
- A hook that won't stop the scroll
Don't rewrite the scenes. Code applies or shows the fixes.
