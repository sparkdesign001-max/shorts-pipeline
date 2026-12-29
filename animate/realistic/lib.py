import bpy, bmesh, math, random, numpy as np
from mathutils import Vector, Matrix, noise
C=bpy.context; D=bpy.data

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def link(o,coll=None):
    o.color=(0,0,0,0)      # object colour is the glow control (mats.py): off until a shot turns it on
    (coll or C.scene.collection).objects.link(o); return o

def mesh_obj(name,verts,faces,mats=(),mi=None,smooth=30,uv=None,coll=None):
    me=D.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts],[],[tuple(int(i) for i in f) for f in faces]); 
    for m in mats: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set('material_index',np.asarray(mi,dtype=np.int32))
    if smooth:
        me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool))
        if smooth<180: me.set_sharp_from_angle(angle=math.radians(smooth))
    me.update()
    return link(D.objects.new(name,me),coll)

def lathe(name,prof,mat,cut=None,sec=None,seg=96,smooth=30,axis='z',coll=None):
    """prof = closed polygon [(r,z)...]; cut=(a0,a1) degrees keeps that arc and caps it with `sec`."""
    a0,a1=(0,360) if cut is None else cut
    full=cut is None; n=max(8,int(seg*(a1-a0)/360)); k=len(prof)
    A=sum(prof[i][0]*prof[(i+1)%k][1]-prof[(i+1)%k][0]*prof[i][1] for i in range(k))
    if A<0: prof=prof[::-1]
    rings=n if full else n+1
    V=[];F=[];M=[]
    for j in range(rings):
        a=math.radians(a0+(a1-a0)*j/n); c,s=math.cos(a),math.sin(a)
        V+=[(r*c,r*s,z) for r,z in prof]
    for j in range(n):
        j2=(j+1)%rings
        for i in range(k):
            i2=(i+1)%k
            if prof[i][0]<1e-6 and prof[i2][0]<1e-6: continue
            F.append((j*k+i,j2*k+i,j2*k+i2,j*k+i2)); M.append(0)
    if not full:
        F.append(tuple(range(k))); M.append(1); F.append(tuple((rings-1)*k+i for i in range(k))[::-1]); M.append(1)
    o=mesh_obj(name,V,F,[mat,sec or mat],M,smooth,coll=coll)
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.set_sharp_from_angle(angle=math.radians(smooth))
    if axis=='x': o.rotation_euler=(0,math.pi/2,0)
    return o

def ring(r0,r1,z0,z1,b=0.002):
    """bevelled rectangular section"""
    b=min(b,(r1-r0)/2.1,(z1-z0)/2.1)
    if r0<1e-6: return [(0,z0),(r1-b,z0),(r1,z0+b),(r1,z1-b),(r1-b,z1),(0,z1)]
    return [(r0+b,z0),(r1-b,z0),(r1,z0+b),(r1,z1-b),(r1-b,z1),(r0+b,z1),(r0,z1-b),(r0,z0+b)]

def box(name,size,loc,mat,bevel=.004,rot=(0,0,0),seg=2,coll=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
    if bevel: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bevel,min(size)/2.2),segments=seg,profile=.5,affect='EDGES')
    me=D.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool)); me.set_sharp_from_angle(angle=math.radians(40))
    o=link(D.objects.new(name,me),coll); o.location=loc; o.rotation_euler=rot; return o

def hexbolt(name,r,h,mat,loc=(0,0,0),rot=(0,0,0),washer=True,parent=None):
    V=[];F=[]
    bm=bmesh.new(); g=bmesh.ops.create_cone(bm,cap_ends=True,segments=6,radius1=r,radius2=r,depth=h)
    for v in bm.verts: v.co.z+=h/2+(.25*h if washer else 0)
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=r*.1,segments=2,affect='EDGES')
    if washer:
        g=bmesh.ops.create_cone(bm,cap_ends=True,segments=28,radius1=r*1.45,radius2=r*1.4,depth=h*.25)
        for v in g['verts']: v.co.z+=h*.125
    g=bmesh.ops.create_cone(bm,cap_ends=True,segments=20,radius1=r*.55,radius2=r*.5,depth=h*.5)
    for v in g['verts']: v.co.z+=h*1.35
    me=D.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool)); me.set_sharp_from_angle(angle=math.radians(35))
    o=link(D.objects.new(name,me)); o.location=loc; o.rotation_euler=rot
    if parent: o.parent=parent
    return o

def sweep(name,path,radius,mat,seg=32,inner=None,smooth=40,coll=None,cap=True):
    """tube along points; radius float or list"""
    P=[Vector(p) for p in path]; n=len(P); R=radius if hasattr(radius,'__len__') else [radius]*n
    T=[(P[min(i+1,n-1)]-P[max(i-1,0)]).normalized() for i in range(n)]
    up=Vector((0,1,0)) if abs(T[0].y)<.9 else Vector((1,0,0))
    V=[];F=[]
    N=(up-T[0]*up.dot(T[0])).normalized()
    fr=[]
    for i in range(n):
        N=(N-T[i]*N.dot(T[i])).normalized(); B=T[i].cross(N); fr.append((N.copy(),B))
    def shell(rr,flip):
        base=len(V)
        for i in range(n):
            N,B=fr[i]
            for j in range(seg):
                a=2*math.pi*j/seg; V.append(P[i]+N*math.cos(a)*rr[i]+B*math.sin(a)*rr[i])
        for i in range(n-1):
            for j in range(seg):
                q=(base+i*seg+j,base+i*seg+(j+1)%seg,base+(i+1)*seg+(j+1)%seg,base+(i+1)*seg+j); F.append(q[::-1] if flip else q)
        return base
    a=shell(R,False)
    if inner:
        b=shell([r-inner for r in R],True)
        for e,fl in ((0,True),(n-1,False)):
            for j in range(seg):
                q=(a+e*seg+j,a+e*seg+(j+1)%seg,b+e*seg+(j+1)%seg,b+e*seg+j); F.append(q if not fl else q[::-1])
    elif cap:
        F.append(tuple(a+j for j in range(seg))[::-1]); F.append(tuple(a+(n-1)*seg+j for j in range(seg)))
    return mesh_obj(name,V,F,[mat],None,smooth,coll=coll)

# ------------------------------------------------------------------ node helper
class N:
    def __init__(s,name,world=False):
        s.m=D.materials.new(name) if not world else D.worlds.new(name)
        try: s.m.use_nodes=True
        except Exception: pass
        s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.t.nodes.new('ShaderNodeOutputWorld' if world else 'ShaderNodeOutputMaterial')
        s.vals={}
    def n(s,typ,_out=0,**kw):
        nd=s.t.nodes.new('ShaderNode'+typ); ins=kw.pop('i',{})
        for k,v in kw.items(): setattr(nd,k,v)
        for k,v in ins.items(): s.put(nd.inputs[k],v)
        return nd
    def put(s,sock,v):
        if v is None: return
        if hasattr(v,'is_output') : s.t.links.new(v,sock); return
        if hasattr(v,'outputs'): s.t.links.new(v.outputs[0],sock); return
        if sock.type=='RGBA' and hasattr(v,'__len__') and len(v)==3: v=(*v,1)
        if sock.type in('VECTOR',) and not hasattr(v,'__len__'): v=(v,)*3
        sock.default_value=v
    def math(s,op,a,b=0,c=0,clamp=False):
        nd=s.t.nodes.new('ShaderNodeMath'); nd.operation=op; nd.use_clamp=clamp
        s.put(nd.inputs[0],a); s.put(nd.inputs[1],b); s.put(nd.inputs[2],c); return nd.outputs[0]
    def obj(s): return s.n('TexCoord').outputs['Object']
    def geo(s,w): return s.n('NewGeometry').outputs[w]
    def sep(s,v): return s.n('SeparateXYZ',i={0:v}).outputs
    def comb(s,x=0,y=0,z=0): return s.n('CombineXYZ',i={0:x,1:y,2:z}).outputs[0]
    def scale(s,v,sc,off=(0,0,0)): 
        nd=s.n('Mapping'); s.put(nd.inputs['Vector'],v); s.put(nd.inputs['Scale'],sc if hasattr(sc,'__len__') else (sc,)*3); s.put(nd.inputs['Location'],off); return nd.outputs[0]
    def noise(s,v,sc=5,det=4,rough=.55,dist=0,col=False):
        nd=s.n('TexNoise',i={'Vector':v,'Scale':sc,'Detail':det,'Roughness':rough,'Distortion':dist}); return nd.outputs['Color' if col else 0]
    def voro(s,v,sc=5,feature='F1',out='Distance',rand=1):
        nd=s.n('TexVoronoi',feature=feature); s.put(nd.inputs['Vector'],v); s.put(nd.inputs['Scale'],sc); s.put(nd.inputs['Randomness'],rand); return nd.outputs[out]
    def ramp(s,f,stops,interp='LINEAR'):
        nd=s.n('ValToRGB'); r=nd.color_ramp; r.interpolation=interp; s.put(nd.inputs[0],f)
        while len(r.elements)>1: r.elements.remove(r.elements[-1])
        for i,(p,c) in enumerate(stops):
            if not hasattr(c,'__len__'): c=(c,c,c)
            e=r.elements[0] if i==0 else r.elements.new(p); e.position=p; e.color=(*c[:3],1)
        return nd.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        nd=s.n('Mix',data_type='RGBA',blend_type=mode); s.put(nd.inputs[0],f); s.put(nd.inputs[6],a); s.put(nd.inputs[7],b); return nd.outputs[2]
    def maprange(s,v,a,b,c=0,d=1): return s.n('MapRange',i={0:v,1:a,2:b,3:c,4:d}).outputs[0]
    def bump(s,h,strength=.3,dist=.01,normal=None):
        nd=s.n('Bump',i={'Height':h,'Strength':strength,'Distance':dist}); 
        if normal is not None: s.put(nd.inputs['Normal'],normal)
        return nd.outputs[0]
    def wear(s,r=.006):
        b=s.n('Bevel',samples=4,i={'Radius':r}); 
        d=s.n('VectorMath',operation='DOT_PRODUCT',i={0:b.outputs[0],1:s.geo('Normal')}).outputs['Value']
        return s.math('SUBTRACT',1,d)
    def val(s,key,v=0.0):
        nd=s.n('Value'); nd.outputs[0].default_value=v; s.vals[key]=nd.outputs[0]; return nd.outputs[0]
    def P(s,**kw):
        nd=s.t.nodes.new('ShaderNodeBsdfPrincipled')
        names=dict(color='Base Color',rough='Roughness',metal='Metallic',normal='Normal',trans='Transmission Weight',ior='IOR',alpha='Alpha',coat='Coat Weight',coat_rough='Coat Roughness',emit='Emission Color',es='Emission Strength',sss='Subsurface Weight',sssr='Subsurface Radius',ssss='Subsurface Scale',spec='Specular IOR Level',sheen='Sheen Weight')
        for k,v in kw.items(): s.put(nd.inputs[names[k]],v)
        return nd.outputs[0]
    def shade(s,f,a,b):
        nd=s.n('MixShader'); s.put(nd.inputs[0],f); s.put(nd.inputs[1],a); s.put(nd.inputs[2],b); return nd.outputs[0]
    def done(s,surf,fog=None):
        if fog: # aerial haze (start,end,color,max)
            z=s.n('CameraData').outputs['View Distance']; f=s.maprange(z,fog[0],fog[1],0,fog[3])
            surf=s.shade(f,surf,s.n('Emission',i={0:fog[2],1:fog[4] if len(fog)>4 else 1}).outputs[0])
        s.t.links.new(surf,s.out.inputs[0]); return s.m

RUST=(.20,.065,.02)
def m_paint(name,col,wear=1.,rust=1.,grain=1.,seed=0):
    k=N(name); o=k.scale(k.obj(),1,(seed*3.1,seed,0)); 
    big=k.noise(o,5,5); fine=k.noise(o,38,5,.65); sp=k.noise(o,160,3)
    edge=k.math('MULTIPLY',k.wear(.007),9*wear); edge=k.math('SUBTRACT',k.math('ADD',edge,k.math('MULTIPLY',k.math('SUBTRACT',fine,.5),1.1)),.28)
    edge=k.maprange(edge,0,.12)
    patch=k.maprange(k.math('ADD',k.math('MULTIPLY',big,.7),k.math('MULTIPLY',fine,.45)),.72-.03*rust,.76-.03*rust)
    dark=tuple(c*.45 for c in col); lite=tuple(min(1,c*1.35+.015) for c in col)
    paint=k.mix(k.maprange(big,.35,.7),dark,col); paint=k.mix(k.math('MULTIPLY',k.maprange(fine,.45,.75),.55),paint,lite)
    # grime runs downwards
    run=k.noise(k.scale(o,(26,26,1.4)),1,4); paint=k.mix(k.math('MULTIPLY',k.maprange(run,.52,.72),.45),paint,(.05,.03,.018))
    rustc=k.mix(fine,(.085,.028,.012),(.36,.13,.035))
    metalc=k.mix(sp,(.30,.24,.18),(.62,.56,.48))
    c=k.mix(patch,paint,rustc); c=k.mix(edge,c,k.mix(k.maprange(fine,.45,.6),rustc,metalc))
    dmg=k.math('MAXIMUM',patch,edge)
    r=k.math('ADD',k.math('MULTIPLY',fine,.25),k.math('ADD',.18,k.math('MULTIPLY',dmg,.35)))
    h=k.math('ADD',k.math('MULTIPLY',sp,.35*grain),k.math('SUBTRACT',k.math('MULTIPLY',fine,.5),k.math('MULTIPLY',dmg,.8)))
    return k.done(k.P(color=c,rough=r,metal=k.math('MULTIPLY',edge,.75),normal=k.bump(h,.35,.0022),coat=k.math('MULTIPLY',k.math('SUBTRACT',1,dmg),.35),coat_rough=.18))

def m_metal(name,col,rough=.28,tarnish=(.12,.06,.02),amt=.6,brushed=None,seed=0,mt=.97):
    k=N(name); o=k.scale(k.obj(),1,(seed*2.3,0,seed)); big=k.noise(o,9,6,.62); fine=k.noise(o,70,4,.6)
    e=k.math('MULTIPLY',k.wear(.004),5)
    c=k.mix(k.math('MULTIPLY',k.maprange(big,.42,.68),amt),col,tarnish); c=k.mix(k.math('MULTIPLY',k.maprange(fine,.55,.75),amt*.5),c,tarnish)
    c=k.mix(k.math('MINIMUM',e,.7),c,tuple(min(1,x*1.25+.08) for x in col))
    h=fine
    if brushed: h=k.noise(k.scale(o,brushed),1,3)
    r=k.math('ADD',k.math('MULTIPLY',big,.32),rough-.12)
    return k.done(k.P(color=c,rough=r,metal=mt,normal=k.bump(h,.22,.0009)))

def m_galv(name='galv',seed=0):
    k=N(name); o=k.scale(k.obj(),1,(seed,0,0)); cell=k.voro(o,48,out='Color'); g=k.sep(cell)[0]; n=k.noise(o,7,6,.65); f=k.noise(o,60,4)
    c=k.mix(g,(.42,.45,.47),(.72,.75,.77)); rs=k.maprange(k.math('ADD',k.math('MULTIPLY',n,.75),k.math('MULTIPLY',f,.35)),.63,.71); c=k.mix(k.math('MULTIPLY',rs,.9),c,(.23,.085,.03))
    return k.done(k.P(color=c,rough=k.math('ADD',k.math('MULTIPLY',g,.16),k.math('ADD',.26,k.math('MULTIPLY',rs,.4))),metal=k.math('SUBTRACT',1,k.math('MULTIPLY',rs,.8)),normal=k.bump(f,.2,.001)))

def m_plain(name,col,rough=.5,metal=0,bump=.2,scale=60,var=.35,**kw):
    k=N(name); o=k.obj(); n=k.noise(o,scale*.15,5,.6); f=k.noise(o,scale,4)
    c=k.mix(k.maprange(k.math('ADD',k.math('MULTIPLY',n,.6),k.math('MULTIPLY',f,.4)),.35,.65),tuple(x*(1-var) for x in col),tuple(min(1,x*(1+var*.6)) for x in col))
    return k.done(k.P(color=c,rough=rough,metal=metal,normal=k.bump(f,bump,.002),**kw))

def m_wood(name,a=(.30,.15,.06),b=(.11,.045,.018),axis=0,scale=1.,wet=0,seed=0):
    k=N(name); o=k.scale(k.obj(),1,(seed*1.7,seed*.9,seed)); rnd=k.n('ObjectInfo').outputs['Random']
    o=k.n('VectorMath',operation='ADD',i={0:o,1:k.comb(k.math('MULTIPLY',rnd,17),k.math('MULTIPLY',rnd,31),k.math('MULTIPLY',rnd,9))}).outputs[0]
    s=[13*scale]*3; s[axis]=.8*scale; g=k.noise(k.scale(o,s),1,6,.6,.9); s2=[95*scale]*3; s2[axis]=2.5*scale; f=k.noise(k.scale(o,s2),1,4,.6)
    c=k.mix(k.maprange(g,.36,.66),b,a); c=k.mix(k.math('MULTIPLY',k.maprange(f,.5,.7),.55),c,tuple(x*.45 for x in b)); c=k.mix(k.math('MULTIPLY',rnd,.35),c,tuple(x*.55 for x in a))
    return k.done(k.P(color=c,rough=.62-.3*wet,normal=k.bump(k.math('ADD',k.math('MULTIPLY',g,.6),f),.5,.003)))

def m_stone(name,a=(.34,.31,.27),b=(.13,.12,.11),moss=.6,scale=1.,wet=0,fog=None):
    k=N(name); o=k.obj(); rnd=k.n('ObjectInfo').outputs['Random']
    o=k.n('VectorMath',operation='ADD',i={0:o,1:k.comb(k.math('MULTIPLY',rnd,37),k.math('MULTIPLY',rnd,11),0)}).outputs[0]
    n=k.noise(o,4*scale,8,.65); f=k.noise(o,28*scale,6,.7); cr=k.voro(k.n('VectorMath',operation='ADD',i={0:o,1:k.n('VectorMath',operation='SCALE',i={0:k.noise(o,6*scale,3,col=True),3:.12}).outputs[0]}).outputs[0],5*scale,'DISTANCE_TO_EDGE')
    c=k.mix(k.maprange(n,.33,.67),b,a); c=k.mix(k.math('MULTIPLY',k.maprange(f,.5,.72),.7),c,tuple(min(1,x*1.55) for x in a)); c=k.mix(k.math('MULTIPLY',rnd,.45),c,(.20,.15,.10))
    nz=k.sep(k.geo('Normal'))[2]
    ms=k.maprange(k.math('ADD',k.math('MULTIPLY',nz,.35),k.math('ADD',k.math('MULTIPLY',n,.7),k.math('MULTIPLY',f,.3))),.80-.12*moss,.9-.12*moss)
    if moss: c=k.mix(k.math('MULTIPLY',ms,.85),c,k.mix(f,(.035,.05,.012),(.16,.19,.04)))
    h=k.math('ADD',k.math('ADD',n,k.math('MULTIPLY',f,.35)),k.math('MULTIPLY',k.maprange(cr,0,.03),.25))
    return k.done(k.P(color=c,rough=k.math('SUBTRACT',.88,.5*wet),normal=k.bump(h,.7,.02/scale)),fog)
