import sys,time,os;sys.path.insert(0,'tools/valley')
from cog import *
import cog
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/45/R'
D='https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{0}_00_DEM/Copernicus_DSM_COG_10_{0}_00_DEM.tif'
job=[]
for tag,u,rows,cols in(('d28',D.format('N28_00_E085'),(2,3),(0,1,2)),('d27',D.format('N27_00_E085'),(0,),(0,1,2)),
 ('um',B+'/UM/2025/10/S2B_45RUM_20251021_0_L2A/TCI.tif',range(5,11),range(0,8)),('ul',B+'/UL/2025/10/S2B_45RUL_20251021_0_L2A/TCI.tif',range(0,3),range(0,8))):
    d=ifds(u)[0];print(tag,{k:(v if len(v)<5 else len(v)) for k,v in d.items()},flush=True)
    tw=d[322][0];n=-(-d[256][0]//tw)
    for r in rows:
        for c in cols:
            f=f'film/tiles/{tag}_{r}_{c}.bin';i=r*n+c;L=d[325][i]
            if not(os.path.exists(f) and os.path.getsize(f)==L): job.append((f,u,d[324][i],L))
print(len(job),sum(j[3] for j in job)/1e6,'MB',flush=True)
K=200000;parts=[(j,a) for j in job for a in range(0,j[3],K)];got={};t=time.time()
def one(p):
    (f,u,o,L),a=p;got[(f,a)]=rng(u,o+a,o+min(a+K,L)-1,12)
with ThreadPoolExecutor(90) as ex: list(ex.map(one,parts))
for f,u,o,L in job:
    b=b''.join(got[(f,a)] for a in range(0,L,K));assert len(b)==L;open(f,'wb').write(b)
print('ok',time.time()-t)
