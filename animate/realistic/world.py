"""Builds one script's world with the realistic kit and moves it: same animations, clocks and cameras as
animate/diorama/template.html, so labels drawn by that page land on the right parts."""
from kit import *
import kit
ease=dict(linear=lambda k:k,out=lambda k:1-(1-k)**3,inOut=lambda k:4*k**3 if k<.5 else 1-(-2*k+2)**3/2,back=lambda k:1+2.9*(k-1)**3+1.9*(k-1)**2); ease['in']=lambda k:k**3
clamp=lambda x,a=0.,b=1.:min(b,max(a,x)); lerp=lambda a,b,k:a+(b-a)*k
V3=lambda a,d=(0,0,0):Vector([(a[i] if i<len(a) and a[i] is not None else d[i]) for i in range(3)]) if isinstance(a,(list,tuple)) else Vector(d)
def up(v): return Vector((v[0],-v[2],v[1]))
num=lambda x,d:d if x is None else float(x)

class World:
    def __init__(s,W,shots):
        s.W=W; s.shots=shots; reset(); sd=int(W.get('seed') or 7); RND.seed(sd); random.seed(sd); s.span=num(W.get('span'),30)
        sky=W.get('sky') or ['#9cc9ee','#e9f2fb']; s.sky=[sky[0],sky[1] if len(sky)>1 else sky[0]]; s.night=hsv(s.sky[0])[2]<.42 ; NIGHT[0]=s.night
        s.root=Node(); s.root.e.matrix_basis=Matrix.Rotation(math.pi/2,4,'X'); s.root.local=Matrix.Identity(4); s.ids={}; s.nodes=[]; s.anim_ids=set(); s.grounds=[]
        s.figs=[q for q in s.flat(W.get('parts')) if q.get('kind')=='figure']; fs=sorted((q.get('size') if isinstance(q.get('size'),(int,float)) else 1) for q in s.figs) or [1]; s.u=clamp(fs[len(fs)//2],.8,3.5)
        s.build(W.get('parts'),s.root); s.root.e.matrix_basis=Matrix.Rotation(math.pi/2,4,'X'); C.view_layer.update()
        for L in W.get('lines') or []:
            a,b=s.ids.get(L.get('from')),s.ids.get(L.get('to'))
            if not a or not b: continue
            tip=lambda n:n.x.get('tips') or [[0,(n.spec.get('height') or 5)-.3,0]]
            for x,y in list(zip(tip(a),tip(b)))[:L.get('count') or 4]:
                p,q=a.world()@V3(x),b.world()@V3(y); n=Node(None,s.root); K['wire'](n,dict(path=[list(p),list(q)],sag=num(L.get('sag'),(p-q).length*.04)))
        s.flows=[Flow(f,False,None,s.root) for f in W.get('flows') or []]+[Flow(f,True,i,s.root) for i,S in enumerate(shots) for f in S['spec'].get('flows') or []]; s.flows=[f for f in s.flows if f.ok]
        s.light(); s.land(); s.c=link(D.objects.new('cam',D.cameras.new('cam'))); s.c.data.sensor_fit='VERTICAL'; s.c.data.clip_end=2500; s.c.data.clip_start=.03; C.scene.camera=s.c
    def flat(s,l):
        for q in l or []:
            if isinstance(q,dict): yield q; yield from s.flat(q.get('parts'))
    def leafy(s,l):
        """scripts often make a tree from balls on a brown post: those balls become leaves"""
        l=[q for q in l or [] if isinstance(q,dict)]; at=lambda q:list(q.get('pos') or [0,0,0])+[0,0,0]; T=[q for q in l if q.get('kind')=='cylinder' and not q.get('rot') and (q.get('material') in('wood','darkwood') or (lambda h:8<h[0]<46 and h[2]<.72 and h[1]>.2)(hsv(q.get('color') or '#ffffff')))]
        for b in l:
            if b.get('kind')=='cone' and not b.get('rot') and not b.get('glow') and not b.get('opacity') and sz(b,[1,1])[0]>.5:
                h=hsv(NAMED.get(b.get('color'),b.get('color') or '#ffffff'))
                if 85<h[0]<170 and h[1]>.3 and h[2]<.72: b['_leaf']=True
            if b.get('kind')!='sphere' or b.get('glow') or b.get('opacity') or b.get('anim') or b.get('id'): continue
            d=sz(b,[1])[0]; h=hsv(b.get('color') or '#ffffff')
            if d<.7 or h[1]<.25 or 170<h[0]<290: continue
            for c in T:
                a,e=at(c),at(b); cd,ch=sz(c,[1,1]); y=a[1]+(ch if c.get('anchor')=='bottom' else ch/2)
                if cd<.4*d and ch>.5*cd and math.hypot(a[0]-e[0],a[2]-e[2])<.75*d and e[1]-.8*d<y<e[1]+.6*d: b['_leaf']=True
    def build(s,l,par):
        s.leafy(l)
        for p in l or []:
            if not isinstance(p,dict): continue
            k=p.get('kind') if p.get('kind') in K else 'group' if p.get('kind')=='group' else 'box'
            n=Node(p,par); n.pos=V3(p.get('pos')); r=p.get('rot') or [0,0,0]; n.rot=[math.radians((list(r)+[0,0,0])[i] or 0) for i in range(3)]; sc=p.get('scale'); n.scale=V3(sc,(1,1,1)) if isinstance(sc,list) else Vector((1,1,1))*num(sc,1); n.push()
            n.base=(n.pos.copy(),list(n.rot),n.scale.copy())
            try:
                if p.get('kind')=='ground': s.ground(n,p)
                elif p.get('_leaf'): (needles if p['kind']=='cone' else leafball)(n,p)
                else: K[k](n,p)
            except Exception as e: s.failed=getattr(s,'failed',0)+1; import traceback; traceback.print_exc(); print('PART FAILED',p.get('kind'),repr(e)[:200],flush=True)
            if p.get('id'): s.ids[p['id']]=n
            s.nodes.append(n)
            if p.get('parts'): s.build(p['parts'],n)
        s.animated=[(n,n.spec.get('anim') or []) for n in s.nodes if n.spec.get('id') or n.spec.get('anim')]
    # ------------------------------------------------ ground: what the top colour says it is
    def ground(s,n,p):
        w,d=sz(p,[40,30]); dep=num(p.get('depth'),4); g=p.get('grass') or p.get('color') or '#6fb33f'; g=NAMED.get(g,g); H,S,V=hsv(g); c=rgb(g); top=p.get('surface')
        inside=any(q.get('kind') in('box',None,'mill') and sz(q,[1,1,1])[1]>=2.4 and max(sz(q,[1,1,1])[0],sz(q,[1,1,1])[2])>=.45*w and min(sz(q,[1,1,1])[0],sz(q,[1,1,1])[2])<=1.2 for q in s.flat(s.W.get('parts')) if isinstance(q.get('size'),(list,type(None)))) or s.W.get('setting')=='room'
        if not top and inside and not(65<H<165 and S>.22): top='boards' if 12<H<46 and S>.24 else 'floor'
        if not top: top='grass' if 65<H<165 and S>.22 else 'water' if 175<H<235 and S>.42 else 'snow' if V>.86 and S<.13 else 'sand' if 14<H<56 and S>.24 and V>.45 else 'floor'
        ly=[rgb(x if x not in NAMED else NAMED[x]) for x in p.get('layers') or ['#8a5a36','#7a4c2c','#9b7a55','#6e655c']]; g=dict(n=n,w=w,d=d,dep=dep,top=top,c=c,cut=p.get('cut'),hex=p.get('grass') or p.get('color') or '#6fb33f',layers=ly); s.grounds.append(g)
        m=s.topmat(g); soil=soil_mat(ly,dep,top=='grass') if top!='water' else mat({'color':p.get('grass') or p.get('color')},role='sea',size=(1,)*3); g['soil']=soil; ct=p.get('cut'); bl=[]
        if top in('floor','boards'): soil=stack_mat(ly,dep,.5)
        if ct:
            cw,cd,cx=num(ct.get('width'),1.6),num(ct.get('depth'),1.4),num(ct.get('x'),0); l=cx-cw/2+w/2; r=w/2-(cx+cw/2); bl=[(l,d,-w/2+l/2,0),(r,d,w/2-r/2,0),(cw,d-cd,cx,-cd/2)]
        else: bl=[(w,d,0,0)]
        for bw,bd,bx,bz in bl:
            if bw<=.01: continue
            if top in('floor','boards','water'): n.add(rbox(bw,.5,bd,m,.05 if ct else .12,(bx,-bz,-.25))); n.add(rbox(bw-.02,dep,bd-.02,soil,.01,(bx,-bz,-.5-dep/2)))
            else: n.add(earth_block(bw,bd,dep+.5,bx,-bz,m,soil,top))
    def topmat(s,g):
        t=g['top']; c=g['c']; k=N('top_'+t); o=k.geo('Position'); n=k.noise(o,.7,6,.6); f=k.noise(o,13,6,.7); q=k.noise(o,80,3)
        if t=='grass': a,b=mixc(mul(c,.16),(.030,.042,.012),.5),mixc(mul(c,.42),(.10,.10,.035),.35); col=k.mix(f,a,b); col=k.mix(k.math('MULTIPLY',k.maprange(n,.55,.72),.6),col,(.13,.085,.045)); return k.done(finish(k,col,rough=.95,normal=k.bump(k.math('ADD',f,k.math('MULTIPLY',q,.3)),.7,.05)))
        if t=='sand':
            s0=k.sep(o); w=k.math('SINE',k.math('ADD',k.math('MULTIPLY',s0[1],9),k.math('MULTIPLY',k.noise(k.scale(o,(.35,.8,1)),1,4),14))); col=k.mix(n,mul(mixc(c,(.55,.36,.18),.35),.72),mixc(c,(.62,.44,.25),.35)); col=k.mix(k.math('MULTIPLY',k.maprange(q,.5,.7),.3),col,mul(c,.35)); return k.done(finish(k,col,rough=.93,normal=k.bump(k.math('ADD',k.math('MULTIPLY',w,.35),k.math('ADD',k.math('MULTIPLY',f,.5),k.math('MULTIPLY',q,.25))),.55,.05)))
        if t=='snow': col=k.mix(n,mixc((.70,.77,.86),c,.4),(.88,.90,.93)); return k.done(finish(k,col,rough=.55,sss=.25,sssr=(.4,.6,1),ssss=.15,normal=k.bump(k.math('ADD',k.math('MULTIPLY',n,1.5),k.math('ADD',k.math('MULTIPLY',f,.35),k.math('MULTIPLY',q,.18))),.5,.09)))
        if t=='water': return mat({'color':g['hex']},role='sea',size=(1,)*3)
        if t=='boards': return mat({'color':g['hex']},role='wood',size=(g['w'],g['d'],.5))
        H,S,V=hsv(g['hex'])     # indoor or street floor: polished stone tiles, tinted like the script's floor
        s0=k.sep(o); ts=clamp(max(g['w'],g['d'])/14,1.2,4); fx=k.math('FRACT',k.math('DIVIDE',s0[0],ts)); fy=k.math('FRACT',k.math('DIVIDE',s0[1],ts)); e=k.math('MINIMUM',k.math('MINIMUM',fx,k.math('SUBTRACT',1,fx)),k.math('MINIMUM',fy,k.math('SUBTRACT',1,fy))); j=k.maprange(e,.004,.009); r=k.n('TexWhiteNoise',i={0:k.comb(k.math('FLOOR',k.math('DIVIDE',s0[0],ts)),k.math('FLOOR',k.math('DIVIDE',s0[1],ts)),0)}).outputs[0]
        ve=k.math('ABSOLUTE',k.math('SUBTRACT',k.noise(k.scale(o,.55),1,8,.62,1.4),.5)); col=k.mix(k.maprange(n,.3,.7),mul(c,.78),c); col=k.mix(k.math('MULTIPLY',k.maprange(ve,0,.03,1,0),.28),col,mul(c,.45)); col=k.mix(k.math('MULTIPLY',r,.22),col,mul(c,.6)); col=k.mix(j,mul(c,.28),col)
        return k.done(finish(k,col,rough=k.math('ADD',.20,k.math('MULTIPLY',n,.22)),spec=.5,normal=k.bump(k.math('ADD',k.math('MULTIPLY',f,.06),j),.2,.012)))
    # ------------------------------------------------ sun, sky, stars
    def light(s):
        W=s.W; w=N('w',True); C.scene.world=w.m; g=w.n('TexCoord').outputs['Generated']; z=w.sep(g); a,b=rgb(s.sky[0]),rgb(s.sky[1]); H,S,V=hsv(s.sky[0]); day=not s.night and 175<H<235; s.day=day; b=mixc(b,mixc(a,(.62,.80,.95),.62),.7) if day else b; h=w.maprange(z[2],-.02,.5); h=w.math('POWER',h,.55 if day else .62); base=w.mix(h,b,a)
        if day:
            q=w.n('TexSky'); q.sky_type='MULTIPLE_SCATTERING'; q.sun_disc=False; q.sun_elevation=math.radians(42); q.sun_rotation=math.radians(-138); real=w.n('Mix',data_type='RGBA',blend_type='MULTIPLY',i={0:1.,6:q.outputs[0],7:(.105,.105,.105,1)}).outputs[2]; base=w.mix(w.math('SUBTRACT',1,w.math('MULTIPLY',.28,w.maprange(z[2],.0,.10))),real,base)
        out=base
        if not s.night:     # drifting high cloud, tinted by the horizon colour
            d=w.math('ADD',w.math('MAXIMUM',z[2],.02),.10); p=w.comb(w.math('DIVIDE',z[0],d),w.math('DIVIDE',z[1],d),0); n=w.noise(w.scale(p,(.5,.75,1),(3.2,1.1,0)),1.2,9,.60,.3); c=w.math('MULTIPLY',w.maprange(n,.50,.74),w.maprange(z[2],.03,.22)); out=w.mix(w.math('MULTIPLY',c,.62),base,mixc(b,(1,1,1),.55))
        else:
            v=w.voro(w.scale(g,190),1); r=w.n('TexVoronoi',i={'Scale':190.}); w.put(r.inputs['Vector'],g); st=w.math('LESS_THAN',r.outputs['Distance'],.045); rr=w.math('GREATER_THAN',w.sep(r.outputs['Color'])[0],.80); st=w.math('MULTIPLY',w.math('MULTIPLY',st,rr),w.maprange(z[2],.02,.25)); out=w.mix(st,base,(3,3.1,3.4))
        lp=w.n('LightPath').outputs['Is Camera Ray']; amb=(.30,.34,.44) if s.night else mixc(a,(.62,.72,.9),.5); lite=w.mix(.0 if day else .62,base,mixc(b,amb,.6)); bg=w.shade(lp,w.n('Background',i={0:lite,1:1.05 if not s.night else 2.0}).outputs[0],w.n('Background',i={0:out,1:1.0}).outputs[0]); w.t.links.new(bg,w.out.inputs[0])
        L=D.lights.new('sun','SUN'); L.energy=4.6 if not s.night else 2.3; L.angle=.014 if not s.night else .03; warm=hsv(s.sky[0])[0]<60 or hsv(s.sky[0])[0]>290; L.color=(.72,.82,1) if s.night else (1,.80,.60) if warm else (1,.93,.82); o=link(D.objects.new('sun',L)); f=up(V3(W.get('sunDir'),(-.62,.86,.62))); o.rotation_euler=(-f).to_track_quat('-Z','Y').to_euler()
        if s.night: L=D.lights.new('rim','SUN'); L.energy=1.1; L.color=(1,.78,.55); o=link(D.objects.new('rim',L)); o.rotation_euler=(Vector((-.8,-.35,-.5))).to_track_quat('-Z','Y').to_euler()
    # ------------------------------------------------ the land around the slab, grass on it
    def cams(s): return [(S,c) for S in s.shots for c in S['spec'].get('cams') or []]
    def eye(s):
        E=[]
        for i,S in enumerate(s.shots):
            cs=cam_list(S,s.W,s.span)
            for j,c in enumerate(cs):
                if c.get('follow'): continue
                e=cs[j+1]['at'] if j+1<len(cs) else S['len']
                for u in(.02,.5,.98): E.append(cam_at(c,c['at']+u*(e-c['at']),e)[0])
        return E
    def coast(s,g):
        """a strip of water along the back of a beach or a dock is the edge of the sea: (where it starts, its level, its colour)"""
        if g['top'] not in('sand','floor','grass'): return
        for p in s.W.get('parts') or []:
            if p.get('kind') not in('box',None) or not isinstance(p.get('size'),list) or not p.get('color') or p.get('id') or p.get('rot'): continue
            q=V3(p.get('pos')); w,h,d=[num(x,1) for x in p['size'][:3]]; H,S,V=hsv(NAMED.get(p['color'],p['color']))
            if 172<H<228 and S>.4 and h<.8 and w>=.6*g['w'] and q[2]-d/2<=-g['d']/2+3: return -q[2]-d/2,q[1]+h/2,p['color']
    def land(s):
        if not s.grounds: return
        g=max(s.grounds,key=lambda q:q['w']*q['d']); n=g['n']; M=C0.inverted()@n.world()@C0 if False else Matrix.Rotation(math.pi/2,4,'X')@n.world()@C0; E=[up(e) for e in s.eye()]; t=g['top']; w,d=g['w'],g['d']; s.sway=[]
        flat=abs(n.rot[0])+abs(n.rot[1])+abs(n.rot[2])<1e-3 and n.parent is s.root and not g['n'].spec.get('anim'); o=M.translation; x0,x1,y0,y1=o.x-w/2,o.x+w/2,o.y-d/2,o.y+d/2; zt=o.z
        open_=flat and t not in('floor','boards') and s.W.get('setting')!='studio' and not any(e.z<zt+.15 and (e.y>y0-.3 or e.x<x0 or e.x>x1) and e.y>y0-.3 for e in E) and not (s.W.get('sky') and s.night and t=='floor'); s.open=open_; hz=rgb(s.sky[1]); hz=mixc(hz,mixc(rgb(s.sky[0]),(.62,.80,.95),.62),.7) if s.day else hz; far=max(120,s.span*5); fog=(max(30,s.span*1.3),far*2.2,mixc(hz,(1,1,1),.08),.82,.95)
        if t in('grass',): s.lawn(g,x0,x1,y0,y1,zt)
        if t=='sand': s.scatter(x0,x1,y0,y1,zt,g)
        if not open_: return
        gm=s.topmat(g); s.sea=co=s.coast(g)
        if t!='water':   # haze with distance
            tr=gm.node_tree; out=[q for q in tr.nodes if q.type=='OUTPUT_MATERIAL'][0]; src=out.inputs[0].links[0].from_socket; k=N.__new__(N); k.m=gm; k.t=tr; k.out=out; k.vals={}; k.done(src,fog)
        f=lambda x,y:float(smooth(3,45,np.array(max(x0-x,x-x1,y-y1,0.))))
        def ht(x,y):
            if co: b=y-co[0]; return zt-.03+(.25*nz((x,y,0),.12,3)*f(x,y) if b<0 else 0)-float(smooth(-.5,9,np.array(b)))*3
            a=f(x,y); return zt-.03+(0 if t=='water' else a*(1.5*nz((x,y,0),.035,3,5)+.35*nz((x,y,0),.17,9)+(.6 if t=='sand' else .2)))-(.05 if t=='water' else 0)
        s.ht=ht; gx=lambda a,b,st:list(np.linspace(a,b,max(2,int((b-a)/st))))
        far=max(140,s.span*5); xs=[x0-far]+[x0-far*u**2 for u in np.linspace(.96,.03,46)]+gx(x0,x1,1.4)+[x1+far*u**2 for u in np.linspace(.03,.96,46)]+[x1+far]; ys=gx(y0,y1,1.4)+[y1+far*1.6*u**2 for u in np.linspace(.03,1,60)]; V=[(x,y,ht(x,y)) for y in ys for x in xs]; nx=len(xs)
        F=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(len(ys)-1) for i in range(nx-1) if not (x0-.01<=(xs[i]+xs[i+1])/2<=x1+.01 and y0<=(ys[j]+ys[j+1])/2<=y1)]
        mesh_obj('land',V,F,[gm],None,180); so=soil_mat(g['layers'],g['dep'],t=='grass') if t!='water' else gm    # the cut face carries on left, right and down
        zb=zt-g['dep']-.5; 
        for a,b,z in((x0-far,x0,0),(x1,x1+far,0),(x0,x1,zb-zt)):
            if t=='water' : break
            xx=np.array([a+(b-a)*(1-u**2) for u in np.linspace(1,0,60)]) if a<x0 else np.array([a+(b-a)*u**2 for u in np.linspace(0,1,60)]) if b>x1 else np.linspace(a,b,max(8,int((b-a)/.35))); zz=np.linspace(0,1,34); V=[]
            for v in zz:
                for x in xx: t0=ht(x,y0) if z==0 else zb; V.append((x,y0+.02+(.10*nz((x,0,v*40),.9,4)+.06 if v>.02 else 0),t0-v**1.5*40))
            q=len(xx); mesh_obj('face',V,[(j*q+i+q,j*q+i+1+q,j*q+i+1,j*q+i) for j in range(33) for i in range(q-1)],[so],None,180)
        if co:
            sm=mat({'color':co[2]},role='sea',size=(1,)*3); tr=sm.node_tree; out=[q for q in tr.nodes if q.type=='OUTPUT_MATERIAL'][0]; src=out.inputs[0].links[0].from_socket; k=N.__new__(N); k.m=sm; k.t=tr; k.out=out; k.vals={}; k.done(src,(fog[0]*1.6,fog[1]*1.6,fog[2],.5,.85))
            z=co[1]+.012; Y=co[0]; X0,X1,Y1=x0-far*2.5,x1+far*2.5,y1+far*4; mesh_obj('sea',[(X0,Y,z),(X1,Y,z),(X1,Y1,z),(X0,Y1,z)],[(0,1,2,3)],[sm],None,None); return
        s.plants(t,g,x0,x1,y0,y1,zt,E,fog,far)
    def keep(s):
        """top-view boxes of everything standing on the ground, so grass does not grow through floors and roads"""
        B=[]; C.view_layer.update()
        for n in s.nodes:
            if n.spec.get('kind') in('ground','tree','bush','forest','cloud','wire','skyline'): continue
            hid=any(a.get('type') in('hide','pop','move') for S in s.shots for a in (S['spec'].get('anim') or {}).get(n.spec.get('id'),[]))
            for o in n.meshes:
                P=[o.matrix_world@Vector(c) for c in o.bound_box]; lo=min(p.z for p in P); 
                if lo>.35 or (hid and not n.x.get('flat')) or max(p.z for p in P)<-.2: continue
                if n.spec.get('kind')=='river' and len(o.data.vertices)>400 or n.spec.get('kind')=='road' or len(o.data.polygons)<9000:
                    if n.spec.get('kind')=='river':
                        if o.name.startswith('river'): v=o.data.vertices; k=11; B+=[(min(a.x,b.x)-.1,max(a.x,b.x)+.1,min(a.y,b.y)-.1,max(a.y,b.y)+.1) for a,b in((o.matrix_world@v[i*k].co,o.matrix_world@v[i*k+k-1].co) for i in range(len(v)//k))]
                        continue
                    B.append((min(p.x for p in P)-.12,max(p.x for p in P)+.12,min(p.y for p in P)-.12,max(p.y for p in P)+.12))
        return B
    def lawn(s,g,x0,x1,y0,y1,zt):
        c=g['c']; gm=m_grass('gr',mixc(mul(c,.72),(.25,.31,.06),.4),mixc(mul(c,.16),(.035,.06,.012),.5)); B=np.array(s.keep() or [(9e9,9e9,9e9,9e9)]); st=max(.55,math.sqrt((x1-x0)*(y1-y0)/6500)); sc=st/.55; P=[grass_patch('gp%d'%i,gm,170,.62,(.05,.17),.0044,i) for i in range(5)]; s.sway=[]
        for ix in range(int((x1-x0)/st)):
            for iy in range(int((y1-y0)/st)):
                x=x0+(ix+.5)*st+RND.uniform(-.1,.1)*st; y=y0+(iy+.5)*st+RND.uniform(-.1,.1)*st; r=.26*st
                if ((B[:,0]<x+r)&(B[:,1]>x-r)&(B[:,2]<y+r)&(B[:,3]>y-r)).any(): continue
                if g['cut']: 
                    q=g['cut']; cx=g['n'].pos.x+num(q.get('x'),0); cw=num(q.get('width'),1.6)/2
                    if abs(x-cx)<cw+r and y<y0+num(q.get('depth'),1.4)+r: continue
                h=.55+.55*float(clamp(nz((x,y,0),.22,5)+.6,0,1.4)); inst(RND.choice(P),(x,y,zt),(0,0,RND.randint(0,3)*1.5708),(sc,sc,h*min(1.7,sc)),'g')
        fl=[];  R=random.Random(4)
    def scatter(s,x0,x1,y0,y1,zt,g):
        m=mat({'color':'#a58a66'},role='mineral',size=(.5,)*3); M=[rock_mesh('pb%d'%i,m,i+11,2) for i in range(5)]; B=np.array(s.keep() or [(9e9,9e9,9e9,9e9)])
        for _ in range(int(min(420,(x1-x0)*(y1-y0)*.5))):
            x,y=RND.uniform(x0,x1),RND.uniform(y0,y1)
            if ((B[:,0]<x)&(B[:,1]>x)&(B[:,2]<y)&(B[:,3]>y)).any(): continue
            inst(RND.choice(M),(x,y,zt),(RND.random()*6,RND.random()*6,0),RND.uniform(.015,.09)*(2 if RND.random()<.1 else 1))
    def plants(s,t,g,x0,x1,y0,y1,zt,E,fog,far):
        u=s.u; R=random.Random(11); clear=lambda x,y,r:all((e.x-x)**2+(e.y-y)**2>r*r for e in E); out=lambda x,y,m:x<x0-m or x>x1+m or y>y1+m
        if t=='water': return
        c=g['c']; hm=N('hill'); q=hm.noise(hm.obj(),.05,8,.65); A,Bc=(mixc(mul(c,.10),(.02,.04,.012),.6),mixc(mul(c,.35),(.10,.13,.03),.6)) if t=='grass' else (mul(mixc(c,(.4,.25,.14),.5),.45),mixc(c,(.5,.32,.18),.5)) if t=='sand' else ((.42,.47,.55),(.80,.84,.90)); hm=hm.done(hm.P(color=hm.mix(hm.maprange(q,.35,.65),A,Bc),rough=1),fog)
        for ih,(yy,H0,sx) in enumerate(((far*.75,far*.10,.012),(far*1.15,far*.26,.007))):
            xs=np.linspace(-far*2.2,far*2.2,130); ys=np.linspace(0,far*.7,30); fz=lambda x,y:zt+H0*(.35+.95*abs(nz((x,ih*50,0),sx*180/far,ih*3+2.6+s.span*.01,3))+.18*nz((x,y,0),2.6/far*1.6,ih+4,6))*float(smooth(-2,far*.5,np.array(y)))-2; mesh_obj('hill',[(x+(x0+x1)/2,y1+yy+y,fz(x,y)) for y in ys for x in xs],[(j*130+i,j*130+i+1,(j+1)*130+i+1,(j+1)*130+i) for j in range(29) for i in range(129)],[hm],None,180)
        if t=='grass':
            gm=m_grass('grf',mixc(mul(c,.6),(.25,.31,.06),.45),mixc(mul(c,.16),(.035,.06,.012),.5),fog); Pf=[grass_patch('gf%d'%i,gm,800,2.4,(.10,.28),.010,i+9) for i in range(3)]
            for _ in range(2600):
                r=R.random()**1.7*70; side=R.random(); x,y=(R.uniform(x0-60,x1+60),y1+r) if side<.6 else ((x0-r if side<.8 else x1+r),R.uniform(y0,y1+40))
                if out(x,y,.2) and y>y0+1.3: inst(R.choice(Pf),(x,y,s.ht(x,y)-.02),(0,0,R.random()*6.3),(1,1,R.uniform(.6,1.2)))
        if t in('grass','snow'):
            bark=m_plain('bark',(.13,.085,.055),.95,0,.9,30,.5); l1=m_leaf('l1',mixc(mul(c,.40),(.075,.125,.018),.6),mixc(mul(c,.8),(.19,.24,.035),.6),fog); l2=m_leaf('l2',*(((.018,.05,.018),(.05,.10,.03)) if t=='grass' else ((.03,.06,.045),(.62,.68,.72))),fog); T=[broadleaf(3,bark,l1,6,24000,.12),broadleaf(8,bark,l1,7,26000,.13)] if t=='grass' else []; Cn=[conifer(1,bark,l2,9,20000,.20),conifer(2,bark,l2,11,24000,.21)]; pts=[]
            def tryp(x,y,r,m):
                if not out(x,y,m) or y<y0+3 or not clear(x,y,9*u) or any((a-x)**2+(b-y)**2<r*r for a,b in pts): return False
                pts.append((x,y)); return True
            n=0
            while n<900 and len(pts)<(26 if T else 12):
                n+=1; x=R.uniform(x0-34,x1+34); y=R.uniform(y0+2,y1+34)
                if tryp(x,y,5*u,5+3*u): plant(R.choice(T or Cn),(x,y,s.ht(x,y)-.1),R.uniform(.62,1.05)*u,R.random()*6.3)
            for _ in range(520):
                x=R.uniform(x0-far*.8,x1+far*.8); y=R.uniform(y0+6,y1+far*.8)
                if tryp(x,y,2.6,26+4*u) and nz((x,y,0),.03,3)>-.12: plant(R.choice(Cn),(x,y,s.ht(x,y)-.2),R.uniform(.7,1.35)*min(2,u),R.random()*6.3)
        if t=='sand':
            m=mat({'color':g['hex']},role='mineral',size=(1,)*3); M=[rock_mesh('bo%d'%i,m,i+41,4,(1,.8,.7)) for i in range(4)]
            for _ in range(34):
                x=R.uniform(x0-70,x1+70); y=R.uniform(y0+4,y1+80)
                if out(x,y,7) and clear(x,y,9): q=R.uniform(.4,2.6)*u; inst(R.choice(M),(x,y,s.ht(x,y)+.1*q),(0,0,R.random()*6),q)
    # ------------------------------------------------ one frame
    def frame(s,i,t):
        S=s.shots[i]; T0=S['t0']; sp=S['spec']; tg=t+T0; an=sp.get('anim') or {}
        for n,wl in s.animated: s.anims(n,[dict(a,world=True) for a in wl]+list(an.get(n.spec.get('id')) or []),t,tg)
        lit=clamp((t-num(sp.get('lightsOn'),0))/.3) if sp.get('lightsOn') is not None else (1 if s.W.get('lightsOn') else 0)
        for n in s.nodes:
            if 'lamp' in n.x:
                for o in n.x['lamp']: o.color=(1,.72,.34,4*lit)
            if 'bubbles' in n.x:
                L,r,h,y,fl,cut=n.x['bubbles']
                for o,x,p,z,k in L: q=((p+tg*fl*k/h)%1); e=min(1,q/.06,(1-q)/.06); xx=x*(r-z) ; o.location=(xx+.02*r*math.sin(tg*4*k+p*40),y-z*.5 if cut else -math.sqrt(max(0,r*r-xx*xx))-z*.3,z+q*(h-2*z)); o.scale=(z*max(.02,e),)*3; o.matrix_basis=C0@Matrix.LocRotScale(o.location,None,o.scale)
            if 'person' in n.x: s.person(n,tg)
        for v,k in ANIM: v.default_value=tg*k
        for wh,cb,rpm in WHEELS:
            wh.rot[2]=tg*rpm/60*2*math.pi; wh.push()
            for c in cb: c.rot[2]=-wh.rot[2]; c.push()
        for obs,a,b,sp_,at,fr in CHAINS:
            L=b-a; k=len(obs)
            for j,o in enumerate(obs): c,tn,sd,u=at(a+((j*L/k+tg*sp_)%L)); o.matrix_basis=C0@fr(c+u*.03,tn,sd,u)
        for f in s.flows: f.frame(i,t,tg)
        def vis(n,v):
            v=v and n.vis
            for o in n.meshes: 
                if o.hide_render==v: o.hide_render=not v
            for k in n.kids: vis(k,v)
        vis(s.root,True); s.camera(S,t)
    def person(s,n,tg):
        h,a,arms,sit,hold,off,grip,ph=n.x['person']; tgt=None
        if hold and hold in s.ids:
            p=(n.world()@a.m()@C0).inverted()@(s.ids[hold].world()@V3(off)); d=Vector((grip/2,0,0)); tgt=[p+d,p-d]
        h.pose(arms,sit,tg,tgt,phase=ph*1.7)
    def anims(s,n,L,t,tg):
        b=n.base; n.pos=b[0].copy(); n.rot=list(b[1]); n.scale=b[2].copy(); n.vis=True; n.local=None; glow=None; tint=None; sn=lambda a:math.sin((tg*num(a.get('hz'),.5)+num(a.get('phase'),0))*2*math.pi)
        for a in L:
            tt=tg if a.get('world') else t; ax='xyz'.find(str(a.get('axis') or 'z')); ax=2 if ax<0 else ax; at=a.get('at'); on=clamp((tt-num(at,-1e9))/max(.01,num(a.get('dur'),.6))); E=ease.get(a.get('ease')); k=(E or ease['inOut'])(on); y=a.get('type')
            if y=='spin':
                w=num(a.get('rpm'),10)/60*2*math.pi
                if at is not None and not a.get('world'): r0=num(a.get('from'),0)/60*2*math.pi; d=max(.01,num(a.get('dur'),1.2)); q=clamp((t-at)/d); g=r0*t if t<at else r0*at+r0*(t-at)+(w-r0)*(q*q/2)*d+((w-r0)*(t-at-d) if t-at>d else 0)
                else: g=w*tg
                n.rot[ax]+=g*(-1 if a.get('dir')==-1 else 1)
            elif y=='swing': n.rot[ax]+=sn(a)*math.radians(num(a.get('deg'),20))
            elif y=='bob': n.pos[1 if ax==2 else ax]+=sn(a)*num(a.get('dist'),.3)
            elif y=='pop':
                if tt<num(at,-1e9): n.vis=False
                else: n.scale*=max(.001,ease['back'](clamp((tt-num(at,-1e9))/num(a.get('dur'),.45))))
            elif y=='hide': n.vis=n.vis and tt<num(at,1e18)
            elif y=='move': n.pos=n.pos.lerp(V3(a.get('to'),b[0]),k)
            elif y=='rotate': n.rot[ax]+=math.radians(num(a.get('deg'),90))*k
            elif y=='scale':
                v=max(.001,lerp(num(a.get('from'),0),num(a.get('to'),1),k))
                if a.get('axis') in(None,'all'): n.scale*=v
                else: n.scale[ax]*=v
            elif y=='ride': s.ride(n,a,tt,tg,on)
            elif y=='gauge' and 'gauge' in n.x: n.x['gauge'](lerp(num(a.get('from'),num(n.spec.get('value'),0)),num(a.get('to'),1),(E or ease['out'])(on))+num(a.get('wobble'),0)*math.sin(tg*23))
            elif y in('glow','color'):
                k=ease['out'](on)
                if y=='glow': c=rgb(a.get('color') or '#ffd84a'); g=1.5*num(a.get('intensity'),1.2)*k*(.75+.25*math.sin(tt*8) if a.get('pulse') else 1); glow=(*c,g)
                else: tint=(rgb(a.get('to')),k)
        if glow or n.x.get('gl'):
            n.x['gl']=1
            for o in n.all(): o.color=glow or (0,0,0,0)
        if tint or n.x.get('ti'):
            n.x['ti']=1
            for o in n.all(): o['tint']=[float(x) for x in (tint[0] if tint else (0,0,0))]; o['tintk']=float(tint[1] if tint else 0); o.update_tag()
        n.push()
    def ride(s,n,a,tt,tg,on):
        tr=s.ids.get(a.get('track')); 
        if not tr or 'track' not in tr.x: return
        at,L,clo=tr.x['track']; ks=a.get('keys')
        if a.get('lap'): u=num(a.get('start'),0)+tg/a['lap']
        elif ks:
            if tt<=ks[0][0]: u=ks[0][1]
            elif tt>=ks[-1][0]: u=ks[-1][1]
            else: i=max(j for j in range(len(ks)-1) if tt>=ks[j][0]); q=(tt-ks[i][0])/(ks[i+1][0]-ks[i][0]); u=lerp(ks[i][1],ks[i+1][1],ease['inOut'](q)*.5+q*.5)
        else: u=lerp(num(a.get('from'),0),num(a.get('to'),1),(ease.get(a.get('ease')) or ease['inOut'])(on))
        cars=n.x.get('cars'); gap=n.x.get('gap',2.5) if cars else 0; Mw=tr.world()@C0
        if cars: n.pos=Vector((0,0,0)); n.rot=[0,0,0]
        for i,c in enumerate(cars or [n]):
            p,tn,sd,up_=at(u*L-i*gap); q=Mw@(p+up_*num(a.get('lift'),.2)); R=Mw.to_3x3(); tn=(R@tn).normalized(); up_=(R@up_).normalized(); sz_=tn.cross(up_); c.local=Matrix(((tn.x,up_.x,sz_.x,q.x),(tn.y,up_.y,sz_.y,q.y),(tn.z,up_.z,sz_.z,q.z),(0,0,0,1))); c.push()
    def camera(s,S,t):
        cs=cam_list(S,s.W,s.span); j=0
        while j+1<len(cs) and cs[j+1]['at']<=t: j+=1
        c=cs[j]; end=cs[j+1]['at'] if j+1<len(cs) else S['len']
        if c.get('follow'):
            fo=c['follow']; k=(ease.get(c.get('ease')) or ease['inOut'])(clamp((t-c['at'])/max(.1,num(c.get('dur'),end-c['at'])))); ob=s.ids.get(fo.get('target')); ca=ob and ob.x.get('cars'); ob=ca[min(len(ca)-1,int(fo.get('car') or 0))] if ca else ob
            if ob: a=fo.get('offset') or [-4,2.2,0]; b=fo.get('offsetTo') or a; W=ob.world(); pos=W@Vector([lerp(a[i],b[i],k) for i in range(3)]); look=W@Vector((num(fo.get('ahead'),4),num(fo.get('lookUp'),.6),0))
            else: pos,look=Vector((0,6,18)),Vector((0,1,0))
            fov=lerp(num(c.get('fov'),38),num(c.get('fovTo'),num(c.get('fov'),38)),k)
        else: pos,look,fov=cam_at(c,t,end)
        if c.get('shake'): pos.x+=math.sin(t*37)*c['shake']*.05; pos.y+=math.sin(t*29+1)*c['shake']*.05
        p,l=up(pos),up(look); o=s.c; o.location=p; o.rotation_euler=(l-p).to_track_quat('-Z','Y').to_euler(); o.data.angle=math.radians(fov); f=(l-p).length; o.data.dof.use_dof=f<14*s.u; o.data.dof.focus_distance=f; o.data.dof.aperture_fstop=max(1.2,3.2*o.data.lens/50)
        for n in s.nodes:
            if 'bill_node' in n.x: a=n.x['bill_node']; P=n.world(); q=P.translation; z=(pos-q).normalized(); x=Vector((0,1,0)).cross(z).normalized(); y=z.cross(x); R=Matrix(((x.x,y.x,z.x,q.x),(x.y,y.y,z.y,q.y),(x.z,y.z,z.z,q.z),(0,0,0,1))); a.e.matrix_basis=P.inverted()@R@Matrix.Diagonal((*P.to_scale(),1))
def cam_list(S,W,span):
    c=S['spec'].get('cams') or [{'at':0,'orbit':dict(look=W.get('center') or [0,1,0],radius=span*.9,height=span*.45,**{'from':-25,'to':10})}]; return sorted([dict(q,at=float(q.get('at') or 0)) for q in c],key=lambda q:q['at'])
def cam_at(c,t,end):
    k=(ease.get(c.get('ease')) or ease['inOut'])(clamp((t-c['at'])/max(.1,num(c.get('dur'),end-c['at'])))); fov=lerp(num(c.get('fov'),38),num(c.get('fovTo'),num(c.get('fov'),38)),k)
    if c.get('orbit'):
        o=c['orbit']; g=math.radians(lerp(num(o.get('from'),0),num(o.get('to'),30),k)); r=lerp(num(o.get('radius'),10),num(o.get('radiusTo'),num(o.get('radius'),10)),k); h=lerp(num(o.get('height'),4),num(o.get('heightTo'),num(o.get('height'),4)),k); l=V3(o.get('look')); return Vector((l.x+math.sin(g)*r,l.y+h,l.z+math.cos(g)*r)),l,fov
    if c.get('path'):
        q=lambda A:(lambda P:P[0] if len(P)<2 else (lambda E:E[min(200,int(k*200))].lerp(E[min(200,int(k*200)+1)],k*200%1))(even(curve(P,.5,40),200)))([V3(x) for x in A]); return q(c['path']),q(c.get('looks') or [c.get('look') or [0,0,0]]),fov
    a=c.get('from') or {}; b=c.get('to') or a; p=V3(a.get('pos'),(0,6,18)); l=V3(a.get('look'),(0,1,0)); return p.lerp(V3(b.get('pos'),p),k),l.lerp(V3(b.get('look'),l),k),fov
class Flow:
    C=dict(energy=('#ffd23f','#fff3a6'),water=('#3e8fd6','#cfeaff'),air=('#ffffff','#ffffff'),heat=('#ff7a3d','#ffd0a0'),gas=('#9fd36b','#e5ffd0'))
    def __init__(s,f,local,shot,root):
        P=[V3(q) for q in f.get('path') or []]; s.ok=len(P)>=2 and sum((b-a).length for a,b in zip(P,P[1:]))>1e-3
        if not s.ok: return
        s.f,s.l,s.shot=f,local,shot; P=[up(p) for p in P]; k=f.get('kind') or 'energy'; c=Flow.C.get(k) or (f.get('color') or '#ffd23f',)*2; Q=curve(P,.3) if f.get('smooth') is not False and len(P)>2 else even(sum([[a.lerp(b,i/16) for i in range(16)] for a,b in zip(P,P[1:])],[])+[P[-1]],max(40,len(P)*20)); s.P=Q; s.L=sum((b-a).length for a,b in zip(Q,Q[1:])); r=num(f.get('width'),.12); s.r=r
        c1=rgb(f.get('color') or c[0]); m,s.v=flow_mat(c1,rgb(c[1]),k); s.v['d'].default_value=num(f.get('dashes'),max(2,s.L/3)); n=len(Q); wob=[r*(1+(.16*noise.noise(q*2.3/max(r*4,.3)) if k in('water','air','heat','gas') else 0))*(1 if k not in('air','heat') else (.35+.65*math.sin(math.pi*min(1,max(.02,i/(n-1))))**.6)) for i,q in enumerate(Q)]
        o=sweep('flow',Q,wob,m,18,smooth=180); s.o=[o]; u=o.data.attributes.new('u','FLOAT','POINT'); a=np.repeat(np.linspace(0,1,n),18); u.data.foreach_set('value',a[:len(o.data.vertices)].astype(np.float32)); o.visible_shadow=k=='water'; s.root=Node(None,None); s.b=[]
        if f.get('beads'):
            nb=round(s.L*1.2) if f['beads'] is True else int(f['beads']); bm=mat({'color':'#dff4ff' if k=='water' else c[1],'glow':f.get('color') or c[0]},role='gloss',size=(.1,)*3); q=ball(1,bm,20); me=q.data; D.objects.remove(q); s.b=[(link(D.objects.new('bead',me)),i/max(1,nb)) for i in range(min(80,nb))]; s.o+=[b for b,_ in s.b]
    def frame(s,i,t,tg):
        f=s.f; tt=t if s.l else tg; at=num(f.get('at'),0 if s.l else -1e9); on=(not s.l or i==s.shot) and tt>=at and (f.get('until') is None or tt<f['until']); sp=num(f.get('speed'),1)*(-1 if f.get('reverse') else 1); rv=1.001 if f.get('reveal') is False else clamp((tt-at)/num(f.get('dur'),1) if num(f.get('dur'),1)>0 else 1)*1.001
        for o in s.o: o.hide_render=not on
        if not on: return
        s.v['t'].default_value=tg*sp*1.2; s.v['r'].default_value=rv; n=len(s.P)-1
        for b,o in s.b: u=(o+tg*sp*2.2/s.L)%1; x=u*n; j=min(n-1,int(x)); b.location=s.P[j].lerp(s.P[j+1],x-j); b.hide_render=u>rv; b.scale=(s.r*2.6*(.8+.4*((o*7)%1)),)*3
_soil={}
def soil_mat(ly,dep,turf=True):
    key=(tuple(ly),dep,turf)
    if key in _soil: return _soil[key]
    k=N('soil'); o=k.geo('Position'); s=k.sep(o); n=k.noise(o,.8,5); f=k.noise(o,7,7,.68); g=k.noise(o,38,4,.7); st=k.noise(k.scale(o,(.5,.5,7)),1,5,.6); z=k.math('ADD',s[2],k.math('MULTIPLY',k.math('SUBTRACT',n,.5),.55*min(1,dep/4))); m=len(ly); E=[(0,mul(ly[-1],.7))]
    for i,c in enumerate(ly): c=mixc(c,(.16,.085,.04),.28); a=1-(i+1)/m; b=1-i/m; E+=[(max(.001,a+.03/m),c),(b-.05/m,mul(c,.9))]
    c=k.ramp(k.maprange(z,-dep-.5,-.32),sorted(E)); peb=None; pc=k.n('TexVoronoi',i={'Scale':2.3}); k.put(pc.inputs['Vector'],o); on=k.maprange(k.math('SUBTRACT',.36,k.math('ADD',pc.outputs['Distance'],k.math('MULTIPLY',f,.12))),0,.04); on=k.math('MULTIPLY',on,k.math('GREATER_THAN',k.sep(pc.outputs['Color'])[1],.62)); rock=k.mix(f,k.mix(k.sep(pc.outputs['Color'])[0],(.09,.08,.07),(.27,.22,.17)),(.33,.29,.24))
    c=k.mix(k.math('MULTIPLY',k.maprange(f,.38,.66),.55),c,k.mix(.55,c,(.02,.012,.006))); c=k.mix(k.math('MULTIPLY',k.maprange(st,.5,.68),.30),c,(.40,.27,.15)); c=k.mix(k.math('MULTIPLY',k.maprange(g,.58,.74),.45),c,(.45,.34,.22)); c=k.mix(on,c,rock); c=k.mix(k.maprange(s[2],-.34,-.12),c,(.035,.022,.012)) if turf else c
    h=k.math('ADD',k.math('ADD',f,k.math('MULTIPLY',g,.3)),k.math('MULTIPLY',on,.9)); _soil[key]=k.done(k.P(color=c,rough=.93,normal=k.bump(h,.8,.07))); return _soil[key]
def stack_mat(ly,dep,top):
    """tidy layers for a floor slab: concrete, screed, stone"""
    k=N('stack'); s=k.sep(k.geo('Position')); o=k.geo('Position'); f=k.noise(o,12,6,.7); m=len(ly); E=[]
    for i,c in enumerate(ly): E+=[(max(0,1-(i+1)/m),c)]
    c=k.ramp(k.maprange(s[2],-dep-top,-top),sorted(E),'CONSTANT'); c=k.mix(k.math('MULTIPLY',k.maprange(f,.45,.7),.4),c,k.mix(.6,c,(.03,.025,.02))); return k.done(k.P(color=c,rough=.75,normal=k.bump(f,.4,.02)))
def earth_block(w,d,h,x,y,top,soil,kind_):
    nx,ny,nz_=[max(3,min(140,int(q/.22))) for q in(w,d,h)]; V=[];F=[];MI=[]
    def sheet(fn,a,b,mi):
        i0=len(V); V.extend(fn(i/a,j/b) for j in range(b+1) for i in range(a+1)); F.extend((i0+j*(a+1)+i,i0+j*(a+1)+i+1,i0+(j+1)*(a+1)+i+1,i0+(j+1)*(a+1)+i) for j in range(b) for i in range(a)); MI.extend([mi]*(a*b))
    X0,Y0=x-w/2,y-d/2; e=lambda u:min(1,min(u,1-u)*14); amp=.10 if kind_=='snow' else .05
    sheet(lambda u,v:(X0+u*w,Y0+v*d,amp*(nz((X0+u*w,Y0+v*d,0),.35,3,4)-.1)*e(u)*e(v)),nx,ny,0)
    r=lambda a,b:(.05+.07*nz((a,b,x),1.1,6,4)); q=lambda v:min(1,v*8)*min(1,(1-v)*20)
    sheet(lambda u,v:(X0+u*w,Y0+r(X0+u*w,v*h)*q(v),-v*h),nx,nz_,1); sheet(lambda u,v:(X0+u*w,Y0+d,-v*h),4,4,1)
    sheet(lambda u,v:(X0,Y0+u*d,-v*h),max(3,ny//2),nz_//2+1,1); sheet(lambda u,v:(X0+w,Y0+u*d,-v*h),max(3,ny//2),nz_//2+1,1); sheet(lambda u,v:(X0+u*w,Y0+v*d,-h),1,1,1)
    o=mesh_obj('earth',V,F,[top,soil],MI,180); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=1.0); return o
