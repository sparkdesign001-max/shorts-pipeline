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

## paper-map, space-scale

Also from artemnovitckii/claude-animation-skills (MIT, `animate/LICENSE-artemnovitckii`), commit e225238:
- `paper-map` keeps the `vox` skill's style kit (paper, lamps, halftone cut-outs, folded relief map, pins, yarn,
  headline card) and replaces its one scene ("why planes avoid Tibet") with one built from the spec. To render on CPU
  it takes fewer soft-shadow and depth-of-field samples, smaller shadow maps and no 2x supersampling, and it is drawn
  at 15 fps. `world.json` (coastlines and relief) is Natural Earth and NOAA ETOPO1, public domain. Fonts: Archivo Black
  and Newsreader (SIL OFL).
- `space-scale` keeps the `kurzgesagt` skill's look (GSAP + SVG) and replaces its one scene (planets between Earth and
  the Moon) with any list of bodies drawn to scale. Fonts: Poppins 500/600 (SIL OFL).

## diorama

Our own 3D style (`animate/diorama/template.html`, three.js from npm), modelled on the look of 3D "how it works" reels: a toy-like world built from code, machines that move, glowing flows and pill labels. Spec: `animate/diorama/SKILL.md`, example: `animate/diorama/examples/hand-pump.json`. Its captions (one word in a black pill near the top) use Nunito Black (`fonts/Nunito-Black.ttf` and `fonts/nunito-latin-900-normal.woff2`, SIL OFL, see `fonts/OFL-nunito.txt`).
