"""Materials for the realistic look. A spec only says a colour or a name; what it becomes (enamel, wood, metal, glass...)
depends on the colour, the kind of part and its size. Every material also listens to two per-object controls, so parts can
glow or change colour during a shot: object colour = glow (rgb, strength in alpha), custom property "tint" = (r, g, b, amount)."""
from lib import *
import colorsys,os,json
def lin(c): return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
CSS=dict(white='#ffffff',black='#000000',red='#ff0000',green='#008000',blue='#0000ff',yellow='#ffff00',orange='#ffa500',gold='#ffd700',silver='#c0c0c0',gray='#808080',grey='#808080',pink='#ffc0cb',purple='#800080',brown='#a52a2a',tan='#d2b48c',cyan='#00ffff',magenta='#ff00ff',lime='#00ff00',navy='#000080',teal='#008080',maroon='#800000',beige='#f5f5dc',ivory='#fffff0',coral='#ff7f50',salmon='#fa8072',skyblue='#87ceeb',darkgreen='#006400')
def srgb(c,d='#cccccc'):
    c=str(c or d).strip().lower(); c=CSS.get(c,c)
    import re
    m=re.match(r'rgba?\(([^)]+)\)',c)
    if m: v=[float(x) for x in re.split(r'[ ,/]+',m[1].strip())[:3]]; return tuple(x/255 for x in v)
    c=c.lstrip('#')
    if len(c) in(3,4): c=''.join(x*2 for x in c[:3])
    try: return tuple(int(c[i:i+2],16)/255 for i in(0,2,4))
    except ValueError: return srgb(d) if d!=c else (.8,.8,.8)
def rgb(c,d='#cccccc'): return tuple(lin(x) for x in srgb(c,d))
def hsv(c): h,s,v=colorsys.rgb_to_hsv(*srgb(c)); return h*360,s,v
def mul(c,k): return tuple(min(1,x*k) for x in c)
def mixc(a,b,k): return tuple(x+(y-x)*k for x,y in zip(a,b))
NAMED=dict(grass='#6fb33f',dirt='#8a5a36',wood='#9a5b2e',darkwood='#6b3d1f',brick='#b5563c',stone='#b9b4ab',roof='#c9562e',copper='#d99a4e',brass='#d8a13a',steel='#9aa3ad',iron='#5c6168',water='#3e8fd6',glass='#cfe8ff',concrete='#c9c6bf',asphalt='#4a4d52',white='#f4f1ea',black='#26262a',red='#d8453b',blue='#3f6fd8',yellow='#f4c430',green='#4f9a3a',orange='#ef8a2f',plastic='#e8e8e8',rubber='#2c2c2e',leather='#7a4526',cloth='#d8cfc0',rust='#8a4a26',gold='#ffcf5a',galvanized='#b9bfc4')
ANIM=[]          # value nodes that follow the reel's clock

def finish(k,c,glow=None,gs=0,fog=None,**kw):
    tn=k.n('Attribute',attribute_type='OBJECT',attribute_name='tint'); ta=k.n('Attribute',attribute_type='OBJECT',attribute_name='tintk').outputs['Fac']
    c=k.mix(ta,c,tn.outputs['Color']); oi=k.n('ObjectInfo'); s=oi.outputs['Alpha']
    e=k.n('Emission',i={0:oi.outputs['Color'],1:s}).outputs[0]
    p=k.P(color=c,**kw); surf=k.n('AddShader',i={0:p,1:e}).outputs[0]
    if glow: surf=k.n('AddShader',i={0:surf,1:k.n('Emission',i={0:glow,1:gs}).outputs[0]}).outputs[0]
    return surf
def coords(k,sc,axis=None):
    rnd=k.n('ObjectInfo').outputs['Random']; o=k.scale(k.obj(),sc)
    return k.n('VectorMath',operation='ADD',i={0:o,1:k.comb(k.math('MULTIPLY',rnd,17),k.math('MULTIPLY',rnd,31),k.math('MULTIPLY',rnd,9))}).outputs[0]

pale=lambda c:max(0.,min(1.,(min(c[:3])-.35)/.4))     # white shows every stain, so it gets fewer
def enamel(name,c,sc,gl,wear=.5,rough=.34,coat=.35):
    k=N(name); o=coords(k,sc); big=k.noise(o,3.2,5); fine=k.noise(o,24,5,.65)
    ed=k.maprange(k.math('SUBTRACT',k.math('ADD',k.math('MULTIPLY',k.wear(.010/sc),7*wear),k.math('MULTIPLY',k.math('SUBTRACT',fine,.5),.9)),.42),0,.18)
    col=k.mix(k.maprange(big,.33,.68),mul(c,.74+.17*pale(c)),c); col=k.mix(k.math('MULTIPLY',k.maprange(fine,.5,.78),.28),col,tuple(min(1,x*1.2+.02) for x in c))
    run=k.noise(k.scale(o,(16,16,1.1)),1,4); col=k.mix(k.math('MULTIPLY',k.maprange(run,.55,.76),.22*wear*2*(1-.65*pale(c))),col,mul(c,.32))
    col=k.mix(k.math('MULTIPLY',ed,.8*wear),col,mixc(mul(c,.5),(.34,.31,.28),.7))
    r=k.math('ADD',rough-.08,k.math('MULTIPLY',fine,.22)); h=k.math('ADD',k.math('MULTIPLY',fine,.5),big)
    return k,finish(k,col,**gl,rough=r,normal=k.bump(h,.16,.006/sc),coat=coat,coat_rough=.12)
def satin(name,c,sc,gl,rough=.55,sss=.0):
    k=N(name); o=coords(k,sc); big=k.noise(o,2.6,5); fine=k.noise(o,42,4,.6)
    col=k.mix(k.maprange(big,.32,.7),mul(c,.80+.13*pale(c)),c)
    kw=dict(sss=sss,sssr=(1,.5,.35),ssss=.12/sc) if sss else {}
    return k,finish(k,col,**gl,rough=k.math('ADD',rough-.1,k.math('MULTIPLY',fine,.2)),normal=k.bump(k.math('ADD',fine,k.math('MULTIPLY',big,.6)),.22,.004/sc),spec=.45,**kw)
def metal(name,c,sc,gl,rough=.27,tarn=.45,mt=.96):
    k=N(name); o=coords(k,sc); big=k.noise(o,5,6,.62); fine=k.noise(o,46,4,.6); br=k.noise(k.scale(o,(90,90,2.2)),1,3)
    e=k.math('MULTIPLY',k.wear(.008/sc),4); col=k.mix(k.math('MULTIPLY',k.maprange(big,.42,.7),tarn),c,mixc(mul(c,.35),(.10,.055,.025),.4)); col=k.mix(k.math('MINIMUM',e,.6),col,tuple(min(1,x*1.2+.08) for x in c))
    r=k.math('ADD',rough-.13,k.math('ADD',k.math('MULTIPLY',big,.26),k.math('MULTIPLY',br,.10)))
    return k,finish(k,col,**gl,rough=r,metal=mt,normal=k.bump(k.math('ADD',fine,br),.13,.0022/sc))
def wood(name,c,sc,gl,axis=0,planks=0):
    k=N(name); o0=k.scale(k.obj(),sc); a=c; b=mixc(mul(c,.30),(.05,.02,.008),.35); joint=None
    rnd=k.n('ObjectInfo').outputs['Random']
    if planks:      # floor boards: a joint every so often across the grain, each board with its own grain and tone
        w=k.math('MULTIPLY',k.sep(o0)[1 if axis==0 else 0],planks); cell=k.math('FLOOR',w); fr=k.math('FRACT',w); joint=k.math('MINIMUM',fr,k.math('SUBTRACT',1,fr)); rnd=k.n('TexWhiteNoise',noise_dimensions='1D',i={'W':cell}).outputs[0]
    o=k.n('VectorMath',operation='ADD',i={0:o0,1:k.comb(k.math('MULTIPLY',rnd,17),k.math('MULTIPLY',rnd,31),k.math('MULTIPLY',rnd,9))}).outputs[0]
    s=[7.]*3; s[axis]=.55; g=k.noise(k.scale(o,s),1,6,.6,.9); s2=[60.]*3; s2[axis]=1.8; f=k.noise(k.scale(o,s2),1,4,.6)
    col=k.mix(k.maprange(g,.34,.66),b,a); col=k.mix(k.math('MULTIPLY',k.maprange(f,.5,.7),.5),col,mul(b,.6)); col=k.mix(k.math('MULTIPLY',rnd,.38),col,mul(a,.5))
    h=k.math('ADD',k.math('MULTIPLY',g,.6),f)
    if planks: j=k.maprange(joint,0,.035); col=k.mix(j,mul(b,.15),col); h=k.math('ADD',h,k.math('MULTIPLY',j,3))
    e=k.math('MINIMUM',k.math('MULTIPLY',k.wear(.012/sc),3),.5); col=k.mix(e,col,tuple(min(1,x*1.3+.03) for x in a))
    return k,finish(k,col,**gl,rough=k.math('ADD',.42,k.math('MULTIPLY',f,.25)),normal=k.bump(h,.42,.006/sc),spec=.4)
def mineral(name,c,sc,gl,rough=.86,crack=.3,grain=1.):
    k=N(name); o=coords(k,sc); n=k.noise(o,2.6,8,.65); f=k.noise(o,20,6,.7); g=k.noise(o,90,3,.6)
    col=k.mix(k.maprange(n,.33,.67),mul(c,.62),c); col=k.mix(k.math('MULTIPLY',k.maprange(f,.5,.72),.5),col,tuple(min(1,x*1.3+.02) for x in c)); col=k.mix(k.math('MULTIPLY',k.maprange(g,.56,.7),.35*grain),col,mul(c,.35))
    h=k.math('ADD',k.math('ADD',n,k.math('MULTIPLY',f,.4)),k.math('MULTIPLY',g,.12*grain))
    if crack: d=k.voro(o,3,'DISTANCE_TO_EDGE'); h=k.math('ADD',h,k.math('MULTIPLY',k.maprange(d,0,.02),crack))
    return k,finish(k,col,**gl,rough=rough,normal=k.bump(h,.5,.02/sc),spec=.3)
def bricks(name,c,sc,gl):
    k=N(name); s=k.sep(k.obj()); nz=k.geo('Normal'); o=k.obj(); w=k.math('ADD',s[0],s[1]); v=k.comb(w,s[2],0)
    t=k.n('TexBrick'); k.put(t.inputs['Vector'],v); k.put(t.inputs['Scale'],1.6); k.put(t.inputs['Mortar Size'],.012); k.put(t.inputs['Color1'],c); k.put(t.inputs['Color2'],mul(c,.55)); k.put(t.inputs['Mortar'],(.42,.39,.35)); f=k.noise(o,14,6,.7)
    col=k.mix(k.math('MULTIPLY',k.maprange(f,.4,.7),.35),t.outputs[0],mul(c,.35)); return k,finish(k,col,**gl,rough=.88,normal=k.bump(k.math('ADD',k.math('MULTIPLY',t.outputs[1],-1.5),f),.6,.02))
def glass(name,c,sc,gl,op):
    k=N(name); lw=k.n('LayerWeight',i={0:.32}).outputs['Fresnel']; n=k.noise(coords(k,sc),2,3)
    g=k.n('BsdfAnisotropic') if False else k.n('BsdfGlossy',i={0:(1,1,1),1:.03}); k.put(g.inputs['Normal'],k.bump(n,.05,.02/sc))
    t=k.n('BsdfTransparent',i={0:mixc((1,1,1),c,.05+.24*op)}).outputs[0]; body=k.shade(min(.75,op*op*.55),t,k.P(color=c,rough=.08))
    lp=k.n('LightPath').outputs['Is Shadow Ray']; s=k.shade(k.math('ADD',.05,k.math('MULTIPLY',lw,.75)),body,g.outputs[0]); s=k.shade(lp,s,k.n('BsdfTransparent',i={0:mixc((1,1,1),c,.35)}).outputs[0])
    oi=k.n('ObjectInfo'); s=k.n('AddShader',i={0:s,1:k.n('Emission',i={0:oi.outputs['Color'],1:oi.outputs['Alpha']}).outputs[0]}).outputs[0]
    if gl.get('glow'): s=k.n('AddShader',i={0:s,1:k.n('Emission',i={0:gl['glow'],1:gl['gs']*.4}).outputs[0]}).outputs[0]
    return k,s
def water_body(name,c,sc,gl,op=.85,flow=0):
    """clear water seen from outside: teal-blue, lit from inside, streaks that drift with the reel's clock"""
    k=N(name); o=k.scale(k.obj(),sc); t=k.val('t'); ANIM.append((k.vals['t'],1.)); s=k.sep(o)
    p=k.comb(s[0],k.math('ADD',s[1],k.math('MULTIPLY',t,.05)),k.math('SUBTRACT',s[2],k.math('MULTIPLY',t,flow)))
    w=k.noise(k.scale(p,3),1,3,col=True); q=k.n('VectorMath',operation='ADD',i={0:p,1:k.n('VectorMath',operation='SCALE',i={0:w,3:.15}).outputs[0]}).outputs[0]
    rn=k.noise(k.scale(q,(4,4,1.8 if flow else 4)),1,3,.5,.6); ca=k.math('POWER',k.maprange(k.math('ABSOLUTE',k.math('SUBTRACT',rn,.5)),0,.075,1,0),2)
    c=mixc(c,(.01,.20,.26),.35); lite=mixc(c,(.55,.92,.95),.55); big=k.noise(q,2.2,3)
    col=k.mix(k.maprange(big,.3,.7),mul(c,.55),c); col=k.mix(k.math('MULTIPLY',ca,.35),col,lite)
    surf=finish(k,col,**gl,rough=.05,normal=k.bump(k.math('ADD',big,k.math('MULTIPLY',ca,.12)),.25,.03/sc),emit=col,es=.25,spec=.5)
    return k,k.shade(min(.95,op+.05),k.n('BsdfTransparent',i={0:mixc((1,1,1),c,.6)}).outputs[0],surf)
def sea(name,c,sc,gl,wave=1.):
    k=N(name); o=k.geo('Position'); t=k.val('t'); ANIM.append((k.vals['t'],1.)); 
    p=k.n('VectorMath',operation='ADD',i={0:o,1:k.comb(k.math('MULTIPLY',t,.5),k.math('MULTIPLY',t,.25),k.math('MULTIPLY',t,.3))}).outputs[0]
    a=k.noise(k.scale(p,(.45,.22,.4)),1,4,.55,.6); b=k.noise(p,1.9,5,.6,.4); d=k.noise(p,7,4,.6); h=k.math('ADD',k.math('ADD',k.math('MULTIPLY',a,1.6),k.math('MULTIPLY',b,.55)),k.math('MULTIPLY',d,.13))
    deep=mixc(mul(c,.28),(.004,.05,.09),.45); lite=mixc(c,(.02,.35,.40),.35); f=k.maprange(h,.95,1.45); col=k.mix(f,deep,lite); foam=k.maprange(k.math('ADD',b,k.math('MULTIPLY',a,.55)),.96,1.08); foam=k.math('MULTIPLY',foam,k.maprange(k.noise(p,11,4,.7),.42,.6)); col=k.mix(k.math('MULTIPLY',foam,.7),col,(.8,.88,.9))
    return k,finish(k,col,**gl,rough=k.math('ADD',.04,k.math('MULTIPLY',foam,.5)),normal=k.bump(h,.55*wave,.35),spec=.6)
def emissive(name,c,g,s): k=N(name); return k,k.n('Emission',i={0:g,1:s}).outputs[0]

_cache={}
# "finish" on a part says what it is made of when the colour alone would be guessed wrong (a yellow cheese is not brass)
FINISH=dict(matte='satin',shiny='gloss',paint='enamel',metal='metal',wood='wood',stone='mineral',soft='flesh',plaster='plaster')
def mat(p,fallback='#cccccc',kind='box',size=(1,1,1),role=None):
    name=p.get('material') or p.get('color') or fallback; hx=NAMED.get(name,name); op=p.get('opacity',{'water':.82,'glass':.28}.get(name,1)); op=1 if op is None else op
    big=max(.05,max(size)); sc=2**round(math.log2(min(16,max(.12,2.2/big)))); H,S,V=hsv(hx); c=rgb(hx); ax=int(np.argmax(size)); pl=0
    lum=.3*c[0]+.6*c[1]+.1*c[2]; flat=size[2]<.12*max(size[0],size[1])
    if role: st=role
    elif p.get('finish') in FINISH: st=FINISH[p['finish']]
    elif op<.72 and name!='water': st='glass'
    elif name=='water' or (op<1 and 180<H<225 and S>.35): st='water'
    elif name in('wood','darkwood'): st='wood'
    elif name in('stone','concrete','asphalt','dirt'): st='mineral'
    elif name in('steel','iron','copper','brass','gold','galvanized'): st='metal'
    elif name in('rubber','leather','cloth'): st='satin'
    elif name=='brick': st='brick'
    elif name=='rust': st='mineral'
    elif kind=='box' and 183<H<222 and S>.45 and flat and size[0]*size[1]>60: st='sea'
    elif kind in('gear','torus','coil','shaft','cylinder','lathe') and 28<=H<=47 and .42<S<.88 and .62<V<.97 and big<9: st='metal'; c=mixc(c,(.86,.55,.18),.55)
    elif kind in('box','cylinder') and 14<=H<=40 and .36<S<.88 and V<.80: st='wood'
    elif kind in('box',) and 14<=H<=42 and .30<S<.72 and V<.9 and max(size)>5*sorted(size)[1]*.6 : st='wood'
    elif kind in('gear','shaft','cylinder','torus','pipe','coil','ring','lathe') and S<.24 and .40<V<.88: st='metal'
    elif kind in('box','cone') and S<.24 and .45<V<.86 and max(size)<6: st='metal'
    elif kind in('box',) and S<.12 and V<.62 and size[0]*size[1]>40: st='mineral'
    elif kind in('sphere','cone') and 8<H<40 and .15<S<.6 and V>.6: st='flesh'
    elif kind=='box' and max(size)>9 and V>.6 and S<.35: st='plaster'
    elif V<.2: st='gloss'
    else: st='enamel'
    if st=='wood' and flat and size[0]*size[1]>18: pl=max(1,round(min(size[0],size[1])/ .9))/(sorted(size)[1]*sc)
    if st=='metal' and S<.3 and name not in('iron','copper','brass','gold'): c=mixc(c,(.62,.63,.65),.35)
    if name=='gold': c=(1.,.66,.22)
    if name=='brass': c=(.83,.52,.17)
    if name=='copper': c=(.90,.42,.20)
    gl=dict(glow=rgb(p['glow']),gs=.95) if p.get('glow') else {}
    key=(st,hx,op,sc,ax if st=='wood' else 0,round(pl,3),p.get('glow'))
    if key in _cache: return _cache[key]
    nm=f'{st}_{len(_cache)}'
    k,s={'glass':lambda:glass(nm,c,sc,gl,op),'water':lambda:water_body(nm,c,sc,gl,op),'wood':lambda:wood(nm,c,sc,gl,ax,pl),'mineral':lambda:mineral(nm,c,sc,gl),'plaster':lambda:mineral(nm,c,sc,gl,.8,0,.4),
      'metal':lambda:metal(nm,c,sc,gl,.42 if name=='iron' else .27,.6 if name=='iron' else .4),'satin':lambda:satin(nm,c,sc,gl,.7 if name!='leather' else .5),'brick':lambda:bricks(nm,c,sc,gl),'sea':lambda:sea(nm,c,sc,gl),
      'flesh':lambda:satin(nm,c,sc,gl,.5,.15),'gloss':lambda:satin(nm,c,sc,gl,.28),'enamel':lambda:enamel(nm,c,sc,gl)}[st]()
    m=k.done(s); m['style']=st; _cache[key]=m; return m
