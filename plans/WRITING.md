# Writing the shorts (for the scheduled Claude writing task)

A scheduled Claude session runs every 6 hours and keeps a queue of ready-to-make scripts filled. Every 3 hours the
**Create daily shorts** workflow takes the oldest script from the queue, voices it (Kokoro), renders it and posts it
to YouTube Shorts and Instagram Reels straight away. That's 8 shorts a day. Nobody reviews them first, so get the
facts right.

## 1. Get your bearings

1. In the shorts-pipeline repo: `git fetch origin daily-plans main`, then
   `git worktree add ../daily -B daily-plans origin/daily-plans`. (If the branch doesn't exist, create it as an orphan
   branch with a README and an empty `plans/queue/`.)
2. Count the plans in `../daily/plans/queue/*.json`. **Top the queue up to 4 plans**; if it already has 4 or more, stop.
   If any queued plan fails `npm run check-plan`, fix it or delete it.
3. Read `state/history.json` on main and the file names in `../daily/plans/done/*/` and `../daily/plans/queue/`: never
   repeat a topic from the last 100 shorts, and look at the `kind`, `series` and `style` of the last 8 to vary them.
4. Read `../daily/plans/trends.json` (India's trending searches, refreshed every 6 hours). Also check with web search:
   Google News India, Wikipedia's most-read pages yesterday, what's trending on YouTube India, upcoming fixtures,
   festivals and releases.
5. Read `plans/explainers.md` on main for explainer ideas.

## 2. Pick the mix

Across any 8 shorts in a row (a day), aim for roughly:
- **3 explainers** (`"kind": "explainer"`, series "How It Works"): how a simple everyday thing works: a dam, a ceiling
  fan, an electric motor, a fridge. From `plans/explainers.md`, or fresh ideas of the same kind. One clear mechanism,
  explained so a 12-year-old gets it, with a satisfying "oh, that's how" moment.
- **3 trends** (`"kind": "trend"`, series "India Explained" or "In One Minute"): what India is searching and talking
  about right now, explained: the story, the number, the why. Skip deaths, crime, tragedies, elections, religion and
  anything about a private person. Use graph when there are real numbers.
- **2 rotating** (`"kind": "other"`): "Why does India...?" everyday mysteries, numbered lists ("3 things..."), money in
  one minute (how something works, never personal advice), cricket or football rules explained, "what if" stick-figure
  scenarios, and in late December, 2026 recaps.

No two shorts in a row of the same kind or the same main style. Rotate hook types (a question, a surprising number, a
bold claim, "you've been doing X wrong"). YouTube demonetizes repetitive, template-like uploads, so sameness is the
main thing to avoid.

## 3. Research

Use web search for every fact. Each plan lists at least one source URL you actually read. Numbers, dates and names
must come from those sources. If you can't confirm a fact, leave it out.

## 4. Write one file per short

File name: `../daily/plans/queue/YYYYMMDD-HHMM-short-slug.json`, with the current India time, adding a minute per file
so they keep the order you want them posted in. Format (checked by `src/plans.ts`):

```json
{
  "kind": "explainer",
  "series": "How It Works",
  "topic": "How a hydroelectric dam works",
  "title": "How does a dam make electricity? #shorts",
  "hook": "This wall of concrete is secretly a power station.",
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
- The hook comes first, under 2 seconds to say (8 words or fewer), with the payoff, a number or a question. No intro,
  no "hey guys", no "in this video".
- Then one idea per beat, in plain spoken English, short sentences, no jargon without explaining it. Explainers walk
  through the mechanism step by step (water falls, spins the turbine, the turbine turns a magnet, the magnet makes
  current).
- The cta is a "send this to..." line (DM shares are the strongest reach signal on Instagram), or a line that loops
  back into the hook. Never "smash that like button".
- Numbers as digits ("25%", "1,450 MW"); the voice reads them fine.

The animation (`shots`): exactly one shot per spoken part, in order: hook, each beat, cta. A shot lasts as long as its
line takes to say (about 2.6 words a second, plus a quarter second). The first shot should be moving at once, with
big text that states the hook.

Styles and what they're for. Read `animate/<style>/SKILL.md` section 2 for the spec format and look at
`animate/<style>/examples/*.json`:
- `stick-figure`: cartoon figures, pets and props acting it out. Good for people, everyday life, "why" and "what if".
  Keep all beat times (`at` + `for`) inside the shot's length.
- `minimal-graphics`: clean shapes and moving dots (spread, flow, cycle, converge, compare). Great for explainers:
  a flow of steps (water → turbine → generator → wires), cycles and comparisons. At most 4 steps in a flow.
- `graph`: a bar or line chart that builds itself. Only with at least two real numbers that the script says out loud.
- `breakdown`: a device turning in 3D and pulling apart into labelled parts. Great for "what's inside a fan / motor /
  phone". 1 or 2 shots at most (it is slow to render), with stick-figure or minimal-graphics for the rest.
- `map-route`: off by default (too slow on GitHub's runners). Don't use it unless `ANIMATION_STYLES` includes it.

Pick one main style per short (`style`) and use it for the first shot and at least half of the shots (breakdown: 1 or
2 key shots). Other shots may use stick-figure, minimal-graphics or graph where the main style can't show the line.

Rules for every spec:
- Show what that shot's line says. On-screen text is short: a title up to about 36 characters, labels up to 4 words.
  The voiceover is captioned at the bottom, so don't put whole sentences on screen.
- Only numbers the script says. No real people's faces or names on figures, no logos. Generic names ("Fan", "You").
- Keep props and where figures end up between x 0.12 and 0.88.
- Leave out `size`, `fps` and `duration`: the pipeline sets them.

## 5. Check and save

1. `npm ci` once, then `npm run check-plan -- ../daily/plans/queue/*.json`. Fix anything it reports.
2. Commit on `daily-plans` ("Queue: topic 1, topic 2") and push to `origin daily-plans`. If the push is rejected,
   `git pull --rebase origin daily-plans` and push again (the render workflow moves files out of the queue as it
   goes). Never push to main.
