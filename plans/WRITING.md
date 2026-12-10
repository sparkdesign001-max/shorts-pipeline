# Writing the daily shorts (for the daily Claude task)

Every morning at about 8:00 AM India time a scheduled Claude session writes the day's scripts and animation
plans. At 9:00 AM the **Create daily shorts** workflow voices them (Kokoro), renders them and posts them to
YouTube Shorts and Instagram Reels straight away. Nobody reviews them first, so get the facts right.

## 1. Get your bearings

1. `git fetch origin daily-plans main` and check out `daily-plans` in a separate worktree:
   `git worktree add ../daily origin/daily-plans -B daily-plans` (create it as an orphan branch with just a
   README if it doesn't exist yet).
2. Today's date in India: `TZ=Asia/Kolkata date +%F`. Call it DATE. Write into `../daily/plans/DATE/`.
3. If that folder already has plan files (anything but `trends.json`), stop: today is done.
4. Read `../daily/plans/DATE/trends.json` (saved at 7:20 by the **Save today's trends** workflow). If it is missing,
   use web search for what India is searching and talking about today.
5. Read `state/history.json` on main: the topics, `kind` and `style` of recent shorts. Never repeat a topic from the
   last 60 entries, and prefer a different style from the last 3.
6. Read `plans/explainers.md` on main for explainer ideas.

## 2. Pick the day's mix

Write `SHORTS_PER_DAY` shorts (3 unless the repository variable says otherwise). Mix the kinds:

- **explainer** (`"kind": "explainer"`): an evergreen "how does it work" or "why does it happen" for a simple,
  everyday thing: how a dam makes electricity, how a ceiling fan moves air, how an electric motor spins, how a
  fridge keeps cold. Take one from `plans/explainers.md`, or pick a fresh one of the same kind. One clear
  mechanism, explained so a 12-year-old gets it, with a satisfying "oh, that's how" moment.
- **trend** (`"kind": "trend"`): something people in India are searching for today, from trends.json. Pick stories
  with a real, checkable fact or explanation in them. Skip deaths, crime, tragedies, elections, religion and
  anything about a private person.

Each day has at least one explainer and at least one trend; the rest go to whichever ideas are strongest.
Different topics within a day (not two cricket stories).

## 3. Research

Use web search for every fact. Each plan lists at least one source URL you actually read. Numbers, dates and names
must come from those sources. If you can't confirm a fact, leave it out.

## 4. Write one plan per short

File name: `../daily/plans/DATE/N-short-slug.json` (N = 1, 2, 3). Format (checked by `src/plans.ts`):

```json
{
  "kind": "explainer",
  "topic": "How a hydroelectric dam works",
  "title": "How does a dam make electricity? #shorts",
  "hook": "This wall of concrete is secretly a giant battery.",
  "beats": [{ "text": "..." }, { "text": "..." }, { "text": "..." }, { "text": "..." }],
  "cta": "Follow for one simple explainer every day.",
  "description": "Two or three plain sentences for the post.",
  "hashtags": ["#science", "#howitworks", "#shorts"],
  "sources": [{ "title": "Page title", "url": "https://..." }],
  "style": "minimal-graphics",
  "why": "One sentence: why this style fits.",
  "shots": [
    { "style": "stick-figure", "spec": { } },
    { "style": "minimal-graphics", "spec": { } }
  ]
}
```

The script:
- 90 to 120 spoken words in total (hook + beats + cta), 3 to 8 beats. That is about 35 to 45 seconds.
- The hook is one punchy line that makes people stay. Then one idea per beat, in plain spoken English, short sentences,
  no jargon without explaining it. Explainers walk through the mechanism step by step (water falls, spins the
  turbine, the turbine turns a magnet, the magnet makes current).
- The cta is short. No "smash that like button".
- Write numbers the way they are spoken ("twenty five percent" reads badly; write "25%", the voice handles it).

The animation (`shots`): exactly one shot per spoken part, in order: hook, each beat, cta. A shot lasts as long as its
line takes to say (about 2.6 words a second, plus a quarter second).

Styles and what they're for. Read `animate/<style>/SKILL.md` section 2 for the spec format and look at
`animate/<style>/examples/*.json`:
- `stick-figure`: cartoon figures, pets and props acting it out. The safe default for people, everyday life and "why"
  questions. Keep all beat times (`at` + `for`) inside the shot's length.
- `minimal-graphics`: clean shapes and moving dots (spread, flow, cycle, converge, compare). Great for explainers:
  flows of steps (water → turbine → generator → wires), cycles and comparisons. At most 4 steps in a flow.
- `graph`: a bar or line chart that builds itself. Only with at least two real numbers that the script says out loud.
- `breakdown`: a device turning in 3D and pulling apart into labelled parts. Great for "what's inside a fan / motor /
  phone". Use it for 1 or 2 shots at most (it is slow to render), and stick-figure or minimal-graphics for the rest.
- `map-route`: off by default (too slow on GitHub's runners). Don't use it unless `ANIMATION_STYLES` includes it.

Pick one main style per short (`style`) that fits the topic best, and use it for the first shot and at least half of
the shots (breakdown: 1 or 2 key shots). Other shots may use stick-figure, minimal-graphics or graph where the main
style can't show the line. Vary the main style across the day.

Rules for every spec:
- Show what that shot's line says. On-screen text is short: a title up to about 36 characters, labels up to 4 words.
  The voiceover is captioned at the bottom, so don't put whole sentences on screen.
- Only numbers the script says. No real people's faces or names on figures, no logos. Generic names ("Fan", "You").
- Keep props and where figures end up between x 0.12 and 0.88.
- Leave out `size`, `fps` and `duration`: the pipeline sets them.

## 5. Check and save

1. Check every file: `npm ci` once, then `npm run check-plan -- ../daily/plans/DATE/*.json`. Fix anything it reports.
2. If you have a browser available, you may render a shot to check it, but it isn't required.
3. Commit on `daily-plans` ("Plans for DATE: topic 1, topic 2, topic 3") and push to `origin daily-plans`. If the
   push is rejected, fetch and rebase onto `origin/daily-plans`, then push again. Never push to main.
4. If you used ideas from `plans/explainers.md`, don't edit it; the history keeps track of what's done.
