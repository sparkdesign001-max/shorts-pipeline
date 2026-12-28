from lib import *
import json,os
MH=os.environ.get('MH','/tmp/mh/x/usr/share/makehuman/data')
def cv(p): p=np.asarray(p,dtype=np.float64)/10; return np.stack([p[...,0],-p[...,2],p[...,1]],-1)
def tex(k,path,nc=False):
    im=D.images.load(path,check_existing=True); 
    if nc: im.colorspace_settings.name='Non-Color'
    return k.n('TexImage',image=im)
class Human:
    def __init__(s,tg=(('caucasian-male-old',1.),('universal-male-old-averagemuscle-averageweight',1.)),skin='old_lightskinned_male_diffuse2.png',suit='male_worksuit01',shoes='shoes01',hat=True):
        z=np.load(MH+'/3dobjs/base.npz'); T=np.load(MH+'/targets.npz'); v=z['coord'].astype(np.float64).copy()
        for n,w in tg:
            i=T[f'targets/macrodetails/{n}.index']; d=T[f'targets/macrodetails/{n}.vector'].astype(np.float64); d=d*(1e-3 if T[f'targets/macrodetails/{n}.vector'].dtype.kind=='i' else 1); v[i]+=d*w
        s.base=v; names=z['fgstr'].tobytes().decode(); idx=list(z['fgidx'])+[len(names)]; g=[names[idx[i]:idx[i+1]] for i in range(len(idx)-1)]; body=z['group']==g.index('body')
        # skeleton + weights
        sk=json.load(open(MH+'/rigs/default.mhskel')); W=json.load(open(MH+'/rigs/default_weights.mhw'))['weights']; J={k:cv(v[ix].mean(0)) for k,ix in sk['joints'].items()}
        s.par={b:d['parent'] for b,d in sk['bones'].items()}; s.head={b:J[d['head']] for b,d in sk['bones'].items()}; s.tail={b:J[d['tail']] for b,d in sk['bones'].items()}
        s.order=[]; 
        def add(b):
            if b in s.order: return
            if s.par[b]: add(s.par[b])
            s.order.append(b)
        for b in s.par: add(b)
        s.bi={b:i for i,b in enumerate(s.order)}; nb=len(s.order); w=np.zeros((len(v),nb))
        for b,l in W.items():
            if not l: continue
            a=np.array(l); w[a[:,0].astype(int),s.bi[b]]=a[:,1]
        w/=np.maximum(w.sum(1,keepdims=True),1e-9); s.w=w
        s.parts=[]; hide=np.zeros(len(v),bool)
        clo=[]
        for kind,fn in [('suit',f'clothes/{suit}/{suit}'),('shoes',f'clothes/{shoes}/{shoes}'),('hair','hair/short02/short02'),('eyes','eyes/high-poly/high-poly'),('brow','eyebrows/eyebrow010/eyebrow010')]+([('hat','clothes/fedora01/fedora')] if hat else []):
            clo.append((kind,fn,s.load(fn,hide)))
        k=N('skin'); t=tex(k,MH+'/skins/textures/'+skin); f=k.noise(k.obj(),260,4); c=k.mix(.35,t.outputs[0],(.95,.62,.46),'MULTIPLY')
        sm=k.done(k.P(color=c,rough=.48,normal=k.bump(f,.12,.0008),sss=.18,sssr=(1,.35,.2),ssss=.012,spec=.4))
        s.add_part('body',v,z['fvert'][body],z['fuvs'][body],z['texco'],w,sm,hide)
        lim=next((np.percentile(c[2][0][:,1],30) for c in clo if c[0]=='hat'),None)      # hair that would poke through the hat goes
        for kind,fn,(cvv,cw,fz) in clo: s.add_part(kind,cvv,fz['fvert'],fz['fuvs'],fz['texco'],cw,s.mat(kind,fn),(cvv[:,1]>lim-.02) if kind=='hair' and lim else None)
    def load(s,fn,hide):
        sc=[1,1,1]; rows=[]; sect=None
        for l in open(f'{MH}/{fn}.mhclo'):
            p=l.split()
            if not p or p[0][0]=='#': continue
            if p[0] in('x_scale','y_scale','z_scale'): ax='xyz'.index(p[0][0]); sc[ax]=abs(s.base[int(p[1]),ax]-s.base[int(p[2]),ax])/float(p[3]); continue
            if p[0]=='tag': continue
            if p[0]=='verts': sect='v'; continue
            if p[0]=='delete_verts': sect='d'; continue
            if sect=='v' and (p[0].lstrip('-').isdigit()):
                if len(p)==1: rows.append((int(p[0]),0,1,1,0,0,0,0,0))
                else: rows.append(tuple(map(float,p[:9])) if len(p)>=9 else tuple(map(float,p[:6]))+(0,0,0))
            elif sect=='d':
                i=0
                while i<len(p):
                    if i+2<len(p) and p[i+1]=='-': hide[int(p[i]):int(p[i+2])+1]=True; i+=3
                    else: hide[int(p[i])]=True; i+=1
            elif sect=='v': sect=None
        a=np.array(rows); I=a[:,:3].astype(int); w=a[:,3:6]; o=a[:,6:]*np.array(sc)
        return (s.base[I]*w[:,:,None]).sum(1)+o,(s.w[I]*w[:,:,None]).sum(1),np.load(f'{MH}/{fn}.npz')
    def mat(s,kind,fn):
        k=N(kind); d=os.path.dirname(f'{MH}/{fn}'); 
        def find(x): 
            r=[os.path.join(q,f) for q,_,fs in os.walk(d) for f in fs if x in f and f.endswith('.png')]; return sorted(r)[0] if r else None
        if kind=='eyes': 
            p=[os.path.join(q,f) for q,_,fs in os.walk(MH+'/eyes/materials') for f in fs if 'brown' in f and f.endswith('.png')][0]; t=tex(k,p); return k.done(k.shade(t.outputs['Alpha'],k.n('BsdfTransparent').outputs[0],k.P(color=t.outputs[0],rough=.05)))
        p=find('diffuse') or find(''); 
        if kind=='brow': p=p or MH+'/eyebrows/materials/eyebrow010.png'
        if p is None or not os.path.exists(p): p=[os.path.join(q,f) for q,_,fs in os.walk(MH+'/eyebrows') for f in fs if f.endswith('.png')][0]
        t=tex(k,p); 
        if kind in('hair','brow'):
            c=k.mix(.5,t.outputs[0],(.42,.40,.38)); return k.done(k.shade(t.outputs['Alpha'],k.n('BsdfTransparent').outputs[0],k.P(color=c,rough=.5)))
        o=k.obj()
        if kind=='hat':
            lum=k.n('RGBToBW',i={0:t.outputs[0]}).outputs[0]; f=k.noise(o,320,3); g=k.noise(o,14,5); c=k.mix(k.maprange(g,.35,.65),(.20,.115,.05),(.36,.23,.11)); c=k.mix(k.maprange(lum,.02,.10,.8,0),c,(.04,.022,.012)); return k.done(k.P(color=c,rough=.92,normal=k.bump(f,.4,.0015)))
        nm=find('normal'); f=k.noise(o,55,5,.65); fab=k.noise(o,420,2); nrm=None
        if nm: nn=k.n('NormalMap'); k.put(nn.inputs['Color'],tex(k,nm,True).outputs[0]); k.put(nn.inputs['Strength'],1.2); nrm=nn.outputs[0]
        dirt=k.maprange(k.noise(o,6,6,.65),.5,.72); c=k.mix(k.math('MULTIPLY',dirt,.45),k.mix(1.,t.outputs[0],(.62,.66,.74),'MULTIPLY') if kind=='suit' else t.outputs[0],(.13,.09,.06)); c=k.mix(k.math('MULTIPLY',k.maprange(f,.5,.75),.3),c,(.45,.45,.44))
        return k.done(k.P(color=c,rough=.85 if kind=='suit' else .5,normal=k.bump(k.math('ADD',f,k.math('MULTIPLY',fab,.8)),.25,.002,nrm)))
    def add_part(s,name,co,fv,fu,uv,w,mat,hide):
        if hide is not None: keep=~(hide[fv].any(1) if name=='hair' else hide[fv].all(1)); fv=fv[keep]; fu=fu[keep]
        used=np.unique(fv); mp=np.full(len(co),-1); mp[used]=np.arange(len(used)); F=mp[fv]; P=cv(co[used])
        faces=[tuple(int(x) for x in (f if f[3]!=f[0] and f[3]!=f[2] else f[:3])) for f in F]
        me=D.meshes.new(name); me.from_pydata([tuple(p) for p in P],[],faces); l=me.uv_layers.new(name='uv'); U=[]
        for f,u in zip(faces,fu): U.extend(uv[u[:len(f)]].ravel())
        l.data.foreach_set('uv',np.asarray(U,dtype=np.float32)); me.materials.append(mat); me.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool)); o=link(D.objects.new(name,me))
        if name in('body','suit','shoes','hat'): m=o.modifiers.new('s','SUBSURF'); m.levels=0; m.render_levels=1
        s.parts.append((o,np.c_[P,np.ones(len(P))],w[used]))
    # ---- posing: G[b] is a 4x4 rest->posed matrix in the figure's own frame (faces -y)
    def begin(s): s.R={}; s.G=None
    def fk(s,rot,root=np.eye(4)):
        s.G={}
        for b in s.order:
            p=s.G[s.par[b]] if s.par[b] else root
            if b in rot: h=s.head[b]; p=p@Tr(h)@rot[b]@Tr(-h)
            s.G[b]=p
        s.rot=rot; s.root=root
    def pt(s,b,x): return (s.G[b]@np.r_[x,1])[:3]
    def chain(s,b): 
        out=[]
        for c in s.order:
            q=c
            while q and q!=b: q=s.par[q]
            if q==b: out.append(c)
        return out
    def turn(s,b,Q,about):
        M=Tr(about)@Q@Tr(-about)
        for c in s.chain(b): s.G[c]=M@s.G[c]
    def ik(s,up,lo,end,target,pole):
        S=s.pt(up,s.head[up]); E=s.pt(lo,s.head[lo]); W=s.pt(end,s.head[end]); a=np.linalg.norm(E-S); b=np.linalg.norm(W-E); d=target-S; L=np.linalg.norm(d); L2=min(L,(a+b)*.998); u=d/L; target=S+u*L2
        p=pole-S; p=p-u*p.dot(u); p/=np.linalg.norm(p); x=(a*a-b*b+L2*L2)/(2*L2); h=math.sqrt(max(a*a-x*x,0)); E2=S+u*x+p*h
        s.turn(up,rotto(E-S,E2-S),S); E=s.pt(lo,s.head[lo]); W=s.pt(end,s.head[end]); s.turn(lo,rotto(W-E,target-E),E)
    def orient(s,b,f0,n0,f1,n1):
        A=frame(f0,n0); B=frame(f1,n1); M=np.eye(4); M[:3,:3]=B@A.T; s.turn(b,M,s.pt(b,s.head[b]))
    def apply(s,world):
        Gs=np.stack([s.G[b] for b in s.order]); Gs=world[None]@Gs
        for o,P,w in s.parts:
            M=np.tensordot(w,Gs,(1,0)); q=np.einsum('nij,nj->ni',M,P)[:,:3]; o.data.vertices.foreach_set('co',q.astype(np.float32).ravel()); o.data.update()
def Tr(v): M=np.eye(4); M[:3,3]=v; return M
def Rot(ax,deg): M=np.eye(4); M[:3,:3]=np.array(Matrix.Rotation(math.radians(deg),3,Vector(ax))); return M
def rotto(a,b): M=np.eye(4); M[:3,:3]=np.array(Vector(a).rotation_difference(Vector(b)).to_matrix()); return M
def frame(f,n): f=f/np.linalg.norm(f); n=n-f*n.dot(f); n/=np.linalg.norm(n); return np.stack([f,n,np.cross(f,n)],1)

def pump_pose(H,grip,s,look=0.,stand=(-1.93,0),t=0):
    """figure's frame: faces -y, so turned +90 about z it faces +x. grip = world point of the bar centre"""
    Wm=Tr((stand[0],stand[1],.012-H.floor))@Rot((0,0,1),90); inv=np.linalg.inv(Wm); g=(inv@np.r_[np.array(grip),1])[:3]
    low=1-s if False else s; bend=low    # s=1: rod high, handle low, man bent
    drop=.02+.13*bend; root=Tr((0,-.03-.03*bend,-drop))
    r={}
    X=(1,0,0)
    r['spine05']=Rot(X,8+9*bend); r['spine04']=Rot(X,3+7*bend); r['spine03']=Rot(X,2+6*bend); r['spine02']=Rot(X,2+5*bend); r['spine01']=Rot(X,2+3*bend)
    r['neck01']=Rot(X,-3-4*bend); r['neck02']=Rot(X,-2-3*bend); r['head']=Rot(X,-3-5*bend+look)
    for sd in 'LR':
        r['clavicle.'+sd]=Rot(X,0)
        for f in range(2,6):
            pass
    H.fk(r,root)
    for sd,sg in(('L',1),('R',-1)):
        ank=H.head['foot.'+sd].copy(); ank[0]=sg*(.13 if sd=='L' else .15); ank[1]+= -.17 if sd=='L' else .15
        H.ik('upperleg01.'+sd,'lowerleg01.'+sd,'foot.'+sd,ank,ank+np.array([sg*.25,-3,1.0]))
        toe=H.tail['foot.'+sd]-H.head['foot.'+sd]; c=(H.G['foot.'+sd][:3,:3]@toe); out=Rot((0,0,1),sg*14)[:3,:3]@toe; up=np.array([0,0,1.]); H.orient('foot.'+sd,c,H.G['foot.'+sd][:3,:3]@up,out,up)
        bar=g+np.array([sg*.085,0,0]); fwd=np.array([0,-.86,-.50+.62*(1-s)*0+.25*(s-.5)]); nrm=np.array([0,.45,-.9])    # hand direction, palm normal
        fwd=fwd/np.linalg.norm(fwd); wr=bar-fwd*.088+np.array([0,.0,.030])
        k=H.head['finger3-1.'+sd]-H.head['wrist.'+sd]; a=H.head['finger2-1.'+sd]-H.head['finger5-1.'+sd]; pn=np.cross(k,a)*(-sg); 
        H.ik('upperarm01.'+sd,'lowerarm01.'+sd,'wrist.'+sd,wr,H.pt('upperarm01.'+sd,H.head['upperarm01.'+sd])+np.array([sg*.75,.35,-.7]))
        G=H.G['wrist.'+sd][:3,:3]; H.orient('wrist.'+sd,G@k,G@pn,fwd,nrm)
        for f,cc in((2,(48,62,42)),(3,(52,66,44)),(4,(54,66,44)),(5,(56,62,40))):
            for j in(1,2,3):
                b=f'finger{f}-{j}.{sd}'; G=H.G[b][:3,:3]; d=G@(H.tail[b]-H.head[b]); n=H.G['wrist.'+sd][:3,:3]@pn; ax=np.cross(d,n); ax/=np.linalg.norm(ax); H.turn(b,Rot(ax,cc[j-1]),H.pt(b,H.head[b]))
        for j,an in((1,22),(2,30),(3,38)):
            b=f'finger1-{j}.{sd}'; G=H.G[b][:3,:3]; d=G@(H.tail[b]-H.head[b]); n=H.G['wrist.'+sd][:3,:3]@pn; ax=np.cross(d,n); ax/=np.linalg.norm(ax); H.turn(b,Rot(ax,an),H.pt(b,H.head[b]))
    H.apply(Wm)
def make(**k):
    H=Human(**k); H.floor=min(P[:,2].min() for o,P,w in H.parts if o.name.startswith('shoes')); return H
