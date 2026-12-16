import sys;sys.path.insert(0,'tools/valley')
from bake import *
def mosaic():
    t=1024;W=np.zeros((t*6+t*3,t*8,3),'u1') # um rows 5..10 ; ul rows 0..2, placed separately
    out={}
    for tag,rows in(('um',range(5,11)),('ul',range(0,3))):
        A=np.zeros((len(rows)*t,8*t,3),'u1')
        for r in rows:
            for c in range(8):
                b=np.frombuffer(zlib.decompress(open(f'film/tiles/{tag}_{r}_{c}.bin','rb').read()),'u1').reshape(t,t,3)
                A[(r-rows[0])*t:(r-rows[0]+1)*t,c*t:(c+1)*t]=np.cumsum(b,axis=1,dtype='u1')
        out[tag]=(A,rows[0]*t)
    return out
M=4096;m=mosaic();lon,lat=grid(M);E,Nn=utm45(lon,lat)
rgb=np.zeros((M,M,3),'f4')
for tag,top in(('ul',3100020),('um',3200040)):
    A,r0=m[tag];y=(top-Nn)/10-.5-r0;x=(E-300000)/10-.5
    ok=(y>2)&(y<(10978-r0))&(x>2)&(y<A.shape[0]-2)&(x<A.shape[1]-2);print(tag,ok.mean(),x.min(),x.max())
    for k in range(3):
        v=nd.map_coordinates(A[...,k].astype('f4'),[y[ok],x[ok]],order=3);q=rgb[...,k];q[ok]=v
np.save('film/rgb4096.npy',np.clip(rgb,0,255).astype('u1'))
Image.fromarray(np.clip(rgb,0,255).astype('u1')).resize((1400,1400),Image.LANCZOS).save('film/c.png')
Image.fromarray(np.clip(rgb,0,255).astype('u1')[1700:2700,1500:2900]).save('film/c1.png')
