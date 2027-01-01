"""The still-camera data race: a row of real-looking towers whose heights are the real numbers, on a slab in a meadow.
render.py hands it a scene.json with a "race" (made by src/datarace.ts):
  {"fps", "frames", "items": [{"id", "color", "look"}], "values": [[one per item] per frame], "max": the tallest number}
A value from -1 to 0 is a tower that is still coming up through the slab, before its first real number.
The camera never moves, so each frame is only the band of the picture the towers can reach (BAND), and one whole picture
(01-0000.jpg, with a spare from a second machine in 02-0000.jpg) gives the rest. race-info.json says where the labels go. How to describe a tower: animate/data-race/SKILL.md."""
import sys,os,json,time
from kit import *
from world import World
from meadow import *
M=MAT={}; MATV={}; HW=.46; Z0=.35; TALL=10.5; TOP=10.8; HERE=os.path.dirname(os.path.abspath(__file__)); BAND=(340,1350); CAM=((0,-21.5,5.6),(0,0,4.35),34.5)
_once={}
def once(k,f):
    if k not in _once: _once[k]=f()
    return _once[k]
def mats():
    MAT.update(steel=m_metal('steel',(.62,.63,.65),.25,(.20,.10,.05),.45,(220,220,4)),iron=m_paint('iron',(.055,.058,.062),1,1.4,seed=7),galv=m_galv())
def concretes(): return once('con',lambda:m_concrete('con')),once('con2',lambda:m_concrete('con2',(.56,.53,.48),(.33,.30,.26),3))
def puffball():
    me=rock_mesh('ball',once('puff',lambda:m_puff('puff')),1,3,(1,1,1),0); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool)); return me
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
# ---------------------------------------------------------------- towers
# f(e, h, R, item): builds a tower under the empty e, whose origin is the top of the bar; it reaches h metres down, through
# the slab. Returns (how far things stick up above the bar, move(t, x, top) or None).
B={}
def tower(f): B[f.__name__]=f; return f
@tower
def coal(e,h,R,it):
    cm=m_coal(); rk=[rock_mesh('lump%d'%i,cm,i+200,2,(1,.85,.75),.34) for i in range(9)]; pt=[]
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
    o=join('coal',pt,[cm],30); core=box('core',(HW*1.7,HW*1.7,h),(0,0,-h/2-.05),cm,.0); par(e,o,core)
    return .28,None
@tower
def gas(e,h,R,it):
    """a big flanged pipe with a burning top"""
    pm=m_paint('gaspipe',(.62,.17,.025),.8,.5,seed=5); g=[cyl('p',.375,-h,-.03,pm)]; bo=hexbolt('b',.026,.03,M['steel']); bp=[]
    for i in range(int(h/1.15)+1):
        z=-.10-i*1.15; g+=[cyl('fl',.455,z-.055,z-.004,pm,80),cyl('fl',.455,z+.004,z+.055,pm,80)]
        for j in range(16): a=j/16*6.283+.1; bp.append((bo.data,Matrix.Translation((.415*math.cos(a),.415*math.sin(a),z+.055)),0)); bp.append((bo.data,Matrix.Translation((.415*math.cos(a),.415*math.sin(a),z-.055))@Matrix.Rotation(math.pi,4,'X'),0))
    D.objects.remove(bo); g.append(join('bolts',bp,[M['steel']],35)); g+=[cyl('burn',.30,-.02,.09,M['iron'],48,.01,.24)]
    for s in(-1,1): g.append(sweep('sp',[(s*.40,-.30,-h),(s*.40,-.30,-.42),(s*.385,-.285,-.34),(s*.30,-.20,-.28)],.038,M['galv'],20))
    fm=m_flame(); fl=lathe('flame',[(0,0)]+[(.235*math.sin(math.pi*min(1,.30+.70*u))**.8*(1-.15*u),u*.95) for u in np.linspace(0,1,22)]+[(0,.951)],fm,seg=36,smooth=180); fl.location=(0,0,.06); V=np.array([v.co[:] for v in fl.data.vertices]); g.append(fl); par(e,*g)
    lp=D.lights.new('fl','POINT'); lp.energy=22; lp.color=(1,.45,.15); lp.shadow_soft_size=.15; lo=link(D.objects.new('fl',lp)); lo.location=(0,0,.5); par(e,lo)
    def move(t,x,z):
        W=V.copy()
        for i in range(len(V)):
            a,b,c=V[i]; q=c**1.2; w=1+.55*c*noise.noise(Vector((a*5,b*5,c*3.2-t*5))); W[i]=(a*w+.16*q*noise.noise(Vector((1,0,c*1.7-t*3.4))),b*w+.16*q*noise.noise(Vector((7,0,c*1.7-t*3.4))),c*(1+.16*noise.noise(Vector((a*8,b*8,t*4)))))
        fl.data.vertices.foreach_set('co',W.astype(np.float32).ravel()); fl.data.update()
    return 1.12,move
@tower
def hydro(e,h,R,it):
    """a slice of dam with water pouring down its face"""
    ball=once('ball',puffball)
    fm=once('fall',m_fall); con,con2=concretes(); g=[box('dam',(HW*2,.70,h),(0,.11,-h/2),con,.02)]+[box('pier',(.12,.30,h+.10),(s*(HW-.06),-.33,-h/2+.05),con2,.015) for s in(-1,1)]
    xs=np.linspace(-.35,.35,29); zs=np.concatenate([np.linspace(.03,-.16,14),np.linspace(-.22,-h,130)]); V=[]
    for z in zs:
        for x in xs: u=max(0,min(1,(.03-z)/.19)); V.append((x,-.10-.27*math.sin(u*1.5708)-.018*noise.noise(Vector((x*9,z*2.2,0)))-.012*noise.noise(Vector((x*22,z*4,3))),z))
    nx=len(xs); g.append(mesh_obj('sheet',V,[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(len(zs)-1) for i in range(nx-1)],[fm],None,180))
    g.append(box('pool',(.70,.62,.05),(0,.14,.005),fm,.0)); g+=[box('rim',(HW*2,.07,.12),(0,.43,.05),con2,.012)]
    rl=[sweep('rail',[(s*(HW-.06),-.44,.24),(s*(HW-.06),.42,.24)],.010,M['galv'],10) for s in(-1,1)]+[sweep('po',[(s*(HW-.06),y,.05),(s*(HW-.06),y,.24)],.009,M['galv'],8) for s in(-1,1) for y in(-.42,-.14,.14,.42)]; par(e,*g,*rl)
    mist=[(inst(ball,(0,0,0)),R.random(),R.uniform(-.38,.38),R.uniform(.7,1.2)) for _ in range(12)]
    def move(t,x0,z):
        for o,ph,x,sz in mist:
            u=(ph+t*.6)%1; o.location=(x0+x*(1+.5*u),-.52-.28*u,Z0+.05+.26*u); o.scale=((.07+.15*u)*sz,)*3; o.rotation_euler=(ph*9,u*2,0); o.color=(1,1,1,.8*min(1,u/.15)*(1-u))
    return .32,move
@tower
def nuclear(e,h,R,it):
    """reinforced concrete with a glowing core, under a cooling tower"""
    ball=once('ball',puffball)
    con,con2=concretes(); hz=once('hazard',m_hazard); gl=once('cher',lambda:m_glow('cher',(.02,.22,1.),2.6)); g=[cyl('nc',.40,-h,-.04,con2,96,.01),cyl('cap',.455,-.07,0,con,96,.012)]
    for j in range(16): a=j/16*6.283; g.append(box('rib',(.055,.05,h),(.415*math.cos(a),.415*math.sin(a),-h/2-.05),con,.01,(0,0,a)))
    for i in range(int(h/.9)+1):
        z=-.33-i*.9; g.append(cyl('hz',.452,z-.075,z+.075,hz,96)); 
        for j in range(16): a=(j+.5)/16*6.283; g.append(box('win',(.05,.085,.34),(.385*math.cos(a),.385*math.sin(a),z-.45),gl,.02,(0,0,a)))
    pr=[(.36*math.sqrt(1+((z-.60)/.52)**2)*.62,z) for z in np.linspace(0,.80,24)]; g.append(lathe('cool',pr+[(r-.018,z) for r,z in pr[::-1]],con,seg=96,smooth=60)); par(e,*g)
    steam=[(inst(ball,(0,0,0)),i/15,R.uniform(0,6.3),R.uniform(.8,1.25)) for i in range(15)]
    def move(t,x,z):
        for o,ph,an,sz in steam:
            u=(ph+t*.22)%1; r=.10+.30*u; o.location=(x+.05*math.cos(an+u*2)+.60*u**1.4,.07*math.sin(an+u*2),z+.76+.85*u); o.scale=(r*sz,)*3; o.rotation_euler=(u*1.3+an,an,0); o.color=(1,1,1,min(1,u/.10)*(1-u)**1.1)
    return 1.,move
@tower
def oil(e,h,R,it):
    """drums, with a pumpjack on the top one"""
    cols=[m_paint('dr%d'%i,c,1.1,1.25,seed=i+9) for i,c in enumerate([(.012,.055,.16),(.30,.030,.015),(.025,.027,.03)])]; ob=N('crude'); n=ob.noise(ob.obj(),6,3); ob=ob.done(ob.P(color=(.006,.004,.003),rough=.06,spec=.8,coat=1.,normal=ob.bump(n,.15,.02))); g=[]
    dh=.72
    for i in range(int(h/dh)+1):
        z=-dh*(i+1); p=[(0,.02),(.415,.02),(.425,0),(.445,0),(.450,.012),(.445,.03),(.430,.036)]
        for zz in(.24,.47): p+=[(.430,zz-.03),(.446,zz-.010),(.446,zz+.010),(.430,zz+.03)]
        p+=[(.430,dh-.036),(.445,dh-.03),(.450,dh-.012),(.445,dh-.001),(.425,dh-.001),(.415,dh-.02),(0,dh-.02)]; q=lathe('drum',p,cols[i%3],seg=96,smooth=40); q.location=(0,0,z); q.rotation_euler=(0,0,i*1.3); g.append(q)
    g.append(lathe('pud',[(0,-.03),(.40,-.03),(.418,-.012),(.40,-.002),(0,.0)],ob,seg=64,smooth=180))
    for a,L in((-1.9,.42),(-1.45,.75),(-1.2,.30),(-2.5,.55),(-.6,.5)):
        c,s_=math.cos(a),math.sin(a); g.append(sweep('drip',[(.38*c,.38*s_,-.012),(.435*c,.435*s_,-.002),(.458*c,.458*s_,-.03),(.452*c,.452*s_,-L*.6),(.452*c,.452*s_,-L)],[.03,.032,.028,.014,.021],ob,14,smooth=180))
    pj=empty('pj',(0,0,0),e); jm=m_paint('jack',(.60,.36,.02),1.,.8,seed=21)
    for s in(-1,1):
        for x in(-.13,.13): g.append(sweep('leg',[(x,s*.09,0),(0,s*.03,.47)],.014,jm,8))
    bmn=empty('beam',(0,0,.47),pj); par(bmn,box('bm',(.60,.05,.055),(0,0,.02),jm,.006),box('hd',(.07,.06,.17),(-.31,0,0),jm,.02),box('cw',(.09,.10,.12),(.27,0,-.01),M['iron'],.012)); rod=sweep('rod',[(-.33,0,-.5),(-.33,0,0)],.007,M['steel'],8); par(e,*g,rod)
    def move(t,x,z): q=.24*math.sin(t*2.6); bmn.rotation_euler=(0,q,0); rod.location.z=.47+.31*math.sin(q)
    return .62,move
@tower
def wind(e,h,R,it):
    """white tower sections with a turbine on top"""
    white=m_plain('white',(.78,.79,.80),.32,0,.12,40,.16,coat=.4); g=[]
    for i in range(int(h/.95)+1): z=-.95*i; g+=[cyl('ws',.36,z-.945,z-.004,white,96,.006),cyl('wf',.385,z-.05,z-.004,M['galv'],96,.006)]
    g.append(box('door',(.22,.03,.48),(0,-.352,-.42),M['iron'],.05)); g+=[sweep('lad',[(x,-.40,-h),(x,-.40,-.02)],.008,M['galv'],8) for x in(.17,.27)]+[box('rung',(.10,.012,.012),(.22,-.40,-.08-.14*i),M['galv'],.004) for i in range(int(h/.14))]
    g.append(lathe('mast',[(0,0),(.055,0),(.032,.92),(0,.92)],white,seg=40)); nc=box('nac',(.085,.24,.085),(0,.02,.95),white,.035,seg=4); hub=empty('hub',(0,-.125,.95),e); sp=lathe('spin',[(0,-.04),(.036,-.035),(.034,.0),(.018,.045),(0,.055)],white,seg=32,smooth=180); sp.rotation_euler=(math.pi/2,0,0); sp.parent=hub
    V=[];F=[]; m=26; q=12
    for i in range(m):
        u=i/(m-1); L=.03+.57*u; ch=(.030+.045*math.exp(-((u-.2)/.17)**2))*(1-.72*u) if u>.05 else .026; th=ch*(.30-.16*u) if u>.05 else .024; tw=.5*(1-u)
        for j in range(q): a=j/q*6.283; x=ch*(math.cos(a)*.5+.12); y=th*math.sin(a)*.5; V.append((x*math.cos(tw)-y*math.sin(tw),x*math.sin(tw)+y*math.cos(tw),L))
    F=[(i*q+j,i*q+(j+1)%q,(i+1)*q+(j+1)%q,(i+1)*q+j) for i in range(m-1) for j in range(q)]+[tuple(range(q))[::-1],tuple((m-1)*q+j for j in range(q))]; bl=mesh_obj('blade',V,F,[white],None,60)
    for i in range(3): b=inst(bl.data,(0,0,0),(0,i*2.0944,0)); b.parent=hub
    D.objects.remove(bl); par(e,*g,nc)
    def move(t,x,z): hub.rotation_euler=(0,t*3.3,0)
    return 1.62,move
@tower
def solar(e,h,R,it):
    """panels all the way down, one tilted to the sun on top"""
    pv=m_pv('pv'); pt_=m_pv('pvt',1); al=m_metal('alu',(.80,.81,.82),.30,(.4,.38,.34),.2); gold=m_glow('gold',(1.,.55,.06),2.6); g=[box('sb',(.88,.88,h),(0,0,-h/2-.02),pv,.0)]
    for i in range(int(h/.88)+2):
        for s in(-1,1): g+=[box('fr',(.92,.035,.035),(0,s*.445,-.018-.88*i),al,.005),box('fr',(.035,.92,.035),(s*.445,0,-.018-.88*i),al,.005)]
    for a in(-1,1):
        for b in(-1,1): g.append(box('co',(.036,.036,h),(a*.446,b*.446,-h/2),al,.005))
    g.append(box('top',(.90,.90,.02),(0,0,-.012),al,.004)); tl=empty('tilt',(0,.02,.36),e); tl.rotation_euler=(math.radians(48),0,math.radians(-9))
    par(tl,box('pan',(1.08,.66,.022),(0,0,0),pt_,.0)); 
    for s in(-1,1): par(tl,box('f1',(1.12,.03,.04),(0,s*.338,0),al,.006),box('f2',(.03,.70,.04),(s*.548,0,0),al,.006))
    g+=[sweep('l',[(x,.02,0),(x,.03,.34)],.018,al,12) for x in(-.3,.3)]+[sweep('l',[(x,.30,0),(x,.18,.50)],.013,al,12) for x in(-.3,.3)]; par(e,*g)
    return .74,None
# ---------------------------------------------------------------- towers a script describes
class Parts(World):
    """diorama parts (animate/diorama/SKILL.md) outside a diorama: y up, 0 = where they stand"""
    def __init__(s,parts,parent):
        s.W={}; s.ids={}; s.nodes=[]; s.grounds=[]; s.u=1; s.failed=0; s.root=Node(); s.build(parts,s.root); s.root.e.matrix_basis=Matrix.Rotation(math.pi/2,4,'X'); s.root.e.parent=parent; C.view_layer.update()
    def box(s):
        """lowest and highest point, from the root"""
        P=[(o.matrix_world@Vector(c)).z for n in s.nodes for o in n.meshes for c in o.bound_box]; z=s.root.e.matrix_world.translation.z; return (min(P)-z,max(P)-z) if P else (0,0)
    def move(s,t):
        for n,l in s.animated: s.anims(n,[dict(a,world=True) for a in l],t,t)
def custom(e,h,R,it,big=1):
    """{"stack": [parts of one piece], "height": of one piece, "turn": degrees each piece is turned, "top": [parts], "flag": emoji}"""
    q=it.get('look') or {}; bad=0; st=q.get('stack'); up_=0; mv=[]
    if st:
        a=Parts(st,e); bad+=a.failed; z0,z1=a.box(); z1*=big; d=max(.12,float(q.get('height') or z1/big))*big; grow=Matrix.Scale(big,4); inv=a.root.e.matrix_world.inverted(); M=[(o.data,grow@a.root.e.matrix_basis@inv@o.matrix_world) for n in a.nodes for o in n.meshes]
        for o in [o for n in a.nodes for o in n.meshes]: D.objects.remove(o)
        tn=math.radians(float(q.get('turn') or 0))
        for i in range(1,int(h/d)+2):
            for me,m in M: o=link(D.objects.new('st',me)); o.parent=e; o.matrix_basis=Matrix.Translation((0,0,-d*i))@Matrix.Rotation(tn*i,4,'Z')@m
        up_=max(0,z1-d)
    else:
        m=mat({'color':it.get('color')},role='enamel',size=(.5,.5,.5)); g=[]
        for i in range(int(h/.95)+1): z=-.95*i; g+=[cyl('ps',.40*big,z-.945,z-.004,m,96,.006),cyl('pf',.43*big,z-.05,z-.004,MAT['galv'],96,.006)]
        par(e,*g)
    if q.get('top'): a=Parts(q['top'],e); bad+=a.failed; a.root.e.matrix_basis=Matrix.Scale(big,4)@a.root.e.matrix_basis; C.view_layer.update(); up_=max(up_,a.box()[1]); mv.append(a)
    if bad: raise RuntimeError(f'{it.get("id")}: {bad} parts could not be built')
    return up_,(lambda t,x,z:[a.move(t) for a in mv]) if mv else None
def flag(e,s,z):
    """an emoji flag flying from a pole that stands z above the bar"""
    from PIL import Image,ImageDraw,ImageFont
    f=ImageFont.truetype(os.environ.get('EMOJI_FONT') or '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf',109); im=Image.new('RGBA',(300,200),(0,0,0,0)); ImageDraw.Draw(im).text((60,30),s,font=f,embedded_color=True); bb=im.getbbox()
    if not bb: raise RuntimeError('no picture for the flag '+s)
    im=im.crop(bb).resize((544,512),Image.LANCZOS); w,ht=.88,.62; nx,nz_=30,14; pole=lathe('pole',[(0,-.3),(.020,-.3),(.016,1.18),(0,1.18)],MAT['galv'],seg=24); knob=lathe('knob',[(.034*math.sin(a),1.20-.034*math.cos(a)) for a in np.linspace(0,math.pi,14)],MAT['steel'],seg=24,smooth=180)
    V=[(w*i/nx,0,ht*j/nz_) for j in range(nz_+1) for i in range(nx+1)]; F=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(nz_) for i in range(nx)]; o=mesh_obj('flag',V,F,[],None,180); uv=o.data.uv_layers.new(name='uv'); uv.data.foreach_set('uv',[c for f_ in F for v in f_ for c in(V[v][0]/w,V[v][2]/ht)])
    k=N('flag'); t=k.n('TexImage',image=img(im)); wv=k.noise(k.scale(k.obj(),(120,1,120)),1,2); o.data.materials.append(k.done(k.shade(t.outputs['Alpha'],k.n('BsdfTransparent').outputs[0],k.P(color=t.outputs[0],rough=.75,normal=k.bump(wv,.15,.002),emit=t.outputs[0],es=.12))))
    g=empty('flagpole',(-.36,.10,z),e); par(g,pole,knob,o); o.location=(.018,0,.54); V=np.array(V)
    def move(t):
        W=V.copy(); u=V[:,0]/w; W[:,1]=.075*u**.7*np.sin(u*7.5-t*5.2+V[:,2]*1.2); W[:,2]+=-.05*u*u+.012*u*np.sin(u*5-t*4); W[:,0]=V[:,0]*(.955+.012*np.sin(t*3)); o.data.vertices.foreach_set('co',W.astype(np.float32).ravel()); o.data.update()
    return 1.24,move
def tower_kind(it): q=it.get('look'); return q if isinstance(q,str) else (q or {}).get('column')
class Race:
    def __init__(s,J):
        s.J=J; I=J['items']; n=len(I); s.gap=min(1.9,8.7/(n-1)); s.X=[(i-(n-1)/2)*s.gap for i in range(n)]; s.k=TALL/J['max']; big=s.big=min(1.3,s.gap/1.45) if not any(B.get(tower_kind(it)) for it in I) else 1; wide=s.X[-1]+.85*big
        reset(); mats(); R=random.Random(5); random.seed(3); field(R); sun_dir(sky('day'),(-.82,-.74,.80)); s.T=[]; s.up=[]
        for i,it in enumerate(I):
            e=empty(it['id'],(s.X[i],0,Z0)); C.view_layer.update(); h=max(v[i] or 0 for v in J['values'])*s.k+.75; q=it.get('look'); f=B.get(tower_kind(it)); a,mv=f(e,h,random.Random(5+i),it) if f else custom(e,h,random.Random(5+i),it,big); mv=[mv] if mv else []
            if isinstance(q,dict) and q.get('flag'): z1,fm=flag(e,q['flag'],0); a=max(a,z1); mv.append(lambda t,x,z,fm=fm:fm(t))
            s.T.append((e,mv)); s.up.append(a)
        for i,a in enumerate(s.up):      # whatever stands on the tallest one stays clear of the heading
            m=max(v[i] or 0 for v in J['values']); s.k=min(s.k,(TOP-a)/m) if m else s.k
        sl=m_concrete('slabm',(.46,.44,.40),(.25,.23,.20),6); box('slab',(2*wide,1.75,Z0+.4),(0,0,Z0/2-.2),sl,.03); box('step',(2*wide+.4,2.25,.5),(0,0,-.13),sl,.03); iron=MAT['iron']
        for x in s.X:
            for a in(-1,1): box('col',(1.04*big+.06,.07,.06),(x,a*.52*big,Z0+.02),iron,.01); box('col',(.07,1.04*big+.06,.06),(x+a*.52*big,0,Z0+.02),iron,.01)
            for a in(-1,1):
                for b in(-1,1): hexbolt('cb',.018,.02,MAT['steel'],(x+a*.52*big,b*.52*big,Z0+.05))
        c=s.c=link(D.objects.new('cam',D.cameras.new('cam'))); c.data.sensor_fit='VERTICAL'; c.data.sensor_height=36; c.data.lens=CAM[2]; c.data.clip_end=1500; c.data.clip_start=.02; C.scene.camera=c; c.location=CAM[0]; c.rotation_euler=(Vector(CAM[1])-Vector(CAM[0])).to_track_quat('-Z','Y').to_euler()
    def info(s): return dict(cam=CAM,band=BAND,base=Z0,scale=s.k,x=s.X,up=s.up)
    def frame(s,f):
        t=f/s.J['fps']; v=s.J['values'][f]
        for i,(e,mv) in enumerate(s.T):
            q=v[i]; q=-1 if q is None else q; z=Z0+(q*s.k if q>=0 else q*(s.up[i]+.2)); e.location.z=z      # below 0: still (partly) under the slab, waiting for its first number
            for m in mv: m(t,s.X[i],z)
        for q in MATV.values():
            if 't' in q: q['t'].default_value=t
        for q,k in ANIM: q.default_value=t*k
def main(J,out,w,spp,fr):
    """fr: "part/parts", "all", "a:b:step" or a list of frames. WHOLE=1 draws whole pictures instead of the band."""
    T0=time.time(); DL=float(os.environ.get('DEADLINE') or 1e9)*60; n=J['frames']; part=0
    if '/' in fr: part,b=map(int,fr.split('/')); F=list(range(n))[part::b]; F=F[::2]+F[1::2]
    else: F=list(range(n)) if fr=='all' else [x for x in(range(*map(int,fr.split(':'))) if ':' in fr else map(int,fr.split(','))) if x<n]
    r=Race(J); json.dump(r.info(),open(out+'/race-info.json','w')); sc=C.scene; q=sc.render; q.engine='BLENDER_EEVEE'; e=sc.eevee; e.taa_render_samples=spp; e.use_raytracing=False; e.use_shadows=True; vs=sc.view_settings; vs.view_transform='AgX'; vs.look='AgX - Punchy'; vs.exposure=.72
    q.resolution_x,q.resolution_y=w,w*16//9; q.image_settings.file_format='JPEG'; q.image_settings.quality=95; q.use_persistent_data=True
    for m in('puff','flame'):
        if m in D.materials: D.materials[m].surface_render_method='BLENDED'
    print('BUILD',round(time.time()-T0,1),'s',len(D.objects),'objects',flush=True); bad=0
    def shoot(name): t=time.time(); q.filepath=os.path.abspath(f'{out}/{name}.jpg'); bpy.ops.render.render(write_still=True); print('FRAME',name,round(time.time()-t,1),flush=True)
    if not os.environ.get('WHOLE'):
        if part<2: r.frame(0); shoot(f'0{part+1}-0000')      # never one name for both: the downloads would mix into one broken picture
        q.use_border=q.use_crop_to_border=True; q.border_min_x,q.border_max_x=0,1; q.border_min_y,q.border_max_y=1-BAND[1]/1920,1-BAND[0]/1920
        for o in D.objects:      # grass in front of the band
            if o.type=='MESH' and o.parent is None and o.data.name[:2] in('np','nf') and o.location.y<-6.5: o.hide_render=True
    for f in F:
        if os.path.exists(f'{out}/00-{f:04d}.jpg'): continue
        if time.time()-T0>DL: print('DEADLINE',flush=True); break
        try: r.frame(f); shoot(f'00-{f:04d}')
        except Exception: import traceback; traceback.print_exc(); bad+=1; print('FRAME FAILED',f,flush=True)
        if bad>3: break
    sys.stdout.flush(); return 1 if bad else 0
