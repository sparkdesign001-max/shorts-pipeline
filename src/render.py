# blender -b -P render.py -- OUT WIDTH SPP frames|a:b:step [cycles|eevee]
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from race import *
a=sys.argv[sys.argv.index('--')+1:]; out,w,spp,fr=a[0],int(a[1]),int(a[2]),a[3]; eng=a[4] if len(a)>4 else 'cycles'; os.makedirs(out,exist_ok=True)
F=[int(x) for x in fr.split(',')] if ':' not in fr else list(range(*[int(x) for x in fr.split(':')])); F=[f for f in F if not os.path.exists(f'{out}/{f:05d}.jpg')]
t=time.time(); r=Race(); C.scene.render.engine='CYCLES'; setup((w,w*16//9),spp); C.scene.cycles.transparent_max_bounces=20
if eng=='eevee': C.scene.render.engine='BLENDER_EEVEE'; e=C.scene.eevee; e.taa_render_samples=spp; e.use_raytracing=os.environ.get('RT','1')=='1'; e.use_shadows=True
if eng=='eevee':
    for n in('puff','flame'): D.materials[n].surface_render_method='BLENDED'
print('BUILD',round(time.time()-t,1),len(D.objects),flush=True)
for f in F:
    t=time.time(); r.frame(f); C.scene.render.filepath=os.path.abspath(f'{out}/{f:05d}.jpg'); bpy.ops.render.render(write_still=True); print('FRAME',f,round(time.time()-t,1),flush=True)
