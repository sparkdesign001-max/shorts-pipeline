# The weekly reel review (for the scheduled Claude review task)

Once a week, after the **Weekly review** workflow has scored the reels, a scheduled Claude session reads the numbers,
looks at the best and weakest reels, and writes **Lessons for the writer**. The writing task follows the newest
lessons (plans/WRITING.md, step 1.6), so what you write here steers next week's reels. Everything posts without a
human check, so only write lessons the numbers support, and say plainly when something is a hunch.

## 1. Read the numbers

Work in the shorts-pipeline repo (main, `git pull`, `npm ci`).

1. The newest open issue labelled `weekly-review` (opened Sunday ~8:10 AM India time):
   `gh api "repos/sparkdesign001-max/shorts-pipeline/issues?labels=weekly-review&state=open&per_page=1" --jq '.[0] | .number, .html_url, .body'`.
   If there is none from the last 2 days, run the workflow
   (`gh api -X POST repos/sparkdesign001-max/shorts-pipeline/actions/workflows/weekly-review.yml/dispatches -f ref=main`),
   wait ~3 minutes, and read it again. The full numbers per reel are in `plans/weekly-review.json` on `daily-plans`.
2. Last week's lessons: the newest closed `weekly-review` issue, its comment starting `## Lessons for the writer`.
   Did last week's **Try this week** experiments win? The review's "By experiment" table compares each one with the
   rest. An experiment needs 3+ reels to judge; if it had fewer, carry it on.
3. Our hits, from the daily **Find our hits** workflow (`plans/hits.json` on `daily-plans`): each reel's views
   against our own normal (median of our last 20). A hit is 3x normal with 100+ views. This works even when the
   analytics data is missing, because it reads public view counts.
4. If the issue lists **Missing data**, say so in your summary with the fix it names (usually Thejas re-running
   `npm run youtube-auth`). Don't try to sign in or enter tokens yourself. With no numbers at all, write no lessons;
   just report what's missing.

## 2. Look at the reels

For the best 3 and the weakest 3 reels in the review:
- Read the plan (`gh api "repos/sparkdesign001-max/shorts-pipeline/issues?labels=made&state=closed&per_page=100"`,
  match on the topic). Read the hook, the beats, the cta, the title and the shots.
- Render stills of the first shot and one middle shot (plans/WRITING.md and the writing-run notes describe the stills
  helper: `boardFromPlan` + `fitSpec` + `renderClip({ still })`, `REMOTION_BROWSER=/opt/pw-browsers/chromium`).
  Judge the first frame like a scroller would: is the subject big, clear and already moving? Is the caption readable?
- Use the yt-retention and ig-viral thinking: a hook that takes over 3 seconds to say, a slow beat before the
  payoff, an ending that doesn't loop back to the hook, a title that repeats the hook. Instagram's skip rate is the
  share of viewers who left in the first 3 seconds: that is the hook's grade. YouTube's % viewed is the pacing's.

Also look at every hit of the week from `hits.json`, even if it isn't in the best 3: what is its recipe (kind, series,
idea, hook type, first frame)? Hits come in streaks, so a recipe that hit should be repeated, not dropped.

Look for what the best share and the weakest lack: hook type and length, topic, setting, colour, camera moves,
speaking pace, length, payoff timing, posting time.

## 3. Write the lessons

Post one comment on the open `weekly-review` issue
(`gh api repos/sparkdesign001-max/shorts-pipeline/issues/N/comments -F body=@lessons.md`), in this shape:

```
## Lessons for the writer (week to Dec 20)

**Keep doing**
- (up to 3, each with its evidence: "question hooks score 64 vs 41 for plain statements, 9 vs 6 reels")

**Change**
- (up to 3 concrete rules the writer can follow in every plan: "hook under 12 words", "first shot shows the
  thing already moving", "length 35-45 s". Each with evidence.)

**Try this week**
- `<short-name>`: what to do differently, in how many of the week's 21 reels, at least 3. (1 or 2 experiments. Pick them from hunches the
  numbers can't settle yet, or from what's working on other channels in our niches.)

**Render notes** (only if the stills or numbers show a problem in how reels are made, not written)
- e.g. captions too small, music too loud under the voice, cameras too close. Say what to change and where.

**Copy this** (from the week's hits)
- The recipe of each hit, in one line the writer can reuse: "Everyday Mysteries about sports gear, question hook,
  first frame = the ball already in flight (golf dimples, 972 views, 162x normal)".

**Last week's experiments:** won / lost / not enough reels, with the numbers. This includes the writer's own daily
experiment reels (plans/WRITING.md 2b; also listed by name in `hits.json` → `experiments`).
```

Rules for the lessons:
- One format, repeated: every reel is 3D "How It Works" (plans/WRITING.md 2a). Lessons can tune how dioramas are made
  and move slots between explainers, Everyday Mysteries and trends; off-format kinds or styles come back only as a
  promoted experiment (below).
- **10 reels in a row with no hit:** the **Change** section must change the idea (a new kind of everyday thing, a new
  hook type or first-frame idea), not the length, posting time or hashtags, which the 3,098-Shorts study found barely
  matter.
- Judge every first frame with the sound off: can a scroller tell what's happening and why it's strange?
- Never change the rules on facts, safety, the audience (plans/WRITING.md section 2) or the sources.
- **Promote winning experiments.** A daily experiment with a hit, or that beat the rest by ~15 score points over 3+
  reels, gets a regular slot: say so under **Change** ("make `what-if` 2 of the week's 7 how-it-works slots"), and once it has held for
  2 weeks put it in plans/WRITING.md 2a by pull request. That is the one way an off-format kind or style comes back.
  An experiment that lost after 3+ reels: say "drop it" so the writer stops repeating it.
- A lesson needs a gap of about 15 score points over 3+ reels on each side. Below that, it's a hunch: put it under
  **Try this week**, not **Change**.
- Keep it short. The writer reads it twice a day.

## 4. Make lasting changes (pull requests only)

- A **Change** that has held for 2 weeks in a row belongs in plans/WRITING.md itself. A **Render note** that needs a
  code or setting change (caption size, music level, voice speed, default camera distance) belongs in the code.
- For those, push a branch `claude/weekly-lessons-<date>` with the edit and open a pull request with the evidence,
  assigned to `sparkdesign001-max`. Never merge it, never push to `main` or `daily-plans`, and never change repository
  secrets or variables.

## 5. Report

End with a short summary for Thejas, under 120 words, in plain sentences: this week's reels and median views
compared with last week, the 2 or 3 most useful lessons, the experiments for next week, any missing data with its fix,
and links to the review issue and any pull request.
