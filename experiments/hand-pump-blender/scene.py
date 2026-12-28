"""Hand pump reel, realistic remake. Every frame is a pure function of its time on the reel's clock."""
import sys,time; from camera import *; from human import *; import human
FPS=30; END=36.53
P=lambda a,b:(a,b)
# name, start, set, (loc, look, lens, fstop) from -> to
SH=[('A',0,'surf',((2.65,-1.02,.72),(-.35,.02,.90),40,5.6),((2.25,-.95,.92),(-.35,.02,.92),40,5.6)),
 ('B',1.55,'surf',((3.1,-5.6,2.0),(-.45,.4,1.30),31,None),((2.3,-4.9,1.75),(-.45,.4,1.22),31,None)),
 ('C',3.24,'cut',((.75,-3.7,1.05),(0,0,.42),42,None),((.40,-3.0,-3.75),(0,0,-3.95),42,None)),
 ('D',6.0,'cut',((.75,-2.35,-4.35),(0,0,-4.72),40,5.6),((.40,-1.85,-4.62),(0,0,-4.86),40,5.6)),
 ('E',8.03,'cut',((.50,-1.42,PZ0+.42),(0,0,PZ0+.10),46,5.6),((.16,-1.18,PZ0+.24),(0,0,PZ0+.11),46,5.6)),
 ('F',10.9,'cut',((.30,-1.7,-4.05),(0,0,-4.15),42,None),((-.75,-3.15,1.42),(-1.16,0,1.28),42,None)),
 ('G',13.46,'surf',((-.15,-4.0,1.35),(-1.02,0,1.02),40,None),((-.55,-3.5,1.25),(-1.02,0,.98),40,None)),
 ('H',15.1,'cut',((.42,-1.75,PZ0+.40),(0,0,PZ0+.16),44,None),((.30,-1.80,PZ0+.62),(0,0,PZ0+.36),44,None)),
 ('I',18.4,'cut',((.46,-1.12,ZC+.24),(0,0,ZC+.02),42,5.6),((-.24,-1.02,ZC+.15),(0,0,ZC+.03),42,5.6)),
 ('J',23.17,'surf',((.15,-2.05,1.18),(-1.36,0,1.00),46,4),((-.10,-2.0,1.52),(-1.36,0,1.40),46,4)),
 ('K',24.7,'cut',((-.44,-1.28,PZ0+.48),(0,0,PZ0+.22),45,5.6),((.18,-1.20,PZ0+.22),(0,0,PZ0+.06),45,5.6)),
 ('L',29.17,'head',((.95,-2.25,.92),(.12,0,.60),42,None),((.62,-1.95,.88),(.14,0,.72),42,None)),
 ('M',31.1,'surf',((1.22,-1.02,.72),(.36,0,.42),42,4),((1.05,-.98,.60),(.38,0,.40),42,4)),
 ('N',33.27,'late',((1.7,-3.5,1.15),(-.50,0,1.05),36,None),((2.8,-6.3,2.0),(-.45,.4,1.25),36,None))]
def shot_at(t):
    r=SH[0]
    for s in SH:
        if t>=s[1]-1e-6: r=s
    i=SH.index(r); return r,(SH[i+1][1] if i+1<len(SH) else END)
ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(min(1,max(0,(x-a)/(b-a))))
def lift(t):
    n=shot_at(t)[0][0]; cyc=lambda T,t0:.5-.5*math.cos(2*math.pi*(t-t0)/T)
    if n in 'ABCD': return cyc(1.55,-.2)
    if n=='E': return .15+.55*cyc(2.6,8.0)
    if n=='F': return cyc(2.2,10.6)
    if n=='G': return ss(13.55,15.2,t)
    if n=='H': return ss(15.15,18.0,t)
    if n=='I': return .08+.88*ss(18.9,22.9,t)
    if n=='J': return 1-ss(23.2,24.85,t)
    if n=='K': return 1-ss(24.8,28.7,t)
    return cyc(1.5,29.0)
_c={}
def hist(t):
    """rise = metres of water lifted so far in this shot, up/dn = how far each valve is open, q = spout flow"""
    f=int(round(t*FPS)); sh=shot_at(t)[0]; f0=int(math.ceil(sh[1]*FPS-1e-6)); k=(f)
    if k in _c: return _c[k]
    rise=0; q=.45; op=0.; 
    pre=45
    for g in range(f0-pre,f+1):
        tt=g/FPS
        if g<f0: d=(lift2(sh,tt)-lift2(sh,tt-1/FPS))
        else: d=lift2(sh,tt)-lift2(sh,tt-1/FPS)
        if g>=f0: rise+=max(0,d)*TRAVEL
        op+=((1 if d>2e-4 else (0 if d<-2e-4 else op))-op)*.28; q+=((min(1.,max(0,d)*FPS*.62+.16))-q)*.20
    _c[k]=(rise,op,q); return _c[k]
def lift2(sh,t):
    a=sh[1]; b=shot_at(a)[1]
    if t<a and sh[0] in 'GHIJK': return lift(a)
    return lift(min(max(t,0 if sh[0]=='A' else a),b-1e-3)) if sh[0] not in 'ABCDL MN' else _cyc(sh[0],t)
def _cyc(n,t): return .5-.5*math.cos(2*math.pi*((t+.2)/1.55 if n in 'ABCD' else (t-29.0)/1.5))

class Spout:
    N1,N2=70,22
    def __init__(s,S,M,wl=.205,bx=None):
        s.S=S; s.wl=wl; F=[(i*s.N2+j,i*s.N2+(j+1)%s.N2,(i+1)*s.N2+(j+1)%s.N2,(i+1)*s.N2+j) for i in range(s.N1-1) for j in range(s.N2)]
        s.o=mesh_obj('stream',[(0,0,0)]*(s.N1*s.N2),F,[M['clear']],None,180); s.p=S['mouth']-S['mdir']*.012; s.v=S['mdir']*1.05; z=s.p.z-wl
        s.T=(s.v.z+math.sqrt(s.v.z**2+2*9.81*z))/9.81; s.hit=Vector((s.p.x+s.v.x*s.T,0,wl))
        n=64;r=[.0]+list(np.linspace(.004,.143,34)); s.r=r; s.n=n; V=[(0,0,0)]+[(q*math.cos(6.2832*j/n),q*math.sin(6.2832*j/n),0) for q in r[1:] for j in range(n)]; s.bv=np.array(V)
        F=[(0,1+j,1+(j+1)%n) for j in range(n)]+[(1+i*n+j,1+i*n+(j+1)%n,1+(i+1)*n+(j+1)%n,1+(i+1)*n+j)[::1] for i in range(len(r)-2) for j in range(n)]
        k=N('bwater'); o=k.obj(); t=k.val('t'); d=k.n('VectorMath',operation='LENGTH',i={0:o}).outputs['Value']; w=k.noise(k.n('VectorMath',operation='ADD',i={0:o,1:k.comb(0,0,k.math('MULTIPLY',t,.35))}).outputs[0],38,4,.6); fo=k.maprange(k.math('SUBTRACT',w,k.math('MULTIPLY',d,2.6)),.28,.46)
        c=k.mix(fo,(.05,.16,.17),(.80,.90,.90)); MATV['bw']=k.vals; m=k.done(k.P(color=c,rough=k.math('ADD',.03,k.math('MULTIPLY',fo,.5)),spec=.7,normal=k.bump(w,.25,.01)))
        s.bs=mesh_obj('bsurf',V,F,[m],None,180); s.bs.location=(s.bx(S),0,wl)
        R=random.Random(4); me=lathe('drm',[(math.sin(a),-math.cos(a)) for a in np.linspace(0,math.pi,9)],M['clear'],seg=12,smooth=180); D.objects.remove(me); dm=me=D.meshes['drm']
        s.dr=[(link(D.objects.new('drop',dm)),R.uniform(0,6.28),R.uniform(.12,.55),R.uniform(.7,1.65),R.uniform(.35,.7),R.random(),R.uniform(.0014,.0048)) for _ in range(110)]
        s.fd=[(link(D.objects.new('fd',dm)),R.uniform(0,6.28),R.random(),R.uniform(.0012,.0036),R.uniform(.01,.05)) for _ in range(40)]
    @staticmethod
    def bx(S): return S['mouth'].x+.115
    def set(s,t,q):
        V=np.zeros((s.N1*s.N2,3)); 
        for i in range(s.N1):
            tau=s.T*i/(s.N1-1)*1.02; te=t-tau; qq=q(te); c=s.p+s.v*tau; c.z-=4.905*tau*tau; sp=math.sqrt(s.v.x**2+(s.v.z-9.81*tau)**2); r=.040*math.sqrt(max(qq,.012))*math.sqrt(1.05/sp)**.9
            T=Vector((s.v.x,0,s.v.z-9.81*tau)).normalized(); A=Vector((0,1,0)); B=T.cross(A)
            for j in range(s.N2):
                a=6.2832*j/s.N2; w=1+(.10+.42*tau/s.T)*noise.noise(Vector((math.cos(a)*1.3,math.sin(a)*1.3,te*17)))+.13*tau/s.T*noise.noise(Vector((math.cos(a)*3,math.sin(a)*3,te*46))); V[i*s.N2+j]=c+A*(math.cos(a)*r*w)+B*(math.sin(a)*r*w)
        s.o.data.vertices.foreach_set('co',V.astype(np.float32).ravel()); s.o.data.update(); Q=q(t-s.T); h=s.hit-s.bs.location
        d=np.hypot(s.bv[:,0]-h.x,s.bv[:,1]); a=np.arctan2(s.bv[:,1],s.bv[:,0]-h.x); z=.0065*Q**.5*np.sin(d*170-t*31)*np.exp(-d*13)+.0022*np.sin(d*90-t*17+2*a)*np.exp(-d*4)-.012*Q*np.exp(-(d/.02)**2)+.009*Q*np.exp(-((d-.034)/.012)**2)
        W=s.bv.copy(); W[:,2]=z; s.bs.data.vertices.foreach_set('co',W.astype(np.float32).ravel()); s.bs.data.update()
        for o,an,vh,vz,T,ph,sz in s.dr:
            u=((t/T+ph)%1)*T; k=q(t-u-s.T); g=1 if k>.25 else 0; vv=vz*(.55+.6*k); z=vv*u-4.905*u*u; x=h.x+vh*k*math.cos(an)*u; y=vh*k*math.sin(an)*u; o.location=(s.bs.location.x+x,y,s.wl+z); o.scale=(sz*g+1e-5,)*3 if z>-.003 or math.hypot(x,y)>.17 else (1e-5,)*3
        for o,an,ph,sz,off in s.fd:
            tau=((t/s.T+ph)%1)*s.T; k=q(t-tau); c=s.p+s.v*tau; c.z-=4.905*tau*tau; r=(.02+off*tau/s.T); o.location=c+Vector((math.cos(an)*r*.6,math.sin(an)*r,0)); o.scale=(sz*(1 if k>.12 else .3),)*3

class Inflow:
    def __init__(s,M,n=190):
        R=random.Random(9); me=lathe('inm',[(math.sin(a),-math.cos(a)) for a in np.linspace(0,math.pi,9)],M['bubble'],seg=12,smooth=180); m=me.data; D.objects.remove(me)
        s.p=[(link(D.objects.new('in',m)),R.choice((-1,1)),R.random(),R.uniform(-1,1),R.uniform(.0012,.0046),R.uniform(.7,1.2),R.random()) for _ in range(n)]
        z=ZC; s.key=lambda j,o:[(.95,z-.30+.32*j),(.45,z-.29+.24*j),(.135,z-.28+.13*j),(.052-.03*o,z-.20+.06*j),(.050-.025*o,z-.01),(.080,z+.034),(.112,z+.075),(.118-.05*o,z+.20),(.110-.08*o,z+.42),(.10-.07*o,z+.66)]
    def set(s,rise,t,opn):
        for o,sd,ph,j,sz,k,of in s.p:
            K=s.key(j,of); u=(ph+rise*7.5*k)%1*(len(K)-1.001); i=int(u); f=u-i; p=[K[max(0,min(len(K)-1,i+d))] for d in(-1,0,1,2)]
            c=[.5*(2*p[1][a]+(p[2][a]-p[0][a])*f+(2*p[0][a]-5*p[1][a]+4*p[2][a]-p[3][a])*f*f+(3*p[1][a]-p[0][a]-3*p[2][a]+p[3][a])*f**3) for a in(0,1)]
            e=min(1,u/.6,(len(K)-1.001-u)/.6); x=max(c[0],.018); o.location=(sd*x+.004*math.sin(t*4+ph*40),-.004 if x<.16 else .0-.05*of,c[1]+.004*math.cos(t*3+ph*70)); o.scale=(sz*max(e,.02),)*3

def cam_at(c,sh,end,t):
    u=min(1,max(0,(t-sh[1])/(end-sh[1]))); a,b=sh[3],sh[4]; e=u if sh[0] not in 'CF' else u*u*(3-2*u); L=lambda p,q:tuple(x+(y-x)*e for x,y in zip(p,q)); loc=L(a[0],b[0]); look=L(a[1],b[1])
    h=.0045 if sh[0]!='N' else .008; sway=lambda k:h*noise.noise(Vector((t*.7,k,0))); loc=(loc[0]+sway(1),loc[1],loc[2]+sway(2)); aim(c,loc,look,a[2]+(b[2]-a[2])*e,a[3],{'A':2.45}.get(sh[0]))
class Stage:
    def __init__(s,name):
        s.name=name; reset(); M=s.M=mats(); M['wood']=m_wood('gw',(.42,.22,.09),(.2,.09,.03),axis=2,scale=2); R=random.Random(5); random.seed(3); cut=name in('cut','head'); s.cut=cut
        s.W=world(M,cut,R); s.lo=sky('late' if name=='late' else 'day'); sun_dir(s.lo,(-.55,-.80,.95) if name!='late' else (.80,-.75,.34))
        plinth(M,cut,R); s.S=pump_head(M,cutaway=name=='head'); s.H=None
        bucket(M,(Spout.bx(s.S),0,.006))
        if cut: earth(R); s.S.update(cylinder(M)); s.B=Bubbles(150,ZC+.05,ZC+.80,.137,M['bubble']); s.Br=Bubbles(150,ZC+.95,-.05,.066,M['bubble'],5,(.001,.0042)); s.In=Inflow(M)
        if name!='head': s.H=human.make()
        s.Sp=Spout(s.S,M)
        if cut:
            for z,e in((-4.6,11),(-1.8,10)):
                L=D.lights.new('fill','AREA'); L.energy=e; L.size=2.2; L.color=(.86,.95,1); o=link(D.objects.new('fill',L)); o.location=(-2.2,-3.0,z+1.2); o.rotation_euler=(Vector((0,0,z))-o.location).to_track_quat('-Z','Y').to_euler()
        if name=='head': s.wh=wbody('wh',.0825,0,1,M['water']); s.Bh=Bubbles(60,.04,.76,.078,M['bubble'],8,(.001,.004))
        s.c=cam()
    def frame(s,f,only_cam=False):
        t=f/FPS; sh,end=shot_at(t); rise,op,q=hist(t); sv=lift(t); sc=C.scene; fast=sh[0] in 'CF'
        s.c.animation_data_clear(); sc.render.use_motion_blur=fast; sc.render.motion_blur_shutter=.5
        if fast:     # the two quick dives get real motion blur from the camera's own speed
            for k,d in((0,-1),(2,1)): cam_at(s.c,sh,end,t+d/FPS); s.c.keyframe_insert('location',frame=k); s.c.keyframe_insert('rotation_euler',frame=k)
            sc.frame_set(1)
        else: cam_at(s.c,sh,end,t)
        pv=1-op; foot=op
        if sh[0]=='I': foot=ss(18.95,19.6,t)*(1-ss(22.75,23.1,t)); pv=0
        if sh[0]=='K': pv=ss(24.95,25.6,t); foot=0
        if sh[0]=='H': pv=0; foot=ss(15.2,15.6,t)
        if sh[0]=='E': pass
        if sh[0]=='D': foot=op
        s.info=dict(t=t,sh=sh[0],s=sv,pz=PZ0+sv*TRAVEL,foot=foot,pv=pv); set_mech(s.S,sv,foot,pv)
        if only_cam: return
        if s.H: pump_pose(s.H,grip_world(s.S,sv),sv,look=0,t=t)
        for v in MATV.values():
            if 't' in v: v['t'].default_value=t
        MATV['water']['flow'].default_value=rise; MATV['water_up']['flow'].default_value=rise*2.6; MATV['clear']['flow'].default_value=t*1.6
        qf=lambda x:hist(max(x,sh[1]-.4))[2] if x>=sh[1] else hist_pre(sh,x)
        s.Sp.set(t,qf)
        if s.cut:
            pz=PZ0+sv*TRAVEL; s.B.set(rise,t,pz); s.Br.set(rise*2.6,t); s.In.set(rise if sh[0]!='D' else rise*1.0,t,foot)
            for o,*_ in s.In.p: o.hide_render=sh[0] not in 'DIH'
        if s.name=='head':
            lv=.10+.70*ss(29.25,30.35,t); s.wh.scale=(1,1,lv); s.Bh.set(rise*2,t)
            for o,*_ in s.Bh.o: o.hide_render=o.location.z>lv-.02
        for o,x,y in s.W['sway']:
            o.rotation_euler.x=.05*noise.noise(Vector((x*.4+t*.9,y*.4,0))); o.rotation_euler.y=.05*noise.noise(Vector((x*.4+t*.9,y*.4,7)))
def hist_pre(sh,x):
    if sh[0]=='L': return .02
    return hist(sh[1]+.02)[2]
_h=hist
def hist(t,_m={}):
    # flow is emptied until the column reaches the spout in the cut-open head shot
    r=_h(t); n=shot_at(t)[0][0]
    return (r[0],r[1],r[2]*ss(30.25,30.6,t)+.0) if n=='L' else r
