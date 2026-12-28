from scene import *; import wave
SR=44100; n=int(36.53*SR); R=np.random.default_rng(2); T=np.arange(n)/SR
def filt(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(F*(1/(1+(f/hi)**6))*(1-1/(1+(f/lo)**4)),len(x))
ns=R.normal(size=n); pour=filt(ns,500,6500); body=filt(R.normal(size=n),150,900); deep=filt(R.normal(size=n),40,260); birds=np.zeros(n)
fr=[hist(k/FPS) for k in range(1096)]; q=np.interp(T,np.arange(1096)/FPS,[r[2] for r in fr]); names=[shot_at(k/FPS)[0][0] for k in range(1096)]
env=lambda S,v:np.convolve(np.interp(T,np.arange(1096)/FPS,[v if x in S else 0 for x in names]),np.ones(2205)/2205,'same')
near=env('A',.8)+env('B',.32)+env('L',.45)+env('M',1.)+env('N',.4)+env('C',.12); under=env('CDEFHIK',1.)
wob=.75+.25*np.interp(T,np.arange(0,37,.05),R.random(740)); out=near*q*wob*(pour*.09+body*.16)
mv=np.interp(T,np.arange(1096)/FPS,[abs(lift(k/FPS)-lift(max(0,k/FPS-1/FPS)))*FPS for k in range(1096)]); out+=under*deep*(.10+.25*np.clip(mv,0,1.2))+under*body*.10*np.clip(mv,0,1.2)
def add(t,x,g):
    i=int(t*SR); m=min(len(x),n-i); 
    if i>=0 and m>0: out[i:i+m]+=x[:m]*g
t=0
while t<36:                                   # bubbles underground, gurgles at the bucket
    nm=shot_at(t)[0][0]; u=nm in 'DEHIK'
    if u or nm in 'AM':
        f=R.uniform(380,1300) if u else R.uniform(300,700); L=np.arange(int(SR*R.uniform(.03,.08)))/SR; add(t,np.sin(2*np.pi*(f*L+f*4*L*L))*np.exp(-L*60)*np.minimum(1,L*800),R.uniform(.01,.045))
    t+=R.exponential(.055)
pv=0
for k in range(1,1095):                       # clank as the stroke turns, creak while it moves
    a,b,c=lift((k-1)/FPS),lift(k/FPS),lift((k+1)/FPS); nm=names[k]
    if names[k-1]==nm==names[k+1] and (b-a)*(c-b)<=0 and (abs(b-a)+abs(c-b))>1e-5 and k-pv>8:
        pv=k; L=np.arange(int(SR*.22))/SR; ring=sum(np.sin(2*np.pi*f*L)*np.exp(-L*d)*g for f,d,g in((412,34,1),(1130,48,.5),(2310,70,.3),(95,30,1.2))); add(k/FPS,ring,.045 if nm in 'ABGJLMN' else .028)
for a,b in((13.55,15.1),(23.3,24.7)):
    L=np.arange(int(SR*(b-a)))/SR; ph=np.cumsum(170+60*np.sin(L*5)+25*R.normal(size=len(L)).cumsum()/np.sqrt(np.arange(1,len(L)+1)))/SR; saw=(ph%1)*2-1; add(a,filt(saw*np.abs(np.sin(np.pi*L/L[-1]))**.7*(R.random(len(L))*.3+.7),400,2600),.05)
o=np.clip(out,-1,1)*.95; w=wave.open('/tmp/voice/foley.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((o*32767).astype('<i2').tobytes()); w.close(); print(abs(o).max(),o.std())
