# Trending Shorts Pipeline

Every day it picks a trending topic in India, writes a 35 to 45 second explainer, voices it, renders a 1080x1920 animated video, and **waits for your approval** before posting to YouTube Shorts and Instagram Reels.

```
Google Trends (India) ─▶ Gemini script (fact-checked with Google Search)
  ─▶ Google Cloud Text-to-Speech (Chirp 3 HD, en-IN)
  ─▶ Animated graphic backgrounds + Pixabay stock clips, Remotion captions
  ─▶ Review issue on GitHub  ──(you comment /publish)──▶ YouTube + Instagram
```

## Daily flow on GitHub

1. At 9:00 AM India time, **Create daily short** runs and opens an issue labelled `review` with a private link to watch the video, the script, the caption and the fact sources.
2. Comment `/publish` to post to both, or `/publish youtube` / `/publish instagram` for one. Only the repo owner's comment counts.
3. Close the issue to reject. Nothing is ever posted without your comment.

You can also run **Create daily short** by hand from the Actions tab.

## Commands

| Command | What it does |
|---|---|
| `npm run create` | Makes one video in `output/<id>/` (never publishes) |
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
| `BACKGROUND_STYLE` | `mix` (graphics with some stock clips), `graphics` (no stock footage) or `stock` |

## Background animations

Every short gets code-drawn motion graphics behind the captions, so nothing needs downloading or paying for:

- **A theme per topic** (`src/theme.ts`): finance, sports, tech, space, nature, entertainment or general, picked from the script's words. Each has its own colours and animation (chart lines and candlesticks, stadium lights and speed streaks, circuit traces and a moving grid, and so on).
- **Scenes from [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills)** (MIT, `remotion/skillStyles.tsx`): the Kurzgesagt-style planets, the Dan Koe line-art tree, the minimal steps and the self-drawing graph, ported to Remotion and recoloured per theme. Beats take turns between these, the theme graphics and stock clips.
- **Number callouts**: a beat that mentions a figure ("48%", "₹1,500", "5 sixes") gets an animated counter at the top.
- A colour wipe between beats.

Caption timing is estimated from each sentence's audio length, so no speech recognition model is needed.

## Running on the NAS later

`docker build -t shorts .` then run with a `/data` volume and the same environment variables. Scheduling and an approval page for the NAS are not built yet.

See [SETUP.md](SETUP.md) for one-time account setup.
