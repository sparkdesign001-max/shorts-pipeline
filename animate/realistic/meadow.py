"""The meadow the still-camera data race stands in (race.py). All z-up, in metres; the camera looks along +y."""
from nature import *
HAZE=(16,420,(.50,.63,.76),.80,.85)
def height(x,y):
    r=math.hypot(x*.8,y); f=float(smooth(5,15,np.array(r))); h=f*(.22*nz((x,y,0),.16,3)+.05*nz((x,y,0),.7,9))+.012*nz((x,y,0),3,1)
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
def terrain(mat):
    xs=np.concatenate([np.linspace(-90,-9,28)[:-1],np.linspace(-9,-2.4,34)[:-1],np.linspace(-2.4,2.4,97),np.linspace(2.4,9,34)[1:],np.linspace(9,90,28)[1:]])
    ys=np.concatenate([np.linspace(0,2.4,49),np.linspace(2.4,9,34)[1:],np.linspace(9,160,60)[1:]])
    ys=np.concatenate([np.linspace(-90,-14,24)[:-1],np.linspace(-14,-2.4,40)[:-1],np.linspace(-2.4,0,49)[:-1],ys])
    V=[(x,y,height(x,y)) for y in ys for x in xs]; nx=len(xs); F=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(len(ys)-1) for i in range(nx-1)]
    return mesh_obj('terrain',V,F,[mat],None,180)
def m_bark(fog):
    """with the same haze as the leaves: without it the far trunks show as black slivers between them"""
    k=N('bark'); o=k.obj(); n=k.noise(o,4.5,5,.6); f=k.noise(o,30,4); c=k.mix(k.maprange(k.math('ADD',k.math('MULTIPLY',n,.6),k.math('MULTIPLY',f,.4)),.35,.65),(.065,.043,.028),(.17,.11,.07))
    return k.done(k.P(color=c,rough=.95,normal=k.bump(f,.9,.002)),fog)
def cottage(R,loc,rz,fog):
    e=D.objects.new('house',None); link(e); e.location=loc; e.rotation_euler=(0,0,rz)
    wall=N('plaster'); o=wall.obj(); n=wall.noise(o,2,7,.65); f=wall.noise(o,20,5,.7); run=wall.noise(wall.scale(o,(5,5,.5)),1,4)
    c=wall.mix(wall.maprange(n,.3,.7),(.52,.43,.31),(.74,.66,.53)); c=wall.mix(wall.math('MULTIPLY',wall.maprange(run,.5,.7),.4),c,(.25,.18,.11)); wall=wall.done(wall.P(color=c,rough=.9,normal=wall.bump(wall.math('ADD',n,f),.5,.03)),fog)
    st=m_stone('hstone',(.36,.32,.27),(.15,.13,.11),.4,1,fog=fog); wd=m_wood('hwood',(.22,.11,.05),(.08,.035,.015),2,.6); ti=m_plain('tile',(.36,.105,.045),.8,0,.4,20,.55)
    gl=N('hglass'); gl=gl.done(gl.P(color=(.03,.04,.05),rough=.06,emit=(1,.55,.2),es=.0)); 
    def b(*a,**k): q=box(*a,**k); q.parent=e; return q
    blue=m_paint('blue',(.012,.095,.27),1,1); W,Dp,H=7,5,2.7; b('w',(W,Dp,H),(0,0,H/2),wall,.03); b('w',(W+.12,Dp+.12,.55),(0,0,.27),st,.05)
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
        for s in(-1,1): b('sh',(.5,.05,1.15),(x+s*.80,-Dp/2-.05,1.6),blue,.01)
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
def flowers(R,area,n):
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
        cx,cy=R.uniform(-area,area),R.uniform(-3.5,area); me=R.choice(ms)
        for _ in range(R.randint(2,8)):
            x=cx+R.gauss(0,.25); y=cy+R.gauss(0,.25); k+=1
            if math.hypot((x-.3)/1.35,y/1.0)<1.05: continue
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
def land(R):
    """the meadow behind the towers: grass, trees, two cottages, a fence, a dry stone wall and wooded hills"""
    fog=HAZE; terrain(m_ground('ground',fog))
    gm=m_grass('grass',fog=fog); Pf=[grass_patch('gf%d'%i,gm,900,2.0,(.10,.26),.008,i+9) for i in range(3)]
    for ix in range(-16,17):
        for iy in range(-3,22):
            x=ix*1.7+R.gauss(0,.2); y=iy*1.7+R.gauss(0,.2)
            if math.hypot(x,y)<3: continue
            inst(R.choice(Pf),(x,y,height(x,y)),(0,0,R.uniform(0,6.3)),(1,1,R.uniform(.7,1.3)))
    flowers(R,6,170)
    bark=m_bark(fog); l1=m_leaf('leaf1',(.075,.125,.018),(.19,.24,.035),fog); l2=m_leaf('leaf2',(.018,.05,.018),(.05,.10,.03),fog)
    T=[broadleaf(3,bark,l1),broadleaf(8,bark,l1,7,30000,.12)]; Cn=[conifer(1,bark,l2,9,30000,.17),conifer(2,bark,l2,11,36000,.18)]
    B=broadleaf(21,bark,l1,1.7,7000,.055)
    for x,y,s,i in((-2.0,11.5,1.0,0),(6.9,12.5,1.15,1),(11.5,18,1.2,0),(-16,14,1.2,1),(1.5,30,1.2,0),(-13.5,27,1.35,1),(-13,-5.5,1.1,0),(-17,3.2,1.25,1),(-24,-8,1.3,0)): plant(T[i],(x,y,height(x,y)),s,x*2)
    for x,y in((3.4,6.6),(4.5,7.1),(-4.4,8.9),(-9.4,7.2),(-10,-2.6),(-11.5,2.0),(7.2,7.2),(-9,9)): plant(B,(x,y,height(x,y)-.1),R.uniform(.7,1.05),x*3)
    for _ in range(60):
        x=R.uniform(-55,55); y=R.uniform(34,75); plant(R.choice(Cn),(x,y,height(x,y)-.2),R.uniform(.7,1.25),R.uniform(0,6))
    for _ in range(70):
        x=R.uniform(-85,-30); y=R.uniform(-45,34); plant(R.choice(Cn),(x,y,height(x,y)-.2),R.uniform(.8,1.4),R.uniform(0,6))
    fence((-12,-9),(-11.5,8.4),m_wood('fw2',(.30,.22,.15),(.12,.08,.05),0,.8),R)
    hm=N('hill'); n=hm.noise(hm.obj(),.05,8,.65); hm=hm.done(hm.P(color=hm.mix(hm.maprange(n,.35,.65),(.02,.04,.012),(.10,.13,.03)),rough=1),fog)
    lo=[conifer(5,bark,l2,10,700,1.1)]
    for ih,(yy,A,sx) in enumerate(((130,26,.012),(210,58,.008),(330,120,.006))+((-1,70,.007),)):
        xs=np.linspace(-260,260,130); ys=np.linspace(0,110,34); f=lambda x,y:A*(.42+.85*(1-abs(2.2*nz((x,ih*50,0),sx*.8,ih*3+2.6,2)))*.45+.16*nz((x,y,0),.022,ih+4,6))*float(smooth(-5,95,np.array(y)))-4+3*nz((x,y,0),.03,5)
        W=yy==-1
        V=[((x,yy+y,f(x,y)) if not W else (-120-y*1.2,x,f(x,y))) for y in ys for x in xs]; F=[(j*130+i,j*130+i+1,(j+1)*130+i+1,(j+1)*130+i) for j in range(33) for i in range(129)]; mesh_obj('hill',V,F,[hm],None,180)
        for _ in range((900,900,500,700)[ih]):
            x=R.uniform(-120,120)*(1+ih*.5); y=R.uniform(2,95); 
            if nz((x,y,0),.02,4)<-.12: continue
            plant(lo[0],(x,yy+y,f(x,y)-.5) if not W else (-120-y*1.2,x*.6,f(x*.6,y)-.5),R.uniform(.8,1.4),R.uniform(0,6))
    cottage(R,(-9.6,19.5,height(-9.6,19.5)-.1),.42,fog); cottage(R,(4.6,20.5,height(4.6,20.5)-.1),-.32,fog)
    fw=m_wood('fw',(.30,.22,.15),(.12,.08,.05),0,.8); fence((-11,8.6),(-.6,8.0),fw,R) ; drywall((1.2,6.1),(9,6.6),R)
def field(R):
    land(R); gm=D.materials['grass']; P=[grass_patch('np%d'%i,gm,430,.6,(.05,.17),.0034,i+40) for i in range(4)]; Pf=[grass_patch('nf%d'%i,gm,900,2.,(.09,.24),.008,i+60) for i in range(3)]
    for ix in range(-12,13):
        for iy in range(-8,0):
            x=ix*.52+R.gauss(0,.05); y=-1.0+iy*.5+R.gauss(0,.05); o=inst(R.choice(P),(x,y,height(x,y)),(0,0,R.randint(0,3)*1.5708),(1,1,R.uniform(.6,1.2))); 
    for iy in range(-14,-1):
        for ix in range(-7,8):
            x=ix*1.6+R.gauss(0,.2); y=iy*1.65-1.2+R.gauss(0,.2)
            inst(R.choice(Pf),(x,y,height(x,y)),(0,0,R.uniform(0,6.3)),(1,1,R.uniform(.6,1.15)))
