# real ground + real photograph -> textures for the flight
import sys,zlib,math,json,os;sys.path.insert(0,'tools/valley')
import numpy as np
from scipy import ndimage as nd
from PIL import Image
S,N=912,512
cellkm=0.1201;SIZE=N*cellkm
def lonlat(e,s):
    n=2**11*256;x=1506*256+500+e/cellkm*S/N;y=855*256+120+s/cellkm*S/N
    return x/n*360-180,np.degrees(np.arctan(np.sinh(np.pi*(1-2*y/n))))
def utm45(lon,lat):
    a=6378137.0;f=1/298.257223563;k0=.9996;e2=f*(2-f);ep=e2/(1-e2)
    p=np.radians(lat);l=np.radians(lon-87);sp,cp=np.sin(p),np.cos(p);T=np.tan(p)**2;C=ep*cp**2;A=l*cp;Nn=a/np.sqrt(1-e2*sp**2)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-(35*e2**3/3072)*np.sin(6*p))
    E=500000+k0*Nn*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)
    n=k0*(M+Nn*np.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))
    return E,n
def grid(M):
    c=(np.arange(M)+.5)*SIZE/M;e,s=np.meshgrid(c,c);return lonlat(e,s)
def dem(M):
    W=np.full((1024*4,1024*3),np.nan,'f4') # rows: N28 blocks 2,3 then N27 block 0
    big=np.full((3600*2,3600),np.nan,'f4')
    for tag,rows,off in(('d28',(2,3),0),('d27',(0,),3600)):
        for r in rows:
            for c in range(3):
                f=f'film/tiles/{tag}_{r}_{c}.bin'
                if not os.path.exists(f): print('missing',f);continue
                b=np.frombuffer(zlib.decompress(open(f,'rb').read()),np.uint8)
                t=TW;b=b.reshape(t,t*4);b=np.cumsum(b,axis=1,dtype=np.uint8) # fp predictor
                b=b.reshape(t,4,t);v=(b[:,0].astype('u4')<<24)|(b[:,1].astype('u4')<<16)|(b[:,2].astype('u4')<<8)|b[:,3]
                v=v.astype('u4').view('f4').reshape(t,t)
                y,x=off+r*t,c*t;hh=min(t,off+3600-y);ww=min(t,3600-x);big[y:y+hh,x:x+ww]=v[:hh,:ww]
    lon,lat=grid(M)
    y=(29-lat)*3600;x=(lon-85)*3600
    bad=np.isnan(big);print('nan share used',bad[int(y.min()):int(y.max()),int(x.min()):int(x.max())].mean())
    big[bad]=1000
    return nd.map_coordinates(big,[y,x],order=3 if M>1500 else 1,mode='nearest')
TW=1024
if __name__=='__main__':
    h=dem(2048);np.save('film/h2048.npy',h);print(h.min(),h.max())
    gy,gx=np.gradient(h,SIZE*1000/2048);im=np.clip(.55+(-gx*.7-gy*.7)*.6,0,1)*255
    Image.fromarray(im.astype('u1')).resize((1400,1400),3).save('film/h.png')
