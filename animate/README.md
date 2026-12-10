# Animation templates

`breakdown`, `graph`, `map-route`, `minimal-graphics` and `stick-figure` are copied unchanged from
[maverickmaltin/claude-animate-skills](https://github.com/maverickmaltin/claude-animate-skills) at commit `69c7117`
(MIT, see `LICENSE`). Each folder has the skill's `template.html` (the animation), its `SKILL.md` (the spec format,
which the pipeline also hands to Gemini) and its examples. `zachdfilms` is left out: it needs a paid Higgsfield account.

The pipeline renders them in `src/animate/clip.ts` the same way the skills' own `render.py` does, except that three.js
and MapLibre GL are served from `node_modules` instead of a CDN.

`fonts/Poppins-Bold.ttf` (SIL Open Font License, see `fonts/OFL-poppins.txt`) is the caption font.
