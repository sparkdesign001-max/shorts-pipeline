---
name: data-race
description: Yearly numbers as a race. By default a still camera on a row of real-looking towers with music only; with spoken lines, the older animated radar chart.
---

# Data race

**Leave `lines` out: that is the look Thejas chose for every data race (2026-12-30).** One still camera shows all the items
at once as real-looking towers in a meadow, each as tall as its number. The years run, the towers grow and sink, the
ranks change, and there is music and no voice. About 32 seconds. Example: `examples/favorite-cheese.json`.

`src/towerrace.ts` works out every tower's height for every frame, `animate/realistic/race.py` renders the frames in Blender on many
GitHub machines, and `animate/tower-race` draws the names, numbers, ranks, year and timeline on top. If the render fails, the
reel is made as the older chart, so the post still goes out. How to choose a topic: `plans/WRITING.md` section 4d.

## Plan fields

- `heading` (up to 34 characters, big, on screen throughout) and `subtitle` (what is measured, with the unit).
- `items`, 5 to 8, left to right: `id`, `name` (16 characters; 12 or fewer look best), `icon`, `color` (hex: name plate, and the
  tower if it has no parts), `values`, one per year (`null` = no data yet: the tower comes up when its numbers start) and `look`.
  Use clearly different colours. Never put the two leaders next to each other.
- `years`: any rising list, at least 7 years from first to last.
- `prefix`, `suffix`, `decimals` format every number: `"$"`, `"T"`, `1` gives $12.6T. Heights are always to scale.
- `credit`: where the numbers come from, shown on screen and in the caption.

## What each tower is made of: `look`

Make every tower out of the thing itself, so people know what it is before they read the name: cheese wheels, tyres,
books, bottles, coins. One of:

- **A ready-made tower**: `"coal"`, `"gas"`, `"hydro"`, `"nuclear"`, `"oil"`, `"wind"` or `"solar"`. An item with one of these as its
  `icon` needs no `look`.
- **A country**: with a flag emoji as `icon` it needs no `look` either. It gets a pillar in its `color` and its flag flying on top.
- **Your own**: `{"stack": [...], "height": 0.41, "turn": 20, "top": [...], "flag": "🇯🇵"}`, everything optional.
  - `stack`: the parts of ONE piece, standing on y = 0 at the centre. It is repeated all the way down, one every `height`.
    Keep it 0.75 to 0.95 wide and deep and 0.25 to 0.8 high. `turn` turns each piece a bit more than the one above.
  - `top`: what stands on the tower, also from y = 0, up to about 1 wide and 1 high. It says what the item is when the tower is low.
  - `flag`: an emoji flag on a pole. `column`: a ready-made tower's name, to use it with your own `flag`.

Parts are the diorama's (`animate/diorama/SKILL.md`: `box`, `cylinder`, `sphere`, `cone`, `torus`, `group`...; y is up, units are
metres here). Give each its real colour and a `finish` (`matte`, `shiny`, `paint`, `metal`, `wood`, `stone`, `soft`, `plaster`): without one the
material is guessed from the colour, and a yellow cheese turns into brass. See `examples/favorite-cheese.json`.

## Try it

`npm run check-plan -- plan.json` checks the plan. One picture, with Blender's Python module (`animate/realistic/setup.sh`):
`PLAN_FILE=plan.json STAGE=prepare PREP_DIR=prep npm run create && WHOLE=1 xvfb-run -a python animate/realistic/render.py prep/scene.json out 1080 8 700`
(without the labels). The whole reel without posting it: put `{"file": "animate/data-race/examples/<name>.json"}` in
`animate/realistic/try.json` on a `claude/` branch and push.

## The older chart, with a voice

A plan with `lines` is drawn as one radar chart that changes shape (`template.html`), with a voiceover. Only when Thejas asks for it.
Worked examples: `examples/what-powers-the-world.json`, `examples/nuclear-by-country.json`. Extra fields:

- `lines`, 5 to 12: `text`, `year` (reached as the line ends), `focus` (ids that light up), `tags` (callouts). 50 to 150 spoken words.
- The item to watch last goes last: it sits upper left, under the `watch` bubble ("Watch this one", up to 22 characters, `""` for none).
- `total` + `shareLabel` ("of all electricity") shows No. 1's share; without them it shows No. 1's number and `unit`.
- `scale`: `sqrt` (default, so small items stay visible; the chart says so) or `linear`. `voice`: `am_michael` by default.
- When the second to last line starts with the chart already on its last year, the first year's shape is drawn over it as a dashed line.
