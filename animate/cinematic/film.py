"""The `cinematic` style: a vertical documentary reel on the cinematic-film engine (engine.py, from
github.com/Moh4696/cinematic-skill, MIT). Instead of a hand-written scene.py per film, the board and the
camera are laid out from the plan: one cluster per spoken line (a photo with a red name bar, or a card,
or one big number), stamps, counters and pen marks landing on the spoken word, a red string from each
cluster to the next, and one continuous camera that whips between clusters and pulls back over the
whole wall at the end.

make_film.py writes <project>/job.json and a two-line scene.py that calls build_film(doc) below, so
render.py and its parallel workers render it like any other cinematic-film project.

World units are 4K pixels at zoom 1. A 1080x1920 frame shows 3840/zoom by 6827/zoom world px.
"""
from __future__ import annotations

import json
import re

from engine import (HILITE, BigText, Card, Counter, Film, PaperDoc, PenMark, Print, Stamp, StringLine, text_width)

COL = 5200        # cluster spacing across
ROW = 7400        # and down
PHOTO_W = 2900    # print width for a landscape photo
FRAME_H = 6827    # world px in a 1080x1920 frame at zoom 1
LIGHT = {"paper", "studio"}


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


class Clock:
    """Line and word times from the pipeline's own voice (real word timings, not letter shares)."""

    def __init__(self, job):
        self.lines = job["lines"]

    def L(self, i):
        return self.lines[i]["start"]

    def E(self, i):
        return self.lines[i]["end"]

    def W(self, i, word, default=None):
        """When `word` (or the first word of a phrase) is spoken in line i; default if it isn't."""
        if word:
            want = [norm(w) for w in str(word).split() if norm(w)]
            ws = self.lines[i]["words"]
            for k in range(len(ws)):
                if want and all(k + j < len(ws) and norm(ws[k + j]["w"]).startswith(want[j]) for j in range(len(want))):
                    return ws[k]["s"]
            # digits in the spec vs words in the voice ("25" vs "twenty-five"): fall back to the default
        return self.L(i) + 0.25 if default is None else default


def fit_size(res, text, size, max_w, font="cond"):
    w = text_width(res, text, size, font, 0.04)
    return size if w <= max_w else size * max_w / w


def build_film(doc):
    job = json.loads((doc.dir / "job.json").read_text())
    clk = Clock(job)
    L, E, W = clk.L, clk.E, clk.W
    res = doc.res()
    look = job.get("look", "wall")
    dark_ink = look in LIGHT
    ink = (34, 32, 30) if dark_ink else (244, 240, 232)
    film = Film(job["total"], fps=30, look=look)
    film.fade_in, film.fade_out = 0.0, 0.7
    film.look["grain"] *= 0.6     # the grain is drawn at half size: coarse on a 1080-wide frame, and it costs bitrate
    n = len(clk.lines)
    photos = job.get("photos", {})

    # Clusters snake down two columns: right, down-left, right... so every move is short and diagonal.
    centers = []
    for i in range(n):
        row, col = divmod(i, 2)
        centers.append((col * COL + (180 if row % 2 else -180), row * ROW + (520 if col else 0)))

    prev_anchor = None
    final_keys = []
    for i, line in enumerate(clk.lines):
        sp = line.get("spec", {}) or {}
        cx, cy = centers[i]
        L0, E0 = L(i), E(i)
        rot = (-1.6, 1.3, -0.9, 1.8, -1.2, 0.8)[i % 6]
        t_in = max(0.0, L0 - 0.15) if i else 0.0
        hero_y = cy
        top = cy - 1500          # where the title sits (moved up for tall photos)
        bottom = cy + 1500       # where a counter goes
        anchor = (cx, cy - 1500)

        pid = sp.get("_photo")   # resolved by make_film.py; None when no free image was found
        title = (sp.get("title") or "").strip().upper()
        card = sp.get("card") if isinstance(sp.get("card"), dict) else None
        big = str(sp.get("big") or "").strip().upper()
        quote = sp.get("quote") if isinstance(sp.get("quote"), dict) else None
        item = None
        c = sp.get("counter") if isinstance(sp.get("counter"), dict) else None
        if not (pid and pid in photos) and not (quote or card or big or title or c):
            title = " ".join(line["text"].split()[:4]).upper().strip(".,!?")   # nothing to show: type the line's start

        if pid and pid in photos:
            m = photos[pid]
            aspect = m["w"] / m["h"]
            w = PHOTO_W if aspect >= 1 else min(PHOTO_W, 3600 * aspect)
            h = w / aspect
            label = (sp.get("label") or "").strip().upper() or None
            item = film.add(Print(pid, cx, cy, w, rot=rot, t_in=t_in, label=label,
                                  label_t=W(i, sp.get("labelAt"), t_in + 0.5) if label else None))
            top, bottom = cy - h / 2 - 650, cy + h / 2 + (1050 if label else 750)
            anchor = (cx, cy - h / 2 - 40)
        elif quote and quote.get("text"):
            hdr = tuple((x, s, f) for x, s, f in ((quote.get("source", "").upper(), 120, "serif"), (quote.get("date", "").upper(), 70, "mono")) if x)
            item = film.add(PaperDoc(cx, cy, 2700, 3400, rot=rot, t_in=t_in, rows=14, sentence_row=5, sentence_size=104,
                                     header=hdr, sentence=quote["text"]))
            if quote.get("highlight"):
                for k, ((hx, hy), hw) in enumerate(item.phrase_spans(res, quote["highlight"])):
                    film.add(PenMark("highlight", hx, hy - 30, hw + 60, 0, t_in=W(i, quote.get("at"), L0 + 0.9) + 0.22 * k - 0.2,
                                     dur=0.35, width=120, rot=rot, seed=7 + k))
            top, bottom = cy - 2350, cy + 2350
            anchor = (cx, cy - 1700)
        elif card:
            lines = [str(x) for x in (card.get("lines") or [])][:3]
            item = film.add(Card(cx, cy, 3200, 2200 if lines else 1400, t_in, title=str(card.get("title", "")).upper(), lines=lines,
                                 accent=(176, 24, 20), rot=rot * 0.5, title_size=330, body_size=165))
            top, bottom = cy - 1100 - 700 - (400 if lines else 0), cy + 1400 + (300 if lines else 0)
            anchor = (cx, cy - 900)
        elif big:
            text = big
            size = fit_size(res, text, 1500, 2900)
            film.add(BigText(text, cx, cy + size * 0.35, size, t_in, rgb=ink, type_on=0.35 if len(text) > 4 else 0.0,
                             shadow=not dark_ink, grunge=not dark_ink, hit=0.5))
            top, bottom = cy - size * 0.75 - 600, cy + size * 0.5 + 900
            anchor = (cx, cy - size * 0.6)

        if title:
            size = fit_size(res, title, 430, 2600)
            bar = HILITE if sp.get("highlightTitle") or (i == 0 and not dark_ink) else None
            film.add(BigText(title, cx, top, size, t_in, rgb=(30, 26, 22) if bar else ink, bar=bar, bar_h=0.92 if bar else 0.42,
                             type_on=min(0.6, 0.03 * len(title)), shadow=not (dark_ink or bar), grunge=not dark_ink))

        if c and c.get("value") is not None:
            alone = item is None and not big
            ct = W(i, c.get("at"), L0 + 0.5) - 0.1
            if alone:
                bottom = cy - 300
            film.add(Counter(cx, bottom + 300, 900 if alone else 640, float(c["value"]), ct, dur=float(c.get("dur", 1.0)),
                             prefix=str(c.get("prefix", "")), suffix=str(c.get("suffix", "")),
                             caption=(str(c.get("caption", "")).upper() or None), rgb=ink))
            hero_y = (hero_y + bottom) / 2 if ct > (L0 + E0) / 2 else hero_y
            bottom += 900

        s = sp.get("stamp")
        if isinstance(s, str):
            s = {"text": s}
        if s and s.get("text"):
            st = W(i, s.get("at"), max(L0 + 0.6, E0 - 0.8)) - 0.1
            on_photo = isinstance(item, Print)
            sy = cy + 350 if on_photo else bottom + 250
            stamp = film.add(Stamp(str(s["text"]).upper()[:18], cx + (250 if on_photo else 0), sy, size=fit_size(res, str(s["text"]).upper(), 340, 2200),
                                   rot=-8 if i % 2 else 7, t_in=st))
            stamp.z = 80
            if not on_photo:
                bottom += 750

        mk = sp.get("mark")
        if isinstance(mk, str):
            mk = {"kind": mk}
        if mk and item is not None and isinstance(item, Print):
            w, h = item.size(res)
            mt = W(i, mk.get("at"), L0 + 0.8) - 0.15
            if mk.get("kind") == "underline":
                film.add(PenMark("underline", cx, cy + h / 2 + 140, w * 0.8, 40, t_in=mt, dur=0.45, width=34, seed=i + 3))
            else:
                film.add(PenMark("ellipse", cx, cy, w * 1.25, h * 1.2, t_in=mt, dur=0.7, width=30, seed=i + 3, rot=rot))

        # red string from the last cluster to this one (documentary looks only)
        if prev_anchor and not dark_ink and job.get("strings", True):
            film.add(StringLine(prev_anchor, anchor, t_in=max(0.0, L0 - 0.35), dur=0.55, sag=0.04, width=18, persist=True))
        prev_anchor = anchor

        # camera: land on the cluster just after it appears, then a slow push-in through the line
        # the cluster fills the top three quarters, so the captions at the bottom never cover it
        span = max(bottom - top, 4400)
        z0 = min(1.05, FRAME_H * 0.68 / span, 3840 * 0.9 / 3200)
        cy_mid = (top + bottom) / 2 + 0.05 * FRAME_H / z0
        land = L0 + 0.3 if i else 0.0
        film.shot(land, cx, cy_mid, z0, rot=rot * 0.3, radius=2600, strength=0.5)
        is_last = i == n - 1
        if is_last and n >= 3 and job.get("pullback", True):
            # the cta pulls back over the whole wall
            mid_t = L0 + (E0 - L0) * 0.45
            film.shot(mid_t, cx, cy_mid, z0 * 1.06, rot=rot * 0.4, radius=2600, strength=0.5)
            near = centers[-4:]          # the last two rows: close enough to read on a phone
            xs = [p[0] for p in near]; ys = [p[1] for p in near]
            wx, wy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2 + 300
            wz = min(3840 / (max(xs) - min(xs) + 4600), FRAME_H / (max(ys) - min(ys) + 6800))
            final_keys = [(E0 + 0.1, wx, wy, wz * 1.08), (job["total"], wx, wy + 150, wz)]
        else:
            push_y = cy_mid + (hero_y - cy) * 0.3 + 60
            film.shot(max(land + 0.6, E0 - 0.05), cx + 50, push_y, z0 * 1.07, rot=rot * 0.5, radius=2300, strength=0.55)
    for t, x, y, z in final_keys:
        film.shot(t, x, y, z, radius=30000, strength=0.08)
    if not final_keys:
        cx, cy = centers[-1]
        film.shot(job["total"], cx + 80, cy + 100, 0.9, radius=2600, strength=0.5)
    return film
