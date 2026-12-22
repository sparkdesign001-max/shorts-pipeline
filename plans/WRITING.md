# Writing the shorts (for the scheduled Claude writing task)

A scheduled Claude session runs every 6 hours and keeps a queue of ready-to-make scripts filled. Every 3 hours the
**Create daily shorts** workflow takes the oldest script from the queue, voices it (Kokoro), renders it and posts it
to YouTube Shorts and Instagram Reels straight away. That's 8 shorts a day. Nobody reviews them first, so get the
facts right.

## 1. Get your bearings

Work in the shorts-pipeline repo (main). You don't commit or push anything: the queue is GitHub issues.

1. `npm ci`, then `npx tsx src/tools/queue.ts check`: it lists the open issues labelled `queued` (the scripts waiting
   to be made, oldest first). **Top the queue up to 4 usable scripts**; if it already has 4 or more, stop. If one is
   BAD, fix it by editing that issue's body (`gh api -X PATCH repos/sparkdesign001-max/shorts-pipeline/issues/N -F body=@file`)
   or close it.
2. What's been done: `state/history.json` on main (`git pull` first) and the titles of issues labelled `queued`, `made`
   or `failed` (`gh api "repos/sparkdesign001-max/shorts-pipeline/issues?labels=made&state=all&per_page=100" --jq '.[].title'`).
   Never repeat a topic from the last 100 shorts, and look at the `kind`, `series` and `style` of the last 8 to vary them.
3. Trending searches in the US, UK, Canada and Australia, refreshed every 6 hours (each trend lists its countries in
   `geos`; ones trending in several countries come first):
   `gh api "repos/sparkdesign001-max/shorts-pipeline/contents/plans/trends.json?ref=daily-plans" --jq .content | base64 -d`.
   Also check with web search: Google News (US and world), Wikipedia's most-read pages yesterday, what's trending on
   YouTube in the US, upcoming global events, launches, sports finals and releases.
4. Read `plans/explainers.md` for explainer ideas.
5. How the posted shorts are doing (views, % of each short viewed, subscribers gained, by kind, style, series and hook
   score), refreshed daily by the **Save performance** workflow:
   `gh api "repos/sparkdesign001-max/shorts-pipeline/contents/plans/performance.md?ref=daily-plans" --jq .content | base64 -d`
   (the full numbers per short are in `performance.json` next to it). Follow its **Takeaways for the writer**: give a
   kind, style or series that clearly wins one more slot in today's mix and one that clearly loses one fewer, and write
   new topics in the spirit of the top 5 (never the same topic). Shorts under 2 days old haven't settled yet, so don't
   judge them. Keep the mix and rules in 2a; the takeaways tilt the mix, they don't replace it.
   If the file is missing or lists missing data, carry on without it.
6. **The weekly lessons.** Every Sunday the weekly review scores the past weeks' reels and Claude writes
   **Lessons for the writer** as a comment on the newest open issue labelled `weekly-review`:
   `N=$(gh api "repos/sparkdesign001-max/shorts-pipeline/issues?labels=weekly-review&state=open&per_page=1" --jq '.[0].number')`, then
   `gh api "repos/sparkdesign001-max/shorts-pipeline/issues/$N/comments?per_page=100" --jq '[.[] | select(.body | startswith("## Lessons for the writer"))] | last | .body'`.
   Follow it: every **Change** applies to each short you write this week. For each **Try this week** experiment, write
   about the share of shorts it asks for that way, and put the experiment's name in the plan as `"experiment": "<name>"`
   so next week's review can compare them with the rest. Where the lessons and this file disagree, the lessons win for
   that week, except the rules on facts, safety, the audience and the one-format rule in 2a (3D "How It Works"). If there is no
   such comment, carry on without it.
7. **Copy what's working.** Read our hits, refreshed every morning:
   `gh api "repos/sparkdesign001-max/shorts-pipeline/contents/plans/hits.json?ref=daily-plans" --jq .content | base64 -d`.
   It rates each recent reel against our own normal (the median views of our last 20), not against big channels.
   Follow its `advice`:
   - **After a hit** (3x normal or more and 100+ views, in the last 10 reels): at least 2 of the scripts you add copy its recipe: same
     kind, series and style, the same kind of idea and the same hook type and first-frame idea, with a new topic.
     Hits come in streaks, so don't jump to something new right after one.
   - **10 reels with no hit:** change the idea (a different kind of everyday thing, a different hook type), not the
     length or posting time, which barely matter.
   If the file is missing or old, skip this step.

## 2. Audience

The channel is for a **global English-speaking audience**, mainly the US, UK, Canada and Australia. Pick topics that
make sense to anyone there, with no country-specific background needed. Skip stories that only matter to one country
other than the US (local politics, regional rules, local brands). Use US spelling, US dollars for money (convert
other currencies), and give metric with imperial where people expect it ("100 meters, about 330 feet"). The voice
reads American English.

## 2a. Pick the mix

**One format, repeated.** Channels that win on Shorts have a format you get in one second and repeat it with a new
idea every time; channels that jump between random topics and styles stall around 1,000 views. Ours is **"How It
Works" in 3D**: the hidden mechanism inside something people see or use every day. Every script should fit that
promise, even trends and mysteries.

**The look of the channel is the 3D `diorama` style**: a colourful, toy-like 3D world where the thing really moves,
glowing flows show what travels, and one-word captions pop in a black pill. That's what Thejas wants most of the
reels to look like (example: the hand pump reel, instagram.com/reel/Dgxjy_QPxX0). So pick topics that become a little
3D world, and write them in diorama.

Across any 8 shorts in a row (a day), aim for roughly:
- **4 explainers** (`"kind": "explainer"`, series "How It Works"), all diorama: how a physical everyday thing works: a
  dam, a ceiling fan, an electric motor, a fridge, a lock, a jet engine, a canal lock, a toilet tank. From
  `plans/explainers.md`, or fresh ideas of the same kind. One clear mechanism, explained so a 12-year-old gets it, with
  a satisfying "oh, that's how" moment the 3D world can show (the piston rises, the water spills out, the bulb lights).
- **1 everyday mystery** (`"kind": "other"`, series "Everyday Mysteries"), diorama: a "why does...?" about a thing
  people use, answered by its mechanism (why frozen pipes burst, why car batteries die in the cold, why cars hydroplane).
- **1 trend, told as "how it works"** (`"kind": "trend"`, series "Explained in 60 Seconds"): only when a story people
  are searching right now has a machine or physical process at its heart, and the script explains that mechanism
  (how the rocket that launched today lands itself, how the new bridge holds up, how the storm gets its strength).
  Diorama, staged as a 3D scene (recipes in `animate/diorama/SKILL.md` section 4). Skip deaths, crime, tragedies,
  elections, religion and anything about a private person. If no trend fits, write another explainer instead.

- **1 data race** (`"kind": "data-race"`, series "Data Race", see 4d): one chart that changes shape year by year.
  Thejas asked for one every day. Count back 7 shorts from the end of the line: the queued issues first, then
  the newest entries of `state/history.json`. If none of those 7 is a `data-race`, the next script you add is one
  (so it lands about a day after the last one). Never two in the same 8.
- **1 experiment a day** (see 2b): a new style or a new kind of content, so we find out what else works.
- **Animal design reels** (`"kind": "animal"`, series "You Built That", see 4c): whenever `animate/animal-design` has a
  kit that hasn't been made yet, queue it once, in place of one explainer that day. Most days there is none.

Outside the daily experiment and the data race, no satisfying loops, numbered lists, money, sports-rules or stick-figure "what if"
shorts: they're off-format.

So 6 of every 8 shorts are normally diorama, one is the data race, and the other styles (graph, line-*, stick-figure, minimal-graphics,
breakdown, paper-map, space-scale) are fallbacks for the odd topic that has nothing physical to show, at most 1 a day. Inside a diorama short,
a single shot in another style is fine only where the 3D world truly can't show that line.

## 2b. The daily experiment

Thejas wants one reel a day that tries something new, so we can see how it performs and make more of it if it works.
- **Once a day.** Before writing one, check the `experiment` field of the queued issues and of the last 8 made ones
  (`gh api "repos/sparkdesign001-max/shorts-pipeline/issues?labels=made&state=all&per_page=8"`, plan in the body). If
  none of the last 8 made or currently queued shorts is an experiment, the next script you add is the experiment.
- **What to try**: something our core reels don't do, one change at a time so the result means something. Either a
  new style (cinematic, paper-map, space-scale, breakdown, stick-figure, graph, a satisfying loop, or a new look made
  inside diorama, like a night-only world or a single long camera move) or a new kind of content (a "what if", a
  numbered list, a sports rule, a "bigger than you think" scale story, a myth busted, a history-of-an-invention, a
  satisfying loop with a new scene). Good ideas also come from what's working on other channels right now.
- **Tag it**: `"experiment": "<short-name>"` in the plan, a short kebab-case name of what's being tested, the same
  name every time you repeat that test (`"what-if"`, `"satisfying-loop"`, `"cinematic-history"`, `"paper-map"`). Put
  it in the issue's first line too: `Kind: ... · Style: ... · Experiment: <name>`.
- **Rotate**: don't repeat an experiment name that's had 3 reels unless the hits check or the weekly review says it
  won. Any idea you're testing needs at least 2 or 3 reels before it's judged, so give each one 2 or 3 tries across
  the week before moving on.
- **If it works, make more**: `plans/hits.json` lists every experiment's reels and views against our normal. When an
  experiment has a hit (3x normal, 100+ views) or its reels average 2x normal over 3+ reels, use it in 2 of the next
  8 reels (keep tagging them), and the weekly review decides whether it becomes a regular slot.
- Facts, safety and audience rules still apply in full.

YouTube demonetizes repetitive, template-like uploads, so with one main style the variety has to come from inside it:
- Never the same machine family twice in a row (two engines, two kitchen gadgets), and never the same setting twice in a row. Rotate settings: countryside,
  city street, kitchen or room (the slab as a floor), ocean, desert, snow, a factory, a stadium, a launch pad, outer
  space (dark sky, no slab or a small rock slab).
- Change the palette every time: `sky` colours (day, dusk, night, stormy), the slab's `grass` and `layers`, the
  colours of the main machine. Night scenes with glowing flows and lit windows look great; use them about 1 in 4.
- Vary the opening camera (a fast push-in, a top-down drop, an orbit, a low glide past the machine) and the hook type
  (a question, a surprising number, a bold claim, "you've been doing X wrong").

## 3. Research

Use web search for every fact. Each plan lists at least one source URL you actually read. Numbers, dates and names
must come from those sources. If you can't confirm a fact, leave it out.

## 4. Write one plan per short

Write each plan to a scratch file (for example `/tmp/plans/1-how-a-dam-works.json`). Format (checked by `src/plans.ts`):

```json
{
  "kind": "explainer",
  "series": "How It Works",
  "topic": "How a hydroelectric dam works",
  "title": "How does a dam make electricity? #howitworks #shorts",
  "hook": "This wall of concrete is secretly a power station.",
  "hookScore": 41,
  "titleScore": 98,
  "searchQueries": ["how does a dam make electricity", "hydroelectric dam explained"],
  "tags": ["hydroelectric dam", "hydropower", "how a dam works", "turbine", "renewable energy"],
  "beats": [{ "text": "..." }, { "text": "..." }, { "text": "..." }, { "text": "..." }],
  "cta": "Send this to someone who still thinks dams just store water.",
  "description": "Two or three plain sentences for the post.",
  "hashtags": ["#science", "#howitworks", "#shorts"],
  "sources": [{ "title": "Page title", "url": "https://..." }],
  "style": "minimal-graphics",
  "why": "One sentence: why this style fits.",
  "shots": [
    { "style": "minimal-graphics", "spec": { } },
    { "style": "stick-figure", "spec": { } }
  ]
}
```

The script:
- Length (data races: see 4d): trends and lists 60 to 90 spoken words (20 to 35 seconds); explainers 110 to 140 words (40 to 55 seconds).
  3 to 8 beats.
- Length: as long as the mechanism needs and not a second longer. Cut any beat that doesn't move the explanation;
  the study of 3,098 Shorts found no magic length, and padding only costs retention.
- The hook comes first, under 4 seconds to say (about 15 words at most), with the payoff, a number or a question. No
  intro, no "hey guys", no "in this video".
- **Pick the hook with the hook scorer** (from the yt-script skill in `.claude/skills/yt-script`): draft 5 hooks of
  different types (a question, a surprising number, a bold claim, "you've been doing X wrong", a before/after), then
  run `npm run hookscore -- "hook 1" "hook 2" "hook 3" "hook 4" "hook 5"`. It scores specificity, talking to "you",
  stakes, curiosity and length, and ranks them. Take the highest-scoring one **that still sounds like something a
  person would say out loud**. If the best is under 55, rewrite once using its `fix` hint. Never add fake stakes,
  fear or clickbait just to raise the number: the scorer is tuned for advice videos, so an honest explainer hook at
  45 beats a forced one at 70. Put the chosen hook's score in the plan as `"hookScore"`.
- Then one idea per beat, in plain spoken English, short sentences, no jargon without explaining it. Explainers walk
  through the mechanism step by step (water falls, spins the turbine, the turbine turns a magnet, the magnet makes
  current).
- The cta is a "send this to..." line (DM shares are the strongest reach signal on Instagram), or a line that loops
  back into the hook. Never "smash that like button".
- Numbers as digits ("25%", "1,450 MW"); the voice reads them fine.
- The title ends with 2 hashtags: one topic tag (#howitworks, #science, #engineering...) and #shorts. It's a small
  edge (about +5% in the study), and it's free. Keep the whole title under 100 characters.

The title, description and tags (from the yt-package and yt-seo skills in `.claude/skills/`):
- **Title**: write 5, then run `npm run titlecheck -- --thumb "<the first shot's big text>" "title 1" ... "title 5"`.
  It lints each one (60-character desktop cut, 40-character mobile cut, vague words, no number or name, filler up
  front, more than 2 all-caps words) and checks that the first-frame text, which is what the Shorts feed shows in place
  of a thumbnail, says something the title doesn't. Take the highest-scoring title that still reads like a person
  wrote it, and put its score in `"titleScore"`. Aim for under 40 characters before the hashtags, subject in the
  first 3 words, a number or a name when the script has one. Explainer titles without a number are fine ("How does a
  dam make electricity?"): never invent a number to please the linter. Different words from the hook, same promise.
- **Search queries**: write the 2 or 3 searches a real person would type that this short should win
  (`"searchQueries"`). For explainers that's the evergreen question ("how does a fridge work"); for trends, the name
  plus the thing ("fed rate cut december"). `npm run check-plan` checks their words appear in the title or the first
  line of the description; fix the title or that line if they don't.
- **Description**: the first line is all anyone reads and is the search snippet: say what the short answers, in the
  words of those searches. One or two more plain sentences after it. The pipeline adds the sources and hashtags below.
- **Tags** (`"tags"`, YouTube only): 5 to 12 lowercase phrases without "#": the subject, its other spellings and
  names, the plain-English search. No unrelated or trending-but-off-topic tags (against YouTube's rules).
- **Hashtags** stay 3 to 5 and include `#shorts`. They're the caption on Instagram, so keep them broad there.

The animation (`shots`): exactly one shot per spoken part, in order: hook, each beat, cta. A shot lasts as long as its
line takes to say (about 2.6 words a second, plus a quarter second). The first shot should be moving at once, with
big text that states the hook.

**The silent first frame.** Most Shorts that stall near 1,000 views lose people in the first second. Shot 1 must
open on the most surprising moment of the story, already happening, close up: the pipe already bursting, the turbine
already spinning with water pouring through, the battery gauge already dropping. Not a slow wide establishing shot of
the scene; save that for later and explain the moment afterwards. Before queueing, render a still of shot 1 at 0.0 s
and ask: **with the sound off, can someone tell what's going on and why it's strange or interesting?** If not, change
the opening camera, the hook text or the moment you open on.

Styles and what they're for. Read `animate/<style>/SKILL.md` (section 2, or "Spec" for the line-* styles) for the spec format and look at
`animate/<style>/examples/*.json`:
- `stick-figure`: cartoon figures, pets and props acting it out. Good for people, everyday life, "why" and "what if".
  Keep all beat times (`at` + `for`) inside the shot's length.
- `minimal-graphics`: clean shapes and moving dots (spread, flow, cycle, converge, compare). Great for explainers:
  a flow of steps (water → turbine → generator → wires), cycles and comparisons. At most 4 steps in a flow.
- `graph`: a bar or line chart that builds itself. Only with at least two real numbers that the script says out loud.
- `breakdown`: a device turning in 3D and pulling apart into labelled parts. Great for "what's inside a fan / motor /
  phone". 1 or 2 shots at most (it is slow to render), with stick-figure or minimal-graphics for the rest.
- `line-tree`: black-and-white hairline art, one dot grows into a branching tree while 1 or 2 short lowercase `lines`
  swap (`{"lines": ["one choice.", "then the next."]}`, optional `"light": true` for white). Strong for a hook or the
  closing line: choices, growth, things multiplying.
- `line-steps`: black-and-white steps rise and a dot hops up them, with 1 or 2 short lowercase `lines`
  (`{"lines": ["every step feels small.", "until you look back."], "steps": 5}`). For progress or "it adds up".
- `line-graph`: a line draws itself while one big number counts up (`{"label": "UPI payments a month", "values": [...],
  "labels": [one per value, optional], "final": 20, "prefix": "$", "suffix": " bn", "decimals": 0}`). One headline
  number with real values the script says.
- The line-* styles are quiet, text-led accents: use one or two of them per short (often the hook or the cta), not as
  the main style for every shot. Keep each line under about 28 characters.
- `diorama` (**the main style**, see 2a): a soft, toy-like 3D world built from code (ground slab with a cut-away,
  houses, rivers, pylons, pipes, gears, coils, wheels, figures, cars, plus boxes, spheres, cylinders and tori for
  anything else) where the machine really moves, glowing flows show water, air, heat or energy travelling, and black
  pill labels point at parts. Captions become one word at a time in a black pill near the top. Write the `world` once
  in the first shot; later shots reuse it and only give `cams`, `labels`, `flows`, `anim` and an optional `chapter`.
  Make every shot diorama when you can. Change the camera every 1.5 to 3 seconds, go close on the part each line
  talks about, and keep labels out of the top fifth. Full format: `animate/diorama/SKILL.md`; worked examples:
  `animate/diorama/examples/hand-pump.json` (an explainer), `animate/diorama/examples/roller-coaster.json` (a
  busy theme park: a track with a riding train, a follow camera, close-ups, badges and a gauge) and
  `animate/diorama/examples/twin-storms.json` (a trend
  staged as a 3D scene, built only from primitives). Render a still of each shot to check it before queueing.
- `paper-map`: a Vox-style paper collage map of anywhere in the world: pins with name strips, red yarn between them
  (`"route": "plane"` adds a paper plane for long trips), an `area` that pops up out of the map, a serif headline card
  with a highlighter swipe and one yellow `label` (`{"title": ["Why planes", "avoid Tibet"], "highlight": "Tibet",
  "label": "avg 14,800 ft", "places": [{"name": "Europe", "lat": 45, "lon": 15}, ...], "area": {"name": "Tibet", "lat":
  32.5, "lon": 88, "km": 900}}`). For "why does this place..." stories, straits, mountains, trade and flight routes.
  Real coordinates only. It is slow to render, so 1 or 2 shots per short at most. No rivers or borders are drawn.
  Format: `animate/paper-map/SKILL.md`, examples in `animate/paper-map/examples/`.
- `space-scale`: Kurzgesagt-style flat space: 2 to 7 bodies lined up top to bottom at real scale with name pills, then
  a payoff `tag` (`{"items": [{"name": "Sun", "label": "1,392,700 km", "size": 1392700}, {"name": "Earth", "size":
  12742}], "tag": "109× wider"}`). For "how big is X next to Y" in space. Sizes are diameters in one unit and must be
  right. Leave `lines` out (the voice captions are already there). Format: `animate/space-scale/SKILL.md`.
- `map-route`: off by default (too slow on GitHub's runners). Don't use it unless `ANIMATION_STYLES` includes it.

Pick one main style per short (`style`), normally `diorama`, and use it for the first shot and at least half of the
shots (for diorama, ideally all of them; breakdown: 1 or 2 key shots). Other shots may use stick-figure,
minimal-graphics or graph where the main style can't show the line.

Rules for every spec:
- Show what that shot's line says. On-screen text is short: a title up to about 36 characters, labels up to 4 words.
  The voiceover is captioned at the bottom, so don't put whole sentences on screen.
- Only numbers the script says. No real people's faces or names on figures, no logos. Generic names ("Fan", "You").
- Keep props and where figures end up between x 0.12 and 0.88.
- Leave out `size`, `fps` and `duration`: the pipeline sets them.

## 4b. Satisfying shorts

No script and no research: pick a scene, a palette and a short on-screen line. Format:

```json
{
  "kind": "satisfying",
  "topic": "Bouncing ball fills the circle",
  "title": "Wait for the last bounce #satisfying #shorts",
  "overlay": "wait for the last bounce",
  "scene": "ring",
  "seconds": 15,
  "spec": { "palette": "night", "balls": 1, "seed": 42 },
  "description": "One ball, one circle, and every bounce makes it bigger. Sound on.",
  "hashtags": ["#satisfying", "#asmr", "#oddlysatisfying", "#shorts"],
  "tags": ["satisfying", "asmr", "oddly satisfying", "bouncing ball"]
}
```

- `scene`: `ring` (a ball bouncing inside a circle, a note on every bounce, growing until it fills it; `balls` 1 to 3),
  `galton` (balls dropping through pegs and piling into a bell curve, soft ticks), `slice` (a layered block of kinetic
  sand cut slice by slice, crunchy), `dominoes` (a spiral of dominoes falling to the centre, clicks).
- `palette`: `pastel`, `night`, `sunset` or `ocean`. `seed` (any whole number) changes the motion, so use a new one
  each time. `seconds`: 10 to 20.
- `overlay`: a short lowercase line shown at the top, like "wait for the end" or "sound on". Vary it. Leave it empty
  for none. The `topic` must differ from earlier satisfying shorts (scene + palette + overlay together).

## 4c. Animal design reels ("You Built That")

Each animal is a finished 3D scene (a kit) in `animate/animal-design/<animal>/`; you don't write shots. Queue a kit
only if its `kit.json` has no `hold` and no `posted`, and `state/history.json` has no entry with style
`animal-design-<animal>`. One animal reel a day at most. Format:

```json
{
  "kind": "animal",
  "animal": "giraffe",
  "topic": "How a giraffe is designed",
  "title": "How a giraffe drinks without fainting #giraffe",
  "description": "A giraffe's brain sits six feet above its heart. Here is every fix that makes that work...",
  "hashtags": ["#giraffe", "#animals", "#nature", "#science", "#howitworks"],
  "sources": [{ "title": "Giraffe", "url": "https://en.wikipedia.org/wiki/Giraffe" }],
  "tags": ["giraffe", "animal facts", "how animals work"]
}
```

- Leave out `lines` to use the kit's script (best). If you reword, keep exactly the same number of lines in the same
  order and keep each line's meaning, because every shot is timed to its line. The script always ends on
  "You just built a <animal>." and never adds a "God did" line.
- `sources`: the pages behind the kit's numbers (`facts` in `kit.json` says where they came from).
- New animals are built by hand in a Claude session (see `animate/animal-design/README.md`); don't invent a kit.

## 4d. Data race

One radar-shaped chart that changes year by year while the voice says what to watch, with a flag or icon and a live
number for each of 5 to 8 items round the edge. Example Thejas liked: `animate/data-race/examples/what-powers-the-world.json`
(youtube.com/shorts/puy00n6ohlQ). Copy its format; field notes are in `animate/data-race/SKILL.md`.
`animate/data-race/examples/nuclear-by-country.json` is finished and checked: queue it as the next data race if its
topic isn't in `state/history.json` yet.

1. **Pick a story, not just a dataset.** Something has to flip: an unknown climbs from nothing, a giant falls, the lead
   changes. Print the numbers first and look for it. If number 1 and the order never change, pick another topic.
   Science, energy, nature, technology and how the world lives are best. Plain world economics (biggest economies) is
   fine now and then. No politics, wars, deaths, or blaming a country. Never the same topic twice, and don't do two
   energy ones in a row.
2. **Get the numbers with the tool, never by hand:** `npm run race-data` prints `years`, `items` (id and values) and
   `total`, ready to paste. Built-in sets: `energy` (electricity by source and country, population), `co2` (CO2 by country,
   per person, by fuel), `gdp` and `population`. Any other public CSV on raw.githubusercontent.com works too, if it says where
   its numbers come from and is up to date. Examples:
   `npm run race-data -- --csv energy --col solar_electricity --entities "China,United States,India,Japan,Germany,Brazil" --from 2005`
   `npm run race-data -- --csv population --col Value --entities "China,India,United States,Indonesia,Pakistan,Nigeria" --from 1960 --scale 1e-6 --decimals 0`
3. **Write 8 to 11 lines, 85 to 125 words.** Each has the `year` the chart reaches as it ends, and `focus` (what lights up).
   The first line holds on the first year and tells people what to watch ("Keep your eye on the sun"); that item goes
   last in `items`, because the "Watch this one" bubble points there. Slow down (few years per line) where the story
   turns and speed through the quiet years. Say why things changed, with a source for each reason. The last line is a question.
4. **Callouts** (`tags`, up to 2 a line): `{"item": "solar", "passes": "wind", "year": 2025}` for an overtake (the check
   refuses it if the numbers don't show it), or `{"item": "japan", "text": "2011: Fukushima", "year": 2011}`.
5. Every number, "first", "peak" or "a third" you say must match the numbers in the plan. Read them again after writing.

## 5. Check and queue

1. `npm run check-plan -- /tmp/plans/*.json`. Fix anything it reports.
2. Queue each one, in the order they should be posted, as an issue labelled `queued` whose title is
   `Queued: <topic>` and whose body is the plan inside a json code block:
   ```bash
   f=/tmp/plans/1-how-a-dam-works.json
   { echo "Kind: $(jq -r .kind $f) · Style: $(jq -r .style $f)"; echo; echo '```json'; cat $f; echo '```'; } > /tmp/body.md
   gh api repos/sparkdesign001-max/shorts-pipeline/issues -f title="Queued: $(jq -r .topic $f)" -F body=@/tmp/body.md -f "labels[]=queued"
   ```
3. Run `npx tsx src/tools/queue.ts check` once more: every new one should be OK.

Every 3 hours **Create daily shorts** makes the oldest queued script, posts it, and closes its issue (labelled `made`
or `failed`).
