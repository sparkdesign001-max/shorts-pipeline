# paper-map

A Vox-style paper-collage map shot. A folded relief map of anywhere in the world lies on a desk under a lamp; push
pins drop in with bold name strips, red yarn runs from place to place (with a halftone paper plane riding it for long
trips), an area pops up out of the map like a pop-up book with a ripple through the paper, a serif headline card
stands up and gets a yellow highlighter swipe, and one yellow label slaps on. Paper moves in 12-a-second stop-motion
steps; the camera glides.

Built on the `vox` skill of [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills)
(MIT, `animate/LICENSE-artemnovitckii`): its style kit is kept as is (with fewer shadow and blur samples so it renders on
CPU), and the scene is rewritten to take any place. Map data in `world.json`: Natural Earth coastlines and NOAA ETOPO1
relief, both public domain. It has no borders and no rivers: name regions, and don't promise a river on screen.

## 1. When to use it
"Why does this place..." stories, geography, trade routes, borders of nature (mountains, straits, deserts), flight
paths, where something happened in the news. One idea per shot. It is slow to render (about 2 to 4 minutes a shot on
GitHub's runners), so use it for 1 or 2 key shots of a short, not every shot.

## 2. Spec
```json
{"title": ["Why planes", "avoid Tibet"], "highlight": "Tibet", "label": "avg 14,800 ft",
 "places": [{"name": "Europe", "lat": 45, "lon": 15}, {"name": "Shanghai", "lat": 31.2, "lon": 121.5}],
 "area": {"name": "Tibet", "lat": 32.5, "lon": 88, "km": 900},
 "route": "plane"}
```
- **`title`**: 1 or 2 short lines for the headline card (about 16 characters each).
- **`highlight`** (optional): a word or words of the title, exactly as written, that get the highlighter.
- **`label`** (optional): one short yellow strip (a number or a fact, under about 18 characters).
- **`places`**: 0 to 3 pins, `{name, lat, lon}` with real coordinates (decimal degrees, south and west negative).
  Names show in capitals; keep them to one or two words.
- **`area`** (optional): a yellow cut-out that pops up, `{name, lat, lon, km}`; `km` is its rough radius (50 to 3000).
- **`route`** (optional, with 2 or more places): `"line"` (default) for red yarn, `"plane"` for yarn with a paper
  plane riding its tip, `"none"` for pins only.
- **`zoom`** (optional): 0.4 to 4 to override the automatic zoom (it fits all the places and the area in the frame).
- Needs at least one place or an area. Everything has landed by about 4.5 s (sooner in a short shot), then the camera
  drifts; shots of 3 to 7 s work best.
- When the short's captions are pills near the top (diorama shorts), the headline card sits just under them; keep the
  title to 2 short lines.

## 3. Check
Render a still near the end of the shot and check that names don't cover each other and the headline reads.
