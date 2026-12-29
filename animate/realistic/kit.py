"""Realistic versions of every part kind the diorama scripts use (animate/diorama/SKILL.md), same sizes and pivots.
A Node is a part's own frame, y up like the script; the meshes inside it are built z up and turned once."""
from nature import *
import people as PP
C0=Matrix.Rotation(-math.pi/2,4,'X')      # z-up mesh -> y-up part
RND=random.Random(7)
class Node:
    def __init__(s,spec=None,parent=None):
        s.spec=spec or {}; s.parent=parent; s.kids=[]; s.meshes=[]; s.x={}; s.pos=Vector((0,0,0)); s.rot=[0,0,0]; s.scale=Vector((1,1,1)); s.vis=True; s.local=None
        s.e=link(D.objects.new('n',None))
        if parent: s.e.parent=parent.e; parent.kids.append(s)
        s.push()
    def m(s):
        if s.local is not None: return s.local
        r=s.rot; return Matrix.Translation(s.pos)@Matrix.Rotation(r[1],4,'Y')@Matrix.Rotation(r[0],4,'X')@Matrix.Rotation(r[2],4,'Z')@Matrix.Diagonal((*s.scale,1))
    def push(s): s.e.matrix_basis=s.m()
    def world(s): m=s.m(); return s.parent.world()@m if s.parent else m
    def add(s,*obs,glow=True):
        for o in obs:
            o.parent=s.e; o.matrix_basis=C0@o.matrix_basis; o.color=(0,0,0,0); s.meshes.append(o)
        return s
    def all(s):
        yield from s.meshes
        for k in s.kids: yield from k.all()
    def walk(s):
        yield s
        for k in s.kids: yield from k.walk()
def sz(p,d):
    q=p.get('size')
    if isinstance(q,(list,tuple)): return [q[i] if i<len(q) and q[i] is not None else d[i] for i in range(len(d))]
    if isinstance(q,(int,float)): return [x*q/d[0] for x in d]
    return list(d)
def P3(q): q=list(q)+[0]*3; return Vector((q[0],-q[2],q[1]))        # script point -> z-up point
def cyl(d,h,m,top=None,z0=None,seg=64,b=None):
    r=d/2; t=r if top is None else top; z0=-h/2 if z0 is None else z0; b=min(b if b is not None else .04*min(d,h),.45*min(r,h)); mt=max(t,0)
    pr=[(0,z0),(r-b,z0),(r,z0+b)]+([(mt,z0+h-b),(mt-b,z0+h),(0,z0+h)] if mt>b*1.2 else [(mt,z0+h),(0,z0+h)]); return lathe('cyl',pr,m,seg=seg,smooth=35)
def ball(d,m,seg=48,sq=1): return lathe('ball',[(math.sin(a)*d/2,-math.cos(a)*d/2*sq) for a in np.linspace(0,math.pi,seg//2+1)],m,seg=seg,smooth=180)
def rbox(w,h,d,m,r=.06,loc=(0,0,0)): return box('box',(max(w,1e-3),max(d,1e-3),max(h,1e-3)),loc,m,min(r,.12*max(w,h,d)),seg=3)
def tor(d,t,m,arc=360,seg=96):
    R=d/2; full=arc>=359.9; n=max(12,int(seg*arc/360)); pts=[(R*math.cos(a),0,R*math.sin(a)) for a in np.linspace(0,math.radians(arc),n+1)]
    if not full: return sweep('tor',pts,t/2,m,20)
    k=20; V=[]; 
    for i in range(n):
        a=6.28318*i/n
        for j in range(k): b=6.28318*j/k; q=R+t/2*math.cos(b); V.append((q*math.cos(a),t/2*math.sin(b),q*math.sin(a)))
    return mesh_obj('tor',V,[(i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j) for i in range(n) for j in range(k)],[m],None,180)
def curve(pts,tension=.5,per=14,closed=False):
    """catmull-rom like three's, evenly spaced points"""
    P=[Vector(p) for p in pts]; n=len(P); out=[]
    if n==2: return [P[0].lerp(P[1],i/12) for i in range(13)]
    seg=n if closed else n-1
    for i in range(seg):
        g=lambda j:P[j%n] if closed else (P[j] if 0<=j<n else (P[0]*2-P[1] if j<0 else P[-1]*2-P[-2]))
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2); t1=(c-a)*tension; t2=(d-b)*tension
        for k in range(per):
            u=k/per; out.append(b*(2*u**3-3*u*u+1)+t1*(u**3-2*u*u+u)+c*(-2*u**3+3*u*u)+t2*(u**3-u*u))
    out.append(P[0].copy() if closed else P[-1].copy()); return even(out,max(24,len(out)))
def even(P,n):
    L=[0]; 
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    q=np.linspace(0,L[-1],n+1); A=np.array([p[:] for p in P]); return [Vector(v) for v in np.stack([np.interp(q,L,A[:,i]) for i in range(3)],1)]
def text_tex(text,w,h,bg,fg,ring=None,shape='pill'):
    from PIL import Image,ImageDraw,ImageFont
    W=1024; H=max(64,int(W*h/w)); im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im); f=FONT
    col=lambda c:tuple(int(x*255) for x in MTs(c))+(0 if str(c).startswith('rgba') and str(c).rstrip(' )').endswith(',0') else 255,)
    if shape=='disc': d.ellipse((8,8,W-8,H-8),fill=col(ring)); d.ellipse((88,88,W-88,H-88),fill=col(bg))
    else: d.rounded_rectangle((0,0,W-1,H-1),56 if min(W,H)>140 else 20,fill=col(bg))
    s=int(H*(.5 if shape!='disc' else .5)); 
    while s>12 and ImageFont.truetype(f,s).getlength(text)>W*(.86 if shape!='disc' else .6): s-=4
    d.text((W/2,H/2),text,font=ImageFont.truetype(f,s),fill=col(fg),anchor='mm'); return img(im)
def img(im):
    a=np.asarray(im.transpose(1),dtype=np.float32)/255; i=D.images.new('t',im.width,im.height,alpha=True); i.pixels.foreach_set(a.ravel()); i.pack(); return i
MTs=srgb; FONT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../fonts/Nunito-Black.ttf') if '__file__' in globals() else ''
def card(w,h,im,es=.55,rough=.45):
    """flat sign facing -y with a picture on it"""
    o=mesh_obj('card',[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],[],None,0); l=o.data.uv_layers.new(name='uv'); l.data.foreach_set('uv',[0,0,1,0,1,1,0,1])
    k=N('card'); t=k.n('TexImage',image=im); o.data.materials.append(k.done(k.shade(t.outputs['Alpha'],k.n('BsdfTransparent').outputs[0],k.P(color=t.outputs[0],rough=rough,emit=t.outputs[0],es=es,coat=.3)))); return o

# ---------------------------------------------------------------- parts. f(node, spec) adds meshes to the node
K={}
def kind(f): K[f.__name__.rstrip('_')]=f; return f
@kind
def box_(n,p):
    w,h,d=sz(p,[1,1,1]); n.add(rbox(w,h,d,mat(p,'#d8d2c4','box',(w,d,h)),p.get('radius',.06) or .01,(0,0,h/2 if p.get('anchor')=='bottom' else 0)))
@kind
def cylinder(n,p):
    d,h=sz(p,[1,1]); s=p.get('sides'); n.add(cyl(d,h,mat(p,'#bdbdbd','cylinder',(d,d,h)),p.get('top'),0 if p.get('anchor')=='bottom' else None,seg=s if s and s<13 else 72))
@kind
def sphere(n,p): d=sz(p,[1])[0]; n.add(ball(d,mat(p,'#dddddd','sphere',(d,d,d)),64 if d>.3 else 32))
@kind
def cone(n,p):
    d,h=sz(p,[1,1]); m=mat(p,'#dddddd','cone',(d,d,h)); z=0 if p.get('anchor')=='bottom' else -h/2; b=min(d,h)*.03; n.add(lathe('cone',[(0,z),(d/2-b,z),(d/2,z+b),(b*.6,z+h-b*.3),(0,z+h)],m,seg=p.get('sides') or 64,smooth=40))
@kind
def torus(n,p): d,t=sz(p,[1,.15]); n.add(tor(d,t,mat(p,'#888888','torus',(d,d,t)),p.get('arc',360)))
@kind
def panel(n,p):
    w,h=sz(p,[2,1]); bg=p.get('bg') or '#26262a'; o=card(w,h,text_tex(str(p.get('text') or ''),w,h,bg,p.get('fg') or '#ffffff')); n.add(o)
    if not str(bg).startswith('rgba'): q=rbox(w*.985,h*.97,.05*min(w,h),mat({'color':'#3a3a40'},kind='box',size=(w,.1,h)),.03,(0,.03*min(w,h),0)); n.add(q)
@kind
def road(n,p):
    l,w=sz(p,[30,3]); k=N('road'); s=k.sep(k.obj()); o=k.obj(); f=k.noise(o,26,6,.7); g=k.noise(o,140,3); b=k.noise(o,.8,5)
    c=k.mix(k.maprange(b,.35,.65),(.040,.041,.044),(.085,.084,.082)); c=k.mix(k.math('MULTIPLY',k.maprange(g,.5,.7),.5),c,(.17,.165,.16))
    on=k.math('MULTIPLY',k.math('LESS_THAN',k.math('ABSOLUTE',s[0]),.03*w),k.math('LESS_THAN',k.math('FRACT',k.math('DIVIDE',s[1],w*.9)),.5)); ed=k.math('GREATER_THAN',k.math('ABSOLUTE',s[0]),.465*w); ed=k.math('MULTIPLY',ed,k.math('LESS_THAN',k.math('ABSOLUTE',s[0]),.485*w))
    ln=k.math('MULTIPLY',k.math('MAXIMUM',on,ed),k.maprange(f,.30,.5)); c=k.mix(ln,c,(.72,.71,.67)); m=k.done(finish(k,c,rough=.82,normal=k.bump(k.math('ADD',f,k.math('MULTIPLY',g,.7)),.5,.02)))
    n.add(box('road',(w,l,.06),(0,0,.02),m,.02)); n.x['flat']=True
@kind
def river(n,p):
    P=curve([P3([q[0],0,q[1]]) for q in p.get('path') or [[-20,0],[20,0]]],.35,20); w=p.get('width',3); V=[];F=[]; k=11; T=[(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized() for i in range(len(P))]
    for c,t in zip(P,T):
        sd=Vector((-t.y,t.x,0))
        for j in range(k): u=j/(k-1)-.5; q=c+sd*u*w*(1+.10*nz((c.x,c.y,u),.5,3)); V.append((q.x,q.y,.05))
    F=[(i*k+j,i*k+j+1,(i+1)*k+j+1,(i+1)*k+j) for i in range(len(P)-1) for j in range(k-1)]
    n.add(mesh_obj('river',V,F,[mat({'color':p.get('color') or '#3e8fd6'},role='sea',size=(w,w,.1))],None,180)); n.x['flat']=True
    st=mat({'color':'#8d867a'},role='mineral',size=(.6,.6,.6)); M=[rock_mesh('rk%d'%i,st,i+3,2) for i in range(5)]
    for i in range(0,len(P)):
        sd=Vector((-T[i].y,T[i].x,0))
        for s in(-1,1):
            for _ in range(2): q=P[i]+sd*s*w*RND.uniform(.48,.57)+T[i]*RND.uniform(-.4,.4); n.add(inst(RND.choice(M),(q.x,q.y,.02),(RND.random()*6,RND.random()*6,0),RND.uniform(.06,.24)))
def spin_node(n): return Node(None,n)
def adopt(n,e,sc):
    """a finished group from nature.py (own empty with children) under a node"""
    a=Node(None,n); a.scale=Vector((sc,sc,sc)); a.push()
    for o in list(e.children): b=o.matrix_basis.copy(); o.parent=None; o.matrix_basis=b; a.add(o)
    D.objects.remove(e); return a
@kind
def house_(n,p):
    w,h,d=sz(p,[3,2.4,3]); g=lambda k,x:rgb(p.get(k) if p.get(k) not in NAMED else NAMED[p[k]],x)
    adopt(n,house(RND,7,min(9,max(4,7*d/w)),min(5,max(2.6,7*h/w*.6)),mixc(g('wall','#f4efe4'),(.6,.52,.42),.25),mul(g('roof','#c9562e'),.8),g('shutter','#2f5fb5'),g('door','#5b3a22'),bool(p.get('light'))),w/7)
@kind
def mill(n,p):
    w,h,d=sz(p,[5,4,4]); m=mat({'color':p.get('wall') or '#a8583f'},role='brick',size=(1,1,1)); wd=mat({'material':'darkwood'},kind='box',size=(.2,d,.2)); f=mat({'material':'concrete'},kind='box',size=(w,d,.3))
    n.add(rbox(w,h,.4,m,.03,(0,d/2-.2,h/2)),rbox(w,.3,d,f,.04,(0,0,.15)),*[rbox(.4,h,d,m,.03,(s*(w/2-.2),0,h/2)) for s in(-1,1)],*[rbox(.22,.22,d+.3,wd,.02,(-w/2+(i+.5)*w/5,0,h+.05)) for i in range(5)])
_tr={}
def leafcol(c,d): c=rgb(c,d); return mul(c,.55),mixc(mul(c,1.0),(.30,.34,.06),.25)
def tree_pair(col,v):
    key=(col,v)
    if key not in _tr: a,b=leafcol(col,'#4f9a3a'); _tr[key]=broadleaf((3,8,14)[v],m_plain('bark',(.13,.085,.055),.95,0,.9,30,.5),m_leaf('lf',a,b),6,22000,.13)
    return _tr[key]
@kind
def tree(n,p):
    s=p.get('size') or 1; s=s if isinstance(s,(int,float)) else s[0]; pr=tree_pair(p.get('color') or '#4f9a3a',RND.randrange(2)); hh=max(v.co.z for v in pr[1].vertices); k=2.75*s/hh; r=RND.random()*6.28
    n.add(*[inst(me,(0,0,0),(0,0,r),k) for me in pr])
_b={}
@kind
def bush(n,p):
    s=p.get('size') or 1; s=s if isinstance(s,(int,float)) else s[0]; c=p.get('color') or '#5aa53f'
    if c not in _b: a,b=leafcol(c,'#5aa53f'); _b[c]=broadleaf(21,m_plain('bark',(.13,.085,.055),.95),m_leaf('lf',a,b),1.7,9000,.075)
    r=RND.random()*6.28; n.add(*[inst(me,(0,0,-.12*s),(0,0,r),.62*s) for me in _b[c]])
@kind
def forest(n,p):
    w,d=sz(p,[10,4])
    for i in range(min(40,p.get('count') or 8)): a=Node(None,n); a.pos=Vector((RND.uniform(-w/2,w/2),0,RND.uniform(-d/2,d/2))); a.push(); K['tree'](a,{'size':RND.uniform(.8,1.35)})
@kind
def skyline(n,p):
    c=mixc(rgb(p.get('color') or '#c9d3de'),(.45,.5,.56),.4); cnt=p.get('count') or 14; w=p.get('width') or 40; H=p.get('height') or 6; ms=[]
    for v in range(4):
        k=N('tower'); o=k.obj(); s=k.sep(o); nm=k.sep(k.geo('Normal')); u=k.math('ADD',s[0],s[1]); fx=k.math('FRACT',k.math('MULTIPLY',u,(2.2,1.6,3.0,.4)[v])); fz=k.math('FRACT',k.math('MULTIPLY',s[2],(2.4,2.0,2.8,2.2)[v]))
        win=k.math('MULTIPLY',k.math('GREATER_THAN',fx,.22),k.math('GREATER_THAN',fz,.30)); win=k.math('MULTIPLY',win,k.math('LESS_THAN',k.math('ABSOLUTE',nm[2]),.5)); cell=k.comb(k.math('FLOOR',k.math('MULTIPLY',u,(2.2,1.6,3.0,.4)[v])),k.math('FLOOR',k.math('MULTIPLY',s[2],(2.4,2.0,2.8,2.2)[v])),v)
        wn=k.n('TexWhiteNoise',i={0:cell}).outputs[0]; wall=mul(c,(1,.7,.85,.55)[v]); col=k.mix(win,k.mix(k.noise(o,3,6),mul(wall,.7),wall),(.05,.075,.10)); lit=k.math('MULTIPLY',win,k.math('GREATER_THAN',wn,.72 if NIGHT[0] else 2))
        ms.append(k.done(finish(k,col,rough=k.math('SUBTRACT',.8,k.math('MULTIPLY',win,.72)),emit=(1,.72,.36),es=k.math('MULTIPLY',lit,3.))))
    for i in range(cnt):
        bw=RND.uniform(1.5,4); bh=H*RND.uniform(.4,1.1); bd=bw*RND.uniform(.7,1.2); x=-w/2+(i+RND.random()*.6)*w/cnt; y=-RND.uniform(0,3); m=ms[i%4]; n.add(rbox(bw,bh,bd,m,.04,(x,y,bh/2)))
        if RND.random()<.55: n.add(rbox(bw*.66,bh*.16,bd*.66,m,.03,(x,y,bh*1.08)))
        n.add(rbox(bw*.25,.3,bd*.3,ms[1],.02,(x+bw*.2,y,bh+.15)),rbox(.05,bh*.2,.05,ms[1],.01,(x-bw*.15,y,bh*1.08)))
NIGHT=[False]
@kind
def cloud(n,p):
    s=p.get('size') or 1; s=s if isinstance(s,(int,float)) else s[0]; R=random.Random(RND.random()); bm=bmesh.new()
    for x,y,r in((0,0,1),(1.1,-.2,.75),(-1.1,-.25,.7),(.4,.45,.7),(1.8,-.35,.45),(-1.75,-.38,.42),(-.5,.35,.6)):
        for _ in range(7 if r>.5 else 4):
            d=Vector((R.gauss(0,1),R.gauss(0,1),abs(R.gauss(0,1))*.8-.2)).normalized()*r*.55; bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r*R.uniform(.42,.66),matrix=Matrix.Translation((x+d.x,d.y,y+d.z*.8)))
    me=D.meshes.new('cl'); bm.to_mesh(me); bm.free(); o=link(D.objects.new('cloud',me)); md=o.modifiers.new('r','REMESH'); md.mode='VOXEL'; md.voxel_size=.055
    dg=C.evaluated_depsgraph_get(); m2=D.meshes.new_from_object(o.evaluated_get(dg)); D.objects.remove(o); co=np.zeros(len(m2.vertices)*3,np.float32); no=np.zeros_like(co); m2.vertices.foreach_get('co',co); m2.vertices.foreach_get('normal',no); co=co.reshape(-1,3); no=no.reshape(-1,3); sd=R.random()*50
    co+=no*np.array([.15*noise.fractal(Vector(v)*2.1+Vector((sd,0,0)),1,2,3)+.02 for v in co],np.float32)[:,None]; m2.vertices.foreach_set('co',(co*s).ravel()); m2.polygons.foreach_set('use_smooth',np.ones(len(m2.polygons),bool)); m2.update()
    k=N('cloud'); f=k.n('LayerWeight',i={0:.45}).outputs['Facing']; dn=.18 if NIGHT[0] else 1; body=k.shade(.45,k.n('BsdfDiffuse',i={0:(.95,.95,.96)}).outputs[0],k.n('BsdfTranslucent',i={0:(.95,.95,.97)}).outputs[0]); body=k.n('AddShader',i={0:body,1:k.n('Emission',i={0:(.80,.88,1),1:.30*dn}).outputs[0]}).outputs[0]
    ed=k.math('ADD',f,k.math('MULTIPLY',k.math('SUBTRACT',k.noise(k.obj(),3.2/s,6,.7),.5),.9)); m2.materials.clear(); m2.materials.append(k.done(k.shade(k.maprange(ed,.34,.86),body,k.n('BsdfTransparent').outputs[0]))); o=link(D.objects.new('cloud',m2)); n.add(o); o.visible_shadow=False
def beam(a,b,r,m,seg=8): return sweep('bm',[a,b],r,m,seg)
def join(obs,name='j'):
    obs=[o for o in obs if o]; V=[];F=[];MI=[];ms=[]
    for o in obs:
        M=o.matrix_basis; b=len(V); V+=[(M@v.co)[:] for v in o.data.vertices]; idx=[]
        for m in o.data.materials:
            if m not in ms: ms.append(m)
            idx.append(ms.index(m))
        for f in o.data.polygons: F.append(tuple(b+i for i in f.vertices)); MI.append(idx[f.material_index] if idx else 0)
        me=o.data; D.objects.remove(o); 
        if me.users==0: D.meshes.remove(me)
    return mesh_obj(name,V,F,ms,MI,40)
@kind
def pylon(n,p):
    h=p.get('height') or 9; m=mat({'material':'galvanized'} if not p.get('color') else {'color':p['color']},kind='cylinder',size=(1,1,1),role='metal'); b,t=h*.16,h*.035; C4=[(1,1),(1,-1),(-1,-1),(-1,1)]; at=lambda k,c:Vector((c[0]*(b+(t-b)*k),c[1]*(b+(t-b)*k),h*k)); O=[beam(at(0,c),at(1,c),.0065*h,m) for c in C4]
    for k in range(9):
        a,e=k/9,(k+1)/9
        for i,c in enumerate(C4): d=C4[(i+1)%4]; O+=[beam(at(a,c),at(e,d),.0035*h,m,6),beam(at(a,d),at(e,c),.0035*h,m,6),beam(at(e,c),at(e,d),.0035*h,m,6)]
    ins=mat({'color':'#5a3a2a'},kind='sphere',size=(.2,.2,.2),role='gloss')
    for y in(.72,.9):
        L=h*.21*(.7 if y==.9 else 1)
        for s in(-1,1):
            for z in(-1,1): O+=[beam((0,z*t*1.4,h*y),(s*L,0,h*y),.004*h,m,6)]
            O+=[beam((0,0,h*(y+.045)),(s*L,0,h*y),.004*h,m,6)]+[(lambda q:(setattr(q,'location',(s*L,0,h*y-.05-j*.05)),q)[1])(cyl(.10,.035,ins,seg=16)) for j in range(4)]
    n.add(join(O,'pylon')); n.x['tips']=[[-h*.21,h*.72-.25,0],[h*.21,h*.72-.25,0],[-h*.147,h*.9-.25,0],[h*.147,h*.9-.25,0]]
@kind
def pole(n,p):
    h=p.get('height') or 5; m=mat({'color':p.get('color')} if p.get('color') else {'material':'wood'},kind='cylinder',size=(.2,.2,h)); d=mat({'material':'darkwood'},kind='box',size=(1.2,.1,.1)); n.add(cyl(.28,h,m,.1,0),rbox(1.2,.1,.1,d,.015,(0,0,h-.3))); ins=mat({'color':'#e8ecef'},kind='sphere',role='gloss')
    for x in(-.5,0,.5): q=cyl(.07,.12,ins,.02,0,24); q.location=(x,0,h-.25); n.add(q)
@kind
def waterwheel(n,p):
    d=p.get('size') or 4; w=d*.32; m=mat({'color':p.get('color') or '#8a5530'},role='wood',size=(d*.2,.1,.1)); ir=mat({'material':'iron'},kind='cylinder',size=(d*.2,)*3); O=[]
    for s in(-1,1):
        y=s*w/2
        for i in range(16): a=(i+.5)*math.pi/8; q=box('fel',(d*.205,d*.045,d*.10),(math.cos(a)*d*.475,y,math.sin(a)*d*.475),m,.012*d/4,(0,-a+math.pi/2,0)); n.add(q); O.append(cyl(d*.02,d*.06,ir,seg=12)); O[-1].rotation_euler=(math.pi/2,0,0); O[-1].location=(math.cos(a+.19)*d*.475,y,math.sin(a+.19)*d*.475)
        for i in range(8): a=i*math.pi/4; n.add(box('sp',(d*.44,d*.035,d*.05),(math.cos(a)*d*.25,y,math.sin(a)*d*.25),m,.01*d/4,(0,-a,0)))
        q=cyl(d*.24,d*.03,ir); q.rotation_euler=(math.pi/2,0,0); q.location=(0,y,0); O.append(q)
    for i in range(16): a=i*math.pi/8; n.add(box('pad',(d*.16,w,d*.018),(math.cos(a)*d*.45,0,math.sin(a)*d*.45),m,.006*d/4,(0,-a,0)))
    q=cyl(d*.10,w*1.7,ir); q.rotation_euler=(math.pi/2,0,0); O.append(q); O=[_bk(o) for o in O]; n.add(join(O))
def _bk(o): o.matrix_basis=Matrix.LocRotScale(o.location,o.rotation_euler,o.scale); return o
@kind
def gear(n,p):
    r=sz(p,[1])[0]/2; t=p.get('teeth') or 14; th=p.get('thick') or r*.3; m=mat(p,'steel','gear',(2*r,2*r,th)); pts=[]
    for i in range(t):
        for f,rr in((0,.84),(.17,.86),(.27,.985),(.33,1.),(.52,1.),(.58,.985),(.68,.86),(.85,.84)): a=(i+f)/t*6.28318; pts.append((r*rr*math.cos(a),r*rr*math.sin(a)))
    k=len(pts); V=[];F=[]; b=min(.02*r,th*.2); rim=.72; hub=.30; bore=.17; web=.45
    def loop(rad,z,like=False): i=len(V); V.extend([((q[0]*rad[1],-z,q[1]*rad[1]) if like else (math.cos(6.28318*j/k)*rad*r,-z,math.sin(6.28318*j/k)*rad*r)) for j,q in enumerate(pts)]); return i
    L=[loop((0,1-.02),-th/2,True),loop((0,1.),-th/2+b,True),loop((0,1.),th/2-b,True),loop((0,1-.02),th/2,True)]
    side=lambda s:[loop(rim,s*th/2),loop(rim-.03,s*th/2*web),loop(hub+.03,s*th/2*web),loop(hub,s*th/2*1.12),loop(bore,s*th/2*1.12)]
    f=side(1); g=side(-1); ch=[*L,*f,*g[::-1],L[0]]
    for a,c in zip(ch,ch[1:]): F+=[(a+j,a+(j+1)%k,c+(j+1)%k,c+j) for j in range(k)]
    o=mesh_obj('gear',V,F,[m],None,32); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=.56); n.add(o)
@kind
def coil(n,p):
    r=sz(p,[1])[0]/2; t=p.get('turns') or 8; L=p.get('length') or 1.6; w=p.get('wire') or .06; k=int(t*40); n.add(sweep('coil',[(math.cos(u*t*6.28318)*r,-math.sin(u*t*6.28318)*r,(u-.5)*L) for u in np.linspace(0,1,k)],w,mat(p,'copper','coil',(2*r,2*r,L)),12))
@kind
def magnet(n,p):
    w,h,d=sz(p,[1.2,.5,.5])
    for c,l,s in(('#c8322a','N',-1),('#2f5fc8','S',1)): n.add(rbox(w/2,h,d,mat({'color':c},kind='box',size=(w/2,d,h)),.05,(s*w/4,0,0))); q=card(h*.7,h*.7,text_tex(l,1,1,'rgba(0,0,0,0)','#ffffff'),.2); q.location=(s*w/4,-d/2-.012,0); n.add(_bk(q))
@kind
def shaft(n,p): d,l=sz(p,[.2,3]); q=cyl(d,l,mat(p,'steel','shaft',(d,d,l)),b=.08*d); q.rotation_euler=(0,math.pi/2,0); n.add(_bk(q))
@kind
def blades(n,p):
    r=sz(p,[2])[0]/2; c=p.get('count') or 3; m=mat(p,'#f2f2f2','box',(r*.3,.1,r)); pt=p.get('pitch',.35); hb=mat({'color':p.get('hub') or '#b0b5bb'},kind='gear',size=(r*.3,)*3)
    V=[];F=[];S=18;Q=14
    for i in range(S+1):        # twisted aerofoil, root to tip
        u=i/S; R0=r*(.10+u*1.0); ch=r*.24*(.72+.55*math.sin(math.pi*min(1,u*1.05+.12)))*(1-.55*max(0,(u-.8)/.2)**2); tw=pt*(1.45-.8*u); th=ch*.13*(1.3-.7*u)
        for j in range(Q): a=6.28318*j/Q; x=math.cos(a)*ch/2; y=math.sin(a)*th/2*(1+.5*math.cos(a)); V.append((x*math.cos(tw)-y*math.sin(tw),x*math.sin(tw)+y*math.cos(tw),R0))
    F=[(i*Q+j,i*Q+(j+1)%Q,(i+1)*Q+(j+1)%Q,(i+1)*Q+j) for i in range(S) for j in range(Q)]+[tuple(range(Q))[::-1],tuple(S*Q+j for j in range(Q))]
    b=mesh_obj('bl',V,F,[m],None,50); me=b.data; D.objects.remove(b); n.add(*[inst(me,(0,0,0),(0,i*6.28318/c,0)) for i in range(c)]); h=lathe('hub',[(0,-.12*r),(.13*r,-.12*r),(.145*r,-.08*r),(.14*r,.06*r),(.09*r,.16*r),(0,.19*r)],hb); h.rotation_euler=(math.pi/2,0,0); n.add(_bk(h))
@kind
def bulb(n,p):
    s=sz(p,[.5])[0]; k=N('bulb'); oi=k.n('ObjectInfo'); lw=k.n('LayerWeight',i={0:.3}).outputs['Fresnel']; g=k.shade(k.math('ADD',.06,k.math('MULTIPLY',lw,.7)),k.n('BsdfTransparent',i={0:(.98,.97,.94)}).outputs[0],k.n('BsdfGlossy',i={0:(1,1,1),1:.03}).outputs[0]); g=k.n('AddShader',i={0:g,1:k.n('Emission',i={0:oi.outputs['Color'],1:k.math('MULTIPLY',oi.outputs['Alpha'],.35)}).outputs[0]}).outputs[0]
    a=lathe('glass',[(.12*s,.12*s),(.16*s,.2*s),(.30*s,.34*s),(.45*s,.55*s),(.50*s,.75*s),(.44*s,.95*s),(.28*s,1.08*s),(0,1.13*s),(0,1.12*s),(.27*s,1.07*s),(.43*s,.94*s),(.49*s,.75*s),(.44*s,.55*s),(.29*s,.34*s),(.15*s,.2*s),(.11*s,.12*s)],k.done(g),smooth=60); st=mat({'material':'brass'},kind='cylinder',size=(s*.4,)*3)
    f=N('fil'); oi=f.n('ObjectInfo'); fm=f.done(f.n('Emission',i={0:(1,.62,.22),1:f.math('MULTIPLY',oi.outputs['Alpha'],22)}).outputs[0]); fl=sweep('fil',[(x*s,0,(.62+.05*math.sin(x*90))*s) for x in np.linspace(-.17,.17,40)],.008*s,fm,6); sp=[beam((q*.05*s,0,.1*s),(q*.17*s,0,.62*s),.008*s,st) for q in(-1,1)]
    scr=lathe('cap',[(0,-.18*s),(.08*s,-.17*s)]+[x for i in range(6) for x in((.155*s,(-.14+i*.045)*s),(.135*s,(-.12+i*.045)*s))]+[(.15*s,.14*s),(0,.14*s)],st,smooth=60); n.add(a,scr,fl,*sp); n.x['lamp']=[a,fl]
@kind
def pipe(n,p):
    P=[P3(q) for q in p.get('path') or [[0,0,0],[0,2,0]]]; d=p.get('size') or .4; d=d if isinstance(d,(int,float)) else d[0]; r=d/2; Q=[P[0]]
    for i in range(1,len(P)-1):    # real bends instead of sharp corners
        a,b=P[i-1]-P[i],P[i+1]-P[i]; c=min(1.6*d,a.length*.45,b.length*.45)
        if c<1e-4: continue
        s,e=P[i]+a.normalized()*c,P[i]+b.normalized()*c; Q+=[s.lerp(P[i],t).lerp(P[i].lerp(e,t),t) for t in np.linspace(0,1,9)]
    Q.append(P[-1]); L=sum((b-a).length for a,b in zip(Q,Q[1:])); m=mat(p,'steel','pipe',(d,d,max(d,min(L,6)))); Q=[q for i,q in enumerate(Q) if i==0 or (q-Q[i-1]).length>1e-5]
    if len(Q)<2: Q.append(Q[0]+Vector((0,0,.01)))
    n.add(sweep('pipe',Q,r,m,28 if r>.05 else 12,inner=.14*r if r>.08 else None))
    if r>.1 and m.get('style') in('metal','enamel') and p.get('collars') is not False:      # couplings at the ends
        for q,t in((P[0],P[1]-P[0]),(P[-1],P[-2]-P[-1])):
            if t.length<d*2.5: continue
            u=t.normalized(); n.add(sweep('cp',[q+u*.02*d,q+u*.06*d,q+u*.42*d,q+u*.46*d],[r*1.10,r*1.2,r*1.2,r*1.10],m,28,inner=.25*r))
def sagged(a,b,sag,k=24):
    out=[]
    for i in range(k+1): u=i/k; q=a.lerp(b,u); q.z-=math.sin(u*math.pi)*sag; out.append(q)
    return out
@kind
def wire(n,p):
    P=[P3(q) for q in p.get('path') or [[0,5,0],[10,5,0]]]; s=p.get('sag',.6); A=[]
    for a,b in zip(P,P[1:]): A+=sagged(a,b,s)[1 if A else 0:]
    w=p.get('width') or .04; n.add(sweep('wire',A,w,mat(p,'#2b2b2e','pipe',(1,1,1),role=None if p.get('material') else 'gloss'),10))
_figs=[]
@kind
def figure(n,p):
    s=p.get('size') or 1; s=s if isinstance(s,(int,float)) else s[0]; key=json.dumps([p.get(k) for k in('shirt','pants','skin','hair','gender')]); sit=p.get('pose')=='sit'; arms=p.get('arms') or 'down'; hold=p.get('hold'); a=Node(None,n); old=[q for q in _figs if q[0]==(key,arms,sit)]
    if (len(_figs)>=7 or len(old)>1) and not hold:      # crowds share a few people
        src=(old or [q for q in _figs if q[0][1:]==(arms,sit)] or [None])[0]
        if src: a.scale=Vector((1,1,1))*s*src[1].k0; a.pos=Vector((0,-(src[1].hipz if sit else src[1].floor)*a.scale.x,0)); a.push(); a.add(*[link(D.objects.new('fg',o.data)) for o,_,_ in src[1].parts]); return
    h=PP.person(p,len(_figs)); h.k0=1.93/(h.top-h.floor); k=s*h.k0; h.hipz=h.head['upperleg01.L'][2]-.09; h.pose(arms,sit,0,phase=len(_figs)*1.7); a.scale=Vector((k,k,k)); a.pos=Vector((0,-(h.hipz if sit else h.floor)*k,0)); a.push(); a.add(*[o for o,_,_ in h.parts]); _figs.append(((key,arms,sit),h)); n.x['person']=(h,a,arms,sit,hold,p.get('holdOffset') or [0,0,0],p.get('grip') or .18,len(_figs))
def carbody(c,m,gl,dk):
    """a small hatchback, 2 long, nose along +x"""
    xs=np.linspace(-1,1,33); O=[]; hood=lambda x:np.interp(x,[-1,-.97,-.86,-.60,-.18,.30,.62,.92,.985,1],[.52,.70,.84,1.20,1.27,1.21,.86,.76,.66,.50]); wd=lambda x:np.interp(x,[-1,-.9,-.5,.5,.9,1],[.40,.49,.545,.545,.48,.36]); V=[];F=[];MI=[]; Q=[]
    for x in xs:
        t=hood(x); w=wd(x); wt=min(t,.80); cab=t>.88; tw=np.interp(t,[.88,1.27],[w*.93,w*.74]) if cab else w*.90; pts=[(w*.80,.20),(w*.97,.26),(w,.45),(w*1.0,.62),(w*.965,wt*.985 if not cab else .80)]+([(np.interp(.5,[0,1],[w*.95,tw]),(.80+t-.05)/2),(tw,t-.05),(tw*.86,t-.008),(tw*.4,t+.006)] if cab else [(w*.945,wt-.008),(w*.91,t),(w*.7,t+.012),(w*.35,t+.018)]); Q.append((cab,pts)); V+=[(x,-a,b) for a,b in pts]+[(x,a,b) for a,b in pts[::-1]]
    k=18
    for i in range(32):
        for j in range(k-1):
            F.append((i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1)); xm=(xs[i]+xs[i+1])/2; side=j in(4,5) or j in(11,12); cb=Q[i][0] and Q[i+1][0]; pil=min(abs(xm+.13),abs(xm+.55),abs(xm-.40))<.035; top=6<=j<=10
            slope=top and cb and (xm>.30 or xm<-.60); MI.append(1 if (side and cb and not pil and -.62<xm<.50) or (slope and (.32<xm<.56 or -.82<xm<-.60)) else 0)
        F.append((i*k,i*k+k-1,(i+1)*k+k-1,(i+1)*k)); MI.append(2)
    F+=[tuple(range(k)),tuple(32*k+j for j in range(k))[::-1]]; MI+=[0,0]; o=mesh_obj('car',V,F,[m,gl,dk],MI,48); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=.8); return o
@kind
def car(n,p):
    m=mat({'color':p.get('color') or '#d8453b'},role='enamel',size=(3,1,1)); gl=mat({'color':'#0b1014'},role='gloss',size=(1,1,1)); dk=mat({'color':'#17171a'},role='satin',size=(1,1,1)); st=mat({'material':'steel'},kind='cylinder',size=(.4,)*3); n.add(carbody(None,m,gl,dk)); rb=mat({'material':'rubber'},size=(.5,)*3)
    for x in(-.6,.6):
        for s in(-1,1):
            t=lathe('tyre',[(.15,-.085),(.235,-.09),(.255,-.06),(.258,0),(.255,.06),(.235,.09),(.15,.085)],rb,seg=48); w=lathe('rim',[(0,.055),(.05,.06),(.06,.035),(.13,.045),(.155,.08),(.16,.0),(0,0)],st,seg=40); a=lathe('arch',ring(.262,.30,-.02,.045,.01),dk,(0,180),seg=48)
            for q in(t,w): q.location=(x,s*.475,.262); q.rotation_euler=(-s*math.pi/2,0,0); n.add(_bk(q))
            a.location=(x,s*.515,.262); a.rotation_euler=(math.pi/2,0,0); n.add(_bk(a))
    hl=N('hl'); hl=hl.done(hl.P(color=(.9,.92,.95),rough=.08,emit=(1,.95,.85),es=1.2 if not NIGHT[0] else 14,coat=1)); tl=N('tl'); tl=tl.done(tl.P(color=(.5,.01,.01),rough=.15,emit=(1,.02,.01),es=.6 if not NIGHT[0] else 5))
    for s in(-1,1): a=ball(.2,hl,24); a.scale=(.5,.9,.55); a.location=(.93,s*.34,.64); b=ball(.2,tl,24); b.scale=(.35,.7,.75); b.location=(-.95,s*.37,.68); n.add(_bk(a),_bk(b),rbox(.10,.07,.03,dk,.01,(-.12,s*.555,.72)))
    n.add(rbox(.05,.10,.5,dk,.02,(.985,0,.45)),rbox(.06,.10,.95,dk,.03,(.97,0,.27)),rbox(.06,.10,.95,dk,.03,(-.985,0,.30)))
    for s in(-1,1): n.add(rbox(.12,.08,.08,m,.03,(.36,s*.60,.92)))
@kind
def tank(n,p):
    d,h=sz(p,[2,2.5]); m=mat(p,'steel','cylinder',(d,d,h)); r=d/2; n.add(lathe('tank',[(0,0),(r*.97,0),(r,.03*h)]+[x for i in range(1,4) for x in((r,h*i/4-.02*d),(r*1.018,h*i/4-.008*d),(r*1.018,h*i/4+.008*d),(r,h*i/4+.02*d))]+[(r,h)]+[(r*math.cos(a),h+r*.3*math.sin(a)) for a in np.linspace(.1,math.pi/2-.05,10)]+[(0,h+r*.3)],m,seg=96))
    st=mat({'material':'steel'},kind='cylinder',size=(.3,)*3); n.add(*[hexbolt('b',.022*d,.022*d,st,(math.cos(a)*r*.80,math.sin(a)*r*.80,h+r*.3*.58),(0,0,a)) for a in np.linspace(0,6.283,13)[:-1]]); [_bk(o) for o in n.meshes[-12:]]
@kind
def arrow(n,p):
    l=sz(p,[1.5])[0]; c=p.get('color') or '#4a90e2'; m=mat({'color':c,'glow':p.get('glow') or c},role='enamel',size=(l,l*.3,l*.3)); o=lathe('arrow',[(0,0),(.07*l,0),(.075*l,.01*l),(.075*l,.645*l),(.165*l,.645*l),(.17*l,.66*l),(.01*l,.99*l),(0,l)],m,smooth=35); o.rotation_euler=(0,math.pi/2,0); n.add(_bk(o))
@kind
def badge(n,p):
    s=sz(p,[1.2])[0]; o=card(s,s,text_tex(str(p.get('text','1')),1,1,p.get('bg') or '#ffffff',p.get('fg') or '#111111',p.get('ring') or '#111111','disc'),.9); a=Node(None,n); a.add(o); a.x['bill']=True; n.x['bill_node']=a
@kind
def gauge(n,p):
    s=sz(p,[2])[0]; h=s*300/512; from PIL import Image,ImageDraw
    im=Image.new('RGBA',(1024,600),(0,0,0,0)); d=ImageDraw.Draw(im); cx,cy,r=512,540,460; d.pieslice((cx-488,cy-488,cx+488,cy+488),180,360,fill=(34,34,38,255)); d.rectangle((cx-488,cy-2,cx+488,cy+40),fill=(34,34,38,255)); d.pieslice((cx-470,cy-470,cx+470,cy+470),180,360,fill=(244,242,236,255)); d.rectangle((cx-470,cy-2,cx+470,cy+24),fill=(244,242,236,255))
    for c,a,b in(((46,170,96),0,.45),((235,180,40),.45,.72),((214,60,50),.72,1)): d.arc((cx-430,cy-430,cx+430,cy+430),180+a*180,180+b*180,fill=(*c,255),width=74)
    for i in range(11): a=math.pi+i/10*math.pi; d.line((cx+math.cos(a)*330,cy+math.sin(a)*330,cx+math.cos(a)*280,cy+math.sin(a)*280),fill=(30,30,34,255),width=9)
    q=card(s,h,img(im),.35,.2); q.location=(0,0,h/2); n.add(_bk(q)); pv=Node(None,n); pv.pos=Vector((0,s*30/512,.02)); pv.push(); m=mat({'color':'#1a1a1a'},role='gloss',size=(s*.4,)*3); o=box('nd',(s*.03,.02,s*.4),(0,-.01,s*.2),m,.005); c=cyl(s*.09,.05,m,seg=32); c.rotation_euler=(math.pi/2,0,0); pv.add(_bk(o),_bk(c))
    def st(v): pv.rot[2]=(.5-min(1,max(0,v)))*math.pi*.94; pv.push()
    st(p.get('value') or 0); n.x['gauge']=st
def striped(a,b,k0,vert=True):
    k=N('stripe'); s=k.sep(k.obj()); u=k.math('ADD',.5,k.math('DIVIDE',k.math('ARCTAN2',s[1],s[0]),6.28318)) if vert=='round' else s[0 if vert else 2]; f=k.math('LESS_THAN',k.math('FRACT',k.math('MULTIPLY',u,k0)),.5); o=k.obj(); w=k.noise(o,9,5); c=k.mix(f,rgb(b),rgb(a)); c=k.mix(k.math('MULTIPLY',k.maprange(w,.45,.75),.3),c,(.12,.09,.06)); return k.done(finish(k,c,rough=.8,normal=k.bump(k.noise(o,60,4),.2,.004)))
@kind
def tent(n,p):
    d=sz(p,[4])[0]; h=p.get('height') or d*.55; m=striped(p.get('color') or '#e8453c',p.get('color2') or '#ffffff',8,'round'); r=d/2; n.add(lathe('wall',[(r-.03,0),(r,0),(r,h),(r-.03,h)],m,seg=96),lathe('roof',[(r+.35,h-.18),(r+.36,h)]+[((r+.35)*(1-u)**1.25,h+d*.45*u) for u in np.linspace(.05,1,14)]+[(0,h+d*.44),(r+.33,h-.02)],m,seg=96,smooth=60)); t=h+d*.45; n.add(cyl(.08,.8,mat({'material':'steel'},kind='cylinder',size=(.3,)*3),z0=t)); n.add(rbox(.45,.28,.02,mat({'color':p.get('flag') or '#f2b632'},role='satin',size=(.4,)*3),.004,(.24,0,t+.65)))
@kind
def stall(n,p):
    w,h,d=sz(p,[2.4,1.8,1.6]); wd=mat({'color':p.get('wall') or '#b98a5a'},role='wood',size=(w,.3,.3)); O=[rbox(w,h*.55/5-.01,.05,wd,.008,(0,-d/2+.03,h*.055*(2*i+1))) for i in range(5)]+[rbox(w,.05,d*.5,wd,.01,(0,-d*.28,h*.56))]+[rbox(.05,h*.55,d,wd,.01,(s*(w/2-.03),0,h*.275)) for s in(-1,1)]+[rbox(.09,h,.09,wd,.01,(s*(w/2-.06),y,h/2)) for s in(-1,1) for y in(-d/2+.06,d/2-.06)]; n.add(*O); a=box('aw',(w+.3,d*1.05,.05),(0,-.12,h+.10),striped(p.get('color') or '#2f8f5b','#ffffff',2.2),.02,(.22,0,0)); n.add(a)
    for i in range(16): c=ball(.17,mat({'color':RND.choice(['#c8322a','#e8a02a','#6fa53f','#8a4a9a'])},role='gloss',size=(.2,)*3),16); c.location=(-w*.42+(i%8)*w*.12,-d*.36+(i//8)*.16,h*.6+.06); n.add(_bk(c))
WHEELS=[]
@kind
def ferris(n,p):
    d=sz(p,[10])[0]; r=d/2; st=mat({'color':p.get('color') or '#3a7bd5'},role='enamel',size=(2,2,2)); wh=Node(None,n); wh.pos=Vector((0,r+1,0)); wh.push(); O=[]; ws=mat({'color':'#e8ecef'},role='enamel',size=(1,1,1))
    for y in(-.6,.6):
        for R0 in(r,r*.90): t=tor(2*R0,.12,st); t.location=(0,y,0); O.append(_bk(t))
        for i in range(24):
            a=i/24*6.28318; O.append(beam((0,y,0),(math.cos(a)*r,y,math.sin(a)*r),.028,st,6)); b=a+.1309; O.append(beam((math.cos(a)*r*.9,y,math.sin(a)*r*.9),(math.cos(b)*r,y,math.sin(b)*r),.025,st,6))
    for i in range(24): a=i/24*6.28318; O.append(beam((math.cos(a)*r,-.6,math.sin(a)*r),(math.cos(a)*r,.6,math.sin(a)*r),.03,st,6))
    q=cyl(.6,1.7,ws); q.rotation_euler=(math.pi/2,0,0); O.append(_bk(q)); wh.add(join(O)); cb=[]
    for i in range(12):
        a=i/12*6.28318; c=Node(None,wh); c.pos=Vector((math.cos(a)*r,math.sin(a)*r,0)); c.push(); m=mat({'color':['#e8453c','#f2b632','#2ecc71','#9b59d0','#ff8a3d','#3aa0e8'][i%6]},role='enamel',size=(1,1,1)); c.add(lathe('cab',[(0,-.62),(.34,-.60),(.44,-.48),(.46,-.25),(.42,-.24),(.40,-.45),(0,-.5)],m,seg=32),lathe('rf',[(.5,.12),(.3,.28),(0,.34),(0,.30),(.47,.10)],m,seg=32),*[beam((s*.40,q*.0,-.25),(s*.40,0,.14),.02,ws,6) for s in(-1,1) for q in(1,)]); cb.append(c)
    for y in(-.85,.85):
        for s in(-1,1): n.add(beam((s*r*.6,y*1.3,0),(0,y,r+1),.14,ws,12))
    n.x['wheel']=(wh,cb); WHEELS.append((wh,cb,p.get('rpm') or 0))
@kind
def tower(n,p):
    h=p.get('height') or 12; n.add(lathe('mast',[(0,0),(.45,0),(.35,h),(0,h)],striped('#ffffff',p.get('color') or '#e8453c',5/h,False),seg=48),cone_(.9,1.4,mat({'color':p.get('color2') or '#f2b632'},role='enamel',size=(1,)*3),h)); t=lathe('rg',ring(.40,1.05,h*.62-.25,h*.62+.25,.08),mat({'color':p.get('ringColor') or '#9b59d0'},role='enamel',size=(2,)*3)); n.add(t)
def cone_(r,h,m,z): return lathe('c',[(0,z),(r,z),(r,z+.05),(.02,z+h),(0,z+h)],m)
CHAINS=[]
@kind
def track(n,p):
    clo=bool(p.get('closed')); P=curve([P3(q) for q in p.get('path') or [[-10,1,0],[10,1,0]]],p.get('tension',.5),30,clo); L=sum((b-a).length for a,b in zip(P,P[1:])); N0=max(60,math.ceil(L*5)); P=even(P,N0); T=[(P[(i+1)%N0 if clo else min(i+1,N0)]-P[(i-1)%N0 if clo else max(i-1,0)]).normalized() for i in range(N0+1)]; g=p.get('gauge') or 1.
    sd=Vector((-T[0].y,T[0].x,0)); sd=sd.normalized() if sd.length>1e-3 else Vector((0,-1,0)); S=[]     # script side = up x ... keep three's sense: side = (-tz,0,tx)
    sd=Vector((T[0].y,-T[0].x,0)) if sd.length else sd; sd.normalize()
    for i in range(N0+1):
        if i: q=T[i-1].rotation_difference(T[i]); sd=q@sd; sd=(sd-T[i]*sd.dot(T[i])).normalized()
        S.append(sd.copy())
    U=[s.cross(t).normalized() for s,t in zip(S,T)]
    if U[0].z<0: S=[-s for s in S]; U=[-u for u in U]
    def at(m):
        u=m/L; u=u%1 if clo else min(1,max(0,u)); x=u*N0; i=min(N0-1,int(x)); k=x-i; l=lambda A:A[i].lerp(A[i+1],k); return l(P),l(T).normalized(),l(S).normalized(),l(U).normalized()
    rl=mat({'color':p.get('color') or '#f2b632'},role='enamel',size=(2,2,2)); sp=mat({'color':p.get('spine') or p.get('support') or '#6b4fd8'},role='enamel',size=(2,2,2)); tm=mat({'color':p.get('ties') or '#4a4a52'},role='enamel',size=(1,1,1))
    for o,u,r,m in((-g/2,0,.07,rl),(g/2,0,.07,rl),(0,-.32,.13,sp)): n.add(sweep('rail',[P[i]+S[i]*o+U[i]*u for i in range(N0+1)],r,m,14))
    fr=lambda c,t,s,u:Matrix((( t.x,s.x,u.x,c.x),(t.y,s.y,u.y,c.y),(t.z,s.z,u.z,c.z),(0,0,0,1)))
    def many(o,items):
        me=o.data; D.objects.remove(o); 
        for M in items: q=link(D.objects.new('tk',me)); q.matrix_basis=M; n.add(q)
    k=int(L/.7); F=[at((i+.5)*L/k) for i in range(k)]; many(rbox(.09,.07,g+.12,tm,.015),[fr(c-u*.05,t,s,u) for c,t,s,u in F]); many(beam((0,-g/2,-.04),(0,0,-.32),.035,sp,8),[fr(c,t,s,u) for c,t,s,u in F]); many(beam((0,g/2,-.04),(0,0,-.32),.035,sp,8),[fr(c,t,s,u) for c,t,s,u in F])
    if p.get('supports') is not False:
        e=p.get('supportEvery') or 3.2; m=e/2; cm=mat({'color':p.get('support') or '#6b4fd8'},role='enamel',size=(2,2,2)); ct=mat({'material':'concrete'},kind='cylinder',size=(1,1,1))
        while m<L:
            c,t,s,u=at(m); b=c-u*.4; m+=e
            if b.z>.5 and u.z>.2: q=cyl(.36,b.z+.1,cm,.16,0,24); q.location=(b.x,b.y,0); f=cyl(.8,.14,ct,z0=0,seg=32); f.location=(b.x,b.y,0); n.add(_bk(q),_bk(f))
    if isinstance(p.get('teeth'),list):
        a,b=[u*L for u in p['teeth']]; tm2=mat({'material':'steel'},kind='gear',size=(.4,)*3); V=[(-.15,-.08,0),(.15,-.08,0),(.15,-.08,.16),(-.15,.08,0),(.15,.08,0),(.15,.08,.16)]; many(mesh_obj('th',V,[(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(0,2,5,3)],[tm2],None,20),[fr(c+u*-.02+s*g*.22,t,s,u) for c,t,s,u in [at(a+(i+.5)*.32) for i in range(int((b-a)/.32))]])
    if isinstance(p.get('chain'),list):
        a,b=[u*L for u in p['chain']]; k=int((b-a)/.22); ln=join([_bk(q) for q in(rbox(.17,.10,.025,mat({'material':'iron'},kind='gear',size=(.2,)*3),.01,(0,-.05,0)),rbox(.17,.10,.025,mat({'material':'iron'},kind='gear',size=(.2,)*3),.01,(0,.05,0)),(lambda c:(setattr(c,'rotation_euler',(math.pi/2,0,0)),c)[1])(cyl(.06,.13,mat({'material':'steel'},kind='gear',size=(.2,)*3),seg=16)))]); me=ln.data; D.objects.remove(ln); obs=[]
        for i in range(k): q=link(D.objects.new('ch',me)); n.add(q); obs.append(q)
        CHAINS.append((obs,a,b,p.get('chainSpeed',1.2),at,fr))
    n.x['track']=(at,L,clo)
@kind
def coaster(n,p):
    k=p.get('cars') or 3; gap=p.get('gap') or 2.5; rd=p.get('riders'); rd=2 if rd is None else rd; cs=p.get('color') or ['#e8453c','#f2b632','#3aa0e8']; cs=cs if isinstance(cs,list) else [cs]; cars=[]; sh=['#3aa0e8','#f2b632','#9b59d0','#2ecc71','#e8453c','#ff8a3d']; sk=['#f1c7a3','#c98b5e','#8d5a3b','#e0ac82']; hr=['#2a1d17','#6b3e1e','#d9a441','#111111']; bl=mat({'color':'#2a2a2e'},role='satin',size=(1,)*3); st=mat({'material':'steel'},kind='cylinder',size=(.5,)*3)
    for i in range(k):
        c=Node(None,n); c.pos=Vector((-i*gap,0,0)); c.push(); m=mat({'color':cs[i%len(cs)]},role='enamel',size=(2,1,1)); c.add(rbox(2.1,.18,1.3,m,.08,(0,0,.32)),rbox(2.05,.42,.10,m,.05,(0,-.63,.55)),rbox(2.05,.42,.10,m,.05,(0,.63,.55)),rbox(.14,.95,1.2,bl,.07,(-.80,0,.86)),rbox(.8,.16,1.1,bl,.06,(-.4,0,.48)),rbox(.10,.5,1.3,m,.05,(1.02,0,.55)))
        if i==0: q=ball(1.3,m,40); q.scale=(.9,1.0,.55); q.location=(1.0,0,.48); c.add(_bk(q))
        c.add(sweep('bar',[(.35,-.5,.55)]+[(.30-.12*math.sin(a),-.5*math.cos(a),.72+.25*math.sin(a)) for a in np.linspace(0,math.pi,14)]+[(.35,.5,.55)],.035,st,12))
        for x in(-.6,.6):
            for s in(-1,1): w=cyl(.34,.14,bl,seg=32); w.rotation_euler=(math.pi/2,0,0); w.location=(x,s*.62,.12); c.add(_bk(w))
        if p.get('dog') is not False: c.add(box('dog',(.55,.12,.07),(-.95,-.22,-.10),st,.015,(0,-.35,0)))
        for r in range(rd): j=i*3+r; f=Node(None,c); f.pos=Vector((-.25,.62,(.32 if r else -.32) if rd>1 else 0)); f.rot=[0,math.pi/2,0]; f.push(); K['figure'](f,dict(size=.62,pose='sit',arms=p.get('arms') or ('down' if j%3==1 else 'up'),shirt=sh[j%6],skin=sk[j*7%4],hair=hr[j*5%4]))
        cars.append(c)
    n.x['cars']=cars; n.x['gap']=gap
# ---- parts only the realistic look asks for (the toy renderer has plain versions of them)
@kind
def lathe_(n,p):
    """any turned part: profile [[radius, y], ...]; "cut": true saws the front half away and shows the metal inside"""
    pr=[(max(0,float(a)),float(b)) for a,b in p.get('profile') or [[0,0],[.5,0],[.5,1],[0,1]]]; r=max(a for a,_ in pr); h=max(b for _,b in pr)-min(b for _,b in pr); m=mat(p,'steel','lathe',(2*r,2*r,h)); s=mat({'color':p.get('section') or '#c23a2c'},role=p.get('sectionStyle') or 'enamel',size=(r,r,h)); n.add(lathe('lathe',pr,m,(0,180) if p.get('cut') else None,s,seg=120,smooth=32))
@kind
def bolts(n,p):
    c=p.get('count') or 8; r=p.get('radius',1); s=p.get('size') or .12; s=s if isinstance(s,(int,float)) else s[0]; m=mat(p,'steel','gear',(s,s,s)); a0,a1=p.get('arc') or [0,360]
    for i in range(c): a=math.radians(a0+(a1-a0)*(i/c if a1-a0>=359.9 else i/max(1,c-1))); n.add(_bk(hexbolt('b',s*.5,s*.55,m,(math.cos(a)*r,math.sin(a)*r,0),(0,0,a*3.7))))
@kind
def water(n,p):
    """a body of water inside something: size [diameter, height] or [w, h, d]; cut like its container; "bubbles": n"""
    q=p.get('size') or [1,1]; k=N('w%d'%RND.randrange(9**6)); m=mat({'color':p.get('color') or '#2f9fc0','opacity':p.get('opacity',.9)},role='water',size=(max(q),)*3); bm=k and mat({'color':'#e8fbff'},role='gloss',size=(.1,)*3)
    if len(q)>2: n.add(rbox(q[0],q[1],q[2],m,.01,(0,0,q[1]/2))); r=q[0]/2; d=q[2]/2
    else: n.add(lathe('w',[(0,0),(q[0]/2,0),(q[0]/2,q[1]),(0,q[1])],m,(1,179) if p.get('cut') else None,m,seg=96)); r=q[0]/2; d=None
    b=p.get('bubbles',24); R=random.Random(4); me=ball(1,bub(),16); dm=me.data; D.objects.remove(me); L=[]
    for i in range(b): o=link(D.objects.new('bu',dm)); n.add(o); o.visible_shadow=False; L.append((o,R.uniform(-.9,.9),R.random(),min(r*.09,q[1]*.03)*(.25+R.random()**2),R.uniform(.7,1.3)))
    n.x['bubbles']=(L,r,q[1],(-.02 if p.get('cut') else (-(d or r)-.01)),p.get('flow',.35),bool(p.get('cut')) or len(q)>2)
def bub():
    k=N('bubble'); f=k.n('LayerWeight',i={0:.35}).outputs['Facing']; return k.done(k.shade(k.maprange(f,.15,.85,.12,1),k.n('BsdfTransparent',i={0:(.9,1,1)}).outputs[0],k.P(color=(.85,.97,.97),rough=.05,emit=(.75,.97,1),es=.55)))
@kind
def rocks(n,p):
    w,d=sz(p,[4,2]); m=mat(p,'#8d867a',role='mineral',size=(1,1,1)); M=[rock_mesh('rk%d'%i,m,i+31,3) for i in range(6)]; s=p.get('rock') or .25
    for i in range(min(300,p.get('count') or 20)): q=s*RND.uniform(.45,1.3); n.add(inst(RND.choice(M),(RND.uniform(-w/2,w/2),RND.uniform(-d/2,d/2),q*.25),(RND.random()*.6,RND.random()*.6,RND.random()*6.28),q))
@kind
def group(n,p): pass
def flow_mat(c1,c2,kind_):
    k=N('flow'); u=k.n('Attribute',attribute_name='u').outputs['Fac']; T=k.val('t'); R=k.val('r',1.); D0=k.val('d',3.)
    f=k.math('FRACT',k.math('SUBTRACT',k.math('MULTIPLY',u,D0),T)); pl=k.math('MULTIPLY',k.n('MapRange',interpolation_type='SMOOTHSTEP',i={0:f,1:0,2:.35}).outputs[0],k.math('SUBTRACT',1,k.n('MapRange',interpolation_type='SMOOTHSTEP',i={0:f,1:.55,2:1}).outputs[0]))
    if kind_=='water':
        o=k.obj(); w=k.noise(k.n('VectorMath',operation='ADD',i={0:k.scale(o,9),1:k.comb(k.math('MULTIPLY',T,1.3),0,0)}).outputs[0],1,4); c=k.mix(k.math('MULTIPLY',pl,.55),mixc(c1,(.01,.20,.26),.3),c2); s=k.P(color=c,rough=.05,normal=k.bump(w,.5,.05),emit=c,es=.55,spec=.6); s=k.shade(.84,k.n('BsdfTransparent',i={0:mixc((1,1,1),c1,.5)}).outputs[0],s)
    elif kind_=='air':
        fc=k.n('LayerWeight',i={0:.5}).outputs['Facing']; a=k.math('MULTIPLY',k.math('POWER',k.math('SUBTRACT',1,fc),1.6),k.math('ADD',.10,k.math('MULTIPLY',pl,.62))); s=k.shade(a,k.n('BsdfTransparent').outputs[0],k.n('Emission',i={0:c2,1:1.7}).outputs[0])
    else:
        c=k.mix(pl,c1,c2); s=k.n('Emission',i={0:c,1:k.math('ADD',.9 if kind_ in('heat','gas','fuel') else 1.3,k.math('MULTIPLY',pl,.9 if kind_ in('heat','gas','fuel') else 3.))}).outputs[0]
        if kind_ in('heat','gas','fuel'): fc=k.n('LayerWeight',i={0:.5}).outputs['Facing']; s=k.shade(k.math('MULTIPLY',k.math('POWER',k.math('SUBTRACT',1,fc),.8),k.math('ADD',.45,k.math('MULTIPLY',pl,.55))),k.n('BsdfTransparent').outputs[0],s)
    s=k.shade(k.math('GREATER_THAN',u,R),s,k.n('BsdfTransparent').outputs[0]); return k.done(s),k.vals

_lb={}
def needles(n,p):
    """a green cone in a script is a fir tree's tier"""
    d,h=sz(p,[1,1]); c=p.get('color') or '#2f7a3a'; R=np.random.default_rng(3); N0=9000; u=1-np.sqrt(R.random(N0)); a=R.uniform(0,6.283,N0); r=(1-u)*.5*(1+.13*np.sin(a*9+u*20))*R.uniform(.70,1.06,N0); P=np.stack([r*np.cos(a)*d,r*np.sin(a)*d,(u-(0 if p.get('anchor')=='bottom' else .5))*h-.10*r*d],1); Nn=np.stack([np.cos(a),np.sin(a),-.35*np.ones(N0)],1); A,B=leafcol(c,c); me=leaves_mesh(P,Nn,.085*d,3,m_leaf('nd',mul(A,.45),mul(B,.7))); n.add(inst(me,(0,0,0))); m=m_plain('core',mul(A,.25),.95); z=0 if p.get('anchor')=='bottom' else -h/2; n.add(lathe('cn',[(0,z),(d*.36,z),(.01,z+h*.92),(0,z+h*.92)],m,seg=24))
def leafball(n,p):
    d=sz(p,[1])[0]; c=p.get('color') or '#4f9a3a'
    if c not in _lb:
        a,b=leafcol(c,c); R=np.random.default_rng(5); q=R.normal(size=(9000,3)); q/=np.linalg.norm(q,axis=1,keepdims=True); f=np.array([1+.20*nz(v,1.7,3,4) for v in q]); r=.5*f*R.uniform(.72,1.04,9000); _lb[c]=(leaves_mesh(q*r[:,None],q,.075,4,m_leaf('lb',a,b)),ball(.80,m_plain('core',mul(a,.35),.95)).data)
        for o in [o for o in D.objects if o.data==_lb[c][1]]: D.objects.remove(o)
    z=RND.random()*6; n.add(*[inst(me,(0,0,0),(0,0,z),d) for me in _lb[c]])
