---
name: diorama
description: A soft, toy-like 3D world built from code where a machine visibly works, glowing flows show energy or water moving, and black pill labels point at parts. The pipeline's "how it works" style, modelled on 3D explainer reels.
license: MIT
---

# diorama: show the machine working in a little 3D world

One world is shared by every shot of a short. Each shot is one or two camera moves through it, with labels, flows and
animations timed to that shot's line. Captions are added by the pipeline (one word at a time in a black pill near the
top), so keep the upper fifth of the frame free of labels.

Units are metres-ish. y is up, the ground's top is y 0, the front cut face of the ground is at z = depth of the ground / 2
(a ground of size [34, 24] has its front at z 12). Rotations are in degrees, `[x, y, z]`.

## 1. The world (`spec.world`, written once, in the first diorama shot)

```json
{"span": 22, "center": [0, 0, 6], "sky": ["#9cc9ee", "#e9f2fb"], "parts": [...], "flows": [...], "lines": [...]}
```

- `span`: half the width of the area that gets shadows (about half the ground's width).
- Every part: `{"id": "name it if a label, animation or flow refers to it", "kind": "...", "pos": [x, y, z], "rot": [x, y, z], "scale": 1, "anim": [...], "parts": [...]}`.
  `"kind": "group"` with `parts` nests parts, so a handle or a rotor turns around the group's `pos` (its pivot).
- Colours: any hex, or a material name: grass, dirt, wood, darkwood, brick, stone, roof, copper, steel, iron, water,
  glass, concrete, asphalt, white, black, red, blue, yellow, green, orange, plastic, rubber.

Kinds (main options):
- `ground` `size [w, d]`, `depth`, `layers` (colours top to bottom), `cut {x, width, depth}` carves a slot into the front
  face so a pipe, shaft or well going down is visible. The slab is the "diorama" look: always start with one.
- `river` `path [[x, z], ...]`, `width`, `speed`: flowing water on the ground. `road` `size [length, width]`.
- `house` (`wall`, `roof`, `shutter`, `light: true` for a window lamp), `mill` (open-sided brick building, `size`),
  `tree`, `bush`, `forest` (`size [w, d]`, `count`), `skyline` (`width`, `count`, `height`, far back), `cloud`, `car`, `figure`
  (a chunky person: `shirt`, `pants`, `skin`, `hair`).
- Machines: `waterwheel` (`size` = diameter, turns on its z axis), `gear` (`size`, `teeth`, `thick`), `blades` (fan,
  propeller or turbine: `size`, `count`, `pitch`), `coil` (`size`, `turns`, `length`, along y), `magnet` (red N, blue S),
  `shaft` (`size [diameter, length]`, along x), `pipe` (`path` of points, `size` = diameter, can be `material: glass`), `wire`
  (`path`, `sag`), `pylon` (`height`), `pole`, `tank`, `bulb` (lights up with `lightsOn`), `arrow` (points along +x), `panel`
  (flat sign: `size [w, h]`, `text`).
- Primitives: `box` (`size [w, h, d]`, `radius`), `cylinder` (`size [diameter, height]`, `top` = top radius), `sphere`, `cone`,
  `torus` (`size [diameter, thickness]`, `arc`). `"anchor": "bottom"` puts the base at the part's y (use it for things
  that grow, like a rising water column).
- `lines`: `[{"from": "pylonA", "to": "pylonB", "count": 4}]` hangs cables between two pylons.

Animations (`anim` on a part runs on the reel's clock so it carries on across cuts):
- `{"type": "spin", "axis": "z", "rpm": 12}` (`dir: -1` reverses), `{"type": "swing", "axis": "z", "deg": 16, "hz": 0.55}`,
  `{"type": "bob", "axis": "y", "dist": 0.45, "hz": 0.55, "phase": 0}`. Give linked parts the same `hz` so they move together
  (a handle swinging down while a piston bobs up).

## 2. A shot (`spec` of each diorama shot)

```json
{
  "cams": [
    {"at": 0, "from": {"pos": [12, 9, 30], "look": [0, 0.5, 9]}, "to": {"pos": [7, 5, 23], "look": [0, 0.8, 10.5]}},
    {"at": 1.7, "orbit": {"look": [0, -7.6, 11.2], "radius": 4.4, "height": 0.9, "from": 28, "to": 0}}
  ],
  "labels": [{"text": "piston", "target": "piston", "offset": [0, 0.2, 0], "show": [0.8, 2.6], "dx": 200, "dy": -150},
             {"text": "{n} rpm", "target": "wheel", "count": {"from": 0, "to": 12}, "show": [0.5, 3]}],
  "flows": [{"kind": "water", "path": [[0, -9, 11.2], [0, 1.8, 11.2]], "at": 0.5, "dur": 1.2, "beads": 8, "width": 0.08}],
  "anim": {"footvalve": [{"type": "glow", "at": 0.6, "color": "#ffd23f", "pulse": true}]},
  "chapter": {"text": "the piston", "at": 0.15, "until": 1.9},
  "lightsOn": 1.2
}
```

- `cams`: a new angle every 1.5 to 3 seconds (hard cuts), each one gliding. `from`/`to` with `pos` and `look`, or `orbit`
  around `look` (`from`/`to` in degrees, 0 = in front, +z), or `path` (camera points) with `looks`. Optional `fov` (38),
  `ease` (inOut, out, in, linear). Times are seconds into the shot and must fit inside it. Start wide and readable, go close
  on the part the line talks about, and never put the camera below the ground slab's bottom.
- `labels`: black pills with a leader line to a part (`target` = id, `offset` from its origin) or a point (`point`).
  Up to 4 words, 2 at a time at most. `count` animates a number into `{n}`: only numbers the script says.
- `flows`: glowing tubes with a travelling pulse. `kind`: energy (yellow), water, air, heat, gas. `at` + `dur` draw it on,
  `beads` adds droplets or sparks riding along, `smooth: false` for straight pipe runs. World flows (in `world.flows`)
  are always on.
- `anim` per part id for this shot only: `pop` (appear at `at`), `hide`, `move` (`to`, `at`, `dur`), `rotate` (`deg`),
  `scale` (`axis`, `from`, `to`), `glow` (`color`, `intensity`, `pulse`), `color` (`to`), and `spin` with `at`/`from`/`dur`
  to speed up from a stop.
- `chapter`: a big yellow title for the part being introduced ("the piston", "the booster"). One every few shots at most.

## 3. Check

Look at stills of every shot before you queue it (`src/animate/clip.ts` `renderClip(..., { still: t })` with
`REMOTION_BROWSER=/opt/pw-browsers/chromium`): the part the line talks about is big and in frame, labels point at the
right thing and don't sit in the top fifth, and nothing shows the underside of the ground.

## 4. Recipes: staging any topic as a little 3D world

Diorama is the main style for almost every short, not only machines. Build what the line talks about from the kit and
primitives, keep it chunky and colourful, and make something move in every shot. Worked example of a non-machine
topic: `examples/twin-storms.json` (an ocean slab split by a glowing equator, two storms spinning opposite ways, a
spinning globe on a stand).

- **Weather**: an ocean slab (`grass` and `layers` in blues), a storm = a `group` of 3 or 4 flat white `torus` rings
  (`arc` 270, `rot [90, 0, ry]` with a different `ry` each, stacked a little higher and smaller) spinning on `y`, with
  yellow `arrow`s inside the group to show the direction. Rain = `flows` of kind water going down; heat = `heat` flows
  rising off a city; a heatwave = an orange-red `sky`.
- **Earth and space**: a globe = a blue `sphere` with a few green spheres pushed into its surface for land, a white
  cap, and a glowing `torus` for the equator, inside a group that spins on `y`. Space = a near-black `sky`, a small
  rock slab or none, planets as spheres, a rocket from `cylinder` + `cone` + fins (`box`), its exhaust as a `heat`
  flow, lift-off with `move`.
- **Numbers and prices**: bars rising out of the slab = `box` with `"anchor": "bottom"` and a `scale` anim on `y`
  (from 0.05), one colour per bar, a `panel` sign in front of each, and a counting label (`count`) for the number the
  script says. Money = stacks of thin green boxes or gold `cylinder` coins.
- **Cities and news places**: `skyline` far back, `house`es, `road`s with `car`s that `move`, a bridge from `box`
  deck and `cylinder` towers, a stadium from a green slab with white lines (thin boxes) and stands (stepped boxes).
- **People and everyday life**: `figure`s (vary `shirt`, `pants`, `skin`, `hair`) on a slab used as a floor, walls as
  thin boxes (leave the front open, like a doll's house), furniture from boxes, a `bulb` that lights with `lightsOn`.
- **Sports rules**: a pitch slab in the sport's colours, goals or hoops from cylinders and tori, players as figures,
  the ball as a `sphere` that `move`s along the play, the rule's key spot glowing.
- **Inside the body or tiny things**: a big cut-away slab in pinks and reds, tubes (`pipe` with `material: glass`)
  with `flows` running through, cells as spheres that `pop` in.

Palette and setting change every short (see `plans/WRITING.md` 2a): day, dusk (`["#f7a35c", "#fde3c8"]`), night
(`["#0d1b2a", "#27405f"]` with lit windows and glowing flows), stormy (`["#5d6d7e", "#aab7c4"]`), desert slabs in
sand colours, snow slabs in white and pale blue.

Keep render time in mind: every frame is drawn on GitHub's CPU runners (the 36-second hand pump took about 19 minutes
on a 2-core runner). Keep worlds lean: no huge `forest` counts, and only a few flows on screen at once.
