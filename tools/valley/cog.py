import struct,urllib.request,zlib,sys,os
import numpy as np
from concurrent.futures import ThreadPoolExecutor
def rng(u,a,b,tries=6):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={a}-{b}'}),timeout=60).read()
        except Exception as e: err=e
    raise err
T={1:1,2:1,3:2,4:4,5:8,11:4,12:8,16:8}
F={1:'B',3:'H',4:'I',12:'d',16:'Q',11:'f'}
def ifds(u):
    h=rng(u,0,65535*2);o=struct.unpack('<I',h[4:8])[0];out=[]
    while o:
        n=struct.unpack('<H',h[o:o+2])[0];d={}
        for i in range(n):
            t,ty,c,v=struct.unpack('<HHII',h[o+2+i*12:o+14+i*12]);s=T.get(ty,1)*c
            if ty in F:
                off=v if s>4 else o+2+i*12+8
                d[t]=struct.unpack(f'<{c}{F[ty]}',h[off:off+s])
        out.append(d);o=struct.unpack('<I',h[o+2+n*12:o+6+n*12])[0]
        if o>len(h)-4: break
    return out
def fetch(u,d,tag,rows,cols,par=16):
    tw=d[322][0];W=d[256][0];across=-(-W//tw)
    def one(rc):
        r,c=rc;f=f'film/tiles/{tag}_{r}_{c}.bin'
        i=r*across+c;n=d[325][i]
        if not(os.path.exists(f) and os.path.getsize(f)==n):
            b=rng(u,d[324][i],d[324][i]+n-1);assert len(b)==n;open(f,'wb').write(b)
        return n
    with ThreadPoolExecutor(par) as ex: return sum(ex.map(one,[(r,c) for r in rows for c in cols]))
