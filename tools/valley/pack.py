import sys;sys.path.insert(0,'tools/valley')
from bake import *
import heapq,gzip,subprocess
from scipy.spatial import cKDTree
OUT='./';os.makedirs(OUT+'public/data/valley',exist_ok=True)
h=np.load('film/h2048.npy').astype('f8');M=2048;px=SIZE*1000/M
# ---- the river: water finds its own way down the ground
K=1024;mn=nd.minimum_filter(h,3).reshape(K,2,K,2).min((1,3));lowg=mn.copy()
fill=np.full((K,K),1e9);down=np.full((K,K),-1,int);q=[];order=[]
for i in range(K):
  for a,b in((0,i),(K-1,i),(i,0),(i,K-1)):
    if fill[a,b]==1e9: fill[a,b]=lowg[a,b];heapq.heappush(q,(lowg[a,b],a,b))
H=lowg.tolist();F=fill.tolist();Dn=down.tolist()
while q:
  e,a,b=heapq.heappop(q);order.append(a*K+b)
  for da in(-1,0,1):
    for db in(-1,0,1):
      y,x=a+da,b+db
      if (da or db) and 0<=y<K and 0<=x<K and F[y][x]==1e9:
        v=H[y][x];v=v if v>e else e;F[y][x]=v;Dn[y][x]=a*K+b;heapq.heappush(q,(v,y,x))
down=np.array(Dn).ravel();order=np.array(order)
a=14;b=int(np.argmin(lowg[14,430:500]))+430;path=[a*K+b]
while down[path[-1]]>=0: path.append(int(down[path[-1]]))
P=np.array([divmod(p,K) for p in path],float);hh=np.minimum.accumulate(lowg.ravel()[path])
Sx=np.stack([nd.gaussian_filter1d(P[:,k],2.5,mode='nearest') for k in(0,1)],1)
hh=np.minimum.accumulate(nd.gaussian_filter1d(hh,14,mode='nearest'))
ck=SIZE/K;seg=np.r_[0,np.cumsum(np.hypot(*np.diff(Sx,axis=0).T))]*ck;print('river km',seg[-1],hh[0],hh[-1],P[0],P[-1])
idx=np.full(K*K,-1);idx[path]=np.arange(len(path))
for c in order:
  if idx[c]<0 and down[c]>=0: idx[c]=idx[down[c]]
idx=idx.reshape(K,K)
dn=np.arange(0,len(Sx)-1,.25);DD=np.stack([np.interp(dn,range(len(Sx)),Sx[:,k]) for k in(0,1)],1)
yy,xx=np.mgrid[0:K,0:K];dist,ni=cKDTree(DD).query(np.c_[yy.ravel(),xx.ravel()]);dist=dist.reshape(K,K)*ck;nid=dn[ni].reshape(K,K)
R=range(len(Sx));rhN=np.interp(nid,R,hh);sN=np.interp(nid,R,seg)
ok=idx>=0;rhD=np.where(ok,np.interp(idx,R,hh),rhN);sD=np.where(ok,np.interp(idx,R,seg),sN)
w=np.clip((dist-.3)/.6,0,1);h1=h.reshape(K,2,K,2).mean((1,3));far=(h1-rhD)>700
rh=np.where(far,rhN,rhN*(1-w)+rhD*w);s=np.where(far,sN,sN*(1-w)+sD*w)
other=(~ok)&(dist>1.0);rh=np.where(other,np.minimum(rh,h1-900),rh)
# the bed sits just under the water, in the full size ground
d2=nd.zoom(dist,2,order=1,grid_mode=True,mode='nearest');r2=nd.zoom(rhN,2,order=1,grid_mode=True,mode='nearest')
h=np.minimum(h,np.where(d2<.6,r2-3+np.clip(d2-.022,0,9)*(1500),1e9))
def d16(v):
  # what is left after guessing each height from its left, upper and upper-left neighbours
  v=np.round(v).astype(np.int32);p=np.pad(v,((1,0),(1,0)));r=v-(p[1:,:-1]+p[:-1,1:]-p[:-1,:-1])
  o=((r<<1)^(r>>31)).astype('<u2').view('u1').reshape(v.size,2);return o[:,0].tobytes()+o[:,1].tobytes()
def put(name,raw): z=gzip.compress(raw,9);open(OUT+'public/data/valley/'+name,'wb').write(z);print(name,len(z)//1024,'KB')
put('ground-2048.bin',d16(h));put('ground-1024.bin',d16(h.reshape(K,2,K,2).mean((1,3))))
hv=lambda a:a[::2,::2]*.25+a[1::2,::2]*.25+a[::2,1::2]*.25+a[1::2,1::2]*.25
put('water.bin',d16(np.maximum(hv(rh),-900))+d16(hv(s)*100)+d16(np.clip(hv(dist),0,2.5)*500))
def Q(lon,lat):
  n=2**11*256;return ((((lon+180)/360*n-1506*256)-500)*N/S*cellkm,(((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-855*256)-120)*N/S*cellkm)
ps={}
for k,v in {'rasuwagadhi':(85.35875,28.24097),'chilime':(85.2999,28.1865),'upper-trishuli-3a':(85.185,28.027),'trishuli':(85.146,27.921)}.items():
  x,y=Q(*v);ps[k]=[round(x,3),round(y,3),round(float(h[int(y*1000/px),int(x*1000/px)])/1000,3)]
kk=np.arange(0,seg[-1],.25);riv=[[round(float(np.interp(q,seg,Sx[:,1]+.5))*ck,3),round(float(np.interp(q,seg,Sx[:,0]+.5))*ck,3),round(float(np.interp(q,seg,hh))/1000,3)] for q in kk]
json.dump({'size':round(SIZE,4),'step':.25,'river':riv,'plants':ps},open(OUT+'src/data/valley.json','w'));print(ps)

acc=np.ones(K*K)
for c in order[::-1]:
  if down[c]>=0: acc[down[c]]+=acc[c]
st=nd.distance_transform_edt(acc.reshape(K,K)<2500)*ck;st4=nd.zoom(np.minimum(st,dist),4,order=1,grid_mode=True,mode='nearest')
# ---- photo: take the light of that morning out, then the clouds
A=np.load('film/rgb4096.npy').astype('f4')/255
h4=nd.zoom(h,2,order=1,grid_mode=True,mode='nearest');g=nd.gaussian_filter(h4,1.2);gy,gx=np.gradient(g,px/2)
L=A.mean(-1);use=(L<.45)&(h4<3600)&(h4>800)&(L>.02)
B=A.copy()
snow=np.clip((A.min(-1)-.55)/.3,0,1)
B=B*(1-snow[...,None])+snow[...,None]*np.array([.93,.95,.98],'f4')
cloud=(A.min(-1)>.33)&(h4<3700)
lab,n=nd.label(cloud);sz=nd.sum(cloud,lab,range(1,n+1));big=np.isin(lab,np.where(np.array(sz)>90)[0]+1)
# the river bed and its gravel are bright too, but thin
core=nd.binary_opening(big,iterations=2)&(st4>.3);big&=st4>.16;big=nd.binary_propagation(core,mask=big)
mask=nd.binary_dilation(big,iterations=8)
dark=(L<.035)&(h4<3700);dark=nd.binary_opening(dark,iterations=4);near=nd.binary_dilation(big,iterations=70);mask|=nd.binary_dilation(dark&near,iterations=8)
print('cloud share',mask.mean())
w=nd.gaussian_filter((~mask).astype('f4'),26)+1e-4
soft=nd.gaussian_filter(mask.astype('f4'),4)[...,None]
low=np.stack([nd.gaussian_filter(B[...,k]*(~mask),26)/w for k in range(3)],-1)
lo2=np.stack([nd.gaussian_filter(B[...,k],26) for k in range(3)],-1)
rat=np.clip(B/(lo2+.01),.4,2.2);best=np.ones_like(rat);todo=mask.copy()
for dy,dx in((0,180),(0,-180),(180,0),(-180,0),(260,260),(-260,-260),(0,420),(420,0),(-420,0),(0,-420)):
  m2=np.roll(mask,(dy,dx),(0,1));ok=todo&~nd.binary_dilation(m2,iterations=12);best[ok]=np.roll(rat,(dy,dx),(0,1))[ok];todo&=~ok
B=B*(1-soft)+soft*low*best
np.save('film/albedo.npy',np.clip(B,0,1).astype('f4'))
Image.fromarray((np.clip(B,0,1)*255).astype('u1')).resize((1400,1400),Image.LANCZOS).save('film/a.png')

for m,qv in((4096,62),(2048,66)):
  im=np.clip(B,0,1)
  if m==2048: im=im.reshape(m,2,m,2,3).mean((1,3))
  else:
    im=im+(im-nd.gaussian_filter(im,(1.2,1.2,0)))*.5
  # shadows opened up so 8 bits are spent where the forest is
  im=np.clip(im,0,1)**.8;Image.fromarray((im*255).round().astype('u1')).save('film/p.png');subprocess.run(['cwebp','-quiet','-sharp_yuv','-m','6','-q',str(qv),'film/p.png','-o',OUT+f'public/data/valley/photo-{m}.webp'],check=True)
  print(m,os.path.getsize(OUT+f'public/data/valley/photo-{m}.webp')//1024,'KB')
