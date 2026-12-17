/**
 * A river with a sentence standing in it.
 * The current is worked out every frame: it has to go round the letters, the rocks, the banks and the
 * button, and the foam goes where it goes. The picture is a drone's: straight down, low sun.
 */
import { breathe, calm, caughtUp, kit, look, pace, type Target } from './gl';

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
`;

/* Tiling noise, made once. r: swell, g: chop, b: foam lace, a: fine lace */
const NOISE = `${HEAD}
vec2 g(vec2 c,float n){ float a=6.2831*h1(mod(c,n)+n*7.); return vec2(cos(a),sin(a)); }
float per(vec2 p,float n){ vec2 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(g(i,n),f),dot(g(i+vec2(1,0),n),f-vec2(1,0)),w.x),mix(dot(g(i+vec2(0,1),n),f-vec2(0,1)),dot(g(i+1.,n),f-1.),w.x),w.y); }
vec2 wor(vec2 p,float n){ vec2 i=floor(p),f=p-i; float a=9.,b=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=vec2(x,y); vec2 r=c+.1+.8*h2(mod(i+c,n)+n*3.)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else b=min(b,d); }
  return sqrt(vec2(a,b)); }
void main(){
  float s=0.,c=0.,a=.5;
  for(float n=6.;n<200.;n*=2.){ s+=a*per(uv*n,n); a*=.5; }
  a=.5; for(float n=10.;n<330.;n*=2.){ c+=a*(1.-abs(per(uv*n+3.7,n))*2.4); a*=.48; }
  vec2 q=uv+.012*vec2(per(uv*12.,12.),per(uv*12.+5.,12.));
  vec2 w1=wor(q*14.,14.),w2=wor(q*37.+.4,37.);
  o=vec4(s*.9+.5,c*.9-.05,w1.y-w1.x,w2.y-w2.x);
}`;

/* The ground: banks of cobble, a channel, a few boulders. Height in css pixels, water at 0. */
const GROUND = `${HEAD}
uniform vec2 uSize; uniform vec4 uRock[24]; uniform int uRocks; uniform sampler2D uNoise;
float fb(vec2 p){ return textureLod(uNoise,p,0.).r-.5; }
vec3 cob(vec2 p,float s){ p/=s; vec2 i=floor(p),f=p-i; vec3 b=vec3(0.); 
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=vec2(x,y),k=h2(i+c+s); vec2 r=c+.5+(k-.5)*.72-f;
    float a=6.28*k.x,q=.7+.5*k.y; r=mat2(cos(a),-sin(a),sin(a),cos(a))*r; r.x*=q; 
    r+=.05*vec2(fb((p+k)*.045),fb((p-k)*.05)); float R=.34+.27*h1(i+c+9.);
    float h=1.-pow(dot(r,r)/(R*R),1.35); if(h>0.){ h=sqrt(h)*R*2.; if(h>b.x) b=vec3(h,k); } }
  return b; }
void main(){
  vec2 p=uv*uSize; float W=uSize.x;
  float e=min(p.x,W-p.x); float side=p.x<W*.5?0.:1.;
  float wob=230.*fb(vec2(side*.37+.11,p.y/1500.))+70.*fb(vec2(side*.2+.6,p.y/420.));
  float shore=mix(3.,clamp(W*.085,0.,230.),smoothstep(500.,1100.,W))+wob*mix(.2,.62,smoothstep(500.,1300.,W));
  float d=e-shore;
  float h=d<0.?-d*.16:-64.*(1.-exp(-d/190.));
  h+=16.*fb(p/700.)+6.*fb(p/170.);
  float id=0.,tone=.5;
  vec3 a=cob(p,46.),b=cob(p+19.,21.),c=cob(p+7.,10.);
  float patchy=smoothstep(-.12,.16,fb(p/900.+.3));
  float base=h; h+=2.*c.x; tone=c.y;
  if(base+9.*b.x-1.>h&&b.x>.05){ h=base+9.*b.x-1.; tone=b.y; }
  if(base+21.*a.x*patchy-2.>h){ h=base+21.*a.x*patchy-2.; tone=a.y; }
  for(int i=0;i<uRocks;i++){ vec4 r=uRock[i]; vec2 q=p-r.xy; float n=1.+.75*fb(q/330.+r.w)+.3*fb(q/90.+r.w); float an=r.w*6.28; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; q.y*=1.3;
    float k=1.-pow(length(q)/(r.z*n),2.6); if(k>-.6){ float top=-40.+r.z*1.05*pow(max(k,0.),.42)*(1.+.2*fb(p/210.)+.03*fb(p/50.)); if(top>h&&k>0.){h=top; tone=.25+.5*r.w;} } }
  o=vec4(h,tone,0.,1.);
}`;

/* The ground once the sun has been on it. Alpha keeps the height. */
const LIT = `${HEAD}
uniform sampler2D uGround,uNoise; uniform vec2 uSize; uniform vec3 uSun;
void main(){
  vec2 px=1./uSize; vec4 g=texture(uGround,uv);
  float l=texture(uGround,uv-vec2(px.x,0)).r,r=texture(uGround,uv+vec2(px.x,0)).r,d=texture(uGround,uv-vec2(0,px.y)).r,u=texture(uGround,uv+vec2(0,px.y)).r;
  vec2 p=uv*uSize; vec4 n1=texture(uNoise,p/260.),n2=texture(uNoise,p/90.);
  vec3 n=normalize(vec3(l-r,d-u,2.2)+.16*vec3(n2.r-.5,n2.g-.5,0.));
  float sh=1.; for(int i=1;i<22;i++){ float s=float(i)*3.4; float q=texture(uGround,uv+uSun.xy/length(uSun.xy)*s*px).r; sh=min(sh,1.-smoothstep(0.,5.,q-g.r-s*uSun.z/length(uSun.xy))); }
  float ao=0.; for(int i=0;i<8;i++){ float a=float(i)*.785+.3; ao+=max(0.,texture(uGround,uv+vec2(cos(a),sin(a))*9.*px).r-g.r); } ao=exp(-ao*.03);
  vec3 col=mix(vec3(.085,.088,.09),vec3(.33,.325,.31),smoothstep(.1,1.,g.g));
  col=mix(col,vec3(.27,.215,.165),smoothstep(.72,.9,fract(g.g*7.3))*.6);
  col=mix(col,vec3(.52,.51,.49),smoothstep(.85,.97,fract(g.g*3.7))*.7);
  col*=.72+.6*n1.r*.8+.35*(n2.r-.5);
  vec3 light=vec3(1.5,1.36,1.14)*max(dot(n,uSun),0.)*sh+vec3(.32,.39,.47)*ao*(.6+.4*n.z);
  o=vec4(col*light,g.r);
}`;

const SIM = `${HEAD}
uniform vec2 uSize,uCell; uniform float uDt,uTime; uniform sampler2D uV,uP,uMask,uFoam,uNoise;
/* r: solid, g: how deep the water is, 0 to 1 */
vec2 mask(vec2 q){ return texture(uMask,q).rg; }
`;
const ADVECT = `${SIM}
uniform vec4 uHand; uniform vec2 uPush;
void main(){
  vec2 m=mask(uv); if(m.r>.5){ o=vec4(0); return; }
  vec2 v=texture(uV,uv).xy; vec2 q=uv-v*uDt/uSize;
  v=texture(uV,q).xy;
  float turb=texture(uNoise,uv*uSize/820.+vec2(0.,uTime*.05)).r-.5, tw=texture(uNoise,uv*uSize/300.+vec2(.3,uTime*.14)).r-.5;
  float depth=m.g;
  vec2 want=vec2(170.*turb+150.*tw,-(50.+260.*pow(depth,.6))*(1.+.7*tw));
  v+=(want-v)*(1.-exp(-uDt*mix(2.6,.75,depth)));
  vec2 d=uv*uSize-uHand.xy; float k=exp(-dot(d,d)/(uHand.z*uHand.z))*uHand.w; v+=uPush*k;
  float edge=smoothstep(.985,1.,uv.y); v=mix(v,want,edge);
  o=vec4(clamp(v,-900.,900.),0,1);
}`;
const CURL = `${SIM}
void main(){
  float l=texture(uV,uv-vec2(uCell.x,0)).y,r=texture(uV,uv+vec2(uCell.x,0)).y,d=texture(uV,uv-vec2(0,uCell.y)).x,u=texture(uV,uv+vec2(0,uCell.y)).x;
  o=vec4(r-l-u+d,0,0,1); }`;
const SPIN = `${SIM}
uniform sampler2D uC;
void main(){
  float c=texture(uC,uv).r,l=abs(texture(uC,uv-vec2(uCell.x,0)).r),r=abs(texture(uC,uv+vec2(uCell.x,0)).r),d=abs(texture(uC,uv-vec2(0,uCell.y)).r),u=abs(texture(uC,uv+vec2(0,uCell.y)).r);
  vec2 n=vec2(r-l,u-d); n/=length(n)+1e-3; vec2 v=texture(uV,uv).xy;
  if(mask(uv).r<.5) v+=vec2(n.y,-n.x)*c*uDt*9.;
  float a=0.; 
  o=vec4(v,0,1); }`;
const DIV = `${SIM}
vec2 at(vec2 q,vec2 me){ return mask(q).r>.5?-me*0.:texture(uV,q).xy; }
void main(){ vec2 me=texture(uV,uv).xy;
  float l=at(uv-vec2(uCell.x,0),me).x,r=at(uv+vec2(uCell.x,0),me).x,d=at(uv-vec2(0,uCell.y),me).y,u=at(uv+vec2(0,uCell.y),me).y;
  o=vec4(.5*(r-l+u-d),0,0,1); }`;
const PRESS = `${SIM}
uniform sampler2D uD;
float at(vec2 q,float me){ return mask(q).r>.5?me:(q.y<0.?0.:texture(uP,q).r); }
void main(){ float me=texture(uP,uv).r;
  float l=at(uv-vec2(uCell.x,0),me),r=at(uv+vec2(uCell.x,0),me),d=at(uv-vec2(0,uCell.y),me),u=at(uv+vec2(0,uCell.y),me);
  o=vec4((l+r+d+u-texture(uD,uv).r)*.25,0,0,1); }`;
const GRAD = `${SIM}
float at(vec2 q,float me){ return mask(q).r>.5?me:(q.y<0.?0.:texture(uP,q).r); }
void main(){ float me=texture(uP,uv).r; if(mask(uv).r>.5){ o=vec4(0); return; }
  float l=at(uv-vec2(uCell.x,0),me),r=at(uv+vec2(uCell.x,0),me),d=at(uv-vec2(0,uCell.y),me),u=at(uv+vec2(0,uCell.y),me);
  o=vec4(texture(uV,uv).xy-.5*vec2(r-l,u-d),0,1); }`;
/* r: foam. It is made where water hits something or tears, and carried off. */
const FOAM = `${SIM}
uniform sampler2D uC; uniform vec4 uHand;
void main(){
  vec2 m=mask(uv); vec2 v=texture(uV,uv).xy; float f=texture(uFoam,uv-v*uDt/uSize).r;
  float near=0.; vec2 to=vec2(0); for(int i=0;i<8;i++){ float a=float(i)*.785; vec2 k=vec2(cos(a),sin(a)); float s=mask(uv+k*uCell*2.2).r; near+=s; to+=k*s; }
  near/=8.; to/=length(to)+1e-3;
  float hit=near*max(0.,dot(to,normalize(v+vec2(0,-60.)))); 
  float tear=smoothstep(18.,90.,abs(texture(uC,uv).r));
  float sp=length(v);
  float made=hit*34.*smoothstep(10.,120.,sp)+near*2.6+tear*6.2;
  vec2 p=uv*uSize; float rap=texture(uNoise,p/1500.+vec2(.1,uTime*.012)).r; made+=1.5*smoothstep(.62,.8,rap)*m.g;
  vec2 d=p-uHand.xy; made+=4.*uHand.w*exp(-dot(d,d)/(uHand.z*uHand.z*.4));
  f+=made*uDt*(1.-f*.72); f*=exp(-uDt*mix(1.7,1.35,m.g));
  o=vec4(m.r>.5?0.:clamp(f,0.,1.6),0,0,1);
}`;

const WATER = `${HEAD}
uniform vec2 uSize; uniform float uTime,uDpr; uniform vec3 uSun; uniform sampler2D uLit,uNoise,uV,uP,uFoam,uWord;
/* Two copies of the surface, each carried along and swapped before it stretches. */
vec4 carried(vec2 p,vec2 v,float s,float T,float seed){
  float a=fract(uTime/T+seed),b=fract(a+.5); float w=abs(a*2.-1.);
  vec2 ja=floor(uTime/T+seed)*vec2(.37,.61),jb=floor(uTime/T+seed+.5)*vec2(.53,.29);
  return mix(texture(uNoise,(p-v*(a-.5)*T)/s+ja),texture(uNoise,(p-v*(b-.5)*T)/s+jb+.5),w);
}
float tall(vec2 p,vec2 v,float sp){
  vec2 k=vec2(1.,.42); vec4 a=carried(p*k,v*k,400.,1.5,0.),b=carried(p*vec2(1.,.7),v*vec2(1.,.7),150.,.9,.3);
  return (a.r-.5)*26.*(.4+sp)+(a.g-.5)*9.*sp+(b.g-.5)*3.6*(.25+sp)+(b.r-.5)*5.;
}
float a0(vec2 q){ return texture(uNoise,q).r; }
void main(){
  vec2 p=uv*uSize; vec2 v=texture(uV,uv).xy; float sp=clamp(length(v)/300.,0.,1.5);
  float e=1.6; 
  float h0=tall(p,v,sp),hx=tall(p+vec2(e,0),v,sp),hy=tall(p+vec2(0,e),v,sp);
  vec2 c=1./vec2(textureSize(uP,0)); float px=texture(uP,uv+vec2(c.x,0)).r-texture(uP,uv-vec2(c.x,0)).r,py=texture(uP,uv+vec2(0,c.y)).r-texture(uP,uv-vec2(0,c.y)).r;
  vec2 slope=vec2(h0-hx,h0-hy)/e*.5-vec2(px,py)*.006;
  vec3 n=normalize(vec3(slope,1.));
  vec4 here=texture(uLit,uv); float lap=h0*.12+1.2*sin(uTime*1.3+p.y*.01); float depth=lap-here.a;
  /* Ground that stands clear of the water, dark where it is wet */
  float wet=smoothstep(-9.,-1.,depth); vec3 dry=here.rgb*mix(vec3(1.),vec3(.42,.43,.45),wet);
  /* Under water */
  float deep=max(depth,0.); vec2 bend=slope*min(deep,46.)*.9; vec4 bed=texture(uLit,uv+bend/uSize); float bd=max(lap-bed.a,0.);
  vec2 cp=p+bend*2.; vec4 ca=carried(cp,v*.35,210.,2.2,.1); float caust=pow(1.-clamp(ca.b*1.7,0.,1.),5.);
  vec3 through=exp(-bd*vec3(.085,.034,.030));
  vec3 under=bed.rgb*(.75+1.5*caust*exp(-bd*.06))*through;
  /* Glacial flour: rock ground so fine it hangs in the water and turns it to jade */
  vec3 milk=mix(vec3(.022,.15,.165),vec3(.07,.295,.285),clamp(.42+h0*.045,0.,1.))*mix(1.35,.82,smoothstep(8.,62.,bd)); 
  float silt=1.-exp(-bd*.036); 
  float lit=.82+.5*dot(n.xy,uSun.xy)*2.2;
  vec3 col=under+milk*silt*lit*1.02;
  float fres=.02+.98*pow(1.-n.z,4.); vec3 sky=mix(vec3(.46,.62,.78),vec3(.95,.97,1.),clamp(.5+1.8*slope.y,0.,1.));
  col=mix(col,sky,clamp(fres*1.2+.05,0.,.6));
  vec3 hv=normalize(uSun+vec3(0,0,1)); float gl=pow(max(dot(normalize(vec3(slope*1.5,1.)),hv),0.),340.); col+=vec3(1.,.95,.84)*gl*1.2;
  /* Foam: lace when thin, solid when thick */
  float f=texture(uFoam,uv).r; vec2 ka=vec2(1.,.5),kb=vec2(1.,.7);
  vec2 warp=13.*(vec2(a0(p*.0052),a0(p*.0052+.37))-.5)*2.;
  vec4 l1=carried((p+warp)*ka,v*ka,520.,1.5,.2),l2=carried((p+warp*.6)*kb,v*kb,190.,1.,.6);
  float body=.5+(l1.r-.5)*1.5+(l1.g-.35)*.42+(l2.r-.5)*.9+(l2.g-.35)*.3;
  float thin=1.-clamp(l2.b*2.1+.5*(l1.r-.5),0.,1.);
  float thick=smoothstep(.98,1.5,f*1.12+body*.78); 
  float wisp=smoothstep(.62,1.,thin*.62+f*.42+(body-.5)*.5)*smoothstep(.08,.4,f)*.62;
  float cover=max(thick,wisp);
  float foamy=(.80+.5*dot(n.xy,uSun.xy)*2.4+.22*(l2.r-.5))*(.82+.18*smoothstep(0.,.8,f));
  col=mix(col,vec3(.97,.985,.98)*foamy,cover*.95);
  /* The thin bright line where water meets stone */
  float rim=smoothstep(5.,0.,depth)*smoothstep(-1.5,.5,depth); col=mix(col,vec3(.9,.95,.94),rim*.5*l2.g);
  col=mix(dry,col,smoothstep(-.6,.9,depth));
  /* The words stand up out of the water, so they shade it */
  vec2 toward=uSun.xy/length(uSun.xy); float sh=0.; for(int i=0;i<7;i++) sh=max(sh,texture(uWord,uv+toward*(1.5+float(i)*2.6)/uSize).r*(1.-float(i)*.085)); 
  float ring=texture(uWord,uv,3.).r;
  col*=1.-.6*sh; col*=1.-.16*ring;
  vec2 k=uv-.5; col*=1.-.26*dot(k,k)*1.6;
  col=col*1.08; col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col=pow(clamp(col,0.,1.),vec3(1./2.05)); col+=(h1(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018;
  o=vec4(col,1.);
}`;

const COPY = `${HEAD}uniform sampler2D uT; void main(){ o=texture(uT,uv); }`;
/* Where the water cannot go, and how deep it is where it can. */
const MASK = `${HEAD}uniform sampler2D uWord,uGround; void main(){ float h=texture(uGround,uv).r; float s=max(step(.4,texture(uWord,uv).r),step(-1.5,h)); o=vec4(s,clamp(-h/60.,0.,1.),0,1); }`;

export async function river(section: HTMLElement, canvas: HTMLCanvasElement) {
  const still = calm();
  await document.fonts.load('600 100px Galgo');
  const { gl, program, ready, texture, target, drop, bind, into, quad } = kit(canvas);
  const p = {
    noise: program(NOISE), ground: program(GROUND), lit: program(LIT), mask: program(MASK), advect: program(ADVECT), curl: program(CURL),
    spin: program(SPIN), div: program(DIV), press: program(PRESS), grad: program(GRAD), foam: program(FOAM), water: program(WATER), copy: program(COPY),
  };
  await ready();
  const noise = target(1024, 1024, gl.RGBA8, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  into(noise);
  p.noise.use();
  quad();
  gl.bindTexture(gl.TEXTURE_2D, noise.t);
  gl.generateMipmap(gl.TEXTURE_2D);

  const sun = [-0.52, 0.5, 0.69] as const;
  const word = texture(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  const pen = document.createElement('canvas').getContext('2d')!;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let quality = 1;
  let lit: Target | undefined;
  let mask: Target | undefined;
  let v: [Target, Target] | undefined;
  let pr: [Target, Target] | undefined;
  let foam: [Target, Target] | undefined;
  let curl: Target | undefined;
  let div: Target | undefined;
  let time = 40;

  /** Draws the letters and the button exactly where the page has set them. */
  const words = (c: CanvasRenderingContext2D, k: number) => {
    const box = canvas.getBoundingClientRect();
    c.canvas.width = Math.round(W * k);
    c.canvas.height = Math.round(H * k);
    c.fillStyle = '#000';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.scale(k, k);
    c.fillStyle = '#fff';
    const keep: DOMRect[] = [];
    section.querySelectorAll<HTMLElement>('[data-stand]').forEach((el) => {
      const r = el.getBoundingClientRect();
      keep.push(r);
      if (el.dataset.stand === 'box') {
        c.beginPath();
        c.roundRect(r.left - box.left, r.top - box.top, r.width, r.height, 8);
        c.fill();
        return;
      }
      const s = getComputedStyle(el);
      c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      c.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
      const m = c.measureText(el.textContent ?? '');
      // The line box is centred on the font's own box.
      const mid = (r.top + r.bottom) / 2 - box.top;
      c.fillText(el.textContent ?? '', r.left - box.left, mid + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
    });
    return keep.map((r) => ({ l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top }));
  };

  const sharpen = () => {
    canvas.width = Math.round(W * dpr * quality);
    canvas.height = Math.round(H * dpr * quality);
  };
  const build = () => {
    const box = canvas.getBoundingClientRect();
    W = box.width;
    H = box.height;
    dpr = Math.min(devicePixelRatio, 2, Math.sqrt(4.6e6 / (W * H)));
    sharpen();
    const keep = words(pen, Math.min(dpr, 1.5));
    gl.bindTexture(gl.TEXTURE_2D, word);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, pen.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);

    // Boulders, scattered the same way every time, clear of the words.
    const rocks: number[] = [];
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wide = W > 700;
    for (let i = 0; i < 900 && rocks.length < 4 * (wide ? 20 : 11); i++) {
      const r = wide ? 22 + 62 * rand() ** 2.2 : 14 + 22 * rand() ** 2;
      const pull = rand();
      const x = (rand() < 0.5 ? pull ** 1.9 * 0.5 : 1 - pull ** 1.9 * 0.5) * W;
      const y = rand() * H;
      const gap = r + (wide ? 34 : 14);
      if (keep.some((k) => x > k.l - gap && x < k.r + gap && y > k.t - gap && y < k.b + gap)) continue;
      let free = true;
      for (let j = 0; j < rocks.length; j += 4) if (Math.hypot(rocks[j]! - x, rocks[j + 1]! - (H - y)) < (rocks[j + 2]! + r) * 1.05) free = false;
      if (free) rocks.push(x, H - y, r, rand());
    }

    drop(lit, mask, ...(v ?? []), ...(pr ?? []), ...(foam ?? []), curl, div);
    const gw = Math.round(W * Math.min(dpr, 1.5));
    const gh = Math.round(H * Math.min(dpr, 1.5));
    const ground = target(gw, gh);
    into(ground);
    p.ground.use();
    gl.uniform2f(p.ground.u('uSize'), W, H);
    gl.uniform4fv(p.ground.u('uRock'), new Float32Array(rocks));
    gl.uniform1i(p.ground.u('uRocks'), rocks.length / 4);
    bind(p.ground, 'uNoise', 0, noise.t);
    quad();
    lit = target(gw, gh);
    into(lit);
    p.lit.use();
    gl.uniform2f(p.lit.u('uSize'), W, H);
    gl.uniform3f(p.lit.u('uSun'), ...sun);
    bind(p.lit, 'uGround', 0, ground.t);
    bind(p.lit, 'uNoise', 1, noise.t);
    quad();

    const cell = wide ? 2.7 : 2;
    const sw = Math.round(W / cell);
    const sh = Math.round(H / cell);
    const two = (f: number): [Target, Target] => [target(sw, sh, f), target(sw, sh, f)];
    v = two(gl.RG16F);
    pr = two(gl.R16F);
    foam = two(gl.R16F);
    curl = target(sw, sh, gl.R16F);
    div = target(sw, sh, gl.R16F);
    mask = target(sw, sh, gl.RG16F);
    into(mask);
    p.mask.use();
    bind(p.mask, 'uWord', 0, word);
    bind(p.mask, 'uGround', 1, ground.t);
    quad();
    drop(ground);
    for (const t of [...v, ...pr, ...foam]) {
      into(t);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  };

  const hand = { x: -999, y: -999, dx: 0, dy: 0, on: 0 };
  const simPass = (q: (typeof p)['advect'], out: Target, dt: number) => {
    q.use();
    gl.uniform2f(q.u('uSize'), W, H);
    gl.uniform2f(q.u('uCell'), 1 / out.w, 1 / out.h);
    gl.uniform1f(q.u('uDt'), dt);
    gl.uniform1f(q.u('uTime'), time);
    bind(q, 'uV', 0, v![0].t);
    bind(q, 'uP', 1, pr![0].t);
    bind(q, 'uMask', 2, mask!.t);
    bind(q, 'uFoam', 3, foam![0].t);
    bind(q, 'uNoise', 4, noise.t);
    bind(q, 'uC', 5, curl!.t);
    bind(q, 'uD', 6, div!.t);
    gl.uniform4f(q.u('uHand'), hand.x, H - hand.y, 46, hand.on);
    gl.uniform2f(q.u('uPush'), hand.dx, -hand.dy);
    into(out);
    quad();
  };
  function step(dt: number) {
    time += dt;
    simPass(p.advect, v![1], dt);
    v!.reverse();
    simPass(p.curl, curl!, dt);
    simPass(p.spin, v![1], dt);
    v!.reverse();
    simPass(p.div, div!, dt);
    for (let i = 0; i < 18; i++) {
      simPass(p.press, pr![1], dt);
      pr!.reverse();
    }
    simPass(p.grad, v![1], dt);
    v!.reverse();
    simPass(p.foam, foam![1], dt);
    foam!.reverse();
  }
  const paint = () => {
    into(null);
    const q = p.water;
    q.use();
    gl.uniform2f(q.u('uSize'), W, H);
    gl.uniform1f(q.u('uTime'), time);
    gl.uniform3f(q.u('uSun'), ...sun);
    bind(q, 'uLit', 0, lit!.t);
    bind(q, 'uNoise', 1, noise.t);
    bind(q, 'uV', 2, v![0].t);
    bind(q, 'uP', 3, pr![0].t);
    bind(q, 'uFoam', 4, foam![0].t);
    bind(q, 'uWord', 5, word);
    quad();
  };

  if (!still) {
    section.addEventListener('pointermove', (e) => {
      const box = canvas.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      if (hand.x > -900) {
        hand.dx = Math.max(-200, Math.min(200, (x - hand.x) * 7));
        hand.dy = Math.max(-200, Math.min(200, (y - hand.y) * 7));
        hand.on = Math.min(1, Math.hypot(x - hand.x, y - hand.y) / 12);
      }
      hand.x = x;
      hand.y = y;
    });
  }
  await breathe();
  build();
  // The river has been running a while when you get there.
  const run = (steps: number) => {
    for (let i = 0; i < steps; i++) step(1 / 45);
  };
  for (let i = 0; i < (still ? 70 : 25); i++) {
    await breathe();
    run(6);
  }
  paint();
  await caughtUp(gl);
  paint();
  look(gl);
  let wait = 0;
  let stale = false;
  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (Math.abs(box.width - W) < 1 && Math.abs(box.height - H) < 1) return;
    clearTimeout(wait);
    wait = window.setTimeout(() => {
      if (still) {
        build();
        run(420);
        paint();
      } else stale = true;
    }, 150);
  }).observe(canvas);

  const keepUp = pace();
  return (_t: number, dt: number, gap: number) => {
    if (still) return;
    const q = keepUp(gap);
    if (q) {
      quality = q;
      sharpen();
    }
    if (stale) {
      stale = false;
      build();
      run(60);
    }
    step(dt);
    hand.on *= 0.86;
    hand.dx *= 0.8;
    hand.dy *= 0.8;
    paint();
  };
}
