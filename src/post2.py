"""post2.py FRAMES OUT.mp4 MUSIC [f1,f2,.. = stills into OUT dir]. Fixed camera race: labels, year, timeline and music."""
import sys,os,math,subprocess
B=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for q in ('..','.'): sys.path.insert(0,os.path.join(B,q,'render-tools','py'))
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
import imageio_ffmpeg,json
FF=imageio_ffmpeg.get_ffmpeg_exe(); FD,OUT,MUS=sys.argv[1:4]; TR=json.load(open(B+'/track.json')); TL=json.load(open(B+'/tl.json')); END=TL['end']; N=round(END*30)
_f={}
def ft(s): return _f.setdefault(s,ImageFont.truetype(B+'/src/Nunito-Black.ttf',s))
COL=dict(coal='#c3cad6',gas='#ff7a45',hydro='#3b9bff',nuclear='#a77bff',oil='#c98a55',wind='#25d3b6',solar='#ffc21a'); IDS=list(COL); rgb=lambda h:tuple(int(h[i:i+2],16) for i in(1,3,5))
val=lambda f,k:TR[f]['L'][k][3]
def order(f): return sorted(IDS,key=lambda k:-val(f,k))
def passes():
    """[(frame, passer, passed)] taken from the data"""
    out=[]
    for f in range(1,N):
        for a in IDS:
            for b in IDS:
                if a!=b and val(f-1,a)<=val(f-1,b) and val(f,a)>val(f,b): out.append((f,a,b))
    return out
PASS=passes()
# smooth rank position, so a chip slides when its tower overtakes another
LUT=[min(255,max(0,round(255*(min(1,max(0,((i/255-.5)*1.08+.5)))**(1/1.10))))) for i in range(256)]*3
def look(im): return ImageEnhance.Color(im.point(LUT)).enhance(1.22)
BASEIM=None
import numpy as np
from PIL import ImageFilter
REF=None
def slivers(d,most=90):
    """keep only small separate dark shapes, so whole trees and towers are left alone"""
    left=set(zip(*map(lambda q:q.tolist(),np.nonzero(d)))); out=np.zeros(d.shape,bool)
    while left:
        st=[left.pop()]; c=list(st)
        while st:
            y,x=st.pop()
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    n=(y+dy,x+dx)
                    if n in left: left.remove(n); st.append(n); c.append(n)
        if len(c)<=most: out[tuple(zip(*c))]=True
    return out
def clean(im):
    """paint out the tiny black slivers that sit in the hazy far trees; they never move, so the first frame shows where they are"""
    global REF
    if REF is None:
        r=Image.open(f"{FD}/{os.environ.get('REF','00000')}.jpg").convert('RGB'); m=r.filter(ImageFilter.MedianFilter(15)); a=np.asarray(r).astype(int); b=np.asarray(m).astype(int); la,lb=a.mean(2),b.mean(2)
        k=slivers(la<118)&(lb>122); k[540:]=False; k=np.asarray(Image.fromarray((k*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0; REF=(a,b,k); print('specks: pixels painted out',int(k.sum()))
    a,b,k=REF; x=np.asarray(im).copy(); q=k&(np.abs(x.astype(int)-a).max(2)<26); x[q]=b[q]; return Image.fromarray(x)
def load(f):
    global BASEIM
    im=Image.open(f'{FD}/{f:05d}.jpg').convert('RGB')
    if im.size==(1080,1010):
        if BASEIM is None: BASEIM=Image.open(FD+'/base.jpg').convert('RGB')
        q=BASEIM.copy(); q.paste(clean(im),(0,340)); return q
    im=Image.open(f'{FD}/{f:05d}.jpg').convert('RGB'); return im if im.size==(1080,1920) else im.resize((1080,1920),Image.LANCZOS)
def text(d,xy,tx,s,fill,a=1,anchor='mm',w=5): d.text(xy,tx,font=ft(s),fill=(*fill,int(255*a)),anchor=anchor,stroke_width=w,stroke_fill=(12,16,24,int(215*a)))
BASE=float(os.environ.get('BASE','1345'))
def draw(im,f):
    r=TR[f]; ov=Image.new('RGBA',im.size); d=ImageDraw.Draw(ov); W=(255,255,255); G=(255,214,64); rk=order(f)
    text(d,(540,178),'What Powers the World?',74,W); text(d,(540,244),'Electricity made each year, in terawatt-hours (TWh)',33,(235,240,248),w=4)
    for k,(x,y,ppm,v) in r['L'].items():
        c=rgb(COL[k]); g=max([0]+[1-(f-p)/30 for p,a,_ in PASS if a==k and 0<=f-p<30]); y-=30
        text(d,(x,y),f'{v:,.0f}' if v>=1 else '~0',round(36*(1+.22*g)),W if g<=0 else tuple(round(255+(q-255)*g) for q in c),w=5)
        d.rounded_rectangle((x-61,BASE,x+61,BASE+92),16,fill=(14,18,28,225),outline=(*c,255),width=4+round(4*g))
        d.text((x,BASE+30),k.capitalize(),font=ft(28),fill=(*c,255),anchor='mm'); d.text((x,BASE+65),f'#{rk.index(k)+1}',font=ft(32),fill=(255,255,255,255),anchor='mm')
    text(d,(540,1518),str(int(r['y']+.001)),150,G,w=9); u=(r['y']-1985)/40
    d.rounded_rectangle((130,1608,950,1618),5,fill=(12,16,24,170)); d.rounded_rectangle((130,1608,130+820*u,1618),5,fill=(*G,255)); d.ellipse((130+820*u-15,1598,130+820*u+15,1628),fill=(*G,255),outline=(12,16,24,255),width=4)
    for x,s,q in((130,'1985',28),(950,'2025',28),(540,'Data: Our World in Data (Ember, Energy Institute)',24)): text(d,(x,1652),s,q,(235,240,248),w=3)
    im.paste(ov,(0,0),ov); return im
if __name__=='__main__':
    if len(sys.argv)>4:
        print([(p,a,b,round(TR[p]['y'],1)) for p,a,b in PASS]); print({k:[round(q) for q in v[:3]] for k,v in TR[N-1]['L'].items()}); os.makedirs(OUT,exist_ok=True)
        for f in map(int,sys.argv[4].split(',')): draw(look(load(f)),f).save(f'{OUT}/{f:05d}.jpg',quality=92)
        sys.exit()
    p=subprocess.Popen([FF,'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','30','-i','-','-i',MUS,'-filter_complex',f'[1:a]atrim=0:{END},aresample=48000,loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=in:d=0.15,afade=t=out:st={END-1.6}:d=1.6[a]','-map','0:v','-map','[a]','-c:v','libx264','-preset','medium','-crf','18','-maxrate','12M','-bufsize','24M','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-t',str(END),'-movflags','+faststart',OUT],stdin=subprocess.PIPE)
    for f in range(N): p.stdin.write(draw(look(load(f)),f).tobytes())
    p.stdin.close(); sys.exit(p.wait())
