"""Realistic data race: seven real-looking towers whose heights are the real numbers (1 m = 1,000 TWh)."""
import sys,os,json,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import env
from env import *
from camera import setup,cam,aim
FPS=30; HERE=os.path.dirname(os.path.abspath(__file__)); TL=json.load(open(os.path.join(HERE,'..','tl.json')))
END=TL['end']; YEARS=list(range(1985,2026)); IDS=['coal','gas','hydro','nuclear','oil','wind','solar']; X={k:(i-3)*1.3 for i,k in enumerate(IDS)}
LY=[1985,1990,2000,2004,2012,2016,2020,2025,2025,2025]; ST=TL['st']; DU=TL['du']; Z0=.35; HW=.46
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(min(1,max(0,(x-a)/(b-a))))
def year(t):
    y=1985.
    for i in range(1,len(LY)):
        if t>=ST[i]: y=LY[i-1]+(LY[i]-LY[i-1])*(lambda u:u+.10*math.sin(2*math.pi*u)*-.5)(min(1,max(0,(t-ST[i])/DU[i])))
    return y
def value(k,t): return float(np.interp(year(t),YEARS,TL['D'][k]))
def top(k,t): return Z0+value(k,t)/1000
S=[(0,((-9.0,-10.2,3.3),(-.9,0,1.75),40),((3.15,-3.05,1.15),(3.88,0,.52),40),5.6),
 (1,((-5.9,-4.4,.95),(-3.75,0,2.5),36),((-2.0,-8.0,2.5),(-2.0,0,1.95),38),None),
 (2,((-2.2,-9.0,3.3),(-1.3,0,1.55),40),((-.5,-8.5,3.5),(-1.3,0,1.75),40),None),
 (3,((4.75,-2.9,1.0),(3.86,0,.50),40),((4.35,-2.4,.95),(3.88,0,.52),40),5.6),
 (4,((1.9,-8.6,3.2),(.05,0,1.95),44),((-1.6,-7.9,4.0),(.05,0,2.0),44),None),
 (5,((2.5,-3.7,1.4),(3.85,0,.62),40),((4.9,-3.8,1.5),(3.78,0,.75),40),8),
 (6,((1.5,-8.6,2.1),(2.6,0,.95),40),((3.3,-8.0,2.3),(2.6,0,1.1),40),None),
 (7,((6.9,-7.6,2.0),(2.2,0,1.25),38),((4.8,-9.6,3.3),(1.95,0,1.7),38),None),
 (8,((-5.3,-7.0,1.0),(-3.8,0,2.6),36),((-6.4,-10.5,9.4),(-2.9,0,8.3),36),None),
 (9,((-2.4,-20.0,4.4),(0,0,5.3),38),((0,-20.6,5.2),(0,0,5.4),38),None)]
def shot(t):
    i=0
    for k in range(10):
        if t>=(ST[k] if k else 0)-.12-1e-6: i=k
    return i
def span(i): return (0 if i==0 else ST[i]-.12,END if i==9 else ST[i+1]-.12)
def cam_at(t,i=None):
    i=shot(t) if i is None else i; a0,b0=span(i); u=min(1,max(0,(t-a0)/(b0-a0))); _,a,b,f=S[i]
    e=ss(.16,.86,u) if i in(0,) else (ss(.05,1,u) if i==8 else .5*u+.5*u*u*(3-2*u)); L=lambda p,q:tuple(x+(y-x)*e for x,y in zip(p,q))
    loc=list(L(a[0],b[0])); 
    if i==0: loc[2]-=.55*math.sin(math.pi*e)
    loc[0]+=.012*noise.noise(Vector((t*.7,1,0))); loc[2]+=.012*noise.noise(Vector((t*.7,2,0)))
    return tuple(loc),L(a[1],b[1]),a[2]+(b[2]-a[2])*e,f
# ---------------------------------------------------------------- ground
def height(x,y):
    r=math.hypot(x*.8,y); f=float(smooth(5,15,np.array(r))); h=f*(.22*nz((x,y,0),.16,3)+.05*nz((x,y,0),.7,9))+.012*nz((x,y,0),3,1)
    if y>18: h+=(y-18)**1.25*.018
    return h
env.height=height
TOP=dict(coal=.28,gas=1.12,hydro=.32,nuclear=1.0,oil=.62,wind=1.62,solar=.74)
def field(R):
    S=env.world(MAT,False,R,near=False); gm=D.materials['grass']; P=[grass_patch('np%d'%i,gm,430,.6,(.05,.17),.0034,i+40) for i in range(4)]; Pf=[grass_patch('nf%d'%i,gm,900,2.,(.09,.24),.008,i+60) for i in range(3)]
    for ix in range(-12,13):
        for iy in range(-8,0):
            x=ix*.52+R.gauss(0,.05); y=-1.0+iy*.5+R.gauss(0,.05); o=inst(R.choice(P),(x,y,height(x,y)),(0,0,R.randint(0,3)*1.5708),(1,1,R.uniform(.6,1.2))); 
    for iy in range(-14,-1):
        for ix in range(-7,8):
            x=ix*1.6+R.gauss(0,.2); y=iy*1.65-1.2+R.gauss(0,.2)
            inst(R.choice(Pf),(x,y,height(x,y)),(0,0,R.uniform(0,6.3)),(1,1,R.uniform(.6,1.15)))
# ---------------------------------------------------------------- materials
def m_concrete(name,a=(.50,.48,.44),b=(.27,.25,.22),seed=0,wet=0):
    k=N(name); o=k.scale(k.obj(),1,(seed*2.1,seed,0)); n=k.noise(o,1.6,8,.62); f=k.noise(o,26,6,.7); run=k.noise(k.scale(o,(9,9,.35)),1,5); s=k.sep(o)
    c=k.mix(k.maprange(n,.32,.68),b,a); c=k.mix(k.math('MULTIPLY',k.maprange(run,.50,.72),.6),c,(.10,.085,.065)); c=k.mix(k.math('MULTIPLY',k.maprange(f,.56,.72),.4),c,(.62,.60,.55))
    ln=k.math('ABSOLUTE',k.math('SUBTRACT',k.math('FRACT',k.math('MULTIPLY',s[2],1/.62)),.5)); j=k.maprange(ln,.488,.496); c=k.mix(k.math('MULTIPLY',j,.6),c,(.07,.06,.05))
    return k.done(k.P(color=c,rough=.88-.5*wet,normal=k.bump(k.math('SUBTRACT',k.math('ADD',n,k.math('MULTIPLY',f,.4)),j),.5,.015)))
def m_coal():
    k=N('coalm'); o=k.obj(); n=k.noise(o,9,6,.7); f=k.noise(o,45,4,.7); c=k.mix(k.maprange(n,.35,.7),(.007,.007,.008),(.035,.034,.036))
    return k.done(k.P(color=c,rough=k.maprange(n,.35,.65,.16,.55),spec=.75,normal=k.bump(k.math('ADD',n,k.math('MULTIPLY',f,.3)),.7,.012)))
def m_pv(name,va=2):
    k=N(name); s=k.sep(k.obj()); u=k.math('ADD',s[0],s[1]) if va==2 else s[0]; v=s[va]
    def line(x,p,w): return k.maprange(k.math('ABSOLUTE',k.math('SUBTRACT',k.math('FRACT',k.math('ADD',k.math('MULTIPLY',x,1/p),100)),.5)),.5-w,.5-w*.6)
    g=k.math('MAXIMUM',line(u,.22,.035),line(v,.22,.035)); bus=k.math('MAXIMUM',line(k.math('ADD',u,.037),.0733,.05),k.math('MULTIPLY',line(v,.0145,.16),.30)); n=k.noise(k.obj(),7,4)
    c=k.mix(k.maprange(n,.3,.7),(.004,.012,.055),(.010,.035,.13)); c=k.mix(k.math('MULTIPLY',bus,.55),c,(.40,.44,.50)); c=k.mix(g,c,(.62,.64,.66))
    return k.done(k.P(color=c,rough=.22,metal=.25,coat=1.,coat_rough=.03,normal=k.bump(n,.03,.01)))
def m_fall():
    k=N('fall'); o=k.obj(); s=k.sep(o); t=k.val('t'); p=k.comb(s[0],s[1],k.math('ADD',s[2],k.math('MULTIPLY',t,2.6))); q=k.n('VectorMath',operation='ADD',i={0:k.scale(p,(16,16,1.5)),1:k.n('VectorMath',operation='SCALE',i={0:k.noise(k.scale(p,(5,5,2)),1,3,col=True),3:1.4}).outputs[0]}).outputs[0]
    n=k.noise(q,1,6,.62); f=k.noise(k.scale(p,(60,60,7)),1,4,.6); w=k.maprange(k.math('ADD',k.math('MULTIPLY',n,.72),k.math('MULTIPLY',f,.28)),.40,.60)
    c=k.mix(w,(.012,.12,.17),(.82,.92,.95)); MATV['fall']=k.vals
    return k.done(k.P(color=c,rough=k.maprange(w,0,1,.05,.45),normal=k.bump(k.math('ADD',n,f),.7,.03),emit=c,es=.10))
def m_puff(name,col=(.95,.96,.98),d=.5):
    k=N(name); f=k.n('LayerWeight',i={0:.5}).outputs['Facing']; r=k.n('ObjectInfo').outputs['Random']; n=k.noise(k.n('VectorMath',operation='ADD',i={0:k.obj(),1:k.comb(k.math('MULTIPLY',r,20),0,0)}).outputs[0],1.7,5,.6); fade=k.n('ObjectInfo').outputs['Alpha']
    a=k.math('MULTIPLY',k.math('POWER',k.math('SUBTRACT',1,f),1.6),k.math('MULTIPLY',k.maprange(n,.30,.66),k.math('MULTIPLY',fade,d)),clamp=True)
    return k.done(k.shade(a,k.n('BsdfTransparent').outputs[0],k.P(color=col,rough=1,emit=col,es=.22,spec=0)))
def m_flame():
    k=N('flame'); s=k.sep(k.obj()); t=k.val('t'); MATV['flame']=k.vals; f=k.n('LayerWeight',i={0:.45}).outputs['Facing']; o=k.obj(); n=k.noise(k.n('VectorMath',operation='ADD',i={0:k.scale(o,(7,7,3)),1:k.comb(0,0,k.math('MULTIPLY',t,-7))}).outputs[0],1,4)
    c=k.ramp(k.math('ADD',k.math('MULTIPLY',s[2],1.15),k.math('MULTIPLY',k.math('SUBTRACT',n,.5),.35)),[(0,(.02,.10,1.)),(.20,(.05,.22,1.)),(.36,(1.,.30,.05)),(.7,(1.,.48,.08)),(1,(1.,.22,.02))])
    a=k.math('MULTIPLY',k.math('POWER',k.math('SUBTRACT',1,f),.9),k.math('MULTIPLY',k.maprange(s[2],.95,.35),k.maprange(n,.25,.6,.35,1)),clamp=True)
    return k.done(k.shade(a,k.n('BsdfTransparent').outputs[0],k.n('Emission',i={0:c,1:3.4}).outputs[0]))
def m_glow(name,col,es):
    k=N(name); return k.done(k.P(color=col,emit=col,es=es,rough=.2))
def m_hazard():
    k=N('hazard'); o=k.obj(); s=k.sep(o); a=k.n('Math',operation='ARCTAN2',i={0:s[1],1:s[0]}).outputs[0]; st=k.math('GREATER_THAN',k.math('FRACT',k.math('ADD',k.math('MULTIPLY',a,3.8197),k.math('MULTIPLY',s[2],3.2))),.5); n=k.noise(o,12,6,.7)
    c=k.mix(st,(.75,.42,.01),(.015,.015,.016)); c=k.mix(k.maprange(n,.56,.64),c,(.33,.31,.28)); return k.done(k.P(color=c,rough=.55,normal=k.bump(n,.3,.004)))
# ---------------------------------------------------------------- towers (origin = the top of the bar)
def join(name,parts,mats,smooth_=40):
    """parts = [(mesh,Matrix,mat index)] -> one mesh, so moving a tower is one transform"""
    V=[];F=[];MI=[];b=0; cache={}
    for me,M,mi in parts:
        if me.name not in cache:
            a=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',a); cache[me.name]=(a.reshape(-1,3),[tuple(p.vertices) for p in me.polygons])
        a,fs=cache[me.name]; M_=np.array(M); V.append(a@M_[:3,:3].T+M_[:3,3]); F+=[tuple(b+i for i in f) for f in fs]; MI+=[mi]*len(fs); b+=len(a)
    return mesh_obj(name,np.concatenate(V).tolist(),F,mats,MI,smooth_)
def par(e,*os_):
    for o in os_: o.parent=e
def empty(n,loc=(0,0,0),p=None):
    e=link(D.objects.new(n,None)); e.location=loc; e.parent=p; return e
def cyl(name,r,z0,z1,mat,seg=64,b=.008,r0=0): return lathe(name,ring(r0,r,z0,z1,b),mat,seg=seg)
def build(R):
    M=MAT; E={k:empty(k,(X[k],0,Z0)) for k in IDS}; H={k:max(TL['D'][k])/1000+.75 for k in IDS}; A={}
    white=m_plain('white',(.78,.79,.80),.32,0,.12,40,.16,coat=.4); con=m_concrete('con'); con2=m_concrete('con2',(.56,.53,.48),(.33,.30,.26),3); pf=m_puff('puff')
    ball=rock_mesh('ball',pf,1,3,(1,1,1),0); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1); bm.to_mesh(ball); bm.free(); ball.polygons.foreach_set('use_smooth',np.ones(len(ball.polygons),dtype=bool))
    # coal
    cm=m_coal(); rk=[rock_mesh('lump%d'%i,cm,i+200,2,(1,.85,.75),.34) for i in range(9)]; pt=[]; h=H['coal']
    def lump(x,y,z,s): pt.append((R.choice(rk),Matrix.Translation((x,y,z))@Matrix.Rotation(R.uniform(0,6.3),4,'X')@Matrix.Rotation(R.uniform(0,6.3),4,'Z')@Matrix.Scale(s,4),0))
    z=-h
    while z<-.06:
        for side in range(4):
            x=-HW+.06
            while x<HW-.03:
                s=R.uniform(.075,.135); u=x+R.uniform(-.02,.02); d=HW-.085+R.uniform(-.03,.03); lump(*{0:(u,-d),1:(d,u),2:(-d,u),3:(u,d)}[side],z+R.uniform(-.03,.03),s); x+=s*1.22
        z+=.125
    for _ in range(70):
        a=R.uniform(0,6.3); r=.40*math.sqrt(R.random()); lump(r*math.cos(a),r*math.sin(a),-.05+.20*(1-r/.42)+R.uniform(-.02,.02),R.uniform(.07,.13))
    o=join('coal',pt,[cm],30); core=box('core',(HW*1.7,HW*1.7,h),(0,0,-h/2-.05),cm,.0); par(E['coal'],o,core)
    # gas: a big flanged pipe with a burning top
    pm=m_paint('gaspipe',(.62,.17,.025),.8,.5,seed=5); h=H['gas']; g=[cyl('p',.375,-h,-.03,pm)]; bo=hexbolt('b',.026,.03,M['steel']); bp=[]
    for i in range(int(h/1.15)+1):
        z=-.10-i*1.15; g+=[cyl('fl',.455,z-.055,z-.004,pm,80),cyl('fl',.455,z+.004,z+.055,pm,80)]
        for j in range(16): a=j/16*6.283+.1; bp.append((bo.data,Matrix.Translation((.415*math.cos(a),.415*math.sin(a),z+.055)),0)); bp.append((bo.data,Matrix.Translation((.415*math.cos(a),.415*math.sin(a),z-.055))@Matrix.Rotation(math.pi,4,'X'),0))
    D.objects.remove(bo); g.append(join('bolts',bp,[M['steel']],35)); g+=[cyl('burn',.30,-.02,.09,M['iron'],48,.01,.24)]
    for s in(-1,1): g.append(sweep('sp',[(s*.40,-.30,-h),(s*.40,-.30,-.42),(s*.385,-.285,-.34),(s*.30,-.20,-.28)],.038,M['galv'],20))
    fm=m_flame(); fl=lathe('flame',[(0,0)]+[(.235*math.sin(math.pi*min(1,.30+.70*u))**.8*(1-.15*u),u*.95) for u in np.linspace(0,1,22)]+[(0,.951)],fm,seg=36,smooth=180); fl.location=(0,0,.06); A['flame']=(fl,np.array([v.co[:] for v in fl.data.vertices])); g.append(fl); par(E['gas'],*g)
    lp=D.lights.new('fl','POINT'); lp.energy=22; lp.color=(1,.45,.15); lp.shadow_soft_size=.15; lo=link(D.objects.new('fl',lp)); lo.location=(0,0,.5); par(E['gas'],lo)
    # hydro: a slice of dam with water pouring down its face
    h=H['hydro']; A['fallm']=m_fall(); g=[box('dam',(HW*2,.70,h),(0,.11,-h/2),con,.02)]+[box('pier',(.12,.30,h+.10),(s*(HW-.06),-.33,-h/2+.05),con2,.015) for s in(-1,1)]
    xs=np.linspace(-.35,.35,29); zs=np.concatenate([np.linspace(.03,-.16,14),np.linspace(-.22,-h,130)]); V=[]
    for z in zs:
        for x in xs: u=max(0,min(1,(.03-z)/.19)); V.append((x,-.10-.27*math.sin(u*1.5708)-.018*noise.noise(Vector((x*9,z*2.2,0)))-.012*noise.noise(Vector((x*22,z*4,3))),z))
    nx=len(xs); g.append(mesh_obj('sheet',V,[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(len(zs)-1) for i in range(nx-1)],[A['fallm']],None,180))
    g.append(box('pool',(.70,.62,.05),(0,.14,.005),A['fallm'],.0)); g+=[box('rim',(HW*2,.07,.12),(0,.43,.05),con2,.012)]
    rl=[sweep('rail',[(s*(HW-.06),-.44,.24),(s*(HW-.06),.42,.24)],.010,M['galv'],10) for s in(-1,1)]+[sweep('po',[(s*(HW-.06),y,.05),(s*(HW-.06),y,.24)],.009,M['galv'],8) for s in(-1,1) for y in(-.42,-.14,.14,.42)]; par(E['hydro'],*g,*rl)
    A['mist']=[(inst(ball,(0,0,0)),R.random(),R.uniform(-.38,.38),R.uniform(.7,1.2)) for _ in range(12)]
    # nuclear: reinforced concrete with a glowing core, under a cooling tower
    h=H['nuclear']; hz=m_hazard(); gl=m_glow('cher',(.02,.22,1.),2.6); g=[cyl('nc',.40,-h,-.04,con2,96,.01),cyl('cap',.455,-.07,0,con,96,.012)]
    for j in range(16): a=j/16*6.283; g.append(box('rib',(.055,.05,h),(.415*math.cos(a),.415*math.sin(a),-h/2-.05),con,.01,(0,0,a)))
    for i in range(int(h/.9)+1):
        z=-.33-i*.9; g.append(cyl('hz',.452,z-.075,z+.075,hz,96)); 
        for j in range(16): a=(j+.5)/16*6.283; g.append(box('win',(.05,.085,.34),(.385*math.cos(a),.385*math.sin(a),z-.45),gl,.02,(0,0,a)))
    pr=[(.36*math.sqrt(1+((z-.60)/.52)**2)*.62,z) for z in np.linspace(0,.80,24)]; g.append(lathe('cool',pr+[(r-.018,z) for r,z in pr[::-1]],con,seg=96,smooth=60)); par(E['nuclear'],*g)
    A['steam']=[(inst(ball,(0,0,0)),i/15,R.uniform(0,6.3),R.uniform(.8,1.25)) for i in range(15)]
    # oil: drums, with a pumpjack on the top one
    h=H['oil']; cols=[m_paint('dr%d'%i,c,1.1,1.25,seed=i+9) for i,c in enumerate([(.012,.055,.16),(.30,.030,.015),(.025,.027,.03)])]; ob=N('crude'); n=ob.noise(ob.obj(),6,3); ob=ob.done(ob.P(color=(.006,.004,.003),rough=.06,spec=.8,coat=1.,normal=ob.bump(n,.15,.02))); g=[]
    dh=.72
    for i in range(int(h/dh)+1):
        z=-dh*(i+1); p=[(0,.02),(.415,.02),(.425,0),(.445,0),(.450,.012),(.445,.03),(.430,.036)]
        for zz in(.24,.47): p+=[(.430,zz-.03),(.446,zz-.010),(.446,zz+.010),(.430,zz+.03)]
        p+=[(.430,dh-.036),(.445,dh-.03),(.450,dh-.012),(.445,dh-.001),(.425,dh-.001),(.415,dh-.02),(0,dh-.02)]; q=lathe('drum',p,cols[i%3],seg=96,smooth=40); q.location=(0,0,z); q.rotation_euler=(0,0,i*1.3); g.append(q)
    g.append(lathe('pud',[(0,-.03),(.40,-.03),(.418,-.012),(.40,-.002),(0,.0)],ob,seg=64,smooth=180))
    for a,L in((-1.9,.42),(-1.45,.75),(-1.2,.30),(-2.5,.55),(-.6,.5)):
        c,s_=math.cos(a),math.sin(a); g.append(sweep('drip',[(.38*c,.38*s_,-.012),(.435*c,.435*s_,-.002),(.458*c,.458*s_,-.03),(.452*c,.452*s_,-L*.6),(.452*c,.452*s_,-L)],[.03,.032,.028,.014,.021],ob,14,smooth=180))
    pj=empty('pj',(0,0,0),E['oil']); jm=m_paint('jack',(.60,.36,.02),1.,.8,seed=21)
    for s in(-1,1):
        for x in(-.13,.13): g.append(sweep('leg',[(x,s*.09,0),(0,s*.03,.47)],.014,jm,8))
    bmn=empty('beam',(0,0,.47),pj); par(bmn,box('bm',(.60,.05,.055),(0,0,.02),jm,.006),box('hd',(.07,.06,.17),(-.31,0,0),jm,.02),box('cw',(.09,.10,.12),(.27,0,-.01),M['iron'],.012)); rod=sweep('rod',[(-.33,0,-.5),(-.33,0,0)],.007,M['steel'],8); par(E['oil'],*g,rod); A['jack']=(bmn,rod)
    # wind: white tower sections with a turbine on top
    h=H['wind']; g=[]
    for i in range(int(h/.95)+1): z=-.95*i; g+=[cyl('ws',.36,z-.945,z-.004,white,96,.006),cyl('wf',.385,z-.05,z-.004,M['galv'],96,.006)]
    g.append(box('door',(.22,.03,.48),(0,-.352,-.42),M['iron'],.05)); g+=[sweep('lad',[(x,-.40,-h),(x,-.40,-.02)],.008,M['galv'],8) for x in(.17,.27)]+[box('rung',(.10,.012,.012),(.22,-.40,-.08-.14*i),M['galv'],.004) for i in range(int(h/.14))]
    g.append(lathe('mast',[(0,0),(.055,0),(.032,.92),(0,.92)],white,seg=40)); nc=box('nac',(.085,.24,.085),(0,.02,.95),white,.035,seg=4); hub=empty('hub',(0,-.125,.95),E['wind']); sp=lathe('spin',[(0,-.04),(.036,-.035),(.034,.0),(.018,.045),(0,.055)],white,seg=32,smooth=180); sp.rotation_euler=(math.pi/2,0,0); sp.parent=hub
    V=[];F=[]; m=26; q=12
    for i in range(m):
        u=i/(m-1); L=.03+.57*u; ch=(.030+.045*math.exp(-((u-.2)/.17)**2))*(1-.72*u) if u>.05 else .026; th=ch*(.30-.16*u) if u>.05 else .024; tw=.5*(1-u)
        for j in range(q): a=j/q*6.283; x=ch*(math.cos(a)*.5+.12); y=th*math.sin(a)*.5; V.append((x*math.cos(tw)-y*math.sin(tw),x*math.sin(tw)+y*math.cos(tw),L))
    F=[(i*q+j,i*q+(j+1)%q,(i+1)*q+(j+1)%q,(i+1)*q+j) for i in range(m-1) for j in range(q)]+[tuple(range(q))[::-1],tuple((m-1)*q+j for j in range(q))]; bl=mesh_obj('blade',V,F,[white],None,60)
    for i in range(3): b=inst(bl.data,(0,0,0),(0,i*2.0944,0)); b.parent=hub
    D.objects.remove(bl); A['hub']=hub; par(E['wind'],*g,nc)
    # solar: panels all the way down, one tilted to the sun on top
    h=H['solar']; pv=m_pv('pv'); pt_=m_pv('pvt',1); al=m_metal('alu',(.80,.81,.82),.30,(.4,.38,.34),.2); gold=m_glow('gold',(1.,.55,.06),2.6); g=[box('sb',(.88,.88,h),(0,0,-h/2-.02),pv,.0)]
    for i in range(int(h/.88)+2):
        for s in(-1,1): g+=[box('fr',(.92,.035,.035),(0,s*.445,-.018-.88*i),al,.005),box('fr',(.035,.92,.035),(s*.445,0,-.018-.88*i),al,.005)]
    for a in(-1,1):
        for b in(-1,1): g.append(box('co',(.036,.036,h),(a*.446,b*.446,-h/2),al,.005))
    g.append(box('top',(.90,.90,.02),(0,0,-.012),al,.004)); tl=empty('tilt',(0,.02,.36),E['solar']); tl.rotation_euler=(math.radians(48),0,math.radians(-9))
    par(tl,box('pan',(1.08,.66,.022),(0,0,0),pt_,.0)); 
    for s in(-1,1): par(tl,box('f1',(1.12,.03,.04),(0,s*.338,0),al,.006),box('f2',(.03,.70,.04),(s*.548,0,0),al,.006))
    g+=[sweep('l',[(x,.02,0),(x,.03,.34)],.018,al,12) for x in(-.3,.3)]+[sweep('l',[(x,.30,0),(x,.18,.50)],.013,al,12) for x in(-.3,.3)]; par(E['solar'],*g); A['tilt']=tl
    return E,A
class Race:
    def __init__(s):
        reset(); mats(); R=random.Random(5); random.seed(3); field(R); s.lo=sky('day'); sun_dir(s.lo,(-.82,-.74,.80)); s.E,s.A=build(R)
        sl=m_concrete('slabm',(.46,.44,.40),(.25,.23,.20),6); box('slab',(9.5,1.75,Z0+.4),(0,0,Z0/2-.2),sl,.03); box('step',(9.9,2.25,.5),(0,0,-.13),sl,.03); iron=MAT['iron']; br=m_plain('letters',(.90,.88,.82),.4,0,.1,60,.1); fnt=D.fonts.load(os.path.join(HERE,'Nunito-Black.ttf'))
        for k in IDS:
            for a in(-1,1): box('col',(1.10,.07,.06),(X[k],a*.52,Z0+.02),iron,.01); box('col',(.07,1.10,.06),(X[k]+a*.52,0,Z0+.02),iron,.01)
            for a in(-1,1):
                for b in(-1,1): hexbolt('cb',.018,.02,MAT['steel'],(X[k]+a*.52,b*.52,Z0+.05))
        s.c=cam()
    def frame(s,f):
        t=f/FPS; a=s.A
        for k in IDS: s.E[k].location.z=top(k,t)
        loc,look,lens,fs=cam_at(t); aim(s.c,loc,look,lens,fs)
        for n in('fall','flame'): MATV[n]['t'].default_value=t
        o,V=a['flame']; W=V.copy(); u=V[:,2]
        for i in range(len(V)):
            x,y,z=V[i]; g=z**1.2; w=1+.55*z*noise.noise(Vector((x*5,y*5,z*3.2-t*5))); W[i]=(x*w+.16*g*noise.noise(Vector((1,0,z*1.7-t*3.4))),y*w+.16*g*noise.noise(Vector((7,0,z*1.7-t*3.4))),z*(1+.16*noise.noise(Vector((x*8,y*8,t*4)))))
        o.data.vertices.foreach_set('co',W.astype(np.float32).ravel()); o.data.update()
        for o,ph,an,sz in a['steam']:
            u=(ph+t*.22)%1; r=.10+.30*u; o.location=(X['nuclear']+.05*math.cos(an+u*2)+.60*u**1.4,.07*math.sin(an+u*2),top('nuclear',t)+.76+.85*u); o.scale=(r*sz,)*3; o.rotation_euler=(u*1.3+an,an,0); o.color=(1,1,1,min(1,u/.10)*(1-u)**1.1)
        for o,ph,x,sz in a['mist']:
            u=(ph+t*.6)%1; o.location=(X['hydro']+x*(1+.5*u),-.52-.28*u,Z0+.05+.26*u); o.scale=((.07+.15*u)*sz,)*3; o.rotation_euler=(ph*9,u*2,0); o.color=(1,1,1,.8*min(1,u/.15)*(1-u))
        q=.24*math.sin(t*2.6); a['jack'][0].rotation_euler=(0,q,0); a['jack'][1].location.z=.47+.31*math.sin(q)
        a['hub'].rotation_euler=(0,t*3.3,0)
