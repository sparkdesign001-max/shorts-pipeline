# Hand pump reel, realistic remake (Blender)

A one-off test: the hand pump reel rebuilt with real materials, a detailed cut-away pump and a realistic person, to
compare with the diorama version. Nothing here is used by the daily reels and nothing is posted.

- `lib.py` mesh and material helpers, `mech.py` the pump, `env.py` the place, `human.py` the person (MakeHuman, fetched
  when it runs, not stored here), `scene.py` the shots and motion, `render.py` draws frames.
- Changing `job.json` on this branch renders the frames on 17 GitHub runners (`.github/workflows/hand-pump-blender.yml`).
- Locally: `pip install bpy==5.3.1 numpy` (Python 3.13), then `python render.py out 540 12 300,960`.
