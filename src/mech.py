from lib import *
CUT=(0,180)            # the front half (y<0) of cut parts is taken away
ARM=.25
TRAVEL=.20             # rod / piston travel
ZC=-4.70               # foot-valve seat height
PZ0=ZC+.235             # lowest piston position
MAT={}
def mats():
    M=MAT
    M['blue']=m_paint('blue',(.012,.095,.27),1,1); M['blue2']=m_paint('blue2',(.012,.10,.28),1.3,1.6,seed=4)
    M['red']=m_paint('redp',(.42,.022,.015),1,.8,seed=2)
    M['brass']=m_metal('brass',(.83,.52,.17),.27,(.16,.075,.02),.65)
    M['brass_cut']=m_metal('brass_cut',(.62,.34,.085),.42,(.30,.14,.03),.45,(6,6,160),seed=3,mt=.45)
    M['steel']=m_metal('steel',(.62,.63,.65),.25,(.20,.10,.05),.45,(220,220,4))
    M['iron_cut']=m_metal('iron_cut',(.30,.030,.022),.48,(.13,.014,.010),.5,(8,8,150),mt=.2)
    M['galv']=m_galv(); M['iron']=m_paint('iron',(.055,.058,.062),1,1.4,seed=7)
    M['leather']=m_plain('leather',(.30,.12,.045),.55,0,.5,90)
    M['rubber']=m_plain('rubber',(.50,.030,.022),.42,0,.25,70,.3)
    M['black']=m_plain('blackr',(.02,.02,.022),.6,0,.3,80)
    M['water']=m_waterbody('water'); M['water_up']=m_waterbody('water_up'); M['bubble']=m_bubble(); M['clear']=m_clearwater()
    return M

def m_waterbody(name,base=(.004,.115,.145),lite=(.09,.46,.48)):
    """water seen through a cut-away: teal, streaky, lit from inside"""
    k=N(name); o=k.obj(); s=k.sep(o); off=k.val('flow'); t=k.val('t')
    p=k.comb(s[0],k.math('ADD',s[1],k.math('MULTIPLY',t,.04)),k.math('SUBTRACT',s[2],off))
    w=k.noise(k.scale(p,(9,9,3)),1,3,col=True); q=k.n('VectorMath',operation='ADD',i={0:p,1:k.n('VectorMath',operation='SCALE',i={0:w,3:.05}).outputs[0]}).outputs[0]
    rn=k.noise(k.scale(q,(13,13,3.2)),1,3,.5,.6); ca=k.maprange(k.math('ABSOLUTE',k.math('SUBTRACT',rn,.5)),0,.075,1,0); ca=k.math('POWER',ca,2.0)
    st=k.noise(k.scale(q,(60,60,5)),1,4,.6); st=k.maprange(st,.56,.74); big=k.noise(k.scale(q,(7,7,3)),1,3)
    c=k.mix(k.maprange(big,.3,.7),base,k.mix(.35,base,lite)); c=k.mix(k.math('MULTIPLY',ca,.30),c,lite); c=k.mix(k.math('MULTIPLY',st,.42),c,(.62,.90,.90))
    surf=k.P(color=c,rough=.06,normal=k.bump(k.math('ADD',big,k.math('MULTIPLY',ca,.12)),.22,.01),emit=c,es=.32,spec=.35)
    al=k.math('ADD',.80,k.math('MULTIPLY',k.math('ADD',ca,st),.15),clamp=True)
    m=k.done(k.shade(al,k.n('BsdfTransparent',i={0:(.35,.8,.85)}).outputs[0],surf)); m['v']=1; MATV[name]=k.vals; return m
MATV={}
def m_bubble():
    k=N('bubble'); f=k.n('LayerWeight',i={0:.35}).outputs['Facing']
    e=k.P(color=(.85,.97,.97),rough=.05,emit=(.75,.97,1),es=.55)
    return k.done(k.shade(k.maprange(f,.15,.85,.12,1),k.n('BsdfTransparent',i={0:(.9,1,1)}).outputs[0],e))
def m_clearwater():
    """falling / open water: refractive with white foam streaks"""
    k=N('clear'); o=k.obj(); s=k.sep(o); t=k.val('flow'); p=k.comb(s[0],s[1],k.math('ADD',s[2],t))
    n=k.noise(k.scale(p,(55,55,5)),1,4,.6,.4); foam=k.maprange(n,.53,.70)
    g=k.n('BsdfGlass',i={'Color':(.80,.96,.96),'Roughness':.02,'IOR':1.33,'Normal':k.bump(n,.5,.004)}).outputs[0]
    f=k.P(color=(.80,.93,.94),rough=.25,emit=(.7,.92,.95),es=.18,normal=k.bump(n,.5,.004))
    lp=k.n('LightPath').outputs['Is Shadow Ray']; body=k.shade(k.math('MULTIPLY',foam,.75),g,f)
    MATV['clear']=k.vals
    return k.done(k.shade(lp,body,k.n('BsdfTransparent',i={0:(.8,.93,.94)}).outputs[0]))

def bolts(n,R,z,r,h,mat,parent=None,a0=0,a1=360,up=True,inc=False):
    for i in range(n+(1 if inc else 0)):
        a=math.radians(a0+(a1-a0)*i/n); hexbolt('bolt',r,h,mat,(R*math.cos(a),R*math.sin(a),z),(0 if up else math.pi,0,random.random()*3),parent=parent)

def cylinder(M):
    """the pump cylinder at the bottom, sawn in half: strainer, foot valve, barrel, piston, reducer"""
    z=ZC; S={}
    # barrel: painted iron shell with brass liner
    lathe('liner',ring(.140,.152,z+.02,z+.738),M['brass'],CUT,M['brass_cut'])
    lathe('shell',ring(.153,.176,z+.04,z+.68),M['blue'],CUT,M['iron_cut'])
    # bottom flange + foot valve seat
    lathe('flb',ring(.150,.235,z-.012,z+.040,.006),M['blue'],CUT,M['iron_cut'])
    lathe('flb2',[(.075,z-.075),(.231,z-.075),(.235,z-.071),(.235,z-.022),(.231,z-.018),(.1505,z-.018),(.1505,z-.036),(.075,z-.036)],M['blue'],CUT,M['iron_cut'])
    lathe('gask',ring(.150,.229,z-.018,z-.012,.001),M['leather'],CUT)
    lathe('seat',[(.060,z-.035),(.1495,z-.035),(.1495,z+.018),(.088,z+.018),(.080,z+.030),(.068,z+.030),(.060,z+.020)],M['brass'],CUT,M['brass_cut'])
    # top flange, reducer cone, collar
    lathe('flt',ring(.150,.235,z+.680,z+.732,.006),M['blue'],CUT,M['iron_cut'])
    lathe('cone',[(.135,z+.738),(.235,z+.738),(.235,z+.785),(.200,z+.792),(.165,z+.83),(.120,z+.90),(.105,z+.96),(.105,z+1.0),(.070,z+1.0),(.070,z+.93),(.088,z+.87),(.128,z+.80)],M['blue'],CUT,M['iron_cut'])
    lathe('collar',ring(.086,.122,z+.985,z+1.09,.006),M['brass'],CUT,M['brass_cut'])
    lathe('gask2',ring(.150,.229,z+.732,z+.738,.001),M['leather'],CUT)
    for a in range(12,180,31):
        A=math.radians(a); 
        for zz,up in ((z+.785,1),(z-.075,0)): hexbolt('b',.017,.022,M['steel'],(.207*math.cos(A),.207*math.sin(A),zz),(0 if up else math.pi,0,a))
        for z0,z1 in ((z-.08,z+.075),): pass
    for sx in (-1,1):   # long tie bolts at the two cut edges, whole, in front
        hexbolt('b',.018,.024,M['steel'],(sx*.206,-.004,z+.785)); hexbolt('b',.018,.024,M['steel'],(sx*.206,-.004,z-.075),(math.pi,0,0))
        lathe('tie',ring(0,.0095,z+.03,z+.69,.001),M['steel']).location=(sx*.206,-.004,0)
        for zz in (z+.040,z+.658): hexbolt('b',.017,.022,M['steel'],(sx*.206,-.004,zz))
    # strainer: brass basket with slots
    lathe('strtop',ring(.060,.112,z-.110,z-.070,.004),M['brass'],CUT,M['brass_cut'])
    for i in range(9): lathe('slot',ring(.092,.104,z-.150-i*.034,z-.130-i*.034,.003),M['brass'],CUT,M['brass_cut'])
    for a in range(0,181,30): 
        A=math.radians(a); box('rib',(.012,.008,.34),(.100*math.cos(A),.100*math.sin(A),z-.27),M['brass'],.002,(0,0,A))
    lathe('strcap',[(0,z-.470),(.05,z-.462),(.09,z-.445),(.112,z-.425),(.112,z-.405),(0,z-.405)],M['brass'],CUT,M['brass_cut'])
    # foot valve poppet (whole)
    f=D.objects.new('foot',None); link(f); f.location=(0,0,z+.030); S['foot']=f
    for o in (lathe('fd',ring(0,.090,0,.016,.004),M['rubber']),lathe('fp',[(0,.016),(.074,.016),(.074,.024),(.03,.032),(.026,.058),(0,.058)],M['brass']),lathe('fs',ring(0,.010,-.11,.085,.002),M['steel'])): o.parent=f
    hexbolt('fn',.017,.016,M['steel'],(0,0,.055),parent=f)
    # guide cage above it
    for a in (20,90,160):
        A=math.radians(a); box('cage',(.010,.012,.115),(.112*math.cos(A),.112*math.sin(A),z+.075),M['brass'],.003,(0,0,A))
    # piston
    p=D.objects.new('piston',None); link(p); S['piston']=p
    prof_out=[(.098,-.045),(.128,-.045),(.128,.045),(.098,.045)]
    parts=[lathe('po',ring(.100,.127,-.045,.045,.004),M['brass'],CUT,M['brass_cut']),
      lathe('hub',ring(.013,.040,-.052,.045,.004),M['brass'],CUT,M['brass_cut']),
      lathe('cup',[(.1275,-.030),(.1385,-.030),(.1395,.050),(.1340,.052),(.1325,-.012),(.1275,-.012)],M['leather'],CUT),
      lathe('cup2',[(.1275,-.044),(.1385,-.044),(.1385,-.034),(.1275,-.034)],M['black'],CUT)]
    for a in (45,90,135):
        A=math.radians(a); parts.append(box('web',(.066,.014,.075),(.069*math.cos(A),.069*math.sin(A),-.004),M['brass'],.003,(0,0,A)))
    for q in parts: q.parent=p
    v=D.objects.new('pvalve',None); link(v); v.parent=p; S['pvalve']=v
    for o in (lathe('vd',ring(.016,.108,.046,.060,.004),M['rubber'],CUT,M['rubber']),lathe('vr',ring(.016,.085,.060,.069,.003),M['brass'],CUT,M['brass_cut'])): o.parent=v
    o=lathe('stop',ring(.0128,.034,.135,.150,.003),M['steel']); o.parent=p
    hexbolt('rn',.026,.026,M['steel'],(0,0,.150),parent=p,washer=False); hexbolt('rn',.026,.024,M['steel'],(0,0,-.052),(math.pi,0,0),parent=p)
    # spring between valve and stop
    pts=[(.026*math.cos(a),.026*math.sin(a),a/(2*math.pi*5)) for a in np.linspace(0,2*math.pi*5,120)]
    sp=sweep('spring',pts,.0032,M['steel'],10); sp.parent=p; S['spring']=sp
    r=lathe('rod',ring(0,.0128,-.05,4.95,.002),M['steel'],seg=32); r.parent=p; S['rod']=r
    for zz in (1.15,2.4,3.65): 
        o=lathe('cpl',ring(.0125,.022,zz-.045,zz+.045,.004),M['brass'],seg=32); o.parent=p
    # riser pipe with couplings
    lathe('riser',ring(.070,.086,z+1.0,-.02,.002),M['galv'],CUT,M['steel'])
    for zz in (-3.05,-2.1,-1.1): lathe('rc',ring(.086,.106,zz-.055,zz+.055,.006),M['galv'],CUT,M['steel'])
    # water
    S['w_up']=wbody('w_up',.0695,z+.92,-.02,M['water_up']); S['w_cyl']=wbody('w_cyl',.1395,z+.018,z+.71,M['water'])
    o=lathe('w_cone',[(0,z+.70),(.139,z+.70),(.139,z+.735),(.134,z+.738),(.127,z+.80),(.087,z+.87),(.0695,z+.93),(0,z+.93)],M['water'],(1.5,178.5),M['water'],48); o.location.y=.004; S['w_low']=wbody('w_low',.060,z-.40,z+.03,M['water'])
    return S
def wbody(n,r,z0,z1,mat):
    o=lathe(n,[(0,z0),(r,z0),(r,z1),(0,z1)],mat,(1.5,178.5),mat,48); o.location.y=.004; return o

class Bubbles:
    """bubbles riding the water: x across, z up; motion comes from the lift history so it matches the piston"""
    def __init__(s,n,z0,z1,rmax,mat,seed=1,size=(.0012,.0055)):
        R=random.Random(seed); s.z0,s.z1=z0,z1; s.o=[]
        me=lathe('bubm',[(math.sin(a)*1.,-math.cos(a)) for a in np.linspace(0,math.pi,13)],mat,seg=18,smooth=180); s.src=me.data; D.objects.remove(me)
        for i in range(n):
            o=link(D.objects.new('bub',s.src)); o.visible_shadow=False; sz=size[0]+(size[1]-size[0])*R.random()**3.2
            s.o.append((o,R.uniform(-1,1),R.random(),sz,R.uniform(0,6.28),R.uniform(.75,1.15)))
        s.rmax=rmax
    def set(s,rise,t,pz=None,rz=None):
        L=s.z1-s.z0
        for o,u,p,sz,ph,k in s.o:
            z=s.z0+(p*L+rise*k+t*.02*k)%L; r=s.rmax if not callable(s.rmax) else s.rmax(z)
            x=u*(r-.008)
            if pz is not None:
                d=abs(z-pz-.02); w=max(0,1-d/.12); w=w*w*(3-2*w)
                x=(1-w)*x+w*math.copysign(.050+.042*abs(u),u)
            x+=.004*math.sin(t*5*k+ph+z*30); e=min(1,(z-s.z0)/.05,(s.z1-z)/.05)
            if abs(x)<.017: x=math.copysign(.017+.01*abs(u),u)
            o.location=(x,-.002-.004*abs(math.sin(ph)),z); o.scale=(sz*max(e,.01),)*3

def pump_head(M,cutaway=False):
    """above ground: flange, column, spout, cap, fulcrum, lever"""
    S={}; cut=CUT if cutaway else None; sec=M['iron_cut'] if cutaway else None
    prof=[(.080,.0),(.215,.0),(.222,.006),(.222,.030),(.214,.038),(.165,.044),(.140,.062),(.128,.095),(.118,.12),(.118,.16),(.132,.168),(.136,.180),(.132,.192),(.118,.20),
      (.112,.24),(.108,.60),(.112,.90),(.128,.91),(.134,.925),(.128,.94),(.120,.95),(.122,1.02),(.150,1.03),(.156,1.036),(.156,1.062),(.150,1.068),(.084,1.068),(.084,.10),(.080,.05)]
    lathe('column',prof,M['blue'],cut,sec)
    lathe('cap',[(.018,1.072),(.150,1.072),(.156,1.078),(.156,1.098),(.150,1.104),(.118,1.110),(.100,1.135),(.066,1.158),(.044,1.166),(.040,1.205),(.034,1.21),(.018,1.21)],M['blue'],cut,sec)
    lathe('gland',ring(.0135,.036,1.205,1.235,.004),M['brass'],cut,M['brass_cut'] if cutaway else None)
    lathe('gk',ring(.09,.150,1.067,1.073,.001),M['leather'],cut)
    for i in range(6):
        a=math.radians(i*60+30)
        if cutaway and math.sin(a)<-.01: continue
        hexbolt('b',.013,.017,M['steel'],(.137*math.cos(a),.137*math.sin(a),1.10),(0,0,i)); hexbolt('b',.012,.015,M['steel'],(.137*math.cos(a),.137*math.sin(a),1.034),(math.pi,0,i))
    for i in range(4):
        a=math.radians(i*90+45)
        if cutaway and math.sin(a)<0: continue
        hexbolt('b',.020,.024,M['steel'],(.187*math.cos(a),.187*math.sin(a),.040),(0,0,i))
    # spout
    c=[]; 
    for u in np.linspace(0,1,9): c.append((.095+.22*u,0,.78+.012*u))
    for a in np.linspace(0,math.radians(78),14)[1:]: c.append((.315+.115*math.sin(a),0,.792-.115*(1-math.cos(a))))
    d=Vector(c[-1])-Vector(c[-2]); d.normalize(); 
    for u in (.03,.055): c.append(tuple(Vector(c[21])+d*u))
    R=[.050-.008*min(1,i/20) for i in range(len(c))]
    o=sweep('spout',c,R,M['blue'],40,.009); S['mouth']=Vector(c[-1]); S['mdir']=d; S['spath']=c
    for idx,rr in ((0,.066),(2,.060)):
        p0=c[idx+1]; o=lathe('sfl',ring(.045,rr+.012,-.008,.008,.003),M['blue'],axis='x'); o.location=(p0[0]+.012,0,p0[2])
    lip=lathe('lip',ring(.040,.052,-.012,.010,.004),M['brass'],seg=48); lip.location=S['mouth']; lip.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    # fulcrum: two cheek plates on the left of the cap
    PV=Vector((-ARM,0,1.40)); S['pivot']=PV
    for sy in (-1,1):
        V=[(-.150,1.040),(-.045,1.108),(-.060,1.150),(-.120,1.215),(-.212,1.415),(-.230,1.436),(-.270,1.436),(-.290,1.41),(-.235,1.20),(-.190,1.10)]
        n=len(V); y0,y1=sy*.030,sy*.044
        F=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
        o=mesh_obj('cheek',[(x,y0,zz) for x,zz in V]+[(x,y1,zz) for x,zz in V],F,[M['blue']]); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.004,segments=2,affect='EDGES'); bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=.6)
    pin=lathe('pin',ring(0,.016,-.060,.060,.003),M['steel']); pin.rotation_euler=(math.pi/2,0,0); pin.location=PV
    for sy in (-1,1): hexbolt('pn',.021,.014,M['steel'],PV+Vector((0,sy*.044,0)),(-sy*math.pi/2,0,.3))
    # lever, built around the pivot
    h=D.objects.new('lever',None); link(h); h.location=PV; S['lever']=h
    L=[(ARM,0,0),(.14,0,.014),(0,0,.018),(-.15,0,.0),(-.40,0,-.095),(-.70,0,-.240),(-1.0,0,-.350),(-1.16,0,-.385)]
    pts=[]; 
    for i in range(len(L)-1):
        p0,p1,p2,p3=[Vector(L[max(0,min(len(L)-1,i+j))]) for j in (-1,0,1,2)]
        for u in np.linspace(0,1,7)[:-1 if i<len(L)-2 else None]: pts.append(.5*((2*p1)+(p2-p0)*u+(2*p0-5*p1+4*p2-p3)*u*u+(3*p1-p0-3*p2+p3)*u**3))
    nn=len(pts); W=[.030-.012*i/nn for i in range(nn)]
    o=sweep('arm',pts,W,M['blue2'],20); o.scale=(1,.62,1); o.parent=h
    e=Vector(pts[-1]); S['grip']=e
    g=lathe('grip',[(0,-.17),(.014,-.17),(.019,-.160),(.0205,-.12),(.0185,0),(.0205,.12),(.019,.160),(.014,.17),(0,.17)],M['wood'] if 'wood' in M else M['black'],seg=32); g.rotation_euler=(math.pi/2,0,0); g.location=e; g.parent=h
    for sy in (-1,1):
        q=lathe('gc',ring(.012,.026,-.007,.007,.002),M['brass'],seg=32); q.rotation_euler=(math.pi/2,0,0); q.location=e+Vector((0,sy*.030,0)); q.parent=h
    b=lathe('boss',ring(.014,.042,-.028,.028,.004),M['blue2']); b.rotation_euler=(math.pi/2,0,0); b.parent=h
    b=lathe('boss2',ring(.010,.030,-.018,.018,.004),M['blue2']); b.rotation_euler=(math.pi/2,0,0); b.location=(ARM,0,0); b.parent=h
    # clevis on the rod top
    cl=D.objects.new('clevis',None); link(cl); S['clevis']=cl
    for sy in (-1,1): box('cv',(.050,.009,.125),(0,sy*.026,-.018),M['steel'],.004).parent=cl
    box('cvb',(.052,.062,.028),(0,0,-.090),M['steel'],.005).parent=cl
    q=lathe('cvp',ring(0,.0095,-.045,.045,.002),M['brass'],seg=24); q.rotation_euler=(math.pi/2,0,0); q.parent=cl
    r=lathe('toprod',ring(0,.0132,-1.3,-.08,.001),M['steel'],seg=32); r.parent=cl
    return S
def lever_angle(s): # s 0..1 = rod low..high
    return math.asin((s-.5)*TRAVEL/ARM)
def set_mech(S,s,foot,pv):
    if 'piston' in S:
        S['piston'].location=(0,0,PZ0+s*TRAVEL); S['foot'].location.z=ZC+.030+.048*foot; S['pvalve'].location.z=.050*pv; S['spring'].location.z=.069+.050*pv; S['spring'].scale=(1,1,.066-.050*pv)
    if 'lever' in S:
        a=lever_angle(s); S['lever'].rotation_euler=(0,-a,0); S['clevis'].location=(0,0,S['pivot'].z+ARM*math.sin(a)); 
def grip_world(S,s):
    a=lever_angle(s); g=S['grip']; c,sn=math.cos(a),math.sin(a); p=S['pivot']; return Vector((p.x+g.x*c-g.z*sn,0,p.z+g.x*sn+g.z*c))
