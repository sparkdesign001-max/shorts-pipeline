# Trending Shorts Pipeline

Every day it picks several trending topics in India (3 by default), writes a 35 to 45 second explainer for each, voices it, animates it in one of five cartoon and graphic styles, and posts each one to YouTube Shorts and Instagram Reels as soon as it's ready (set `AUTO_PUBLISH=false` to approve each one first).

```
Google Trends (India) ─▶ Gemini script (fact-checked with Google Search)
  ─▶ Google Cloud Text-to-Speech (Chirp 3 HD, en-IN)
  ─▶ Gemini storyboard: picks a style, writes one animation spec per shot
  ─▶ animate/ templates (stick-figure, graph, minimal-graphics, map-route, breakdown)
     + word-by-word captions, whip transitions, music and sound effects made in code
  ─▶ Review issue on GitHub  ──(you comment /publish)──▶ YouTube + Instagram
```

## Daily flow on GitHub

1. At 9:00 AM India time, **Create daily shorts** picks today's topics and makes one short per topic in parallel. Each short gets its own issue labelled `review` with a private link to watch it, the script, the caption, the style and the fact sources.
2. Comment `/publish` to post to both, or `/publish youtube` / `/publish instagram` for one. Only the repo owner's comment counts.
3. Close the issue to reject. Nothing is ever posted without your comment.

You can also run **Create daily shorts** by hand from the Actions tab, with an optional count and style.

## Commands

| Command | What it does |
|---|---|
| `npm run create` | Makes one video in `output/<id>/` (never publishes) |
| `npm run plan` | Picks today's topics (one per short) |
| `npm run daily` | Picks today's topics and makes every short, one after another (for Docker on the NAS) |
| `npm run publish -- <id> [youtube,instagram]` | Publishes an approved video |
| `npm run youtube-auth` | One-time: get your YouTube refresh token |
| `npm run preview` | Opens Remotion Studio to tweak the animation |
| `npm test` | Unit tests |

## Settings (repository variables, optional)

| Variable | Default |
|---|---|
| `TRENDS_GEO` | `IN` |
| `TTS_VOICE` | `en-IN-Chirp3-HD-Charon` (try `-Kore`, `-Puck`, `-Aoede`) |
| `GEMINI_MODEL` | `gemini-3.5-flash` |
| `YT_PRIVACY` | `public` |
| `SHORTS_PER_DAY` | `3` (up to 10) |
| `AUTO_PUBLISH` | on: each short posts to YouTube (and Instagram once its keys are set) as soon as it's made, and a closed `posted` issue records it. Set to `false` to go back to approving each one with `/publish` |
| `VIDEO_STYLE` | `animated` (the five styles below); `remotion` for the older stock-footage look |
| `ANIMATION_STYLES` | `stick-figure,graph,minimal-graphics,breakdown` (the styles Gemini may pick from). `map-route` works but is off by default: its 3D map takes over 7 minutes a shot on GitHub's CPU-only machines, so turn it on once this runs on a machine with a GPU |
| `FORCE_STYLE` | empty (set one style to use it for every short) |

## Animation styles

Each short has one main style, chosen by Gemini to fit the topic, and it avoids repeating the last few days' styles. A short can mix in a graph or minimal-graphics shot where the line is about numbers or a process.

| Style | Looks like | Picked for |
|---|---|---|
| `stick-figure` | Cartoon stick figures, pets and props acting it out | People, sport, animals, "why" questions (the default) |
| `graph` | A bar or line chart that builds itself | Prices, records, growth, anything with real numbers |
| `minimal-graphics` | Clean shapes and moving dots | How something works, processes, comparisons |
| `map-route` | A 3D map with a route drawing between two pins | Journeys, events at a real place |
| `breakdown` | A product pulling apart into labelled 3D layers | Phones, cars, gadgets, product launches |

The templates in `animate/` come from [claude-animate-skills](https://github.com/maverickmaltin/claude-animate-skills) (MIT, see `animate/LICENSE`); fonts are under the SIL Open Font License. Maps use OpenStreetMap data (ODbL) with OpenFreeMap tiles and the FOSSGIS/OSRM routing servers, credited on the map. three.js (MIT) and MapLibre GL (BSD-3) are installed from npm. The voice stays on Google Text-to-Speech. To re-render a short without asking Gemini again, set `STORYBOARD_FILE` to its saved `storyboard.json`.

Caption timing is estimated from each sentence's audio length, so no speech recognition model is needed.

## Running on the NAS later

`docker build -t shorts .` then run with a `/data` volume and the same environment variables. The container runs `npm run daily`. Scheduling and an approval page for the NAS are not built yet.

See [SETUP.md](SETUP.md) for one-time account setup.
