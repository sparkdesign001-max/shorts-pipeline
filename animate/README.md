# Animation templates

`breakdown`, `graph`, `map-route`, `minimal-graphics` and `stick-figure` are copied unchanged from
[maverickmaltin/claude-animate-skills](https://github.com/maverickmaltin/claude-animate-skills) at commit `69c7117`
(MIT, see `LICENSE`). Each folder has the skill's `template.html` (the animation), its `SKILL.md` (the spec format,
which the pipeline also hands to Gemini) and its examples. `zachdfilms` is left out: it needs a paid Higgsfield account.

The pipeline renders them in `src/animate/clip.ts` the same way the skills' own `render.py` does, except that three.js
and MapLibre GL are served from `node_modules` instead of a CDN.

`fonts/Poppins-Bold.ttf` (SIL Open Font License, see `fonts/OFL-poppins.txt`) is the caption font.

## line-tree, line-steps, line-graph

From [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) (MIT, commit 53f914f, `animate/LICENSE-artemnovitckii`): the `dan-koe`, `minimalistic-graphics` and `graph` skills, renamed. Their HyperFrames templates are used unchanged; `defaults.json` holds each skill's default spec, and `src/animate/clip.ts` fills in `__SPEC__` and `__DURATION__` and seeks the GSAP timeline frame by frame. GSAP comes from npm (standard no-charge license). Fonts: Poppins and Inter (SIL OFL).
