# space-scale

A Kurzgesagt-style flat-vector space shot. Deep navy-purple space with twinkling stars; flat bodies lit from the right
with a dark night side and a soft halo drop in one by one from alternate sides, lined up top to bottom at real scale,
each with a bright name pill; then the column pulses and a pink payoff tag pops at the top.

The look comes from the `kurzgesagt` skill of [artemnovitckii/claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills)
(MIT, `animate/LICENSE-artemnovitckii`); the scene is rewritten to take any list of bodies. GSAP timeline, renders in seconds.

## 1. When to use it
"How big is X next to Y" in space: planets, moons, stars, asteroids, or anything round compared by diameter. Every
size must be real and on the same unit; a wrong number looks especially bad in this style.

## 2. Spec
```json
{"items": [{"name": "Sun", "label": "1,392,700 km", "size": 1392700}, {"name": "Jupiter", "size": 139820}, {"name": "Earth", "size": 12742}],
 "tag": "109× wider", "lines": []}
```
- **`items`**: 2 to 7 bodies, top to bottom, `{name, size, label?, kind?, rings?}`. `size` is the diameter (any one unit
  for all). `label` is an optional small note in the pill (a size, a distance). Known names (Sun, Mercury, Venus, Earth,
  Moon, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto) get their own colours, Saturn gets rings and the Sun glows;
  anything else takes the next bright colour. `kind` can be `"star"` (glows, no night side), `"earth"` (green
  continents) or `"rings"`.
- The biggest body is drawn up to 780 px wide; very small ones still show as a dot with their pill.
- **`tag`** (optional): the payoff pill at the top, under about 18 characters, shown once the last body lands.
- **`lines`** (optional): up to 3 white captions low in the frame. In the pipeline the voiceover already has captions
  there, so leave this empty.

## 3. Check
Render a still after the payoff and check the pills don't cover each other.
