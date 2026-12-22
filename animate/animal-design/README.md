# Animal design reels ("You Built That")

The series: *"You build an animal that... But now <problem>. So you <design fix>..."* repeated beat by beat, ending on
*"You just built a <animal>."* (no "God did" line). One 3D scene per animal, made in code with three.js and rendered on
the CPU (SwiftShader), with depth of field, bloom and a film grade.

Each animal is a **kit** in its own folder:

- `scene.html`: the scene. Deterministic: `window.render(t)` draws the frame at `t` seconds. The pipeline inlines the
  timeline (`window.TL`: line starts and lengths, caption words, keywords, end) where the page has `/*TL*/null`, and
  serves `/fonts/*` and `/vendor/three/*`. Every shot is timed to a line index (`L(i, offset)`).
- `kit.json`: `lines` (the default script), `voice` / `speed` (Kokoro), `gapBefore` (extra pause before a line),
  `endPad`, `bigWord` (the last caption, drawn big), `keywords` (yellow caption words), `cuts` (`[line, offset]` of each
  shot change, for whooshes), `facts` (sources for the numbers), `posted` (where it went out), and `hold` (if set, the
  writer must not queue it).
- `src/` (optional): the parts the scene was built from (`gecko`: head, tools, model, sets, frame).

`src/animal.ts` voices the lines, builds the timeline, renders the frames in parallel pages (`ANIMAL_WORKERS`, default
the CPU count; `ANIMAL_QUALITY`, default 0.72 of 1080x1920), adds music and sound from `makeMusicAndSfx`, and mixes it
all. A plan (`"kind": "animal"`, see `plans/WRITING.md` 4c) may reword the lines but must keep their number and order.

Render time: about 20 minutes for a 65-second reel on a 4-core runner (about 1.5 s a frame per page).

## Making a new animal

A new animal is a new scene, built and checked by hand in a Claude session (the gecko took a few hours): research the
design facts, write the beat chain, build the model and sets, check stills, render, then add the folder here. Start
from `gecko/src` (the newer engine: Tube limbs, SDF body, custom depth of field, macro sets, wipe grade).

Kits: `gecko` (tokay gecko: toe hairs, peeling toes, self-cleaning feet, night vision, eye licking, tail drop),
`giraffe` (neck, heart, leg "socks", neck valves, water from leaves, tongue).
