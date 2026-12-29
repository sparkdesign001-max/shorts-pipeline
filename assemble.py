"""Joins this run's frames (cloud/) with the first cloud run's (old/), checks none is missing, and makes final/."""
import glob,json,os,shutil,subprocess,sys
import imageio_ffmpeg
FF=imageio_ffmpeg.get_ffmpeg_exe(); N=round(json.load(open('tl.json'))['end']*30); os.makedirs('all',exist_ok=True); os.makedirs('final',exist_ok=True)
for d in ('cloud','old'):
    G=glob.glob(d+'/*.jpg'); print(d,len(G))
    for p in G:
        q='all/'+os.path.basename(p)
        if not os.path.exists(q): shutil.move(p,q)
m=[f for f in range(N) if not os.path.exists(f'all/{f:05d}.jpg')]; print('total',N-len(m),'missing',m)
if m: sys.exit(1)
O='final/what-powers-the-world-realistic.mp4'
subprocess.run([sys.executable,'src/post.py','all',O],check=True)
r=subprocess.run([FF,'-hide_banner','-i',O,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; open('final/check.txt','w').write(r[:2500]+'\n...\n'+r[-1500:]); print(r[-900:])
