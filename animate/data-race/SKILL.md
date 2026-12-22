---
name: data-race
description: Animated radar chart that changes shape year by year, with live numbers, callouts and captions, for a whole voiced reel.
---

# Data race

One continuous picture for the whole reel. `src/datarace.ts` checks the plan, voices the lines, works out when each year
is reached, renders this template in up to 4 chunks and mixes the sound. How to choose a topic and write the lines:
`plans/WRITING.md` section 4d. Worked examples: `examples/`.

## Plan fields

- `heading` (up to 34 characters, big, on screen throughout) and `subtitle` (what is measured, with the unit).
- `items`, 5 to 8, clockwise from the top: `id`, `name` (16 characters), `icon`, `color` (hex) and `values`, one per year
  (`null` = no data yet). `icon` is an emoji (country flags work) or one of the drawn ones: `coal`, `gas`, `hydro`,
  `nuclear`, `oil`, `wind`, `solar`. Put the biggest first and the one to watch last: it sits upper left, under the
  `watch` bubble ("Watch this one", up to 22 characters, `""` for none). Use clearly different colours.
- `years`: any rising list. `total` + `shareLabel` ("of all electricity") shows No. 1's share; without them it shows
  No. 1's number and `unit`.
- `prefix`, `suffix`, `decimals` format every number: `"$"`, `"T"`, `1` gives $12.6T.
- `scale`: `sqrt` (default, so small items stay visible; the chart says so) or `linear`.
- `credit`: where the numbers come from, shown on screen and in the caption.
- `lines`: `text`, `year` (reached as the line ends), `focus` (ids that light up), `tags` (callouts).
- `voice`: Kokoro voice, `am_michael` by default.

When the second to last line starts with the chart already on its last year, the first year's shape is drawn over it as a dashed line.

## Try it

`PLAN_FILE=animate/data-race/examples/nuclear-by-country.json STATE_DIR=/tmp/state npm run create` (about a minute on 4 cores).
