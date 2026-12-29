"""Joins the laptop's frames (laptop.mp4, frame numbers in laptop.json) with the cloud's, checks none is missing, and makes final/."""
import glob,json,os,shutil,subprocess,sys
sys.path.insert(0,os.environ.get('PYX','.')); import imageio_ffmpeg
FF=imageio_ffmpeg.get_ffmpeg_exe(); N=round(json.load(open('tl.json'))['end']*30); os.makedirs('all',exist_ok=True); os.makedirs('final',exist_ok=True); os.makedirs('lap',exist_ok=True)
L=json.load(open('laptop.json')); open('laptop.mp4','wb').write(b''.join(open(p,'rb').read() for p in sorted(glob.glob('laptop.part-*'))))
subprocess.run([FF,'-v','error','-i','laptop.mp4','-fps_mode','passthrough','-pix_fmt','yuvj420p','-q:v','1','lap/%05d.jpg'],check=True)
G=sorted(glob.glob('lap/*.jpg')); assert len(G)==len(L),(len(G),len(L))
for f,p in zip(L,G): shutil.move(p,f'all/{f:05d}.jpg')
for p in glob.glob('cloud/*.jpg'):
    q='all/'+os.path.basename(p)
    if not os.path.exists(q): shutil.move(p,q)
m=[f for f in range(N) if not os.path.exists(f'all/{f:05d}.jpg')]; print('laptop',len(L),'total',N-len(m),'missing',m)
if m: sys.exit(1)
O='final/what-powers-the-world-realistic.mp4'
subprocess.run([sys.executable,'src/post.py','all',O],check=True)
r=subprocess.run([FF,'-hide_banner','-i',O,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; open('final/check.txt','w').write(r[:2500]+'\n...\n'+r[-1500:]); print(r[-900:])
