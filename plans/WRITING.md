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

## 2. Audience

The channel is for a **global English-speaking audience**, mainly the US, UK, Canada and Australia. Pick topics that
make sense to anyone there, with no country-specific background needed. Skip stories that only matter to one country
other than the US (local politics, regional rules, local brands). Use US spelling, US dollars for money (convert
other currencies), and give metric with imperial where people expect it ("100 meters, about 330 feet"). The voice
reads American English.

## 2a. Pick the mix

Across any 8 shorts in a row (a day), aim for roughly:
- **3 explainers** (`"kind": "explainer"`, series "How It Works"): how a simple everyday thing works: a dam, a ceiling
  fan, an electric motor, a fridge. From `plans/explainers.md`, or fresh ideas of the same kind. One clear mechanism,
  explained so a 12-year-old gets it, with a satisfying "oh, that's how" moment.
- **2 trends** (`"kind": "trend"`, series "Explained in 60 Seconds" or "In One Minute"): what the English-speaking world is searching and talking
  about right now, explained: the story, the number, the why. Skip deaths, crime, tragedies, elections, religion and
  anything about a private person. Use graph or line-graph when there are real numbers.
- **1 rotating** (`"kind": "other"`): history that almost went wrong and "the story of" a famous person or event
  (cinematic style), "Why do we...?" everyday mysteries, numbered lists ("3 things..."), money in
  one minute (how something works, never personal advice), sports rules explained (NFL, NBA, soccer, F1), "what if" stick-figure
  scenarios, and in late December, 2026 recaps.
- **2 satisfying** (`"kind": "satisfying"`, series "Oddly Satisfying"): a 10 to 20 second ASMR loop with no voice
  (format in section 4b). Spread them out, never two in a row, and never the same scene twice in a row.

No two shorts in a row of the same kind or the same main style. Rotate hook types (a question, a surprising number, a
bold claim, "you've been doing X wrong"). YouTube demonetizes repetitive, template-like uploads, so sameness is the
main thing to avoid.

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
  "title": "How does a dam make electricity? #shorts",
  "hook": "This wall of concrete is secretly a power station.",
  "hookScore": 41,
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
- Length: trends and lists 60 to 90 spoken words (20 to 35 seconds); explainers 110 to 140 words (40 to 55 seconds).
  3 to 8 beats.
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

The animation (`shots`): exactly one shot per spoken part, in order: hook, each beat, cta. A shot lasts as long as its
line takes to say (about 2.6 words a second, plus a quarter second). The first shot should be moving at once, with
big text that states the hook.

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
- `diorama`: a soft, toy-like 3D world built from code (ground slab with a cut-away, houses, rivers, pylons, pipes, gears,
  coils, wheels) where the machine really moves, glowing flows show water or energy travelling, and black pill labels point
  at parts. Captions become one word at a time in a black pill near the top. This is the look Thejas wants most: use it
  as the main style for explainers of physical things (pumps, dams, fans, motors, locks, engines). Write the `world` once
  in the first shot; later shots reuse it and only give `cams`, `labels`, `flows`, `anim` and an optional `chapter`.
  Change the camera every 1.5 to 3 seconds, go close on the part each line talks about, and keep labels out of the top
  fifth. Full format: `animate/diorama/SKILL.md`; worked example: `animate/diorama/examples/hand-pump.json`. Render a
  still of each shot to check it before queueing.
- `cinematic`: a narrated documentary film (the cinematic-film engine): real archive photos from Wikimedia Commons
  pinned to a dark cork wall, red name bars, red string from one line's cluster to the next, stamps slamming down,
  numbers rolling up and one continuous camera that whips between clusters and pulls back over the wall at the end.
  Use it for trending people and events, history, "the story of" and "what really happened" shorts, roughly once a day.
  It is a whole-reel style: `style` and every shot are `cinematic`. Each shot's spec is one cluster for that line:
  - `photo`: how to find the picture. `{"wiki": "Neil Armstrong"}` (the lead image of that English Wikipedia
    article, best for people, events, places, machines), `{"commons": "File:Exact name.jpg"}`, or
    `{"search": "words for Commons search"}`. Give `wiki` plus a `search` fallback. The lead image may show a related thing (another mission's lander, an
    older portrait), so keep labels general ("APOLLO LUNAR MODULE", not "EAGLE") unless you named the exact file. The pipeline keeps only public
    domain, CC0, CC BY and CC BY-SA files (and credits them in the description); a line whose photo isn't found
    shows its title or card instead, so the short never fails on a photo. Leave photo out for a type-only line.
  - `label` (red name bar under the photo, up to 28 characters) and `labelAt` (the spoken word it lands on).
  - `title`: big type above the cluster (a date, a place, the point), up to 28 characters. The first shot should
    have one, it gets a yellow block.
  - `big`: one huge word or number instead of a photo ("1202", "$50,000").
  - `card`: `{"title": "PRIORITY", "lines": ["up to 3 short lines"]}`, a clean panel instead of a photo.
  - `counter`: `{"value": 30, "prefix": "$", "suffix": " SEC", "caption": "FUEL CALL", "at": "30"}`, a number
    that rolls up on the spoken word (`at` is the word as written in the script, digits included).
  - `stamp`: `{"text": "FAILED", "at": "river"}`, slammed onto the photo on that word. `mark`: `"circle"` or
    `"underline"` drawn on the photo.
  - `quote`: `{"text": "the real words", "source": "THE NEW YORK TIMES", "date": "OCT 9, 1903", "highlight": "ten million years", "at": "million"}`,
    a typeset document. Only words that were really written; it is credited as a recreation.
  - First shot only: `look` (`wall` default; `slate` for business and politics, `night` for tech and space,
    `charcoal` for colour photos) and `grade` (`bw` default; `natural` keeps colour, for modern stories).
  Real, public people in real photos are fine here (that is the point), but never private people, and the rule about
  no faces applies to the other styles only. One idea per line, 5 to 8 lines. Worked example:
  `animate/cinematic/examples/apollo-1202.json`. You don't need to reach Wikimedia yourself; the render looks up and fetches
  the photos.
- `map-route`: off by default (too slow on GitHub's runners). Don't use it unless `ANIMATION_STYLES` includes it.

Pick one main style per short (`style`) and use it for the first shot and at least half of the shots (breakdown: 1 or
2 key shots). Other shots may use stick-figure, minimal-graphics or graph where the main style can't show the line.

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
  "hashtags": ["#satisfying", "#asmr", "#oddlysatisfying", "#shorts"]
}
```

- `scene`: `ring` (a ball bouncing inside a circle, a note on every bounce, growing until it fills it; `balls` 1 to 3),
  `galton` (balls dropping through pegs and piling into a bell curve, soft ticks), `slice` (a layered block of kinetic
  sand cut slice by slice, crunchy), `dominoes` (a spiral of dominoes falling to the centre, clicks).
- `palette`: `pastel`, `night`, `sunset` or `ocean`. `seed` (any whole number) changes the motion, so use a new one
  each time. `seconds`: 10 to 20.
- `overlay`: a short lowercase line shown at the top, like "wait for the end" or "sound on". Vary it. Leave it empty
  for none. The `topic` must differ from earlier satisfying shorts (scene + palette + overlay together).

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
