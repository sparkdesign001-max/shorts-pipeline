"""Things that grow, rocks and houses. All z-up, in metres."""
from mats import *
def smooth(a,b,x): 
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def nz(p,s,o=0,oct=4): return noise.fractal(Vector((p[0]*s+o,p[1]*s-o,p[2]*s+o*.5)),1,2,oct)

def rock_mesh(name,mat,seed,sub=3,sq=(1,.8,.62),rough=.28):
    R=random.Random(seed); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    planes=[(Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(),R.uniform(.62,.9)) for _ in range(9)]
    for v in bm.verts:
        c=v.co.copy()
        for n,d in planes:
            q=c.dot(n)
            if q>d: c-=n*(q-d)*.85
        c*=1+rough*noise.fractal(c*1.6+Vector((seed*7,0,0)),1,2,3)*.6
        v.co=Vector((c.x*sq[0],c.y*sq[1],c.z*sq[2]))
    me=D.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool)); return me
def inst(me,loc,rot=(0,0,0),sc=1,name='i'):
    o=link(D.objects.new(name,me)); o.location=loc; o.rotation_euler=rot; o.scale=sc if hasattr(sc,'__len__') else (sc,)*3; return o

def m_grass(name='grass',tip=(.27,.36,.055),base=(.040,.080,.012),fog=None):
    k=N(name); h=k.n('Attribute',attribute_name='h').outputs['Fac']; r=k.n('Attribute',attribute_name='r').outputs['Fac']; ob=k.n('ObjectInfo').outputs['Random']
    c=k.mix(h,base,tip); c=k.mix(k.maprange(r,.72,1,0,.75),c,(.33,.27,.09)); c=k.mix(k.math('MULTIPLY',ob,.35),c,(.05,.11,.012))
    s=k.shade(.42,k.P(color=c,rough=.42,spec=.35),k.n('BsdfTranslucent',i={0:c}).outputs[0]); return k.done(s,fog)
def grass_patch(name,mat,n,size,h=(.05,.15),w=.0032,seed=0,seg=3):
    R=np.random.default_rng(seed); V=[];F=[];H=[];RR=[]
    for i in range(n):
        x,y=R.uniform(-size/2,size/2,2); a=R.uniform(0,6.28); L=R.uniform(*h)*(1 if R.random()>.12 else 1.45); lean=R.uniform(.1,.75)*L; ww=w*R.uniform(.7,1.4); d=(math.cos(a),math.sin(a)); r=R.random(); b=len(V)
        for j in range(seg+1):
            u=j/seg; cx=x+d[0]*lean*u*u; cy=y+d[1]*lean*u*u; z=L*u*(1-.18*u*u)-.01; q=ww*(1-u**1.6)
            if j<seg: V+=[(cx-d[1]*q,cy+d[0]*q,z),(cx+d[1]*q,cy-d[0]*q,z)]; H+=[u,u]; RR+=[r,r]
            else: V.append((cx,cy,z)); H.append(1); RR.append(r)
        for j in range(seg-1): F.append((b+2*j,b+2*j+1,b+2*j+3,b+2*j+2))
        F.append((b+2*seg-2,b+2*seg-1,b+2*seg))
    me=D.meshes.new(name); me.from_pydata([tuple(map(float,v)) for v in V],[],F); me.materials.append(mat)
    for nme,vals in(('h',H),('r',RR)):
        at=me.attributes.new(nme,'FLOAT','POINT'); at.data.foreach_set('value',np.asarray(vals,dtype=np.float32))
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool)); return me

def m_leaf(name,a,b,fog=None):
    k=N(name); r=k.n('Attribute',attribute_name='r').outputs['Fac']; ob=k.n('ObjectInfo').outputs['Random']
    c=k.mix(r,a,b); c=k.mix(k.math('MULTIPLY',ob,.4),c,tuple(x*.5 for x in a))
    s=k.shade(.45,k.P(color=c,rough=.4,spec=.35),k.n('BsdfTranslucent',i={0:c}).outputs[0]); return k.done(s,fog)
def leaves_mesh(P,Nn,size,seed,mat,name='leaves'):
    R=np.random.default_rng(seed); n=len(P); V=np.zeros((n*4,3),np.float32); 
    d=R.normal(size=(n,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); d=d*.75+Nn*.5+np.array([0,0,-.25]); d/=np.linalg.norm(d,axis=1,keepdims=True)
    e=np.cross(d,R.normal(size=(n,3))); e/=np.linalg.norm(e,axis=1,keepdims=True); s=(size*R.uniform(.6,1.25,n))[:,None]
    V[0::4]=P; V[1::4]=P+d*s*.5+e*s*.30; V[2::4]=P+d*s; V[3::4]=P+d*s*.5-e*s*.30
    me=D.meshes.new(name); me.vertices.add(n*4); me.vertices.foreach_set('co',V.ravel()); me.loops.add(n*4); me.loops.foreach_set('vertex_index',np.arange(n*4)); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(n)*4)
    me.update(); me.validate(); me.materials.append(mat); at=me.attributes.new('r','FLOAT','POINT'); at.data.foreach_set('value',np.repeat(R.random(n),4).astype(np.float32)); return me
def broadleaf(seed,bark,leaf,H=6.,nleaf=26000,ls=.11):
    R=random.Random(seed); tips=[]; objs=[]; V=[];
    def br(p,d,L,r,lev):
        pts=[p.copy()]; q=p.copy(); dd=d.copy(); n=7
        for i in range(n):
            dd=(dd+Vector((R.gauss(0,.13),R.gauss(0,.13),R.gauss(.03,.08)))).normalized(); q=q+dd*L/n; pts.append(q.copy())
        objs.append(([tuple(x) for x in pts],[r*(1-.55*i/n) for i in range(n+1)]))
        if lev==0 : tips.extend(pts[2:]); return
        k=5 if lev==3 else 4
        for i in range(k):
            t=.35+.65*(i+R.random()*.6)/k; pi=pts[min(n,int(t*n))]; a=R.uniform(0,6.28); s=R.uniform(.55,1.0)
            nd=(dd+Vector((math.cos(a),math.sin(a),R.uniform(-.1,.45)))*s*1.25).normalized(); br(pi,nd,L*R.uniform(.5,.68),r*.42,lev-1)
        if lev>1: br(q,dd,L*.6,r*.45,lev-1)
        tips.extend(pts[4:] if lev==1 else [])
    br(Vector((0,0,-.1)),Vector((0,0,1)),H*.42,H*.030,3)
    allv=[];allf=[]
    for pts,rr in objs:
        o=sweep('b',pts,rr,bark,10 if rr[0]>.05 else 5,cap=False); b=len(allv); allv+=[v.co[:] for v in o.data.vertices]; allf+=[tuple(b+i for i in f.vertices) for f in o.data.polygons]; m=o.data; D.objects.remove(o); D.meshes.remove(m)
    t=mesh_obj('trunk',allv,allf,[bark],None,60); tm=t.data; D.objects.remove(t)
    rg=np.random.default_rng(seed); T=np.array([x[:] for x in tips]); idx=rg.integers(0,len(T),nleaf); P=T[idx]+rg.normal(size=(nleaf,3))*H*.030; c=T.mean(0); Nn=P-c; Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
    return tm,leaves_mesh(P,Nn,ls,seed,leaf)
def conifer(seed,bark,leaf,H=9.,n=9000,ls=.30):
    R=np.random.default_rng(seed); u=R.random(n)**.75; z=H*(.10+.9*(1-u)); layer=np.floor(z/ (H*.052)); a=R.uniform(0,6.283,n); arm=np.floor(a/6.283*9+layer*.37)
    a=(arm+.5-layer*.37)/9*6.283+R.normal(size=n)*.16; rm=(H-z)*.24+.05; r=rm*np.sqrt(R.random(n)); z2=layer*H*.052-r*.42+R.normal(size=n)*.10+H*.05+.10*np.sin(arm*2.3+layer)
    P=np.stack([r*np.cos(a),r*np.sin(a),z2],1); Nn=np.stack([np.cos(a),np.sin(a),-.4*np.ones(n)],1); t=lathe('t',[(0,-.2),(H*.018,-.2),(.01,H),(0,H)],bark,seg=10,smooth=180); tm=t.data; D.objects.remove(t)
    return tm,leaves_mesh(P,Nn,ls,seed,leaf)
def plant(pair,loc,s=1,rz=0,tilt=0):
    for me in pair: inst(me,loc,(tilt,0,rz),s,'tree')

def house(R,W=7,Dp=5,H=2.7,wallc=(.74,.66,.53),roofc=(.36,.105,.045),shut=(.012,.095,.27),doorc=(.22,.11,.05),light=False):
    """stone-footed cottage with a tiled roof; the front faces -y"""
    fog=None; k_es=6. if light else 0.; e=D.objects.new('house',None); link(e)
    wall=N('plaster'); o=wall.obj(); n=wall.noise(o,2,7,.65); f=wall.noise(o,20,5,.7); run=wall.noise(wall.scale(o,(5,5,.5)),1,4)
    c=wall.mix(wall.maprange(n,.3,.7),mul(wallc,.70),wallc); c=wall.mix(wall.math('MULTIPLY',wall.maprange(run,.5,.7),.4),c,(.25,.18,.11)); wall=wall.done(wall.P(color=c,rough=.9,normal=wall.bump(wall.math('ADD',n,f),.5,.03)),fog)
    st=m_stone('hstone',(.36,.32,.27),(.15,.13,.11),.4,1,fog=fog); wd=m_wood('hwood',doorc,mul(doorc,.35),2,.6); ti=m_plain('tile',roofc,.8,0,.4,20,.55)
    gl=N('hglass'); gl=gl.done(gl.P(color=(.03,.04,.05),rough=.06,emit=(1,.55,.2),es=k_es)); 
    def b(*a,**k): q=box(*a,**k); q.parent=e; return q
    sm=m_paint('shut',shut,.8,.4); b('w',(W,Dp,H),(0,0,H/2),wall,.03); b('w',(W+.12,Dp+.12,.55),(0,0,.27),st,.05)
    for s in(-1,1): 
        q=mesh_obj('gab',[(s*W/2,-Dp/2,H),(s*W/2,Dp/2,H),(s*W/2,0,H+2.1),(s*(W/2-.2),-Dp/2,H),(s*(W/2-.2),Dp/2,H),(s*(W/2-.2),0,H+2.1)],[(0,1,2),(3,5,4)],[wall],None,0); q.parent=e
    sl=math.atan2(2.1,Dp/2); tm=None; ln=math.hypot(2.1,Dp/2)+.45
    tb=box('tile',(.235,.36,.035),(0,0,0),ti,.012); tm=tb.data; D.objects.remove(tb)
    for s in(-1,1):
        for r in range(int(ln/.27)):
            for cidx in range(int((W+.8)/.24)):
                u=ln-.18-r*.27; x=-W/2-.35+cidx*.24+(.12 if r%2 else 0); y=s*(u*math.cos(sl)); z=H+2.1-u*math.sin(sl)+.05+R.gauss(0,.006); q=inst(tm,(x,y,z),(-s*(sl-.07),R.gauss(0,.02),R.gauss(0,.015))); q.parent=e
    b('ridge',(W+.9,.2,.12),(0,0,H+2.17),ti,.05); b('ch',(.6,.6,1.7),(-1.9,.5,H+2.1),st,.03); b('ch',(.74,.74,.14),(-1.9,.5,H+2.95),st,.03)
    for x in(-2.4,2.2):
        b('g',(.95,.05,1.05),(x,-Dp/2-.01,1.6),gl,.005)
        for d in(-.5,0,.5): b('f',(.07,.09,1.15),(x+d,-Dp/2-.04,1.6),wd,.01)
        for z in(1.05,1.6,2.15): b('f',(1.07,.09,.07),(x,-Dp/2-.04,z),wd,.01)
        for s in(-1,1): b('sh',(.5,.05,1.15),(x+s*.80,-Dp/2-.05,1.6),sm,.01)
    b('door',(.95,.08,2.0),(-.1,-Dp/2-.03,1.0),wd,.02); b('beam',(1.3,.16,.18),(-.1,-Dp/2-.06,2.1),wd,.03); b('step',(1.5,.6,.16),(-.1,-Dp/2-.35,.08),st,.04)
    return e
