from mech import *
HAZE=(16,420,(.50,.63,.76),.80,.85)
WT=-3.92   # water table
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

def height(x,y):
    r=math.hypot(x,y); f=float(smooth(2.6,9,np.array(r)))
    h=f*(.16*nz((x,y,0),.16,3)+.05*nz((x,y,0),.7,9))+.010*nz((x,y,0),3,1)*(1 if r>.6 else 0)
    if y>18: h+=(y-18)**1.25*.018
    return h
def m_ground(name,fog):
    k=N(name); o=k.obj(); s=k.sep(o); n=k.noise(o,1.1,6,.6); f=k.noise(o,22,6,.7); g=k.noise(o,130,3)
    r=k.math('SQRT',k.math('ADD',k.math('MULTIPLY',s[0],s[0]),k.math('MULTIPLY',s[1],s[1])))
    dirt=k.mix(k.maprange(f,.35,.65),(.075,.045,.024),(.25,.165,.095)); gr=k.mix(f,(.035,.052,.012),(.12,.14,.035))
    mud=k.maprange(k.math('ADD',r,k.math('MULTIPLY',n,1.6)),1.9,2.7); c=k.mix(mud,dirt,gr); 
    wet=k.maprange(k.n('VectorMath',operation='DISTANCE',i={0:o,1:(.75,-.15,0)}).outputs['Value'],.35,1.2,1,0); wet=k.math('MULTIPLY',wet,k.maprange(n,.35,.55))
    c=k.mix(k.math('MULTIPLY',wet,.6),c,(.035,.022,.012)); h=k.math('ADD',f,k.math('MULTIPLY',g,.3))
    return k.done(k.P(color=c,rough=k.math('SUBTRACT',.95,k.math('MULTIPLY',wet,.75)),normal=k.bump(h,.7,.03)),fog)
def terrain(mat,cut):
    xs=np.concatenate([np.linspace(-90,-9,28)[:-1],np.linspace(-9,-2.4,34)[:-1],np.linspace(-2.4,2.4,97),np.linspace(2.4,9,34)[1:],np.linspace(9,90,28)[1:]])
    ys=np.concatenate([np.linspace(0,2.4,49),np.linspace(2.4,9,34)[1:],np.linspace(9,160,60)[1:]])
    if not cut: ys=np.concatenate([np.linspace(-90,-14,24)[:-1],np.linspace(-14,-2.4,40)[:-1],np.linspace(-2.4,0,49)[:-1],ys])
    V=[(x,y,height(x,y)) for y in ys for x in xs]; nx=len(xs); F=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(len(ys)-1) for i in range(nx-1)]
    return mesh_obj('terrain',V,F,[mat],None,180)

def m_soil():
    k=N('soil'); o=k.obj(); s=k.sep(o); n=k.noise(o,1.3,5); f=k.noise(o,16,7,.68); g=k.noise(o,75,4,.7); lay=k.noise(k.scale(o,(.8,.8,9)),1,5,.6)
    z=k.math('ADD',s[2],k.math('MULTIPLY',k.math('SUBTRACT',n,.5),.55)); u=k.maprange(z,-6,0)
    c=k.ramp(u,[(0,(.10,.085,.065)),(.30,(.15,.12,.085)),(.40,(.20,.15,.095)),(.52,(.24,.135,.06)),(.62,(.33,.155,.055)),(.74,(.30,.13,.045)),(.86,(.19,.085,.035)),(.92,(.085,.045,.022)),(1,(.035,.022,.012))])
    c=k.mix(k.math('MULTIPLY',k.maprange(f,.38,.66),.6),k.mix(.5,c,(.02,.012,.006)),c); c=k.mix(k.math('MULTIPLY',k.maprange(lay,.5,.68),.35),c,(.36,.23,.12)); c=k.mix(k.math('MULTIPLY',k.maprange(g,.58,.74),.45),c,(.45,.34,.22))
    c,r,em=wetten(k,c,.95,s,o); h=k.math('ADD',f,k.math('MULTIPLY',g,.35))
    return k.done(k.P(color=c,rough=r,normal=k.bump(h,.8,.035),emit=em,es=1))
def wetten(k,c,r,s,o,name=None):
    """below the water table everything is wet, teal, with moving light"""
    t=k.val('t'); MATV['wet%d'%len(MATV)]=k.vals
    w=k.maprange(s[2],WT+.03,WT-.03); dp=k.maprange(s[2],WT+.45,WT)
    c=k.mix(k.math('MULTIPLY',dp,.5),c,k.mix(.75,c,(.02,.012,.006),'MULTIPLY')); c2=k.mix(.72,c,(.20,.62,.66),'MULTIPLY'); c2=k.mix(.16,c2,(.010,.13,.16)); c=k.mix(w,c,c2)
    q=k.n('VectorMath',operation='ADD',i={0:o,1:k.comb(k.math('MULTIPLY',t,.05),0,k.math('MULTIPLY',t,.03))}).outputs[0]
    d=k.n('VectorMath',operation='SCALE',i={0:k.noise(k.scale(q,3),1,2,col=True),3:.35}).outputs[0]
    rn=k.noise(k.n('VectorMath',operation='ADD',i={0:k.scale(q,2.6),1:d}).outputs[0],1,3,.5,.5); ca=k.math('POWER',k.maprange(k.math('ABSOLUTE',k.math('SUBTRACT',rn,.5)),0,.07,1,0),2)
    em=k.mix(k.math('MULTIPLY',w,k.math('ADD',.10,k.math('MULTIPLY',ca,.16))),(0,0,0),k.mix(.5,c2,(.03,.34,.38)))
    return c,k.math('SUBTRACT',r,k.math('MULTIPLY',dp,.45)),em
def m_pebble():
    k=N('pebble'); go=k.geo('Position'); s=k.sep(go); o=k.obj(); rnd=k.n('ObjectInfo').outputs['Random']; f=k.noise(o,3,6,.65); g=k.noise(o,14,4,.7)
    c=k.ramp(rnd,[(0,(.20,.17,.14)),(.25,(.34,.29,.23)),(.45,(.26,.16,.10)),(.62,(.42,.38,.33)),(.8,(.15,.14,.135)),(1,(.36,.25,.16))]); c=k.mix(k.maprange(f,.35,.65),k.mix(.6,c,(.03,.025,.02)),c); c=k.mix(k.math('MULTIPLY',k.maprange(g,.55,.7),.4),c,(.5,.45,.38))
    c,r,em=wetten(k,c,.75,s,go); return k.done(k.P(color=c,rough=r,normal=k.bump(k.math('ADD',f,g),.5,.05),emit=em,es=1))
def bore(z): return .30 if z<ZC+.93 and z>ZC-.62 else .135
def face_y(x,z):
    b=np.interp(z,[ZC-.75,ZC-.55,ZC+.85,ZC+1.05],[.16,.33,.33,.145]); w=.03*nz((x,0,z),3.1,5,3)
    hole=1-float(smooth(b-.02,b+.05,np.array(abs(x)+w))); y=.028+.075*(nz((x,0,z),1.4,7,5)+.35)+.03*nz((x,0,z),6,2,4)
    return max(y,.006)+hole*np.interp(z,[ZC-.75,ZC-.55,ZC+.85,ZC+1.05],[.12,.27,.27,.115])
def earth(R):
    soil=m_soil(); peb=m_pebble(); xs=np.concatenate([np.linspace(-7,-1.9,40)[:-1],np.linspace(-1.9,1.9,190),np.linspace(1.9,7,40)[1:]]); zs=np.concatenate([np.linspace(-7.4,-5.9,16)[:-1],np.linspace(-5.9,0,300)])
    V=[]
    for z in zs:
        for x in xs: V.append((x,face_y(x,z) if z<-.02 else .02,z if z<-.001 else height(x,.0)+.004))
    nx=len(xs); F=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(len(zs)-1) for i in range(nx-1)]; mesh_obj('soil',V,F,[soil],None,180)
    M=[rock_mesh('peb%d'%i,peb,i+20,2,(1,.8,R.uniform(.55,.8))) for i in range(8)]
    def put(n,z0,z1,s0,s1,pw=2.,xr=1.7):
        for _ in range(n):
            x=R.uniform(-xr,xr); z=R.uniform(z0,z1); s=s0+(s1-s0)*R.random()**pw; b=.135 if z>ZC+1.0 else .31
            if abs(x)<b+s*1.0 and z>ZC-.75: continue
            inst(R.choice(M),(x,face_y(x,z)+s*.25,z),(R.uniform(-.5,.5),R.uniform(0,6.3),R.uniform(0,6.3)),s)
    put(130,-.55,-.08,.006,.022); put(260,-2.6,-.5,.007,.075,3); put(1000,-3.55,-2.75,.014,.085,2.2); put(420,-3.9,-3.5,.008,.05,2.5); put(2600,-5.9,-3.95,.016,.095,1.7)
    for _ in range(420):
        x=R.uniform(-.38,.38); z=R.uniform(ZC-.5,WT+.02); inst(R.choice(M),(x,face_y(x,z)-.004,z),(R.random()*6,R.random()*6,0),R.uniform(.018,.062))
    # gravel pack inside the hole, behind the strainer
    for _ in range(420):
        x=R.uniform(-.34,.34); z=R.uniform(ZC-.85,ZC-.46); inst(R.choice(M),(x,R.uniform(.05,.34),z-.25*abs(x)),(R.random()*6,R.random()*6,0),R.uniform(.018,.05))
    root=m_plain('root',(.17,.10,.055),.9,0,.6,40)
    for _ in range(46):
        x=R.uniform(-1.7,1.7); p=[Vector((x,.02,-.03))]; d=Vector((R.uniform(-.5,.5),0,-1))
        if abs(x)<.35: continue
        L=R.uniform(.15,.85); 
        for i in range(12): d=(d+Vector((R.gauss(0,.28),0,R.gauss(-.05,.12)))).normalized(); q=p[-1]+d*L/12; q.y=face_y(q.x,q.z)-.004; p.append(q)
        r=R.uniform(.0015,.007); sweep('root',p,[r*(1-.8*i/12) for i in range(13)],root,6)

def plinth(M,cut,R):
    st=m_stone('plinth',(.40,.37,.32),(.17,.15,.13),0,1.4,.35); st2=m_stone('kerb',(.33,.30,.25),(.13,.12,.10),.8,1.2)
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    def slab(sx,sy,sz,loc,mat,sd,rough=.012):
        bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=14,use_grid_fill=True)
        for v in bm.verts:
            c=Vector((v.co.x*sx,v.co.y*sy,v.co.z*sz)); e=[abs(abs(v.co[i])-.5)<1e-4 for i in range(3)]
            if sum(e)>=2: c*=1-.012*sum(e)
            n=noise.noise_vector(c*5+Vector((sd*3,0,0)))*rough+noise.noise_vector(c*16+Vector((sd,0,0)))*rough*.4; v.co=c+n
        me=D.meshes.new('slab'); bm.to_mesh(me); bm.free(); me.materials.append(mat); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool)); return inst(me,loc)
    if cut:
        slab(.86,.44,.13,(-.02,.20,-.055),st,1); slab(.62,.42,.11,(.74,.19,-.06),st,2)
    else:
        slab(.86,.86,.13,(-.02,0,-.055),st,1); slab(.62,.80,.11,(.74,0,-.06),st,2)
    M2=[rock_mesh('kb%d'%i,st2,i+60,3,(1,.72,.55)) for i in range(5)]
    for i in range(24):
        a=i/24*6.283; x=.30+.98*math.cos(a)+R.gauss(0,.03); y=.72*math.sin(a)+R.gauss(0,.03)
        if cut and y<.12: continue
        inst(R.choice(M2),(x,y,-.01),(R.gauss(0,.1),R.gauss(0,.1),a+1.57+R.gauss(0,.2)),R.uniform(.085,.135))

def bucket(M,loc,col='red'):
    e=D.objects.new('bucket',None); link(e); e.location=loc; m=M[col]
    a=lathe('bk',[(0,.012),(.108,.012),(.110,.0),(.116,.0),(.120,.012),(.135,.10),(.140,.105),(.143,.112),(.140,.120),(.157,.262),(.164,.266),(.167,.275),(.164,.284),(.157,.285),(.152,.278),(.133,.10),(.112,.022),(0,.020)],m,seg=80); a.parent=e
    for s in(-1,1):
        q=box('ear',(.012,.034,.040),(s*.160,0,.245),M['steel'],.004); q.parent=e
    t=[(.166*math.cos(a),-.012-.150*math.sin(a),.247-.030*math.sin(a)) for a in np.linspace(0,math.pi,30)]
    q=sweep('bail',t,.0035,M['steel'],10); q.parent=e; return e

def house(R,loc,rz,fog):
    e=D.objects.new('house',None); link(e); e.location=loc; e.rotation_euler=(0,0,rz)
    wall=N('plaster'); o=wall.obj(); n=wall.noise(o,2,7,.65); f=wall.noise(o,20,5,.7); run=wall.noise(wall.scale(o,(5,5,.5)),1,4)
    c=wall.mix(wall.maprange(n,.3,.7),(.52,.43,.31),(.74,.66,.53)); c=wall.mix(wall.math('MULTIPLY',wall.maprange(run,.5,.7),.4),c,(.25,.18,.11)); wall=wall.done(wall.P(color=c,rough=.9,normal=wall.bump(wall.math('ADD',n,f),.5,.03)),fog)
    st=m_stone('hstone',(.36,.32,.27),(.15,.13,.11),.4,1,fog=fog); wd=m_wood('hwood',(.22,.11,.05),(.08,.035,.015),2,.6); ti=m_plain('tile',(.36,.105,.045),.8,0,.4,20,.55)
    gl=N('hglass'); gl=gl.done(gl.P(color=(.03,.04,.05),rough=.06,emit=(1,.55,.2),es=.0)); 
    def b(*a,**k): q=box(*a,**k); q.parent=e; return q
    W,Dp,H=7,5,2.7; b('w',(W,Dp,H),(0,0,H/2),wall,.03); b('w',(W+.12,Dp+.12,.55),(0,0,.27),st,.05)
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
        for s in(-1,1): b('sh',(.5,.05,1.15),(x+s*.80,-Dp/2-.05,1.6),MAT['blue'],.01)
    b('door',(.95,.08,2.0),(-.1,-Dp/2-.03,1.0),wd,.02); b('beam',(1.3,.16,.18),(-.1,-Dp/2-.06,2.1),wd,.03); b('step',(1.5,.6,.16),(-.1,-Dp/2-.35,.08),st,.04)
    return e
def fence(p0,p1,wood,R,gap=1.7):
    a,b=Vector(p0),Vector(p1); n=int((b-a).length/gap); d=(b-a)/n; rz=math.atan2(d.y,d.x)
    for i in range(n+1):
        p=a+d*i; z=height(p.x,p.y); box('post',(.12,.12,1.25),(p.x,p.y,z+.55),wood,.02,(R.gauss(0,.03),R.gauss(0,.03),rz))
        if i<n:
            for h in(.42,.88):
                q=p+d*.5; z2=height(q.x,q.y); box('rail',(d.length+.14,.055,.115),(q.x,q.y-.07,z2+h+R.gauss(0,.02)),wood,.015,(0,R.gauss(0,.012)-math.atan2(height(p.x+d.x,p.y+d.y)-z,d.length),rz))
def drywall(p0,p1,R,h=.75):
    st=m_stone('dry',(.36,.33,.28),(.14,.125,.11),.85,1); M=[rock_mesh('dw%d'%i,st,i+90,3,(1,.8,.52),.22) for i in range(7)]; a,b=Vector(p0),Vector(p1); L=(b-a).length; d=(b-a)/L; rz=math.atan2(d.y,d.x)
    for row in range(6):
        x=R.uniform(0,.1)
        while x<L:
            s=R.uniform(.10,.19); p=a+d*(x+s); x+=s*1.75; z=height(p.x,p.y); inst(R.choice(M),(p.x,p.y+R.gauss(0,.03),z+.05+row*h/6),(R.gauss(0,.1),R.gauss(0,.08),rz+R.gauss(0,.15)),(s,s*1.1,s*.95))

def flowers(R,area,n,cut):
    st=m_plain('stem',(.07,.13,.02),.6); cols=[((.85,.83,.78),(.8,.45,.03)),((.80,.50,.02),(.45,.2,.01)),((.28,.12,.55),(.7,.5,.05))]; ms=[]
    for j,(pc,cc) in enumerate(cols):
        pm=m_plain('petal%d'%j,pc,.6,0,.05,30,.15); cm=m_plain('cen%d'%j,cc,.8); V=[];F=[];MI=[]
        s=sweep('s',[(0,0,0),(.004,0,.08),(.012,.004,.17)],.0014,st,5); V=[v.co[:] for v in s.data.vertices]; F=[tuple(f.vertices) for f in s.data.polygons]; MI=[0]*len(F); D.objects.remove(s)
        for i in range(12):
            a=i/12*6.283; c,ss=math.cos(a),math.sin(a); b=len(V); 
            for r,w,z in((.004,.0012,.170),(.012,.0034,.174),(.019,.0024,.171)): V+=[(.012+r*c-ss*w,.004+r*ss+c*w,z),(.012+r*c+ss*w,.004+r*ss-c*w,z)]
            F+=[(b,b+1,b+3,b+2),(b+2,b+3,b+5,b+4)]; MI+=[1,1]
        s=lathe('c',[(0,.170),(.0055,.170),(.004,.176),(0,.178)],cm,seg=12); b=len(V); V+=[(v.co.x+.012,v.co.y+.004,v.co.z) for v in s.data.vertices]; F+=[tuple(b+i for i in f.vertices) for f in s.data.polygons]; MI+=[2]*(len(F)-len(MI)); D.objects.remove(s)
        o=mesh_obj('fl',V,F,[st,pm,cm],MI,180); ms.append(o.data); D.objects.remove(o)
    k=0
    while k<n:
        cx,cy=R.uniform(-area,area),R.uniform(.1 if cut else -3.5,area); me=R.choice(ms)
        for _ in range(R.randint(2,8)):
            x=cx+R.gauss(0,.25); y=cy+R.gauss(0,.25); k+=1
            if math.hypot((x-.3)/1.35,y/1.0)<1.05 or (cut and y<.05): continue
            inst(me,(x,y,height(x,y)),(R.gauss(0,.15),R.gauss(0,.15),R.uniform(0,6.3)),R.uniform(.8,1.7))

def sky(time='day',strength=1.):
    w=N('w',True); C.scene.world=w.m; s=w.n('TexSky'); s.sky_type='MULTIPLE_SCATTERING'; s.sun_disc=False
    el,az={'day':(38,-138),'late':(15,-128)}[time]; s.sun_elevation=math.radians(el); s.sun_rotation=math.radians(az)
    g=w.n('TexCoord').outputs['Generated']; z=w.sep(g); d=w.math('MAXIMUM',z[2],.03); p=w.comb(w.math('DIVIDE',z[0],w.math('ADD',d,.12)),w.math('DIVIDE',z[1],w.math('ADD',d,.12)),0)
    n=w.noise(w.scale(p,(.55,.8,1),(3.2,1.1,0)),1.3,9,.58,.25); c=w.maprange(n,.50,.70); c=w.math('MULTIPLY',c,w.maprange(z[2],.02,.18))
    col=(6.0,6.2,6.6) if time=='day' else (5.5,3.3,2.0)
    out=w.mix(w.math('MULTIPLY',c,.8),s.outputs[0],col)
    w.t.links.new(w.n('Background',i={0:out,1:(.105 if time=='day' else .21)*strength}).outputs[0],w.out.inputs[0])
    L=D.lights.new('sun','SUN'); L.energy=6.2 if time=='day' else 6.0; L.angle=.012; L.color=(1,.93,.82) if time=='day' else (1,.62,.32); lo=link(D.objects.new('sun',L))
    return lo
def sun_dir(lo,frm): lo.rotation_euler=(-Vector(frm)).to_track_quat('-Z','Y').to_euler()

def world(M,cut,R,trees=True,near=True):
    fog=HAZE; terrain(m_ground('ground',fog),cut); S={'sway':[]}
    gm=m_grass('grass',fog=fog); P=[grass_patch('gp%d'%i,gm,520,.5,(.045,.15),.0030,i) for i in range(4)]; Pf=[grass_patch('gf%d'%i,gm,900,2.0,(.10,.26),.008,i+9) for i in range(3)]
    if near:
        for ix in range(-13,14):
            for iy in range(0 if cut else -10,16):
                x=ix*.42+R.gauss(0,.06); y=iy*.42+(.12 if cut else 0)+R.gauss(0,.05); d=math.hypot((x-.3)/1.35,y/1.0)+.22*nz((x,y,0),.9,4)
                if d<1.12 or (cut and y<.22 and abs(x)<1.0): continue
                if cut: y=max(y,.26)
                o=inst(R.choice(P),(x,y,height(x,y)),(0,0,R.randint(0,3)*1.5708),(1,1,R.uniform(.6,1.25)*min(1,.45+.5*(d-1.0))),'g'); S['sway'].append((o,x,y))
    for ix in range(-16,17):
        for iy in range(-3 if not cut else 1,22):
            x=ix*1.7+R.gauss(0,.2); y=iy*1.7+R.gauss(0,.2)
            if (cut and y<1.2) or (abs(x)<5.2 and -4<y<6 and near): continue
            if math.hypot(x,y)<3: continue
            inst(R.choice(Pf),(x,y,height(x,y)),(0,0,R.uniform(0,6.3)),(1,1,R.uniform(.7,1.3)))
    flowers(R,6,170,cut)
    if trees:
        bark=m_plain('bark',(.13,.085,.055),.95,0,.9,30,.5); l1=m_leaf('leaf1',(.075,.125,.018),(.19,.24,.035),fog); l2=m_leaf('leaf2',(.018,.05,.018),(.05,.10,.03),fog)
        T=[broadleaf(3,bark,l1),broadleaf(8,bark,l1,7,30000,.12)]; Cn=[conifer(1,bark,l2,9,30000,.17),conifer(2,bark,l2,11,36000,.18)]
        B=broadleaf(21,bark,l1,1.7,7000,.055)
        for x,y,s,i in((-2.0,11.5,1.0,0),(6.9,12.5,1.15,1),(11.5,18,1.2,0),(-16,14,1.2,1),(1.5,30,1.2,0),(-13.5,27,1.35,1),(-13,-5.5,1.1,0),(-17,3.2,1.25,1),(-24,-8,1.3,0)): plant(T[i],(x,y,height(x,y)),s,x*2)
        for x,y in((3.4,6.6),(4.5,7.1),(-4.4,8.9),(-9.4,7.2),(-10,-2.6),(-11.5,2.0),(7.2,7.2),(-9,9)): plant(B,(x,y,height(x,y)-.1),R.uniform(.7,1.05),x*3)
        for _ in range(60):
            x=R.uniform(-55,55); y=R.uniform(34,75); plant(R.choice(Cn),(x,y,height(x,y)-.2),R.uniform(.7,1.25),R.uniform(0,6))
        if not cut:
            for _ in range(70):
                x=R.uniform(-85,-30); y=R.uniform(-45,34); plant(R.choice(Cn),(x,y,height(x,y)-.2),R.uniform(.8,1.4),R.uniform(0,6))
            fence((-12,-9),(-11.5,8.4),m_wood('fw2',(.30,.22,.15),(.12,.08,.05),0,.8),R)
        hm=N('hill'); n=hm.noise(hm.obj(),.05,8,.65); hm=hm.done(hm.P(color=hm.mix(hm.maprange(n,.35,.65),(.02,.04,.012),(.10,.13,.03)),rough=1),fog)
        lo=[conifer(5,bark,l2,10,700,1.1)]
        for ih,(yy,A,sx) in enumerate(((130,26,.012),(210,58,.008),(330,120,.006))+(((-1,70,.007),) if not cut else ())):
            xs=np.linspace(-260,260,130); ys=np.linspace(0,110,34); f=lambda x,y:A*(.42+.85*(1-abs(2.2*nz((x,ih*50,0),sx*.8,ih*3+2.6,2)))*.45+.16*nz((x,y,0),.022,ih+4,6))*float(smooth(-5,95,np.array(y)))-4+3*nz((x,y,0),.03,5)
            W=yy==-1
            V=[((x,yy+y,f(x,y)) if not W else (-120-y*1.2,x,f(x,y))) for y in ys for x in xs]; F=[(j*130+i,j*130+i+1,(j+1)*130+i+1,(j+1)*130+i) for j in range(33) for i in range(129)]; mesh_obj('hill',V,F,[hm],None,180)
            for _ in range((900,900,500,700)[ih]):
                x=R.uniform(-120,120)*(1+ih*.5); y=R.uniform(2,95); 
                if nz((x,y,0),.02,4)<-.12: continue
                plant(lo[0],(x,yy+y,f(x,y)-.5) if not W else (-120-y*1.2,x*.6,f(x*.6,y)-.5),R.uniform(.8,1.4),R.uniform(0,6))
        house(R,(-9.6,19.5,height(-9.6,19.5)-.1),.42,fog); house(R,(4.6,20.5,height(4.6,20.5)-.1),-.32,fog)
        fw=m_wood('fw',(.30,.22,.15),(.12,.08,.05),0,.8); fence((-11,8.6),(-.6,8.0),fw,R) ; drywall((1.2,6.1),(9,6.6),R)
    return S
