"""post.py FRAMES_DIR OUT.mp4 AUDIO.wav CAPTIONS.ass [every]: labels over the frames, captions, sound."""
import sys,os,subprocess,numpy as np; from scene import *
from PIL import Image,ImageDraw,ImageFont,ImageFilter
FD,OUT,AUD,ASS=sys.argv[1:5]; every=int(sys.argv[5]) if len(sys.argv)>5 else 1
FONTS='/home/user/shorts-pipeline/animate/fonts'; ft=ImageFont.truetype(FONTS+'/Nunito-Black.ttf',40)
reset(); c=cam(); C.scene.render.resolution_x,C.scene.render.resolution_y=1080,1920
class SM: pass
st=SM(); st.c=c; 
def info(f):
    t=f/FPS; sh,end=shot_at(t); u=(t-sh[1])/(end-sh[1]); a,b=sh[3],sh[4]; e=u if sh[0] not in 'CF' else u*u*(3-2*u); L=lambda p,q:Vector([x+(y-x)*e for x,y in zip(p,q)])
    loc=L(a[0],b[0]); look=L(a[1],b[1]); h=.0045 if sh[0]!='N' else .008; loc.x+=h*noise.noise(Vector((t*.7,1,0))); loc.z+=h*noise.noise(Vector((t*.7,2,0)))
    R=(look-loc).to_track_quat('-Z','Y').to_matrix(); lens=a[2]+(b[2]-a[2])*e; s=lift(t); op=hist(t)[1]; pv=1-op; foot=op
    if sh[0]=='K': pv=ss(24.95,25.6,t)
    if sh[0]=='I': foot=ss(18.95,19.6,t)
    def pr(p):
        q=R.transposed()@(Vector(p)-loc); k=lens/36*1920/-q.z; return 540+q.x*k,960-q.y*k
    return dict(t=t,n=sh[0],pz=PZ0+s*TRAVEL,s=s,pv=pv,foot=foot,pr=pr,look=look)
S0=dict(pivot=Vector((-ARM,0,1.40)),grip=Vector((-1.16,0,-.385))); gp=lambda i:grip_world(S0,i['s'])
lv=lambda t:-.02+.10+.70*ss(29.25,30.35,t)
LB=[('no motor',.25,1.45,lambda i:(.10,-.10,1.09),(150,-170)),('no power',1.75,3.1,lambda i:gp(i)+Vector((.25,0,.10)),(40,-300)),
 ('long pipe',4.0,5.4,lambda i:(.085,0,i['look'].z+.12),(230,-60)),('groundwater',6.35,7.95,lambda i:(.40,-.03,-4.98),(-40,-190)),
 ('piston',8.25,9.35,lambda i:(.113,0,i['pz']),(200,130)),('one-way valve',9.5,10.8,lambda i:(.085,0,i['pz']+.053+.05*i['pv']),(170,-190)),
 ('steel rod',11.35,12.45,lambda i:(.012,0,min(i['look'].z+.1,-.6)),(230,-90)),('push down',13.75,15.0,lambda i:gp(i)+Vector((.05,-.1,0)),(190,170)),
 ('piston goes up',15.35,16.7,lambda i:(.113,0,i['pz']),(190,150)),('water rises',16.95,18.3,lambda i:(-.075,0,i['pz']+.27),(-190,-150)),
 ('valve no. 2 opens',19.2,20.9,lambda i:(.088,0,ZC+.04+.048*i['foot']),(120,-330)),('fresh groundwater',21.15,23.05,lambda i:(-.17,0,ZC-.20),(-90,230)),
 ('handle rises',23.4,24.6,lambda i:gp(i)+Vector((.05,-.1,0)),(180,210)),('piston slides down',24.95,26.3,lambda i:(.113,0,i['pz']),(120,230)),
 ('its valve opens',26.4,27.65,lambda i:(-.085,0,i['pz']+.053+.05*i['pv']),(-150,-210)),('water slips above',27.75,29.1,lambda i:(.075,0,i['pz']+.17),(120,-220)),
 ('water climbs',29.45,31.0,lambda i:(.03,0,lv(i['t'])),(-230,60)),('out of the spout',31.35,32.8,lambda i:(.44,-.045,.655),(-260,150))]
def draw(im,i):
    ov=Image.new('RGBA',(1080,1920)); d=ImageDraw.Draw(ov); hit=False
    for tx,a,b,fn,(dx,dy) in LB:
        t=i['t']
        if not a<=t<=b or shot_at(a)[0][0]!=i['n']: continue
        hit=True; k=min(1,(t-a)/.18,(b-t)/.14); k=max(0,k); x,y=i['pr'](fn(i)); w=ft.getlength(tx)+44; X=min(1080-50-w/2,max(50+w/2,x+dx)); Y=min(1430,max(470,y+dy)); al=int(255*k); g=1-(1-k)**3
        px,py=x+(X-x)*g,y+(Y-y)*g; d.line((x,y,px,py),fill=(20,20,22,al),width=8); d.line((x,y,px,py),fill=(255,255,255,al),width=4); d.ellipse((x-11,y-11,x+11,y+11),fill=(20,20,22,al)); d.ellipse((x-7,y-7,x+7,y+7),fill=(255,255,255,al))
        d.rounded_rectangle((X-w/2,Y-34,X+w/2,Y+34),20,fill=(24,22,26,int(235*k))); d.text((X,Y+1),tx,font=ft,fill=(255,255,255,al),anchor='mm')
    if hit: im.paste(ov,(0,0),ov)
    return im
if os.environ.get('STILLS'):
    for f in map(int,os.environ['STILLS'].split(',')):
        q=min((abs(int(x[:5])-f),x) for x in os.listdir(FD))[1]; f=int(q[:5]); draw(Image.open(f'{FD}/{q}').convert('RGB').resize((1080,1920)),info(f)).resize((270,480)).save(f'lab_{len(os.listdir("lab")):02d}.jpg') if False else draw(Image.open(f'{FD}/{q}').convert('RGB').resize((1080,1920)),info(f)).resize((270,480)).save(f'lab/{f:05d}.jpg')
    os._exit(0)
N=1096
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r',str(FPS/every),'-i','-','-i',AUD,'-vf',f"eq=saturation=1.2:contrast=1.07:gamma=1.02,ass='{ASS}':fontsdir='{FONTS}'",'-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','192k','-ar','48000','-shortest','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
last=None
for f in range(0,N,every):
    q=f'{FD}/{f:05d}.jpg'
    if os.path.exists(q): last=Image.open(q).convert('RGB')
    else: print('missing',f)
    im=last.resize((1080,1920),Image.LANCZOS) if last.size!=(1080,1920) else last.copy()
    p.stdin.write(draw(im,info(f)).tobytes())
p.stdin.close(); p.wait(); os._exit(0)
