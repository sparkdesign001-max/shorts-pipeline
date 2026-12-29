"""post.py FRAMES OUT.mp4 [f1,f2,.. = stills into OUT dir]"""
import sys,os,json,subprocess
B=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,os.path.join(B,'..','render-tools','py'))
from PIL import Image,ImageDraw,ImageFont
import imageio_ffmpeg
FF=imageio_ffmpeg.get_ffmpeg_exe(); FD,OUT=sys.argv[1:3]; TR=json.load(open(B+'/track.json')); TL=json.load(open(B+'/tl.json')); W=TL['W']; ST=TL['st']; DU=TL['du']; N=round(TL['end']*30)
_f={}
def ft(s): return _f.setdefault(s,ImageFont.truetype(B+'/src/Nunito-Black.ttf',s))
COL=dict(coal='#c3cad6',gas='#ff7a45',hydro='#3b9bff',nuclear='#a77bff',oil='#c98a55',wind='#25d3b6',solar='#ffc21a'); NAME={k:k.capitalize() for k in COL}
FOC=[['solar'],['coal','hydro','nuclear'],['gas'],['solar'],['nuclear'],['solar'],['wind','oil','solar'],['solar'],['coal'],['coal','solar']]
def when(y,i): return next(f for f in range(int(ST[i]*30),N) if TR[f]['y']>=y-.02)/30
TAGS=[('Watch the sun','solar',.5,5.7),('Gas passes hydro and nuclear','gas',when(2000,2)-.35,when(2000,2)+.4),('2011: Fukushima','nuclear',when(2011,4),when(2011,4)+2.0),('About 90% cheaper in 10 years','solar',ST[5]+1.4,ST[5]+DU[5]+.1),
 ('Wind passes oil','wind',when(2017,6),when(2020,6)-.1),('Solar passes oil','solar',when(2020,6),when(2020,6)+1.1),('Solar passes wind','solar',when(2025,7)-.6,ST[8]-.2),('33% of all electricity','coal',ST[8]+1.6,ST[8]+DU[8]+.1)]
def fmt(v): return 'almost 0' if v<1 else f'{v:,.0f}'
def shadowed(d,xy,tx,f,fill,a,anchor='mm',w=5): d.text(xy,tx,font=f,fill=(*fill,int(255*a)),anchor=anchor,stroke_width=w,stroke_fill=(12,16,24,int(215*a)))
rgb=lambda h:tuple(int(h[i:i+2],16) for i in(1,3,5))
def draw(im,f):
    t=f/30; r=TR[f]; ov=Image.new('RGBA',im.size); d=ImageDraw.Draw(ov); sh=r['s']
    shadowed(d,(540,178),'What Powers the World?',ft(74),(255,255,255),1); shadowed(d,(540,244),'Electricity made each year, in terawatt-hours (TWh)',ft(33),(235,240,248),1,w=4)
    for k,(x,y,ppm,v) in sorted(r['L'].items(),key=lambda e:e[1][2]):
        z=min(1.45,max(.80,ppm/165)); foc=k in FOC[sh]; a=min(1,max(0,(x-45)/50),max(0,(1035-x)/50)); y=max(302+92*z,y)-14
        if a<=0 or y>1240: continue
        fn,fv=ft(round(32*z)),ft(round(44*z)); val=fmt(v); val=val if val[0]!='a' or z>1.15 else '~0'
        w=max(fn.getlength(NAME[k]),fv.getlength(val))+26*z; h=92*z; c=rgb(COL[k]); x=min(1060-w/2,max(20+w/2,x))
        d.rounded_rectangle((x-w/2,y-h,x+w/2,y),14*z,fill=(14,18,28,int((225 if foc else 165)*a)),outline=(*c,int(255*a)) if foc else None,width=5)
        d.text((x,y-h*.72),NAME[k],font=fn,fill=(*c,int(255*a)),anchor='mm'); d.text((x,y-h*.31),val,font=fv,fill=(255,255,255,int(255*a)),anchor='mm')
    for tx,k,a,b in TAGS:
        if a<=t<=b:
            q=max(0,min(1,(t-a)/.16,(b-t)/.12)); s=ft(46); w=s.getlength(tx)+60; c=rgb(COL[k]); y=1262+14*(1-q); d.rounded_rectangle((540-w/2,y-40,540+w/2,y+40),40,fill=(*c,int(255*q))); d.text((540,y),tx,font=s,fill=(16,18,26,int(255*q)),anchor='mm')
    for tx,a,b in W:
        if a<=t<b: shadowed(d,(540,1372),tx,ft(round(84*(.90+.10*min(1,(t-a)/.09)))),(255,255,255),1,w=9)
    shadowed(d,(540,1500),str(int(r['y']+.02)),ft(136),(255,214,64),1,w=9); u=(r['y']-1985)/40
    d.rounded_rectangle((130,1588,950,1598),5,fill=(12,16,24,170)); d.rounded_rectangle((130,1588,130+820*u,1598),5,fill=(255,214,64,255)); d.ellipse((130+820*u-15,1578,130+820*u+15,1608),fill=(255,214,64,255),outline=(12,16,24,255),width=4)
    shadowed(d,(130,1632),'1985',ft(28),(235,240,248),1,w=3); shadowed(d,(950,1632),'2025',ft(28),(235,240,248),1,w=3); shadowed(d,(540,1632),'Data: Our World in Data (Ember, Energy Institute)',ft(24),(235,240,248),1,w=3)
    im.paste(ov,(0,0),ov); return im
VF='eq=saturation=1.22:contrast=1.07:gamma=1.07'
def grade(): return ['-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','30','-i','-']
def load(f):
    im=Image.open(f'{FD}/{f:05d}.jpg').convert('RGB'); return im if im.size==(1080,1920) else im.resize((1080,1920),Image.LANCZOS)
from PIL import ImageEnhance
LUT=[min(255,max(0,round(255*(min(1,max(0,((i/255-.5)*1.08+.5)))**(1/1.10))))) for i in range(256)]*3
def look(im): return ImageEnhance.Color(im.point(LUT)).enhance(1.22)
if __name__=='__main__':
    if len(sys.argv)>3:
        os.makedirs(OUT,exist_ok=True)
        for n,f in enumerate(map(int,sys.argv[3].split(','))): draw(look(load(f)),f).save(f'{OUT}/{n:02d}.jpg',quality=92)
        sys.exit()
    p=subprocess.Popen([FF,'-v','error','-y',*grade(),'-i',B+'/chart-version.mp4','-f','lavfi','-i','anoisesrc=c=brown:r=48000:a=0.5:seed=4','-filter_complex',f"[1:a]aresample=48000[v];[2:a]highpass=f=120,lowpass=f=1400,tremolo=f=0.13:d=0.5,volume=0.05[w];[v][w]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=out:st={TL['end']-.5}:d=0.5[a]",'-map','0:v','-map','[a]','-c:v','libx264','-preset','medium','-crf','18','-maxrate','12M','-bufsize','24M','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-t',str(TL['end']),'-movflags','+faststart',OUT],stdin=subprocess.PIPE)
    last=None
    for f in range(N):
        if os.path.exists(f'{FD}/{f:05d}.jpg'): last=load(f)
        else: print('missing',f)
        p.stdin.write(draw(look(last),f).tobytes())
    p.stdin.close(); sys.exit(p.wait())
