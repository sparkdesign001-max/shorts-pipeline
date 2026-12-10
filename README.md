# Trending Shorts Pipeline

Every 3 hours it posts a 10 to 55 second short to YouTube Shorts and Instagram Reels (8 a day): a mix of "how does it work" explainers (how a dam, a fan or a motor works), trending topics in the US, UK, Canada and Australia, rotating formats, and wordless satisfying/ASMR loops (a ball filling a ring, a bell curve of falling balls, kinetic sand slicing, a domino spiral) with sound made from the animation itself. Each one is voiced, animated in one of five cartoon and graphic styles and posted as soon as it's ready (set `AUTO_PUBLISH=false` to approve each one first). No Google Cloud billing is needed.

```
every 6 h   Save today's trends (Google Trends RSS) ─▶ daily-plans branch, plans/trends.json
every 6 h   Claude writing task: researches and tops up the queue (issues labelled "queued") to 4 scripts, each with one animation spec per shot
every 3 h   Create daily shorts takes the oldest script:
              Kokoro voice (free, runs on the GitHub machine)
              ─▶ animate/ templates (stick-figure, graph, minimal-graphics, breakdown, map-route)
                 + word-by-word captions, whip transitions, music and sound effects made in code
              ─▶ posted to YouTube + Instagram, recorded in a closed "Posted:" issue
```

## How it runs on GitHub

1. **Save today's trends** stores trending searches from the US, UK, Canada and Australia in `plans/trends.json` on the `daily-plans` branch.
2. A scheduled Claude task follows [plans/WRITING.md](plans/WRITING.md): it picks the mix, checks the facts on the web and queues each script as an issue labelled `queued`, with the plan as JSON in the body.
3. **Create daily shorts** makes the oldest queued script, posts it, and closes its issue (labelled `made` or `failed`). To drop a script before it's made, close its issue; to add your own idea, open an issue in the same format. Each short gets an issue: closed and labelled `posted` with the links, or open and labelled `review` if posting failed (comment `/publish youtube` or `/publish instagram` to retry). **Catch up Instagram posts** runs 90 minutes after each create run and retries reels that reached YouTube but not Instagram, up to 4 times each. If Meta refuses the direct upload, the video is parked briefly on an `ig-uploads` prerelease and Instagram fetches it from there (set `IG_UPLOAD_MODE` to `resumable` or `url` to force one way).

Run **Create daily shorts** by hand from the Actions tab to post the next queued short now (`count` makes several). Add explainer ideas to `plans/explainers.md` any time.

Limits to know: YouTube's default API quota is 10,000 units a day, and an upload has cost 1,600 units, which allows about 6 uploads a day; if YouTube refuses with a quota error, the Instagram post still goes out. GitHub's free plan for private repos includes 2,000 Actions minutes a month; 8 shorts a day uses roughly 1,500 to 1,800.

## Commands

| Command | What it does |
|---|---|
| `npm run create` | Makes one video in `output/<id>/` (never publishes). `PLAN_FILE=path` renders a written plan |
| `npm run check-plan -- files` | Checks plan files against the format in `src/plans.ts` (and prints each hook's score) |
| `npm run hookscore -- "hook 1" "hook 2"` | Ranks hook lines with the yt-script hook scorer (`.claude/skills/yt-script`, MIT) |
| `npm run plan` | Lists today's written plans (`PLANS_DIR`), or picks topics with Gemini when no plans folder is set |
| `npm run daily` | Makes every short for today, one after another (for Docker on the NAS) |
| `npm run publish -- <id> [youtube,instagram]` | Publishes an approved video |
| `npm run youtube-auth` | One-time: get your YouTube refresh token |
| `npm run preview` | Opens Remotion Studio to tweak the animation |
| `npm test` | Unit tests |

## Settings (repository variables, optional)

| Variable | Default |
|---|---|
| `TRENDS_GEO` | `US,GB,CA,AU` (countries for the trend list) |
| `VOICE_ENGINE` | `kokoro` (free, open voice). `google` switches back to Google Cloud Text-to-Speech (needs `GCP_SA_KEY` and billing) |
| `KOKORO_VOICE` | `af_heart` (US). Try `am_michael`, `af_bella`, `bf_emma` (UK), `bm_george` (UK) |
| `YT_PRIVACY` | `public` |
| `AUTO_PUBLISH` | on: each short posts to YouTube (and Instagram once its keys are set) as soon as it's made, and a closed `posted` issue records it. Set to `false` to go back to approving each one with `/publish` |
| `VIDEO_STYLE` | `animated` (the five styles below); `remotion` for the older stock-footage look |
| `ANIMATION_STYLES` | `stick-figure,graph,minimal-graphics,breakdown,line-tree,line-steps,line-graph` (the styles the shorts may use). `map-route` works but is off by default: its 3D map takes over 7 minutes a shot on GitHub's CPU-only machines, so turn it on once this runs on a machine with a GPU |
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
| `line-tree` | Black-and-white hairline tree growing from one dot, one or two short lines | Hooks and closing lines |
| `line-steps` | Line-art steps rising, a dot hopping up | Progress, "small steps add up" |
| `line-graph` | A line drawing itself as one big number counts up | One headline number |
| `cinematic` | A narrated documentary: real Wikimedia Commons photos on a cork wall, stamps, counters, red string, one continuous camera | Trending people and events, history (a whole-reel style) |

The templates in `animate/` come from [claude-animate-skills](https://github.com/maverickmaltin/claude-animate-skills) (MIT, see `animate/LICENSE`); fonts are under the SIL Open Font License. Maps use OpenStreetMap data (ODbL) with OpenFreeMap tiles and the FOSSGIS/OSRM routing servers, credited on the map. The line-* templates come from [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) (MIT, see `animate/LICENSE-artemnovitckii`) and use GSAP (free standard license). three.js (MIT) and MapLibre GL (BSD-3) are installed from npm. Sound effects are takes rendered once with [earshot](https://github.com/Leonxlnx/earshot) (MIT; its output is free for any use and built from public-domain recordings), in `assets/sfx/`. Background music rotates between the earshot loops in `assets/music/` and music made in code (`MUSIC_SOURCE=mix`). `MUSIC_SOURCE=openverse` tries a CC0 track from [Openverse](https://openverse.org) first, but in tests it found almost no CC0 music; `earshot` or `synth` force one source. Each review issue names the track. The `cinematic` style is the film engine from [cinematic-skill](https://github.com/Moh4696/cinematic-skill) (MIT, see `animate/LICENSE-cinematic-skill`), in `animate/cinematic/` (Python: skia-python, numpy, pillow); `film.py` lays the board and camera out from the plan for a vertical frame. Its photos come from Wikimedia Commons, free licences only, credited in each post's description; Bebas Neue is under the SIL Open Font License. The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) through kokoro-onnx (MIT). The older Gemini path (topic picking, scripts and storyboards through Vertex AI) still works when `PLANS_DIR` isn't set, but needs Google Cloud billing.

Caption timing is estimated from each sentence's audio length, so no speech recognition model is needed.

## Running on the NAS later

`docker build -t shorts .` then run with a `/data` volume and the same environment variables. The container runs `npm run daily`. Scheduling and an approval page for the NAS are not built yet.

See [SETUP.md](SETUP.md) for one-time account setup.
