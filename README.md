# Trending Shorts Pipeline

Every day it picks a trending topic in India, writes a 35 to 45 second explainer, voices it, renders a 1080x1920 animated video, and **waits for your approval** before posting to YouTube Shorts and Instagram Reels.

```
Google Trends (India) ─▶ Gemini script (fact-checked with Google Search)
  ─▶ Google Cloud Text-to-Speech (Chirp 3 HD, en-IN)
  ─▶ Pixabay stock clips + Remotion animation and captions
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

Caption timing is estimated from each sentence's audio length, so no speech recognition model is needed.

## Running on the NAS later

`docker build -t shorts .` then run with a `/data` volume and the same environment variables. Scheduling and an approval page for the NAS are not built yet.

See [SETUP.md](SETUP.md) for one-time account setup.
