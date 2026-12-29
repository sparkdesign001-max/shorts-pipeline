"""Realistic stills of a plan, one per shot, side by side (no voice needed: shot lengths are estimated from the words).

  bash animate/realistic/setup.sh                                   # once, needs Python 3.13
  python animate/realistic/preview.py plan.json sheet.jpg           # about a minute
  python animate/realistic/preview.py plan.json sheet.jpg 0.2 480   # how far into each shot (0..1), and width in pixels
"""
import json, os, subprocess, sys, tempfile, glob
from PIL import Image

plan, out = sys.argv[1:3]; at = float(sys.argv[3]) if len(sys.argv) > 3 else .6; width = int(sys.argv[4]) if len(sys.argv) > 4 else 300
p = json.load(open(plan)); lines = [p['hook']] + [b['text'] for b in p['beats']] + [p['cta']]
t, shots, world, pick, n0 = 0., [], None, [], 0
for s, text in zip(p['shots'], lines):
    n = round((len(text.split()) / 2.6 + .25) * 30); shot = {'t0': t, 'len': n / 30}
    if s.get('style', p.get('style')) == 'diorama':
        world = s['spec'].get('world') if isinstance(s['spec'].get('world'), dict) else world
        shot['spec'] = {**s['spec'], 'world': world}; pick.append(str(n0 + min(n - 1, int(n * at)))); n0 += n
    shots.append(shot); t += n / 30
if not pick: sys.exit('No diorama shots in this plan.')
with tempfile.TemporaryDirectory() as d:
    json.dump({'fps': 30, 'shots': shots}, open(d + '/scene.json', 'w'))
    r = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render.py'), d + '/scene.json', d + '/f', str(width), '6', ','.join(pick)], capture_output=True, text=True)
    for l in (r.stdout + r.stderr).splitlines():
        if 'PART FAILED' in l or 'Traceback' in l: print(l)
    F = sorted(glob.glob(d + '/f/*.jpg'))
    if not F: sys.exit((r.stdout + r.stderr)[-2000:])
    I = [Image.open(f) for f in F]; w, h = I[0].size; S = Image.new('RGB', ((w + 4) * len(I) - 4, h))
    for i, im in enumerate(I): S.paste(im, (i * (w + 4), 0))
    S.save(out, quality=88); print(f'{out}: {len(I)} shots')
    sys.exit(r.returncode)
