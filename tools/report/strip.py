import sys,io,time;sys.path.insert(0,'tools/valley')
from cog import *
from math import *
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
U='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/45/R/TM/2025/10/S2C_45RTM_20251026_0_L2A/TCI.tif'
def utm(lat,lon,z=45):
    a=6378137;f=1/298.257223563;e2=f*(2-f);k=.9996;la=radians(lat);A=cos(la)*radians(lon-(z*6-183));e4=e2*e2;e6=e4*e2;ep=e2/(1-e2)
    N=a/sqrt(1-e2*sin(la)**2);T=tan(la)**2;C=ep*cos(la)**2
    M=a*((1-e2/4-3*e4/64-5*e6/256)*la-(3*e2/8+3*e4/32+45*e6/1024)*sin(2*la)+(15*e4/256+45*e6/1024)*sin(4*la)-(35*e6/3072)*sin(6*la))
    return k*N*(A+(1-T+C)*A**3/6)+500000,k*(M+N*tan(la)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24))
d=ifds(U)[0];tw=d[322][0];W=d[256][0];n=-(-W//tw);ox,oy=d[33922][3],d[33922][4];print(W,tw,ox,oy,d.get(259))
px=lambda la,lo:((utm(la,lo)[0]-ox)/10,(oy-utm(la,lo)[1])/10)
A=px(28.189,84.42);B=px(28.52083,84.54028);print('plant',A,'lake',B)
cx=(A[0]+B[0])/2;top=B[1]-420;bot=A[1]+420;h=bot-top;w=h*.75;l=cx-w/2
print('crop',l,top,w,h)
c0,c1=int(l//tw),int((l+w)//tw);r0,r1=int(top//tw),int(bot//tw)
job=[(r,c,d[324][r*n+c],d[325][r*n+c]) for r in range(r0,r1+1) for c in range(c0,c1+1)]
K=200000;parts=[(j,a) for j in job for a in range(0,j[3],K)];got={};print(len(job),sum(j[3] for j in job)/1e6,'MB',flush=True);t=time.time()
def one(p):
    (r,c,o,L),a=p;got[r,c,a]=rng(U,o+a,o+min(a+K,L)-1,12)
with ThreadPoolExecutor(80) as ex:list(ex.map(one,parts))
import numpy as np
big=np.zeros(((r1-r0+1)*tw,(c1-c0+1)*tw,3),np.uint8)
for r,c,o,L in job:
    raw=zlib.decompress(b''.join(got[r,c,a] for a in range(0,L,K)))
    x=np.frombuffer(raw,np.uint8).reshape(tw,tw,3).copy()
    if d.get(317,(1,))[0]==2:x=np.cumsum(x,1,dtype=np.uint8)
    big[(r-r0)*tw:(r-r0+1)*tw,(c-c0)*tw:(c-c0+1)*tw]=x
im=Image.fromarray(big).crop((round(l-c0*tw),round(top-r0*tw),round(l-c0*tw+w),round(bot-r0*tw)));im.save('film/strip.png')
print(im.size,'plant',((A[0]-l)/w,(A[1]-top)/h),'lake',((B[0]-l)/w,(B[1]-top)/h),'km',w/100,h/100,time.time()-t)
import json;json.dump(dict(l=l,top=top,w=w,h=h,ox=ox,oy=oy),open('film/strip.json','w'))

# The three pictures in the report: the strip, the lake and the dam.
def tone(i):
    x=np.asarray(i)/255.;y=1-np.exp(-x*1.75);y=(y/(1-np.exp(-1.75)))**.86;g=y.mean(2,keepdims=True)
    return Image.fromarray((np.clip(g+(y-g)*.88,0,1)*255).astype(np.uint8))
sw,sh=im.size
def loupe(u,v,s): return tone(im.crop((round(u*sw-s),round(v*sh-s),round(u*sw+s),round(v*sh+s))).resize((520,520),Image.LANCZOS))
for n,p in(('valley',tone(im.resize((1500,2000),Image.LANCZOS))),('lake',loupe(.535,.172,230)),('dam',loupe(.306,.899,190))): p.save(f'public/images/report-{n}.webp',quality=80)
