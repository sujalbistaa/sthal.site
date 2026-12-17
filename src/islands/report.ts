/**
 * A bound report on a desk in morning light. Scrolling turns its pages.
 * The pages are set here from the same copy the page itself carries, so paper and text cannot differ.
 */
import { breathe, kit, pace } from './gl';

export interface Risk {
  title: string;
  text: string;
  credit: string;
}
export interface Copy {
  study: string;
  plant: string;
  facts: string;
  sample: string;
  question: string;
  risks: Risk[];
  labels: { lake: string; dam: string; apart: string; epicentre: string; gap: string; unabsorbed: string; own: string; rest: string };
  months: string[];
  output: number[];
  capacity: number;
  installed: number;
  spare: number;
  /** In km from the epicentre, x east and y north. */
  home: [number, number];
  rivers: [number, number][][];
}

const VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 at; /* 0 to 1 along the leaf, 0 to 1 up it */
uniform vec3 uEye,uR,uU,uF; uniform vec4 uLens; uniform vec2 uYaw; uniform vec4 uLeaf; /* turn, rest right, rest left, stiff */
uniform vec4 uSize; /* x0, y0, w, h */ uniform mat3 uLight; uniform int uPass,uMode; uniform float uTop,uOpen;
out vec2 st; out vec3 wp,wn; out float spine;
void main(){
  st=at; vec3 p,n; float s=at.x*uSize.z;
  if(uMode==1){
    float t=clamp(uLeaf.x+.07*(at.y-.5)*sin(3.14159*uLeaf.x)*(1.-uLeaf.w),0.,1.);
    float A=1.25*sin(6.28318*t)*(1.-uLeaf.w)*step(0.,1.); float x=0.,z=0.,ph=0.; float ds=s/28.;
    float flat_=1.-sin(3.14159*t);
    for(int i=0;i<28;i++){ float k=(float(i)+.5)/28.*at.x; ph=3.14159*t+A*(k-.28)*(.35+.65*k);
      /* Near the spine a resting page dives into the binding */
      ph+=uOpen*(1.-uLeaf.w)*.62*exp(-k*15.)*flat_*(t<.5?1.:-1.); x+=cos(ph)*ds; z+=sin(ph)*ds; }
    float rest=mix(uLeaf.y,uLeaf.z,smoothstep(.3,.7,t)); 
    p=vec3(x,uSize.y+at.y*uSize.w,max(z,-.0)+rest); n=vec3(-sin(ph),0,cos(ph));
  } else { p=vec3(uSize.x+at.x*uSize.z,uSize.y+at.y*uSize.w,uTop); n=vec3(0,0,1); }
  if(uMode!=0){ p.xy=mat2(uYaw.x,uYaw.y,-uYaw.y,uYaw.x)*p.xy; n.xy=mat2(uYaw.x,uYaw.y,-uYaw.y,uYaw.x)*n.xy; }
  wp=p; wn=n; spine=s;
  if(uPass==0){ vec3 q=uLight*p; gl_Position=vec4(q.xy/1.75,q.z*.35,1.); return; }
  vec3 q=p-uEye; float z=dot(q,uF); gl_Position=vec4(dot(q,uR)*uLens.z+uLens.x*z,dot(q,uU)*uLens.w+uLens.y*z,1.0833*z-1.0417,z);
}`;
/* Fewer rays on a phone: the pixels are finer there, so the grain still melts into a soft edge. */
const frag = (near: number, far: number) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 st; in vec3 wp,wn; in float spine; out vec4 o;
uniform sampler2D uA,uB,uShade; uniform mat3 uLight; uniform vec3 uEye; uniform int uPass,uKind; uniform float uTime,uTurn; uniform vec4 uBook; uniform vec2 uYaw;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
float fb(vec2 p){ return .5*vn(p)+.25*vn(p*2.03+3.)+.125*vn(p*4.1+7.)+.0625*vn(p*8.3+1.); }
const vec3 SUN=vec3(-.4915,.4468,.7477);
float shade(vec3 p,vec3 n){
  vec3 q=uLight*(p+n*.0035); vec2 c=q.xy/1.75*.5+.5; float me=q.z*.35*.5+.5; float a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  float bl=0.,nb=0.; for(int i=0;i<${near};i++){ float r=sqrt((float(i)+.5)/${near}.)*.028,t=a+float(i)*2.4; float d=texture(uShade,c+r*vec2(cos(t),sin(t))).r; if(d<me-.0012){bl+=d;nb+=1.;} }
  if(nb<.5) return 1.; float w=clamp((me-bl/nb)*.42,.0011,.03); float s=0.;
  for(int i=0;i<${far};i++){ float r=sqrt((float(i)+.5)/${far}.)*w,t=a+float(i)*2.4; s+=step(me-.0012,texture(uShade,c+r*vec2(cos(t),sin(t))).r); } return s/${far}.; }
/* Morning through a window, with a tree outside it */
float window(vec3 p){
  vec2 g=p.xy-SUN.xy/SUN.z*p.z; g=mat2(.906,.423,-.423,.906)*(g+vec2(.12,.16)); g.x+=g.y*.18;
  vec2 c=vec2(1.75,1.5),q=abs(fract(g/c+.5)-.5)*c; float s=.055; float bars=smoothstep(.0,s,.5*c.x-q.x-.028)*smoothstep(0.,s,.5*c.y-q.y-.028);
  float frame=smoothstep(1.95,1.75,abs(g.x))*smoothstep(1.7,1.5,abs(g.y));
  vec2 w=g*2.3+vec2(.09*sin(uTime*.5+g.y*2.),.06*sin(uTime*.37+g.x*3.)); float leaf=smoothstep(.50,.60,fb(w+4.)+.16*smoothstep(.4,1.5,g.x+g.y*.7)-.07);
  return mix(1.,bars,.6)*mix(.35,1.,frame)*(1.-.5*leaf); }
void main(){
  if(uPass==0){ o=vec4(1); return; }
  bool front=gl_FrontFacing; vec3 n=normalize(wn); if(!front) n=-n; vec3 v=normalize(uEye-wp);
  vec3 alb; float gloss=0.; float ao=1.;
  if(uKind==0){
    float a=fb(wp.xy*3.2),b=vn(wp.xy*210.),c=vn(wp.xy*95.+9.); alb=mix(vec3(.40,.385,.365),vec3(.50,.485,.46),a); alb*=.93+.1*b+.05*c; alb*=1.-.10*smoothstep(.55,.8,fb(wp.xy*38.));
    vec2 q=vec2(uYaw.x*wp.x+uYaw.y*wp.y,-uYaw.y*wp.x+uYaw.x*wp.y); vec2 d=max(max(uBook.xy-q,q-uBook.zw),0.); float m=length(d); ao=1.-.62*exp(-m*38.)-.16*exp(-m*9.); gloss=.02;
  } else if(uKind==2){
    vec2 w=wp.xy*900.; w=mat2(uYaw.x,-uYaw.y,uYaw.y,uYaw.x)*w; float t=sin(w.x)*sin(w.y); float th=vn(vec2(w.x*.1,w.y*2.))+vn(vec2(w.x*2.,w.y*.1)); 
    vec2 tuv=front?st:vec2(1.-st.x,st.y); vec4 k=texture(uA,tuv); alb=vec3(.44,.0065,.021)*(.86+.06*t+.14*th*.7); n=normalize(n+vec3(.05*cos(w.x)*sin(w.y),.05*sin(w.x)*cos(w.y),0.));
    /* White foil, pressed in */
    if(front){ vec2 e=vec2(.0016); float up=texture(uA,tuv+e*vec2(-1,1)).a-texture(uA,tuv-e*vec2(-1,1)).a; alb=mix(alb,vec3(.93,.92,.90),k.a); n=normalize(n+vec3(up*.35,-up*.35,0.)); gloss=.05+.10*k.a; } else gloss=.03;
    ao=mix(.6,1.,smoothstep(0.,.05,spine));
  } else {
    vec2 tuv=front?st:vec2(1.-st.x,st.y); alb=front?texture(uA,tuv).rgb:texture(uB,tuv).rgb; alb=pow(alb,vec3(2.2)); alb*=vec3(.955,.945,.925)*(.985+.03*vn(wp.xy*260.)); gloss=.018;
    ao=1.-.60*exp(-spine*26.)-.14*exp(-spine*7.); 
  }
  float lamp=window(wp); float ndl=dot(n,SUN); float s=ndl>0.?shade(wp,n):0.;
  vec3 sun=vec3(1.23,1.13,.98)*lamp; vec3 sky=vec3(.30,.335,.385)*(.62+.38*n.z);
  vec3 c=alb*(sun*max(ndl,0.)*s+sky*ao);
  /* Light through the sheet */
  if(uKind==1) c+=alb*vec3(1.,.83,.62)*lamp*max(-ndl,0.)*.36;
  vec3 hv=normalize(SUN+v); c+=gloss*lamp*s*pow(max(dot(n,hv),0.),40.)*3.;
  c*=1.06; c=mix(c,1.-exp(-c*1.35),smoothstep(.5,1.4,max(c.r,max(c.g,c.b))));
  c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy+fract(uTime)*53.)-.5)*.014; o=vec4(c,1.);
}`;

const INK = '#121413';
const SOFT = '#4a4f4c';
const RED = '#d81e34';
const BLUE = '#0e5a73';
const PAPER = '#ffffff';

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type Pen = CanvasRenderingContext2D;
interface Pictures {
  valley: HTMLImageElement;
  lake: HTMLImageElement;
  dam: HTMLImageElement;
}

/** Sets a paragraph and returns where it ended. */
function para(c: Pen, text: string, x: number, y: number, width: number, size: number, lead = 1.42, colour = INK) {
  c.font = `400 ${size}px Absans`;
  c.fillStyle = colour;
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width > width && line) {
      c.fillText(line, x, y);
      y += size * lead;
      line = word;
    } else line = next;
  }
  c.fillText(line, x, y);
  return y + size * lead;
}
const head = (c: Pen, text: string, x: number, y: number, size: number, colour = INK) => {
  c.font = `600 ${size}px Galgo`;
  c.fillStyle = colour;
  c.fillText(text, x, y);
};
/** The largest size at which the words fit the width. */
const fit = (c: Pen, text: string, width: number, most: number) => {
  c.font = '600 100px Galgo';
  return Math.min(most, (width / c.measureText(text).width) * 100);
};

const exhibits: ((c: Pen, d: Copy, pic: Pictures, x: number, y: number, w: number, h: number) => void)[] = [
  /* The lake and the dam in one photograph */
  (c, d, pic, x, y, w, h) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    // On a full page the enlargements lie on the photograph. On a phone they stand beside it.
    const beside = h < w * 1.2;
    const s = beside ? h / 2000 : Math.max(w / 1500, h / 2000);
    const iw = 1500 * s;
    const ih = 2000 * s;
    const ox = beside ? x : x + (w - iw) / 2;
    const oy = beside ? y : y + (h - ih) * 0.6;
    c.drawImage(pic.valley, ox, oy, iw, ih);
    const loupe = (img: HTMLImageElement, u: number, v: number, cx: number, cy: number, r: number, label: string, side: 1 | -1) => {
      const px = ox + u * iw;
      const py = oy + v * ih;
      const a = Math.atan2(cy - py, cx - px);
      c.strokeStyle = PAPER;
      c.lineWidth = 1.75;
      const edge = beside ? ox + iw : 1e4;
      c.beginPath();
      c.arc(px, py, w * 0.03, 0, 7);
      c.moveTo(px + Math.cos(a) * w * 0.03, py + Math.sin(a) * w * 0.03);
      c.lineTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
      c.stroke();
      if (edge < cx - r) {
        c.strokeStyle = INK;
        c.beginPath();
        c.moveTo(edge, py + ((edge - px) * (cy - py)) / (cx - px));
        c.lineTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
        c.stroke();
      }
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, 7);
      c.clip();
      c.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      c.restore();
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy, r, 0, 7);
      c.stroke();
      const size = beside ? 12.5 : Math.max(15, w * 0.034);
      c.font = `400 ${size}px Absans`;
      const tw = c.measureText(label).width;
      const tx = beside ? Math.min(cx - tw / 2, x + w - tw - size * 0.5) : side > 0 ? cx + r - tw : cx - r;
      const ty = cy + r + size * 1.5;
      c.fillStyle = INK;
      c.beginPath();
      c.roundRect(tx - size * 0.5, ty - size * 1.02, tw + size, size * 1.48, 3);
      c.fill();
      c.fillStyle = PAPER;
      c.fillText(label, tx, ty);
    };
    if (beside) {
      const r = Math.min(h * 0.165, (w - iw) * 0.4);
      const mid = ox + iw + (w - iw) * 0.53;
      loupe(pic.lake, 0.535, 0.172, mid, y + r + 3, r, d.labels.lake, 1);
      loupe(pic.dam, 0.313, 0.905, mid, y + h * 0.5 + r + 3, r, d.labels.dam, 1);
      c.restore();
      return;
    }
    const r = w * 0.165;
    loupe(pic.lake, 0.535, 0.172, x + w * 0.785, oy + ih * 0.36, r, d.labels.lake, 1);
    loupe(pic.dam, 0.313, 0.905, x + w * 0.735, oy + ih * 0.765, r, d.labels.dam, 1);
    c.restore();
  },
  /* Rings from the epicentre, on the valley's own rivers */
  (c, d, _pic, x, y, w, h) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const k = w / 62;
    const cx = x + w * 0.74;
    const cy = y + h * 0.46;
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#6fa3b6';
    c.lineWidth = Math.max(1.5, w * 0.005);
    for (const line of d.rivers) {
      c.beginPath();
      line.forEach(([e, n], i) => (i ? c.lineTo(cx + e * k, cy - n * k) : c.moveTo(cx + e * k, cy - n * k)));
      c.stroke();
    }
    c.strokeStyle = RED;
    for (let i = 1; i < 60; i++) {
      c.globalAlpha = Math.max(0.16, 0.95 * Math.exp(-i / 17));
      c.lineWidth = 0.5 + 3.4 * Math.exp(-i / 9);
      c.beginPath();
      c.arc(cx, cy, i * 1.55 * k, 0, 7);
      c.stroke();
    }
    c.globalAlpha = 1;
    const hx = cx + d.home[0] * k;
    const hy = cy - d.home[1] * k;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(hx, hy);
    c.stroke();
    const dot = (px: number, py: number, r: number, colour: string) => {
      c.fillStyle = colour;
      c.beginPath();
      c.arc(px, py, r, 0, 7);
      c.fill();
    };
    dot(cx, cy, w * 0.02, RED);
    dot(hx, hy, w * 0.02, INK);
    const size = Math.max(15, w * 0.036);
    const tag = (text: string, tx: number, ty: number, align: CanvasTextAlign) => {
      c.font = `400 ${size}px Absans`;
      c.textAlign = align;
      const tw = c.measureText(text).width;
      c.fillStyle = PAPER;
      c.fillRect((align === 'center' ? tx - tw / 2 : align === 'right' ? tx - tw : tx) - 6, ty - size * 1.05, tw + 12, size * 1.45);
      c.fillStyle = INK;
      c.fillText(text, tx, ty);
      c.textAlign = 'left';
    };
    tag(d.plant, Math.max(hx - size, x + w * 0.06), hy + size * 2.3, 'left');
    tag(d.labels.epicentre, cx, cy + size * 2.5, 'center');
    const big = w * 0.17;
    c.font = `600 ${big}px Galgo`;
    const tw = c.measureText(d.labels.gap).width;
    const mx = (cx + hx) / 2;
    const my = (cy + hy) / 2;
    c.fillStyle = PAPER;
    c.fillRect(mx - tw / 2 - 8, my - big * 1.02, tw + 16, big * 0.84);
    head(c, d.labels.gap, mx - tw / 2, my - big * 0.28, big);
    c.restore();
  },
  /* Every ten megawatts in the country, and the ones that may not be absorbed */
  (c, d, _pic, x, y, w, h) => {
    const n = Math.round(d.installed / 10);
    const spare = Math.round(d.spare / 10);
    const own = Math.round(d.capacity / 10);
    const size = Math.max(15, w * 0.034);
    const foot = size * 5.6;
    let cols = 10;
    while (Math.ceil(n / cols) * (w / cols) > h - foot) cols++;
    const pitch = w / cols;
    const box = pitch * 0.74;
    for (let i = 0; i < n; i++) {
      c.fillStyle = i < spare ? RED : '#c3cbc9';
      c.fillRect(x + (i % cols) * pitch, y + Math.floor(i / cols) * pitch, box, box);
    }
    // The plant's own share stands at the end, outside the red: nobody has said which it is.
    for (let i = n - own; i < n; i++) {
      c.fillStyle = INK;
      c.fillRect(x + (i % cols) * pitch, y + Math.floor(i / cols) * pitch, box, box);
    }
    let ty = y + Math.ceil(n / cols) * pitch + size * 1.5;
    for (const [colour, text] of [[RED, d.labels.unabsorbed], [INK, d.labels.own], ['#c3cbc9', d.labels.rest]] as const) {
      c.fillStyle = colour;
      c.fillRect(x, ty - size * 0.78, size * 0.86, size * 0.86);
      c.font = `400 ${size}px Absans`;
      c.fillStyle = INK;
      c.fillText(text, x + size * 1.5, ty);
      ty += size * 1.6;
    }
  },
  /* Twelve months, measured */
  (c, d, _pic, x, y, w, h) => {
    const size = Math.max(13, w * 0.03);
    const pitch = w / 12;
    const base = y + h - size * 2.2;
    const top = base - y - size * 3;
    const low = d.output.indexOf(Math.min(...d.output));
    const high = d.output.indexOf(Math.max(...d.output));
    c.strokeStyle = INK;
    c.lineWidth = 1;
    const full = base - top;
    c.setLineDash([2, 5]);
    c.beginPath();
    c.moveTo(x, full);
    c.lineTo(x + w, full);
    c.stroke();
    c.setLineDash([]);
    c.font = `400 ${size}px Absans`;
    c.fillStyle = INK;
    c.fillText(`${d.capacity} MW, full capacity`, x, full - size * 0.7);
    d.output.forEach((v, i) => {
      const bh = (v / d.capacity) * top;
      c.fillStyle = i === low ? RED : BLUE;
      c.fillRect(x + i * pitch, base - bh, pitch * 0.78, bh);
      if (i === low || i === high) {
        const num = String(Math.round(v));
        const s = pitch * 1.15;
        c.font = `600 ${s}px Galgo`;
        c.fillStyle = i === low ? RED : PAPER;
        c.textAlign = 'center';
        c.fillText(num, x + i * pitch + pitch * 0.39, i === low ? base - bh - s * 0.18 : base - bh + s * 0.86);
        c.textAlign = 'left';
      }
      c.font = `400 ${Math.min(size, pitch * 0.46)}px Absans`;
      c.fillStyle = INK;
      c.textAlign = 'center';
      c.fillText(d.months[i]!, x + i * pitch + pitch * 0.39, base + size * 1.5);
      c.textAlign = 'left';
    });
  },
];

export async function report(section: HTMLElement, canvas: HTMLCanvasElement, d: Copy, at: () => number) {
  const image = (n: string) =>
    new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.src = `/images/report-${n}.${n === 'valley' ? 'avif' : 'webp'}`;
      i.decode().then(() => ok(i), no);
    });
  const [valley, lake, dam] = await Promise.all([image('valley'), image('lake'), image('dam'), document.fonts.load('600 100px Galgo'), document.fonts.load('400 20px Absans')]);
  const pic: Pictures = { valley: valley!, lake: lake!, dam: dam! };
  // Safari pays for smoothed edges with most of its frames, and fine pixels do not need them.
  const small = Math.min(innerWidth, innerHeight) < 600;
  const { gl, program, ready, texture } = kit(canvas, { antialias: devicePixelRatio < 1.5, depth: true });
  const p = program(small ? frag(5, 9) : frag(6, 12), VERT);
  await ready();
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  /* One sheet, cut fine enough to bend */
  const NX = 44;
  const NY = 6;
  const verts: number[] = [];
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NY; j++) {
      const q = (a: number, b: number) => [((i + a) / NX) ** 1.25, (j + b) / NY];
      verts.push(...q(0, 0), ...q(1, 0), ...q(1, 1), ...q(0, 0), ...q(1, 1), ...q(0, 1));
    }
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const sheet = () => gl.drawArrays(gl.TRIANGLES, 0, verts.length / 2);

  const SH = small ? 1024 : 1536;
  const shade = texture();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
  const shadeF = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadeF);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);

  /* Paper */
  const COUNT = 4;
  let W = 0;
  let H = 0;
  let wide = true;
  let pageH = 0;
  let front: WebGLTexture[] = [];
  let back: WebGLTexture[] = [];
  let cover: WebGLTexture | undefined;
  const pen = document.createElement('canvas').getContext('2d')!;
  const page = (w: number, draw: (c: Pen, w: number, h: number) => void, ground: string | null = PAPER) => {
    const px = Math.min(1440, Math.round(w * Math.min(devicePixelRatio, 2) * 1.12));
    pen.canvas.width = px;
    pen.canvas.height = Math.round((px * 4) / 3);
    pen.scale(px / w, px / w);
    if (ground) {
      pen.fillStyle = ground;
      pen.fillRect(0, 0, w, (w * 4) / 3 + 1);
    }
    draw(pen, w, (w * 4) / 3);
    const t = texture(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pen.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  const folio = (c: Pen, w: number, h: number, n: number, left: boolean) => {
    c.font = `400 ${Math.max(12, w * 0.026)}px Absans`;
    c.fillStyle = SOFT;
    c.textAlign = left ? 'left' : 'right';
    c.fillText(String(n), left ? w * 0.09 : w * 0.91, h - w * 0.075);
    c.textAlign = 'left';
  };
  let edition = 0;
  const print = async () => {
    const mine = ++edition;
    const old = [...front, ...back, ...(cover ? [cover] : [])];
    const nextFront: WebGLTexture[] = [];
    const nextBack: WebGLTexture[] = [];
    const w = pageH * 0.75;
    const m = w * 0.09;
    const nextCover = page(
      w,
      (c) => {
        const words = d.plant.split(' ');
        const size = Math.min(...words.map((t) => fit(c, t, w - m * 2, w * 0.5)));
        words.forEach((t, i) => head(c, t, m, m + size * 0.82 + i * size * 0.88, size, PAPER));
        c.fillStyle = PAPER;
        const s = Math.max(15, w * 0.042);
        c.font = `400 ${s}px Absans`;
        c.fillText(d.study, m, (w * 4) / 3 - m - s * 1.4);
        c.fillText(d.sample, m, (w * 4) / 3 - m);
      },
      null,
    );
    await breathe();
    nextFront.push(
      page(w, (c, _w, h) => {
        const size = w * (wide ? 0.172 : 0.185);
        let y = m + size * 0.8;
        c.font = `600 ${size}px Galgo`;
        let line = '';
        for (const t of d.question.split(' ')) {
          const next = line ? `${line} ${t}` : t;
          if (c.measureText(next).width > w - m * 2) {
            head(c, line, m, y, size);
            y += size * 0.9;
            line = t;
          } else line = next;
        }
        head(c, line, m, y, size);
        const s = Math.max(16, w * 0.039);
        c.fillStyle = INK;
        let ry = h - m - s * 1.75 * COUNT - s * 0.2;
        para(c, d.facts, m, ry - s * 3.1, w - m * 2, s);
        d.risks.forEach((r, i) => {
          c.fillStyle = '#c9cdcb';
          c.fillRect(m, ry - s * 0.4, w - m * 2, 1);
          c.font = `400 ${s}px Absans`;
          c.fillStyle = INK;
          c.fillText(r.title, m, ry + s * 0.9);
          c.textAlign = 'right';
          c.fillText(String(wide ? i * 2 + 2 : i + 2), w - m, ry + s * 0.9);
          c.textAlign = 'left';
          ry += s * 1.75;
        });
      }),
    );
    for (const [i, r] of d.risks.entries()) {
      const bleed = i === 0;
      await breathe();
      if (wide) {
        nextBack.push(
          page(w, (c, _w, h) => {
            const size = fit(c, r.title, w - m * 2, w * 0.4);
            head(c, r.title, m, m + size * 0.78, size);
            const s = Math.max(17, w * 0.0405);
            const tmp = para(c, r.text, m, -9999, w - m * 2.2, s, 1.45) + 9999;
            const cs = Math.max(13, w * 0.026);
            para(c, r.text, m, h - m * 2 - tmp + s * 0.2, w - m * 2.2, s, 1.45);
            const deep = para(c, r.credit, m, -9999, w - m * 2, cs, 1.4, SOFT) + 9999;
            para(c, r.credit, m + w * 0.06, h - w * 0.075 - Math.max(0, deep - cs * 2.8), w - m * 2, cs, 1.4, SOFT);
            folio(c, w, h, i * 2 + 2, true);
          }),
        );
        await breathe();
        nextFront.push(
          page(w, (c, _w, h) => {
            exhibits[i]!(c, d, pic, bleed ? 0 : m, bleed ? 0 : m, bleed ? w : w - m * 2, bleed ? h : h - m * 2.4);
            if (!bleed) folio(c, w, h, i * 2 + 3, false);
          }),
        );
      } else {
        nextBack.push(page(w, () => {}));
        nextFront.push(
          page(w, (c, _w, h) => {
            const g = w * 0.065;
            const size = fit(c, r.title, w - g * 2, w * 0.22);
            const s = 14.5;
            const tmp = para(c, r.text, g, -9999, w - g * 2, s, 1.36) + 9999;
            const ty = h - g - tmp + s * 0.7;
            const ey = g + size * 0.9;
            exhibits[i]!(c, d, pic, g, ey, w - g * 2, ty - ey - s * 1.5);
            c.fillStyle = PAPER;
            head(c, r.title, g, g + size * 0.7, size);
            para(c, r.text, g, ty, w - g * 2, s, 1.36);
          }),
        );
      }
    }
    // The window may have changed size while this edition was at the printer.
    if (mine !== edition) return [...nextFront, ...nextBack, nextCover].forEach((t) => gl.deleteTexture(t));
    front = nextFront;
    back = nextBack;
    cover = nextCover;
    old.forEach((t) => gl.deleteTexture(t));
  };

  const title = section.querySelector<HTMLElement>('[data-title]')!;
  const hold = section.querySelector<HTMLElement>('[data-hold]')!;
  let quality = 1;
  const size = () => {
    const box = canvas.getBoundingClientRect();
    const was = pageH;
    W = box.width;
    H = box.height;
    wide = W >= 1024;
    const r = hold.getBoundingClientRect();
    pageH = Math.round(wide ? Math.min(H * 0.79, H - 165, (W * 0.86) / 1.5) : Math.max(160, Math.min(r.height * 0.94, (Math.min(W, 620) - 32) / 0.75)));
    const k = Math.min(devicePixelRatio, 2, Math.sqrt(4.2e6 / (W * H))) * quality;
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    return Math.abs(was - pageH) > 2 ? print() : undefined;
  };
  await size();
  let stale = false;
  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (Math.abs(box.width - W) > 1 || Math.abs(box.height - H) > 1) stale = true;
  }).observe(canvas);

  /* Light space: looking down the sun */
  const L = [-0.4915, 0.4468, 0.7477];
  const lx = [L[2]! / Math.hypot(L[2]!, L[0]!), 0, -L[0]! / Math.hypot(L[2]!, L[0]!)];
  const ly = [L[1]! * lx[2]! - L[2]! * lx[1]!, L[2]! * lx[0]! - L[0]! * lx[2]!, L[0]! * lx[1]! - L[1]! * lx[0]!];
  const light = new Float32Array([lx[0]!, ly[0]!, -L[0]!, lx[1]!, ly[1]!, -L[1]!, lx[2]!, ly[2]!, -L[2]!]);

  let scroll = at();
  let time = 0;
  const keepUp = pace(small ? 0.75 : 0.6);
  let first = true;
  let cast = -1;
  let rest = false;
  let castWide = wide;
  const LEAVES = COUNT + 1;
  return (_t: number, dt: number, gap: number) => {
    const q = keepUp(gap);
    if (q) {
      quality = q;
      stale = true;
    }
    if (stale) {
      stale = false;
      void size();
    }
    time += dt;
    scroll += (at() - scroll) * (first ? 1 : 1 - Math.exp(-Math.min(gap / 1000, 0.1) * (small ? 16 : 10)));
    first = false;
    // Only the light moves while nobody scrolls. Half the frames are plenty, and kinder to the battery.
    if (!q && Math.abs(at() - scroll) < 2e-5 && (rest = !rest)) return;
    const k = scroll * (LEAVES + 0.35);
    const turn = Array.from({ length: LEAVES }, (_, i) => ease(i + 0.22, i + 0.86, k));
    const open = turn[0]!;
    title.style.opacity = wide ? String(1 - ease(0.05, 0.4, k)) : '1';
    title.style.visibility = wide && k > 0.42 ? 'hidden' : '';

    const pageW = pageH * 0.75;
    const r = hold.getBoundingClientRect();
    const box = canvas.getBoundingClientRect();
    const cx = wide ? W * 0.735 - pageW / 2 + (W / 2 - (W * 0.735 - pageW / 2)) * open : (W - pageW) / 2;
    const cy = wide ? (H - 84) / 2 : r.top - box.top + r.height / 2;
    const tilt = 0.2 * (1 - 0.45 * open);
    const D = 4.2;
    const eye = [0, -Math.sin(tilt) * D, Math.cos(tilt) * D];
    const F = [0, Math.sin(tilt), -Math.cos(tilt)];
    const U = [0, Math.cos(tilt), Math.sin(tilt)];
    const yaw = (wide ? -0.085 : -0.02) * (1 - open);

    p.use();
    gl.uniform3f(p.u('uEye'), eye[0]!, eye[1]!, eye[2]!);
    gl.uniform3f(p.u('uR'), 1, 0, 0);
    gl.uniform3f(p.u('uU'), U[0]!, U[1]!, U[2]!);
    gl.uniform3f(p.u('uF'), F[0]!, F[1]!, F[2]!);
    gl.uniform4f(p.u('uLens'), (cx / W) * 2 - 1, 1 - (cy / H) * 2, (pageH * D * 2) / W, (pageH * D * 2) / H);
    gl.uniform2f(p.u('uYaw'), Math.cos(yaw), Math.sin(yaw));
    gl.uniformMatrix3fv(p.u('uLight'), false, light);
    gl.uniform1f(p.u('uTime'), time);
    gl.uniform1f(p.u('uOpen'), ease(0.15, 0.75, open));
    const ins = 0.014;
    gl.uniform4f(p.u('uBook'), open > 0.6 ? -0.75 - ins : -0.004, -0.5 - ins, 0.75 + ins, 0.5 + ins);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(p.u('uA'), 0);
    gl.uniform1i(p.u('uB'), 1);
    gl.uniform1i(p.u('uShade'), 2);

    const leaf = (kind: number, t: number, rr: number, rl: number, stiff: number, w: number, h: number, a?: WebGLTexture, b?: WebGLTexture) => {
      gl.uniform1i(p.u('uMode'), 1);
      gl.uniform1i(p.u('uKind'), kind);
      gl.uniform4f(p.u('uLeaf'), t, rr, rl, stiff);
      gl.uniform4f(p.u('uSize'), 0, -h / 2, w, h);
      if (a) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, a);
      }
      if (b) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, b);
      }
      sheet();
    };
    const all = (pass: number) => {
      gl.uniform1i(p.u('uPass'), pass);
      const T = 0.0035;
      const base = 0.006;
      // From the top down, so nothing that is covered gets painted. The last page never turns.
      leaf(2, turn[0]!, base + (COUNT + 6) * T, 0.004, 1, 0.75 + ins, 1 + ins * 2, cover);
      for (let i = 1; i <= COUNT; i++) leaf(1, turn[i]!, base + (4 + COUNT + 1 - i) * T, base + i * T, 0, 0.75, 1, front[i - 1], back[i - 1]);
      leaf(1, 0, base + 4 * T, 0, 0, 0.75, 1, front[COUNT], back[COUNT - 1]);
      for (let s = 3; s >= 0; s--) leaf(1, 0, base + s * T, 0, 0, 0.75 - s * 0.0012, 1 - s * 0.0016, front[COUNT], back[COUNT - 1]);
      leaf(2, 0, 0.004, 0.004, 1, 0.75 + ins, 1 + ins * 2, cover);
      if (pass) {
        gl.uniform1i(p.u('uMode'), 0);
        gl.uniform1i(p.u('uKind'), 0);
        gl.uniform1f(p.u('uTop'), 0);
        gl.uniform4f(p.u('uSize'), -6, -5, 12, 10);
        sheet();
      }
    };
    gl.enable(gl.DEPTH_TEST);
    // Shadows only change when something moves.
    if (Math.abs(k - cast) > 1e-4 || wide !== castWide) {
      cast = k;
      castWide = wide;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadeF);
      gl.viewport(0, 0, SH, SH);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      all(0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, shade);
    all(1);
  };
}
