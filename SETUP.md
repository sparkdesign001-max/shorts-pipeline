# One-time setup (about 45 minutes)

You create every key yourself and save it as a **GitHub repository secret** (repo → Settings → Secrets and variables → Actions). Never paste keys into chat.

## 1. Google Cloud (YouTube sign-in only)

Scripts are written by a daily Claude task and the voice is Kokoro, which runs on the GitHub machine, so Google Cloud is only used for the YouTube OAuth client in step 4. No billing is needed.

## 2. The daily Claude task

A scheduled Claude task runs every morning at about 8:00 AM India time and follows `plans/WRITING.md`. It is set up from Claude (claude.ai/code → Scheduled), on this repository. Nothing to configure here.

(The older Gemini path still works if you set `GCP_SA_KEY` and run without plans, but Vertex AI needs an eligible paid billing account.)

## 3. Pixabay (stock video)

1. Sign up for free at https://pixabay.com/accounts/register/
2. Open https://pixabay.com/api/docs/ while logged in. Your key is shown in the **Parameters** section, next to `key`.
   → Secret **`PIXABAY_API_KEY`**

This step is optional. Without a key, videos use animated colour backgrounds instead of stock clips. (Pexels also works via `PEXELS_API_KEY` if you ever get a key, but Pexels has paused new keys.)

## 4. YouTube

1. In the same Google Cloud project: APIs & Services → OAuth consent screen. User type **External**, add your email as a test user, add the scopes `youtube.upload`, `youtube.readonly` and `yt-analytics.readonly`.
   Also APIs & Services → Library → enable **YouTube Analytics API** (free; the Save performance workflow reads views and retention with it).
2. Then **Publish app** (move to "In production"). Otherwise your sign-in expires every 7 days. Google will show an "unverified app" warning when you sign in; that's expected for your own use.
3. Credentials → Create credentials → OAuth client ID → **Desktop app**.
   → Secrets **`YT_CLIENT_ID`** and **`YT_CLIENT_SECRET`**
4. On your computer, in the repo folder:
   ```
   npm ci
   YT_CLIENT_ID=... YT_CLIENT_SECRET=... npm run youtube-auth
   ```
   Open the link, sign in with the Google account that owns the channel, and copy the printed value.
   → Secret **`YT_REFRESH_TOKEN`**

   On Windows PowerShell: `$env:YT_CLIENT_ID="..."; $env:YT_CLIENT_SECRET="..."; npm run youtube-auth`.
   A token made before 2026-12-10 only has upload access: run this again so **Save performance** can read your stats.

Note: Google may lock uploads from new, unaudited API projects to **private**. If your first test upload lands as private, request the free audit at https://support.google.com/youtube/contact/yt_api_form, and publish videos by hand until it's approved.

## 5. Instagram

1. In the Instagram app: Settings → Account type and tools → **Switch to professional account** → Creator (free).
2. https://developers.facebook.com → My apps → Create app → use case **Manage messaging & content on Instagram**.
3. In the app: Use cases → Customize → **API setup with Unified login** (new apps no longer get "Instagram login"). It asks you to connect a business portfolio: create a free one, no verification needed.
   Then under "2. Generate access tokens" → Add account → give your Instagram the Instagram Tester role, accept the invite at instagram.com/accounts/manage_access (Tester invites), and click **Generate token**.
   → Secret **`IG_ACCESS_TOKEN`** (generate a new one if posting starts failing with an expired token error)
   → Secret **`IG_USER_ID`** (the numeric ID shown next to the account)
4. The app can stay in development mode since it only posts to your own account.

## 6. First run

GitHub → Actions → **Create daily short** → Run workflow. In about 10 minutes a review issue appears. Watch the video, then comment `/publish youtube` for a first test.
