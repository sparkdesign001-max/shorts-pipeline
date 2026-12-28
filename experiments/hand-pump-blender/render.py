# render.py OUT RESW SPP f1,f2,... | a:b:step      (one process per stage: Blender does not like being reset with live node handles)
import sys,os,subprocess; from scene import *
out,w,spp,fr=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; os.makedirs(out,exist_ok=True)
F=[int(x) for x in fr.split(',')] if ':' not in fr else list(range(*[int(x) for x in fr.split(':')])); F=[f for f in F if not os.path.exists(f'{out}/{f:05d}.jpg')]
by={}
for f in F: by.setdefault(shot_at(f/FPS)[0][2],[]).append(f)
if len(by)>1:
    for n,l in by.items(): subprocess.run([sys.executable,__file__,out,str(w),str(spp),','.join(map(str,l))],check=True)
elif by:
    (n,l),=by.items(); t=time.time(); st=Stage(n); setup((w,w*16//9),spp); print('BUILD',n,round(time.time()-t,1),flush=True)
    for f in l:
        t=time.time(); st.frame(f); C.scene.render.filepath=f'{out}/{f:05d}.jpg'; bpy.ops.render.render(write_still=True); print('FRAME',f,round(time.time()-t,1),flush=True)
    sys.stdout.flush(); os._exit(0)
