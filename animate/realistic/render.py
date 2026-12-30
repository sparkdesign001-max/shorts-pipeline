"""render.py SCENE.json OUT WIDTH SAMPLES FRAMES     frames of the whole reel: "a:b:step", "0,30,60" or "part/parts"
SCENE.json: {"fps": 30, "shots": [{"t0": seconds, "len": seconds, "spec": <diorama spec with world>} ...]}. A frame is named
<shot>-<frame in shot>.jpg. A "part/parts" run does every other frame first, so if DEADLINE (minutes) stops it, what is
missing is spread out and can be bridged. Exits 1 if anything could not be built: the reel then keeps the toy look. One process per world: Blender does not like being reset with live node handles."""
import sys,os,json,subprocess,time
def setup(w,spp):
    sc=C.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=7; c.diffuse_bounces=2; c.glossy_bounces=3; c.transmission_bounces=5; c.transparent_max_bounces=14; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=5
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'; sc.view_settings.exposure=.62; sc.render.resolution_x,sc.render.resolution_y=w,w*16//9; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=95; sc.render.use_persistent_data=True
if __name__=='__main__':
    src,out,w,spp,fr=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; J=json.load(open(src)); os.makedirs(out,exist_ok=True)
    if J.get('race'): sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import race; os._exit(race.main(J['race'],out,1080,8,fr))      # a data race has its own size and look
    fps=J.get('fps',30); S=J['shots']
    al=[(i,f) for i,s in enumerate(S) if s.get('spec') for f in range(round(s['len']*fps))]
    if '/' in fr: a,b=map(int,fr.split('/')); al=al[a::b]; al=al[::2]+al[1::2]
    elif fr!='all': al=[al[x] for x in (range(*map(int,fr.split(':'))) if ':' in fr else map(int,fr.split(','))) if x<len(al)]
    al=[(i,f) for i,f in al if not os.path.exists(f'{out}/{i:02d}-{f:04d}.jpg')]; key=lambda i:json.dumps(S[i]['spec'].get('world'),sort_keys=True); by={}
    for i,f in al: by.setdefault(key(i),[]).append((i,f))
    if len(by)>1:
        idx={x:n for n,x in enumerate((i,f) for i,s in enumerate(S) if s.get('spec') for f in range(round(s['len']*fps)))}; bad=0
        for l in by.values(): bad|=subprocess.run([sys.executable,__file__,src,out,str(w),str(spp),','.join(str(idx[x]) for x in l)]).returncode
        sys.exit(bad)
    if not al: sys.exit(0)
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from world import *; k=key(al[0][0]); T0=time.time(); DL=float(os.environ.get('DEADLINE') or 1e9)*60; t=T0; mine=[i for i in range(len(S)) if S[i].get('spec') and key(i)==k]; W=World(S[mine[0]]['spec'].get('world') or {},[dict(S[i],spec=S[i]['spec']) for i in mine]); setup(w,spp); print('BUILD',round(time.time()-t,1),'s',len(D.objects),'objects','open land' if getattr(W,'open',0) else 'slab only',flush=True); bad=0
    if getattr(W,'failed',0) and not os.environ.get('LENIENT'): sys.stdout.flush(); os._exit(1)
    for i,f in al:
        t=time.time()
        if t-T0>DL: print('DEADLINE',flush=True); break
        try: W.frame(mine.index(i),f/fps); C.scene.render.filepath=os.path.abspath(f'{out}/{i:02d}-{f:04d}.jpg'); bpy.ops.render.render(write_still=True); print('FRAME',i,f,round(time.time()-t,1),flush=True)
        except Exception as e: import traceback; traceback.print_exc(); bad+=1; print('FRAME FAILED',i,f,repr(e)[:200],flush=True); 
        if bad>3: break
    sys.stdout.flush(); os._exit(1 if bad else 0)
