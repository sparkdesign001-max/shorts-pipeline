"""People for the realistic look (MakeHuman figures, output is CC0). Each figure keeps the size of the toy one it replaces."""
from human import *
import mats as MT
MEN=['male_casualsuit01','male_casualsuit02','male_casualsuit03','male_casualsuit04','male_casualsuit05','male_casualsuit06']; WOMEN=['female_casualsuit01','female_casualsuit02','female_sportsuit01']
_people={}
class Person(Human):
    """shirt / trouser colours are washed over the clothes' own texture, so folds and seams stay"""
    def __init__(s,female,dark,old,suit,hair,hairc,shirt,pants,shoes):
        s.shirt,s.pants,s.hairc,s.suitn=shirt,pants,hairc,suit; ag='old' if old else 'young'; g='female' if female else 'male'; eth='african' if dark else 'caucasian'
        sk=f'{"old" if old else "young"}_{"darkskinned" if dark else "lightskinned"}_{g}_diffuse.png'
        super().__init__(((f'{eth}-{g}-{ag}',1.),(f'universal-{g}-{ag}-averagemuscle-averageweight',1.)),sk,suit,shoes,False,hair)
        s.floor=min(P[:,2].min() for o,P,w in s.parts if o.name.startswith('shoes')); s.top=max(P[:,2].max() for o,P,w in s.parts); s.rest={o:P for o,P,w in s.parts}
    def mat(s,kind,fn):
        if kind=='hair':
            k=N(kind); p=[os.path.join(q,f) for q,_,fs in os.walk(os.path.dirname(f'{MH}/{fn}')) for f in fs if f.endswith('.png') and 'diffuse' in f] or [os.path.join(q,f) for q,_,fs in os.walk(os.path.dirname(f'{MH}/{fn}')) for f in fs if f.endswith('.png')]
            t=tex(k,sorted(p)[0]); l=k.maprange(k.n('RGBToBW',i={0:t.outputs[0]}).outputs[0],.0,.35); return k.done(k.shade(t.outputs['Alpha'],k.n('BsdfTransparent').outputs[0],k.P(color=k.mix(l,MT.mul(s.hairc,.35),MT.mul(s.hairc,1.5)),rough=.42)))
        if kind!='suit': return super().mat(kind,fn)
        k=N(kind); d=os.path.dirname(f'{MH}/{fn}'); fs=sorted(os.path.join(q,f) for q,_,l in os.walk(d) for f in l if f.endswith('.png')); p=[f for f in fs if 'diffuse' in f] or [f for f in fs if 'normal' not in f and 'thumb' not in f]
        t=tex(k,p[0]); l=k.n('RGBToBW',i={0:t.outputs[0]}).outputs[0]; h=k.n('Attribute',attribute_name='h').outputs['Fac']; up=k.maprange(h,-.004,.004)
        c=k.mix(up,s.pants,s.shirt); logo=any(x in fn for x in('casualsuit02','casualsuit04','female_casualsuit')); shade=k.maprange(l,.02,.45,*((.93,1.05) if logo else (.55,1.25))); c=k.mix(1.,c,k.comb(shade,shade,shade),'MULTIPLY'); o=k.obj(); f=k.noise(o,55,5,.65); fab=k.noise(o,420,2); nrm=None
        nm=[f2 for f2 in fs if 'normal' in f2]
        if nm: nn=k.n('NormalMap'); k.put(nn.inputs['Color'],tex(k,nm[0],True).outputs[0]); k.put(nn.inputs['Strength'],1.3); nrm=nn.outputs[0]
        return k.done(k.P(color=c,rough=.82,sheen=.15,normal=k.bump(k.math('ADD',f,k.math('MULTIPLY',fab,.8)),.22,.002,nrm)))
    def add_part(s,name,co,fv,fu,uv,w,mat,hide):
        super().add_part(name,co,fv,fu,uv,w,mat,hide)
        if name=='suit':
            o,P,_=s.parts[-1]; z=P[:,2]; at=o.data.attributes.new('h','FLOAT','POINT'); hip=cv(s.base[:,:]).max(0)[2]; H0=cv(s.base).min(0)[2]; at.data.foreach_set('value',(z-(H0+(.60 if s.suitn in('male_casualsuit01','female_sportsuit01') else .535)*(hip-H0))).astype(np.float32))
    def aim(s,b,d):
        c=s.pt(b,s.tail[b])-s.pt(b,s.head[b]); s.turn(b,rotto(c,np.asarray(d,float)),s.pt(b,s.head[b]))
    def pose(s,arms='down',sit=False,t=0,hold=None,look=0,phase=0):
        """figure's own frame, faces -y. hold = points (in this frame, metres) for the two hands"""
        X=(1,0,0); Z=(0,0,1); br=math.sin(t*1.7+phase); r={'spine03':Rot(X,.7*br+(4 if hold is not None else 0)),'spine01':Rot(X,-.5*br+(5 if hold is not None else 0)),'neck01':Rot(Z,6*math.sin(t*.5+phase)+look*.5),'head':Rot(Z,5*math.sin(t*.5+phase+.6)+look*.5)@Rot(X,2*br+(6 if hold is not None else 0))}
        s.fk(r)
        for sd,sg in(('L',1),('R',-1)):
            if sit:
                s.aim('upperleg01.'+sd,(sg*.16,-1,-.06)); s.aim('lowerleg01.'+sd,(sg*.03,-.12,-1)); 
            if hold is not None:
                tg=np.asarray(hold[0 if sd=='L' else 1],float); s.ik('upperarm01.'+sd,'lowerarm01.'+sd,'wrist.'+sd,tg+np.array([0,.07,.02]),s.pt('upperarm01.'+sd,s.head['upperarm01.'+sd])+np.array([sg*.75,.35,-.7])); curl=52
            else:
                a=arms if arms!='wave' else('up' if sd=='R' else 'down'); w=.10*br
                u,l=dict(down=((sg*.20,.02,-1),(sg*.10,-.26,-1)),up=((sg*.55,-.10,.9),(sg*.16+(.35*math.sin(t*7+phase) if arms=='wave' else 0),-.12,1)),out=((sg*1,-.10,-.10+w*.4),(sg*1,-.30,.12)))[a]
                s.aim('upperarm01.'+sd,u); s.aim('lowerarm01.'+sd,l); curl=16
            for f in range(2,6):
                for j in(1,2,3):
                    b=f'finger{f}-{j}.{sd}'; G=s.G[b][:3,:3]; d=G@(s.tail[b]-s.head[b]); k=s.head['finger3-1.'+sd]-s.head['wrist.'+sd]; q=s.head['finger2-1.'+sd]-s.head['finger5-1.'+sd]; n=s.G['wrist.'+sd][:3,:3]@(np.cross(k,q)*(-sg)); ax=np.cross(d,n); ax/=np.linalg.norm(ax)+1e-9; s.turn(b,Rot(ax,curl*(.8+.1*f)),s.pt(b,s.head[b]))
        s.apply(np.eye(4))
HAIRS=['short01','short02','short03','short04']; HAIRF=['bob01','long01','ponytail01','bob02']
def person(p,i):
    """(Person or a finished copy, scale) for a figure spec; the same look is only built once"""
    skin=MT.hsv(p.get('skin') or '#c98b5e'); dark=skin[2]<.62; hs=str(p.get('shirt') or '#f2b632'); hc=p.get('hair') or '#2a1d17'; seed=sum(map(ord,hs+hc))
    fem=p.get('gender')=='female' or (p.get('gender') is None and (seed%5 in(0,2) or MT.hsv(hs)[0]>285)); grey=MT.hsv(hc)[1]<.15 and MT.hsv(hc)[2]>.45
    return Person(fem,dark,grey,(WOMEN[seed%2] if fem else MEN[seed%len(MEN)]),(HAIRF if fem else HAIRS)[seed%4],MT.rgb(hc),MT.rgb(hs),MT.rgb(p.get('pants') or '#3557a8'),'shoes0%d'%(1+seed%2 if not fem else 3))
