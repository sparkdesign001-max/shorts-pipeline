# Trending Shorts Pipeline

Every day it makes several 35 to 45 second shorts (3 by default), a mix of "how does it work" explainers (how a dam, a fan or a motor works) and today's trending topics in India. Each one is voiced, animated in one of five cartoon and graphic styles, and posted to YouTube Shorts and Instagram Reels as soon as it's ready (set `AUTO_PUBLISH=false` to approve each one first). No Google Cloud billing is needed.

```
7:20 AM  Save today's trends (Google Trends RSS) ─▶ daily-plans branch
8:00 AM  Daily Claude task: researches, writes 3 scripts + one animation spec per shot ─▶ daily-plans branch
9:00 AM  Create daily shorts, one job per script:
           Kokoro voice (free, runs on the GitHub machine)
           ─▶ animate/ templates (stick-figure, graph, minimal-graphics, breakdown, map-route)
              + word-by-word captions, whip transitions, music and sound effects made in code
           ─▶ posted to YouTube + Instagram, recorded in a closed "Posted:" issue
```

## Daily flow on GitHub

1. **Save today's trends** stores India's trending searches in `plans/<date>/trends.json` on the `daily-plans` branch.
2. A scheduled Claude task follows [plans/WRITING.md](plans/WRITING.md): it picks the day's mix (at least one explainer from [plans/explainers.md](plans/explainers.md) and one trend), checks the facts on the web and writes one plan file per short to `plans/<date>/` on `daily-plans`.
3. **Create daily shorts** renders each plan in parallel and posts it. Each short gets an issue: closed and labelled `posted` with the links, or open and labelled `review` if posting failed (comment `/publish youtube` or `/publish instagram` to retry).

Run **Create daily shorts** by hand from the Actions tab with a `date` to re-render that day's plans. Add explainer ideas to `plans/explainers.md` any time.

## Commands

| Command | What it does |
|---|---|
| `npm run create` | Makes one video in `output/<id>/` (never publishes). `PLAN_FILE=path` renders a written plan |
| `npm run check-plan -- files` | Checks plan files against the format in `src/plans.ts` |
| `npm run plan` | Lists today's written plans (`PLANS_DIR`), or picks topics with Gemini when no plans folder is set |
| `npm run daily` | Makes every short for today, one after another (for Docker on the NAS) |
| `npm run publish -- <id> [youtube,instagram]` | Publishes an approved video |
| `npm run youtube-auth` | One-time: get your YouTube refresh token |
| `npm run preview` | Opens Remotion Studio to tweak the animation |
| `npm test` | Unit tests |

## Settings (repository variables, optional)

| Variable | Default |
|---|---|
| `TRENDS_GEO` | `IN` |
| `VOICE_ENGINE` | `kokoro` (free, open voice). `google` switches back to Google Cloud Text-to-Speech (needs `GCP_SA_KEY` and billing) |
| `KOKORO_VOICE` | `af_heart` (US). Try `am_michael`, `af_bella`, `bf_emma` (UK), `bm_george` (UK) |
| `YT_PRIVACY` | `public` |
| `SHORTS_PER_DAY` | `3` (up to 10) |
| `AUTO_PUBLISH` | on: each short posts to YouTube (and Instagram once its keys are set) as soon as it's made, and a closed `posted` issue records it. Set to `false` to go back to approving each one with `/publish` |
| `VIDEO_STYLE` | `animated` (the five styles below); `remotion` for the older stock-footage look |
| `ANIMATION_STYLES` | `stick-figure,graph,minimal-graphics,breakdown` (the styles the shorts may use). `map-route` works but is off by default: its 3D map takes over 7 minutes a shot on GitHub's CPU-only machines, so turn it on once this runs on a machine with a GPU |
| `FORCE_STYLE` | empty (set one style to use it for every short) |

## Animation styles

Each short has one main style, chosen to fit the topic when the script is written, and it avoids repeating the last few days' styles. A short can mix in a graph or minimal-graphics shot where the line is about numbers or a process.

| Style | Looks like | Picked for |
|---|---|---|
| `stick-figure` | Cartoon stick figures, pets and props acting it out | People, sport, animals, "why" questions (the default) |
| `graph` | A bar or line chart that builds itself | Prices, records, growth, anything with real numbers |
| `minimal-graphics` | Clean shapes and moving dots | How something works, processes, comparisons |
| `map-route` | A 3D map with a route drawing between two pins | Journeys, events at a real place |
| `breakdown` | A product pulling apart into labelled 3D layers | Phones, cars, gadgets, product launches |

The templates in `animate/` come from [claude-animate-skills](https://github.com/maverickmaltin/claude-animate-skills) (MIT, see `animate/LICENSE`); fonts are under the SIL Open Font License. Maps use OpenStreetMap data (ODbL) with OpenFreeMap tiles and the FOSSGIS/OSRM routing servers, credited on the map. three.js (MIT) and MapLibre GL (BSD-3) are installed from npm. The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) through kokoro-onnx (MIT). The older Gemini path (topic picking, scripts and storyboards through Vertex AI) still works when `PLANS_DIR` isn't set, but needs Google Cloud billing.

Caption timing is estimated from each sentence's audio length, so no speech recognition model is needed.

## Running on the NAS later

`docker build -t shorts .` then run with a `/data` volume and the same environment variables. The container runs `npm run daily`. Scheduling and an approval page for the NAS are not built yet.

See [SETUP.md](SETUP.md) for one-time account setup.
