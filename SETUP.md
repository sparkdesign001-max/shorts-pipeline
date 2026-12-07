# One-time setup (about 45 minutes)

You create every key yourself and save it as a **GitHub repository secret** (repo → Settings → Secrets and variables → Actions). Never paste keys into chat.

## 1. Google Cloud (voice, video hosting, YouTube)

1. Go to https://console.cloud.google.com and create a project, e.g. `shorts-pipeline`.
2. Turn on billing for it. Google needs a card for the free tier, but this pipeline stays inside the free limits (1M characters of Chirp 3 HD voice a month; 5 GB of storage in US regions).
   - Recommended: Billing → Budgets & alerts → create a ₹100 budget alert so you hear about any charge.
3. APIs & Services → Library: enable **Cloud Text-to-Speech API**, **Cloud Storage**, and **YouTube Data API v3**.
4. Cloud Storage → Create bucket: region `us-central1`, standard class, uniform access, public access prevention **on**. Add a lifecycle rule: delete objects older than 8 days.
   → Secret **`GCS_BUCKET`** = the bucket name.
5. IAM & Admin → Service accounts → Create: name `shorts-bot`. Then on your bucket → Permissions → grant `shorts-bot` the **Storage Object Admin** role.
   Back in the service account → Keys → Add key → JSON. Open the downloaded file and paste its whole content as
   → Secret **`GCP_SA_KEY`**. Delete the file afterwards.

## 2. Gemini (script writing)

The key must come from a Google Cloud project **with no billing attached**. A key from a billed project (like the one in step 1) uses the paid tier and fails with "prepayment credits are depleted".

https://aistudio.google.com/apikey → Create API key → choose **Create API key in new project** (or a project you never added billing to).
→ Secret **`GEMINI_API_KEY`**

## 3. Pixabay (stock video)

1. Sign up for free at https://pixabay.com/accounts/register/
2. Open https://pixabay.com/api/docs/ while logged in. Your key is shown in the **Parameters** section, next to `key`.
   → Secret **`PIXABAY_API_KEY`**

This step is optional. Without a key, videos use animated colour backgrounds instead of stock clips. (Pexels also works via `PEXELS_API_KEY` if you ever get a key, but Pexels has paused new keys.)

## 4. YouTube

1. In the same Google Cloud project: APIs & Services → OAuth consent screen. User type **External**, add your email as a test user, add the scope `youtube.upload`.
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

Note: Google may lock uploads from new, unaudited API projects to **private**. If your first test upload lands as private, request the free audit at https://support.google.com/youtube/contact/yt_api_form, and publish videos by hand until it's approved.

## 5. Instagram

1. In the Instagram app: Settings → Account type and tools → **Switch to professional account** → Creator (free).
2. https://developers.facebook.com → My apps → Create app → use case **Manage messaging & content on Instagram**.
3. In the app: Instagram → **API setup with Instagram login** → Add account → sign in with your Instagram → Generate token.
   → Secret **`IG_ACCESS_TOKEN`** (lasts about 60 days; generate a new one before then)
   → Secret **`IG_USER_ID`** (the numeric ID shown next to the account)
4. The app can stay in development mode since it only posts to your own account.

## 6. First run

GitHub → Actions → **Create daily short** → Run workflow. In about 10 minutes a review issue appears. Watch the video, then comment `/publish youtube` for a first test.
