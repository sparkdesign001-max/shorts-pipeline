import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from race import *
out=[]
for f in range(int(END*FPS)+1):
    t=f/FPS; loc,look,lens,_=cam_at(t); loc=Vector(loc); R=(Vector(look)-loc).to_track_quat('-Z','Y').to_matrix().transposed(); k=lens/36*1920; L={}
    for i in IDS:
        q=R@(Vector((X[i],0,top(i,t)+TOP[i]))-loc)
        if q.z<-.1: L[i]=[540-q.x*k/q.z,960+q.y*k/q.z,k/-q.z,value(i,t)]
    out.append(dict(y=year(t),s=shot(t),L=L))
json.dump(out,open(os.path.join(HERE,'..','track.json'),'w'))
