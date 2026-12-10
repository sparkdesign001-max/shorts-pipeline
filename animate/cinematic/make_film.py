#!/usr/bin/env python3
"""Render a `cinematic` reel's picture and sound effects from a job the pipeline writes (src/animate/cinematic.ts).

  python3 animate/cinematic/make_film.py --job out/job.json --project out/film --out out/film.mp4

job.json: {"total": 41.2, "look": "wall", "grade": "bw",
           "lines": [{"text": ..., "start": 0.0, "end": 3.1, "words": [{"w", "s", "e"}], "spec": {...}}]}

Steps: find each line's photo on Wikimedia Commons (free licences only, with credits), grade the photos
into one look (prep_assets.py), write the timing and a scene that calls film.build_film, then the
engine's cue list, synthesised sound effects (build_sfx.py) and the parallel render (render.py).
Writes <out>, <project>/audio/sfx.wav and <project>/credits.json.
"""
import argparse
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
FONTS = HERE.parent / "fonts"
sys.path.insert(0, str(HERE))
import fetch_commons as fc  # noqa: E402

UA = fc.UA
OK_MIME = ("image/jpeg", "image/png", "image/webp", "image/tiff")


def wiki_image(title, lang="en"):
    """The lead image of a Wikipedia article (people, events, places), as a Commons file title."""
    url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
        dict(action="query", titles=title, prop="pageimages", piprop="name", redirects=1, format="json", formatversion=2))
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
        pages = json.loads(r.read()).get("query", {}).get("pages", [])
    name = pages and pages[0].get("pageimage")
    return f"File:{name}" if name else None


def commons_ok(title):
    """(ok, info) for a Commons file: it exists there (non-free files live only on Wikipedia), has a free
    licence and is a usable bitmap of a decent size."""
    pages = (fc.api(action="query", titles=title, **fc.IIPROP).get("query") or {}).get("pages", [])
    if not pages or pages[0].get("missing"):
        return False, None
    d = fc.info(pages[0])
    ok = bool(fc.FREE.search(d["license"] or "")) and (d["mime"] in OK_MIME) and min(d["w"] or 0, d["h"] or 0) >= 400
    return ok, d


def commons_search(q):
    r = fc.api(action="query", generator="search", gsrsearch=q, gsrnamespace=6, gsrlimit=12, **fc.IIPROP)
    for p in sorted((r.get("query") or {}).get("pages", []), key=lambda p: p.get("index", 0)):
        d = fc.info(p)
        if fc.FREE.search(d["license"] or "") and d["mime"] in OK_MIME and min(d["w"] or 0, d["h"] or 0) >= 600:
            return d["title"]
    return None


def resolve(photo):
    """A spec's photo -> a free Commons file title, or None. Tries commons, wiki, then search."""
    if isinstance(photo, str):
        photo = {"commons": photo} if photo.startswith("File:") else {"search": photo}
    tries = []
    if photo.get("commons"):
        tries.append(("commons", photo["commons"] if photo["commons"].startswith("File:") else "File:" + photo["commons"]))
    if photo.get("wiki"):
        tries.append(("wiki", photo["wiki"]))
    if photo.get("search"):
        tries.append(("search", photo["search"]))
    for how, v in tries:
        try:
            title = v if how == "commons" else wiki_image(v) if how == "wiki" else commons_search(v)
            if not title:
                print(f"    {how} {v!r}: nothing found"); continue
            ok, d = commons_ok(title)
            if ok:
                print(f"    {how} {v!r} -> {title} [{d['license']}]")
                return title
            print(f"    {how} {v!r} -> {title}: skipped ({'not on Commons (not free)' if d is None else d['license'] or d['mime']})")
        except Exception as e:  # network trouble: try the next way, then go without a photo
            print(f"    {how} {v!r}: {e}")
        time.sleep(0.3)
    return None


def run(*cmd):
    subprocess.run([sys.executable, *map(str, cmd)], check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--job", required=True)
    ap.add_argument("--project", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--size", default="1080x1920")
    ap.add_argument("--workers", type=int, default=0)
    ap.add_argument("--offline", action="store_true", help="use photos already in <project>/assets/photos (named <id>.*)")
    ap.add_argument("--probe", default="", help="only render stills at these times (comma-separated)")
    a = ap.parse_args()
    job = json.loads(pathlib.Path(a.job).read_text())
    proj = pathlib.Path(a.project).resolve()
    (proj / "audio").mkdir(parents=True, exist_ok=True)
    (proj / "assets" / "photos").mkdir(parents=True, exist_ok=True)

    # 1. photos, one per line at most, free licences only
    entries = []
    for i, line in enumerate(job["lines"]):
        sp = line.setdefault("spec", {})
        sp.pop("_photo", None)
        if not sp.get("photo"):
            continue
        pid = f"P{i + 1:02d}"
        if a.offline:
            if any((proj / "assets" / "photos").glob(f"{pid}*")):
                f = next((proj / "assets" / "photos").glob(f"{pid}*")).name
                entries.append({"id": pid, "what": line["text"][:80], "kind": "photo", "file": f, "license": "local", "license_ok": True})
                sp["_photo"] = pid
            continue
        print(f"  line {i + 1}: finding a photo")
        title = resolve(sp["photo"])
        if title:
            entries.append({"id": pid, "what": (sp.get("label") or line["text"])[:80], "kind": sp.get("photoKind", "photo"), "commons": title})
            sp["_photo"] = pid
    spec = {"grade": job.get("grade", "bw"), "photos": entries, "recreations": [
        f"Line {i + 1}: a quote typeset in code ({ln['spec']['quote'].get('source', 'source in the description')})."
        for i, ln in enumerate(job["lines"]) if isinstance(ln.get("spec", {}).get("quote"), dict)]}
    (proj / "photos.json").write_text(json.dumps(spec, indent=1, ensure_ascii=False))
    if entries and not a.offline:
        r = subprocess.run([sys.executable, HERE / "fetch_commons.py", "get", "--project", proj])
        if r.returncode:
            print("  some photos were not downloaded; those lines go without")
        spec = json.loads((proj / "photos.json").read_text())
        have = {p["id"] for p in spec["photos"] if p.get("file") and (proj / "assets" / "photos" / p["file"]).exists()}
        for line in job["lines"]:
            if line["spec"].get("_photo") not in have:
                line["spec"].pop("_photo", None)
        spec["photos"] = [p for p in spec["photos"] if p["id"] in have]
        (proj / "photos.json").write_text(json.dumps(spec, indent=1, ensure_ascii=False))
    run(HERE / "prep_assets.py", "--project", proj)
    meta_p = proj / "assets" / "prep" / "photos" / "meta.json"
    job["photos"] = json.loads(meta_p.read_text()) if meta_p.exists() else {}

    # 2. fonts: Bebas Neue for labels, numbers and stamps; Poppins Bold for the map-style labels
    fdir = proj / "fonts"; fdir.mkdir(exist_ok=True)
    for role, f in (("cond", "BebasNeue-Regular.ttf"), ("label", "Poppins-Bold.ttf"), ("labelm", "Poppins-Bold.ttf")):
        if (FONTS / f).exists():
            shutil.copy(FONTS / f, fdir / f"{role}.ttf")

    # 3. timing (the engine's Doc needs it), the job and a scene that lays the film out from it
    segs = [{"id": i + 1, "scene": i + 1, "caption": "", "vo": ln["text"], "start": ln["start"], "end": ln["end"],
             "duration": round(ln["end"] - ln["start"], 3)} for i, ln in enumerate(job["lines"])]
    (proj / "audio" / "timing.json").write_text(json.dumps({"total_duration": job["total"], "segments": segs}, indent=1))
    (proj / "job.json").write_text(json.dumps(job, indent=1, ensure_ascii=False))
    (proj / "scene.py").write_text("from film import build_film  # noqa: F401  (animate/cinematic/film.py)\n")

    if a.probe:
        run(HERE / "render.py", "--project", proj, "--probe", a.probe, "--size", a.size)
        return

    # 4. sound effects from the film's own cue list, then the picture
    run(HERE / "render.py", "--project", proj, "--cues")
    run(HERE / "build_sfx.py", "--project", proj)
    run(HERE / "render.py", "--project", proj, "--size", a.size, "--out", pathlib.Path(a.out).resolve(), "--crf", "18",
        *(["--workers", a.workers] if a.workers else []))

    # 5. credits for the post's description
    credits = [{"id": p["id"], "what": p.get("what", ""), "credit": re.sub(r"\s+", " ", p.get("credit", ""))[:120],
                "license": p.get("license", ""), "source": p.get("source", "")} for p in spec["photos"]]
    (proj / "credits.json").write_text(json.dumps({"photos": credits, "recreations": spec.get("recreations", [])}, indent=1, ensure_ascii=False))
    print(f"film: {a.out}  ({len(credits)} photos)")


if __name__ == "__main__":
    main()
