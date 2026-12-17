/**
 * Six questions, asked on the way up the Trishuli valley.
 * The ground is measured height, the colour is a satellite photograph, the river is traced
 * from the ground. Sun, shadow, cloud, water and film are worked out here, every frame.
 */
import * as glsl from './shaders';
import { breathe, caughtUp, look, pace } from '../gl';
import type { Ground } from './unpack';
import { scenes, along, plantsAt, SIZE, type Light, type V3, type View } from './scenes';

const clamp = (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type M4 = Float32Array;
const mul = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!;
  return o;
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => add([0, 0, 0], a, 1 / (Math.hypot(...a) || 1));
/** East, south, height on the map to x, y, z in the scene. */
const world = ([e, s, h]: V3): V3 => [e, h, s];
const basis = (eye: V3, look: V3) => {
  const z = unit(sub(eye, look));
  const x = unit(cross([0, 1, 0], z));
  return { x, y: cross(z, x), z };
};

/** Height and water arrive unpacked from a worker. */
const survey = (N: number) =>
  new Promise<Ground>((ok, no) => {
    const worker = new Worker(new URL('./unpack.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Ground | string>) => {
      worker.terminate();
      if (typeof data === 'string') no(new Error(data));
      else ok(data);
    };
    worker.onerror = (e) => no(new Error(e.message || 'worker'));
    worker.postMessage(N);
  });

interface Tex {
  t: WebGLTexture;
  w: number;
  h: number;
}
interface Word {
  tex: WebGLTexture;
  at: V3;
  r: V3;
  u: V3;
  half: [number, number];
  /** Foot and head of the letters inside the texture. */
  foot: number;
  head: number;
  stop: number;
}

export async function start(root: HTMLElement, canvas: HTMLCanvasElement) {
  const found = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!found || !(found.getExtension('EXT_color_buffer_float') ?? found.getExtension('EXT_color_buffer_half_float'))) throw new Error('no webgl2 with float buffers');
  const gl = found;
  const small = Math.min(innerWidth, innerHeight) < 600 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096;
  const N = small ? 1024 : 2048;
  const picture = fetch(`/data/valley/photo-${N * 2}.avif`)
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' }));
  const [{ h, px, water }, photo] = await Promise.all([survey(N), picture, document.fonts.load('600 100px Galgo')]);

  /* ---------- GL helpers ---------- */
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const program = (v: string, f: string) => {
    const p = gl.createProgram();
    const [a, b] = [compile(gl.VERTEX_SHADER, v), compile(gl.FRAGMENT_SHADER, f)];
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.linkProgram(p);
    const at = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (n: string) => {
        if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n));
        return at.get(n)!;
      },
      ok: () => {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${gl.getShaderInfoLog(a) || ''}${gl.getShaderInfoLog(b) || ''}${gl.getProgramInfoLog(p) || ''}`);
      },
    };
  };
  type Prog = ReturnType<typeof program>;
  const P = {
    noise: program(glsl.screenVertex, glsl.noiseFragment),
    slope: program(glsl.screenVertex, glsl.slopeFragment),
    shade: program(glsl.screenVertex, glsl.shadeFragment),
    ground: program(glsl.groundVertex, glsl.groundFragment),
    sky: program(glsl.screenVertex, glsl.skyFragment),
    word: program(glsl.wordVertex, glsl.wordFragment),
    ribbon: program(glsl.ribbonVertex, glsl.ribbonFragment),
    air: program(glsl.screenVertex, glsl.airFragment),
    join: program(glsl.screenVertex, glsl.joinFragment),
    down: program(glsl.screenVertex, glsl.downFragment),
    up: program(glsl.screenVertex, glsl.upFragment),
    print: program(glsl.screenVertex, glsl.printFragment),
  };
  // Let the driver compile off to the side instead of freezing the page.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel) while (Object.values(P).some((q) => !gl.getProgramParameter(q.p, parallel.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 30));
  Object.values(P).forEach((q) => q.ok());

  const texture = (w: number, h: number, inner: number, format: number, type: number, data: ArrayBufferView | null, opt: { near?: boolean; mips?: boolean } = {}): Tex => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (data) gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    else gl.texStorage2D(gl.TEXTURE_2D, opt.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, inner, w, h);
    const mag = opt.near ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opt.mips ? gl.LINEAR_MIPMAP_LINEAR : mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w, h };
  };
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const sharpen = () => {
    gl.generateMipmap(gl.TEXTURE_2D);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8);
  };
  const target = (...to: Tex[]) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    to.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0));
    gl.drawBuffers(to.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  };
  const bind = (pr: Prog, name: string, unitNo: number, t: WebGLTexture, kind: number = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + unitNo);
    gl.bindTexture(kind, t);
    gl.uniform1i(pr.u(name), unitNo);
  };
  const empty = gl.createVertexArray();
  const fill = (f: WebGLFramebuffer | null, w: number, h: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, w, h);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  gl.disable(gl.DEPTH_TEST);

  /* ---------- What never changes ---------- */
  const uH = texture(N, N, gl.RG16F, gl.RG, gl.HALF_FLOAT, null);
  for (let y = 0; y < N; y += 256) {
    await breathe();
    gl.bindTexture(gl.TEXTURE_2D, uH.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, N, 256, gl.RG, gl.HALF_FLOAT, px, y * N * 2);
  }
  const heightAt = (e: number, s: number) => {
    const x = clamp((e / SIZE) * N - 0.5, 0, N - 1.001);
    const y = clamp((s / SIZE) * N - 0.5, 0, N - 1.001);
    const i = (y | 0) * N + (x | 0);
    return mix(mix(h[i]!, h[i + 1]!, x % 1), mix(h[i + N]!, h[i + N + 1]!, x % 1), y % 1);
  };
  const uW = texture(512, 512, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, water);
  await breathe();

  const uPhoto = texture(photo.width, photo.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { mips: true });
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  await breathe();
  gl.bindTexture(gl.TEXTURE_2D, uPhoto.t);
  sharpen();
  photo.close();
  await breathe();

  const Z = small ? 48 : 80;
  const uNoise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, uNoise);
  gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, Z, Z, Z);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const slab = gl.createFramebuffer();
  gl.useProgram(P.noise.p);
  for (let z = 0; z < Z; z++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, slab);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, uNoise, 0, z);
    gl.uniform1f(P.noise.u('uZ'), (z + 0.5) / Z);
    fill(slab, Z, Z);
  }
  gl.bindTexture(gl.TEXTURE_3D, uNoise);
  gl.generateMipmap(gl.TEXTURE_3D);

  await breathe();
  const uN = texture(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { mips: true });
  const slopeTo = target(uN);
  gl.useProgram(P.slope.p);
  bind(P.slope, 'uH', 0, uH.t);
  gl.uniform1f(P.slope.u('uSize'), SIZE);
  gl.uniform1f(P.slope.u('uN'), N);
  fill(slopeTo, N, N);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, uN.t);
  sharpen();

  const SH = small ? 512 : 1024;
  const uShade = texture(SH, SH, gl.RG16F, gl.RG, gl.HALF_FLOAT, null);
  const shadeTo = target(uShade);
  let shaded: V3 = [0, 0, 0];
  const castShadows = (sun: V3) => {
    if (dot(sun, shaded) > 0.999997) return;
    shaded = sun;
    gl.useProgram(P.shade.p);
    bind(P.shade, 'uH', 0, uH.t);
    gl.uniform1f(P.shade.u('uSize'), SIZE);
    gl.uniform1f(P.shade.u('uSteps'), small ? 40 : 56);
    gl.uniform3fv(P.shade.u('uSun'), sun);
    fill(shadeTo, SH, SH);
  };

  await breathe();
  /* ---------- Ground tiles, finer where the eye is ---------- */
  const T = 32; // tiles a side
  const Q = N / T; // steps a tile
  const v: number[] = [];
  for (let y = 0; y <= Q; y++) for (let x = 0; x <= Q; x++) v.push(x / Q, y / Q, 0);
  const rim = (Q + 1) * (Q + 1);
  for (let k = 0; k <= Q; k++) v.push(k / Q, 0, 1, k / Q, 1, 1, 0, k / Q, 1, 1, k / Q, 1);
  const idx: number[] = [];
  const lods: { at: number; n: number }[] = [];
  for (let st = 1; st <= 16; st *= 2) {
    const from = idx.length;
    const id = (x: number, y: number) => y * (Q + 1) + x;
    for (let y = 0; y < Q; y += st) for (let x = 0; x < Q; x += st) idx.push(id(x, y), id(x, y + st), id(x + st, y), id(x + st, y), id(x, y + st), id(x + st, y + st));
    for (let k = 0; k < Q; k += st)
      for (let side = 0; side < 4; side++) {
        const top = (q: number) => [id(q, 0), id(q, Q), id(0, q), id(Q, q)][side]!;
        const low = (q: number) => rim + q * 4 + side;
        idx.push(top(k), low(k), top(k + st), top(k + st), low(k), low(k + st));
      }
    lods.push({ at: from * 4, n: idx.length - from });
  }
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  const tileBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tileBuf);
  gl.bufferData(gl.ARRAY_BUFFER, T * T * 12, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);
  const tall: [number, number][] = [];
  for (let ty = 0; ty < T; ty++)
    for (let tx = 0; tx < T; tx++) {
      let [lo, hi] = [99, -9];
      for (let y = ty * Q; y < (ty + 1) * Q; y += 4) for (let x = tx * Q; x < (tx + 1) * Q; x += 4) ((lo = Math.min(lo, h[y * N + x]!)), (hi = Math.max(hi, h[y * N + x]!)));
      tall.push([lo - 0.1, hi + 0.25]);
    }

  await breathe();
  /* ---------- Lines of light ---------- */
  const path = (n: number, f: (u: number) => V3) => Array.from({ length: n + 1 }, (_, k) => world(f(k / n)));
  const lines: Record<'cable' | 'sale', V3[]> = {
    cable: path(260, (u) => {
      // A cable keeps to ground it can lie on, so it takes the long way round.
      const [e, s] = along(mix(CABLE[0], CABLE[1], u));
      const w = Math.sin(u * Math.PI);
      const e2 = e + w * 0.8 + Math.sin(u * 13) * 0.16 * w;
      const s2 = s + w * 0.7 + Math.cos(u * 13) * 0.14 * w;
      return [e2, s2, heightAt(e2, s2) + 0.012];
    }),
    sale: path(120, (u) => {
      const [a, b] = [along(SALE[0]), along(SALE[1])];
      return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u) + 0.03 + Math.sin(u * Math.PI) * 1.15];
    }),
  };
  const glowMap = (pts: V3[]) => {
    const G = 384;
    const px = new Float32Array(G * G * 3).fill(9);
    const R = Math.ceil((2.4 / SIZE) * G);
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k]!;
      const [cx, cy] = [(p[0] / SIZE) * G - 0.5, (p[2] / SIZE) * G - 0.5];
      for (let y = Math.max(0, Math.round(cy) - R); y <= Math.min(G - 1, Math.round(cy) + R); y++)
        for (let x = Math.max(0, Math.round(cx) - R); x <= Math.min(G - 1, Math.round(cx) + R); x++) {
          const d = (Math.hypot(x - cx, y - cy) * SIZE) / G;
          const i = (y * G + x) * 3;
          if (d < px[i]!) ((px[i] = d), (px[i + 1] = k / (pts.length - 1)), (px[i + 2] = Math.max(0, p[1] - heightAt(p[0], p[2]) - 0.02)));
        }
    }
    const rgba = new Float32Array(G * G * 4);
    for (let i = 0; i < G * G; i++) rgba.set([px[i * 3]!, px[i * 3 + 1]!, px[i * 3 + 2]!, 1], i * 4);
    return texture(G, G, gl.RGBA16F, gl.RGBA, gl.FLOAT, rgba);
  };
  const cableGlow = glowMap(lines.cable);
  await breathe();
  const glows = { cable: cableGlow, sale: glowMap(lines.sale) };
  await breathe();
  const ribbons = Object.fromEntries(
    Object.entries(lines).map(([k, pts]) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const n = pts.length - 1;
      const b = new Float32Array(n * 7);
      for (let i = 0; i < n; i++) b.set([...pts[i]!, ...pts[i + 1]!, i / n], i * 7);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
      [3, 3, 1].forEach((size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 28, [0, 12, 24][i]!);
        gl.vertexAttribDivisor(i, 1);
      });
      return [k, { vao, n }];
    }),
  ) as Record<'cable' | 'sale', { vao: WebGLVertexArrayObject; n: number }>;
  gl.bindVertexArray(null);

  /* ---------- Words ---------- */
  const letters = new Map<string, { tex: WebGLTexture; w: number; h: number; foot: number; head: number }>();
  const typeset = (text: string) => {
    const had = letters.get(text);
    if (had) return had;
    const EM = small ? 300 : 560;
    const c = document.createElement('canvas');
    let x = c.getContext('2d', { willReadFrequently: true })!;
    const font = `600 ${EM}px Galgo`;
    x.font = font;
    const pad = EM * 0.06;
    c.width = Math.ceil(x.measureText(text).width + pad * 2);
    c.height = Math.ceil(EM * 1.12);
    const base = EM * 0.86;
    // Red holds the solid letter, green its outline.
    x = c.getContext('2d', { willReadFrequently: true })!;
    x.font = font;
    x.fillStyle = '#f00';
    x.fillText(text, pad, base);
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = '#0f0';
    x.lineJoin = 'round';
    x.lineWidth = EM * 0.012;
    x.strokeText(text, pad, base);
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    sharpen();
    const made = { tex, w: c.width / (0.72 * EM), h: c.height / (0.72 * EM), foot: (c.height - base) / c.height, head: (c.height - base + 0.72 * EM) / c.height };
    letters.set(text, made);
    return made;
  };

  /* ---------- Screen ---------- */
  let W = 0;
  let H = 0;
  let scale = 1;
  let sharp = 1;
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const plain = small || navigator.vendor.startsWith('Apple');
  const cap = small ? 1.2e6 : plain ? 1.9e6 : 1.5e6;
  let words: Word[] = [];
  let slim = false;
  const view = (i: number): View => (slim ? scenes[i]!.tall : scenes[i]!.wide);
  interface Screen {
    w: number;
    h: number;
    aw: number;
    ah: number;
    ms: WebGLFramebuffer;
    flat: WebGLFramebuffer;
    color: Tex;
    depth: Tex;
    air: { to: WebGLFramebuffer; a: Tex; far: Tex }[];
    joined: Tex;
    joinTo: WebGLFramebuffer;
    bloom: { t: Tex; to: WebGLFramebuffer }[];
    drop: () => void;
  }
  let screen: Screen | null = null;
  const build = () => {
    screen?.drop();
    const w = Math.max(64, Math.round((W * scale) / 2) * 2);
    const hh = Math.max(64, Math.round((H * scale) / 2) * 2);
    const all: (WebGLTexture | null)[] = [];
    const keep = (t: Tex) => (all.push(t.t), t);
    const fbs: WebGLFramebuffer[] = [];
    const to = (...t: Tex[]) => {
      const f = target(...t);
      fbs.push(f);
      return f;
    };
    // Many phones cannot smooth this kind of picture, and asking anyway leaves it black.
    // Safari can, but pays more than half its frames for it. Those get more pixels instead.
    const can = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array | null;
    const samples = plain ? 0 : ([...(can ?? [])].find((n) => n <= 4) ?? 0);
    const ms = gl.createFramebuffer();
    fbs.push(ms);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    const rbs = [gl.createRenderbuffer(), gl.createRenderbuffer()];
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbs[0]!);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, hh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbs[0]!);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbs[1]!);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, hh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbs[1]!);
    const color = keep(texture(w, hh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null));
    const depth = keep(texture(w, hh, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { near: true }));
    const flat = to(color);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0);
    const [aw, ah] = [w / 2, hh / 2];
    const air = [0, 1].map(() => {
      const a = keep(texture(aw, ah, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null));
      const far = keep(texture(aw, ah, gl.RG16F, gl.RG, gl.HALF_FLOAT, null));
      return { a, far, to: to(a, far) };
    });
    const joined = keep(texture(w, hh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null));
    const joinTo = to(joined);
    const bloom: Screen['bloom'] = [];
    for (let i = 0, [bw, bh] = [aw, ah]; i < 6 && Math.min(bw, bh) > 8; i++, bw = Math.ceil(bw / 2), bh = Math.ceil(bh / 2)) {
      const t = keep(texture(bw, bh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null));
      bloom.push({ t, to: to(t) });
    }
    screen = { w, h: hh, aw, ah, ms, flat, color, depth, air, joined, joinTo, bloom, drop: () => (all.forEach((t) => gl.deleteTexture(t)), fbs.forEach((f) => gl.deleteFramebuffer(f)), rbs.forEach((r) => gl.deleteRenderbuffer(r))) };
    fresh = 0;
  };
  let fresh = 0;
  const compose = () => {
    words = scenes.flatMap((_, stop) => {
      const vw = view(stop);
      const eye = world(vw.eye);
      const b = basis(eye, world(vw.look));
      const tan = Math.tan((vw.fov * Math.PI) / 360);
      const wide = W / H;
      return vw.lines.map((l) => {
        const t = typeset(l.text);
        const shift = offset();
        // A long line never leaves the picture, whatever the screen.
        const capital = Math.min(l.cap, (wide * (shift.x ? 0.5 : 0.9)) / t.w);
        const k = 2 * tan * l.far;
        const mid = add(add(add(eye, b.z, -l.far), b.x, l.x * k), b.y, (l.y + capital / 2) * k);
        const half: [number, number] = [(t.w * capital * k) / 2, (t.h * capital * k) / 2];
        return { tex: t.tex, at: add(mid, b.y, (0.5 - (t.foot + t.head) / 2) * 2 * half[1]), r: b.x, u: b.y, half, foot: t.foot, head: t.head, stop };
      });
    });
  };
  /** Where the middle of the picture sits: pushed right when the words beside it need the left. */
  const offset = () => ({ x: W / H > 1 && H / DPR < 480 ? 0.2 : 0 });
  const size = () => {
    const w = Math.round(canvas.clientWidth * DPR);
    const hh = Math.round(canvas.clientHeight * DPR);
    if (!w || !hh || (w === W && hh === H)) return;
    canvas.width = W = w;
    canvas.height = H = hh;
    slim = W / H < 0.9;
    scale = Math.min(1, Math.sqrt(cap / (W * H))) * sharp;
    build();
    compose();
  };

  /* ---------- The page ---------- */
  const filled = Number(root.dataset.fill);
  const labels = [...root.querySelectorAll<HTMLElement>('[data-pin]')].map((el) => ({ el, at: plantsAt[el.dataset.pin!]! }));
  const lamps = labels.flatMap((l) => world(l.at));
  const stops = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
  const marks = [...root.querySelectorAll<HTMLElement>('[data-mark]')];
  const last = scenes.length - 1;

  let p = -1;
  let entered = 0;
  let shown = -1;
  let [mx, my, sx, sy] = [0, 0, 0, 0];
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX / innerWidth - 0.5;
    my = e.clientY / innerHeight - 0.5;
  });
  const progress = () => {
    const r = root.getBoundingClientRect();
    return clamp(-r.top / (r.height - canvas.clientHeight)) * last;
  };
  /** Lingers at each stop without ever quite standing still. Longer on a phone, where a swipe can end anywhere. */
  const dwell = (x: number) => {
    const i = Math.min(Math.floor(x), last - 1);
    const f = x - i;
    return i + clamp(0.94 * (slim ? smooth(0.24, 0.82, f) : smooth(0.16, 0.94, f)) + 0.06 * f);
  };
  const spline = (pick: (i: number) => V3, t: number): V3 => {
    if (!last) return pick(0);
    const i = Math.min(Math.floor(t), last - 1);
    const f = t - i;
    const [a, b, c, d] = [pick(Math.max(i - 1, 0)), pick(i), pick(i + 1), pick(Math.min(i + 2, last))];
    return [0, 1, 2].map((k) => {
      const m0 = (c[k]! - a[k]!) * 0.25;
      const m1 = (d[k]! - b[k]!) * 0.25;
      return (2 * f ** 3 - 3 * f * f + 1) * b[k]! + (f ** 3 - 2 * f * f + f) * m0 + (-2 * f ** 3 + 3 * f * f) * c[k]! + (f ** 3 - f * f) * m1;
    }) as V3;
  };
  const blend = (a: Light, b: Light, t: number) => {
    const o = {} as Record<string, number | number[]>;
    for (const k of Object.keys(a) as (keyof Light)[]) {
      const [x, y] = [a[k], b[k]];
      o[k] = typeof x === 'number' ? mix(x, y as number, t) : x.map((n, i) => mix(n, (y as number[])[i]!, t));
    }
    return o as unknown as Light;
  };

  /**
   * A swipe can end halfway between two questions. On a phone the flight then finishes on its own,
   * the way it was going, and waits there until the scroll catches up or turns back.
   */
  let held = -1;
  let heldFrom = 0;
  let lastGoal = 0;
  let way = 1;
  let idle = 0;
  const finish = (goal: number, dt: number) => {
    const by = goal - lastGoal;
    lastGoal = goal;
    if (Math.abs(by) > 1e-4) {
      way = Math.sign(by);
      idle = 0;
    } else idle += dt;
    if (held >= 0 && ((goal - held) * Math.sign(held - heldFrom) >= 0 || (goal - heldFrom) * Math.sign(held - heldFrom) < -0.04)) held = -1;
    if (held < 0 && idle > 0.16 && Math.abs(goal - Math.round(goal)) > 0.3) {
      held = way > 0 ? Math.ceil(goal) : Math.floor(goal);
      heldFrom = goal;
    }
    return held < 0 ? goal : held;
  };

  let pastView: M4 | null = null;
  let frameNo = 0;
  let floodAt = 0;

  function draw(now: number, dt: number) {
    if (!screen) return;
    const S = screen;
    const goal = tune.p ?? (slim ? finish(progress(), dt) : progress());
    p = p < 0 || tune.p !== null ? goal : clamp(mix(p, goal, 1 - Math.exp(-dt * (slim && held < 0 ? 14 : 6))), 0, last);
    const at = Math.round(p);
    if (at !== shown) {
      shown = at;
      entered = now;
      stops.forEach((s, i) => s.classList.toggle('on', i === at));
      marks.forEach((m, i) => (i + 1 === at ? m.setAttribute('aria-current', 'step') : m.removeAttribute('aria-current')));
      root.dataset.at = String(at);
    }
    const moving = Math.abs(p - at) > (slim ? 0.36 : 0.24);
    root.classList.toggle('moving', moving);
    const t = (now / 1000) % 3600;
    const since = tune.since ?? (now - entered) / 1000;
    const here = dwell(p);
    sx = mix(sx, mx, 1 - Math.exp(-dt * 2.5));
    sy = mix(sy, my, 1 - Math.exp(-dt * 2.5));
    /** 1 at a stop, 0 halfway to its neighbours. */
    const near = (k: number) => 1 - smooth(slim ? 0.3 : 0.16, 0.5, Math.abs(p - k));

    /* Light */
    const i = Math.min(Math.floor(here), Math.max(last - 1, 0));
    const L = last ? blend(scenes[i]!.light, scenes[i + 1]!.light, smooth(0, 1, here - i)) : scenes[0]!.light;
    const [az, el] = L.sun.map((d) => (d * Math.PI) / 180) as [number, number];
    const sun: V3 = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
    castShadows(sun);

    /* Camera */
    const aspect = S.w / S.h;
    const o = offset();
    let eye = world(spline((k) => view(k).eye, here));
    const look = world(spline((k) => view(k).look, here));
    const fov = spline((k) => [view(k).fov, 0, 0], here)[0];
    let to = sub(eye, look);
    const yaw = -sx * 0.05 + Math.sin(t * 0.11) * 0.005;
    to = [to[0] * Math.cos(yaw) - to[2] * Math.sin(yaw), to[1] + sy * 0.05 * Math.hypot(...to) + Math.sin(t * 0.17) * 0.004 * Math.hypot(...to), to[0] * Math.sin(yaw) + to[2] * Math.cos(yaw)];
    eye = add(look, to);
    eye[1] = Math.max(eye[1], heightAt(eye[0], eye[2]) + 0.12);
    const { x, y, z } = basis(eye, look);
    const f = 1 / Math.tan((fov * Math.PI) / 360);
    const [n0, n1] = [0.06, 260];
    const proj = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -(o.x * 2) / aspect, 0, (n1 + n0) / (n0 - n1), -1, 0, 0, (2 * n1 * n0) / (n0 - n1), 0]);
    const view4 = mul(proj, new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]));
    // Back from the screen into the valley.
    const unproj = new Float32Array([aspect / f, 0, 0, 0, 0, 1 / f, 0, 0, 0, 0, 0, (n0 - n1) / (2 * n1 * n0), (proj[8]! * aspect) / f, 0, -1, (n1 + n0) / (2 * n1 * n0)]);
    const ray = mul(new Float32Array([...x, 0, ...y, 0, ...z, 0, ...eye, 1]), unproj);

    floodAt = L.flood > 0.02 ? mix(FLOOD[0], FLOOD[1], clamp((since * (at === 4 ? 1 : 0)) / 10)) : FLOOD[0];
    const beat = (since % 5.5) / 5.5;
    const wave = mix(36, 104, beat);
    const quakeNow = 0.24 * (1 - beat) ** 0.5;
    const flash = L.flash * (Math.exp(-(((t % 9) - 2) ** 2) * 40) + 0.6 * Math.exp(-(((t % 9) - 2.35) ** 2) * 30));
    const cloud = L.cloud.slice() as Light['cloud'];
    if (cloud[2] <= 0.02) cloud[3] = 0;

    const common = (pr: Prog) => {
      gl.useProgram(pr.p);
      gl.uniformMatrix4fv(pr.u('uView'), false, view4);
      gl.uniformMatrix4fv(pr.u('uRay'), false, ray);
      gl.uniform3fv(pr.u('uEye'), eye);
      gl.uniform1f(pr.u('uTime'), t);
      gl.uniform1f(pr.u('uSize'), SIZE);
      gl.uniform3fv(pr.u('uSun'), sun);
      gl.uniform3fv(pr.u('uSunC'), L.sunC);
      gl.uniform3fv(pr.u('uSkyHi'), L.skyHi);
      gl.uniform3fv(pr.u('uSkyLo'), L.skyLo);
      gl.uniform1f(pr.u('uSkyK'), L.skyK);
      gl.uniform3fv(pr.u('uHazeC'), L.hazeC);
      gl.uniform3fv(pr.u('uHaze'), L.haze);
      gl.uniform4fv(pr.u('uCloud'), cloud);
      gl.uniform1f(pr.u('uCirrus'), L.cirrus);
      gl.uniform1f(pr.u('uStars'), L.stars);
      gl.uniform1f(pr.u('uStorm'), L.storm);
      gl.uniform1f(pr.u('uSnow'), L.snow);
      gl.uniform1f(pr.u('uRise'), 0.004);
      gl.uniform4f(pr.u('uFlood'), floodAt, 0.11, 9, L.flood);
      gl.uniform2f(pr.u('uLake'), L.lake > 0.01 ? DAM : -9, LAKE - (1 - L.lake) * 0.35);
      gl.uniform4f(pr.u('uQuake'), L.quake * quakeNow, EPI[0], EPI[1], wave);
      bind(pr, 'uH', 0, uH.t);
      bind(pr, 'uW', 1, uW.t);
      bind(pr, 'uN', 2, uN.t);
      bind(pr, 'uShade', 3, uShade.t);
      bind(pr, 'uPhoto', 4, uPhoto.t);
      bind(pr, 'uNoise', 5, uNoise, gl.TEXTURE_3D);
    };

    /* ---- The picture ---- */
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.ms);
    gl.viewport(0, 0, S.w, S.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    const line = near(3) > near(2) ? 'cable' : 'sale';
    const drawn = line === 'cable' ? (at === 3 ? clamp(since / 4) : 1) : at === 2 ? clamp(since / 2.2) : 1;
    const grow = 1 - (1 - drawn) ** 2;
    common(P.ground);
    bind(P.ground, 'uGlowMap', 6, glows[line].t);
    gl.uniform3fv(P.ground.u('uWaterC'), L.water);
    gl.uniform4f(P.ground.u('uWater'), L.wave[0], L.wave[1], L.wave[2], small ? 18 : 34);
    gl.uniform3fv(P.ground.u('uGlowC'), L.glowC);
    gl.uniform4f(P.ground.u('uGlow'), grow, L.glow, t * 0.5, line === 'cable' ? 2.2 : 2);
    gl.uniform3f(P.ground.u('uLampC'), L.lamps, L.lamps * 0.6, L.lamps * 0.25);
    gl.uniform3fv(P.ground.u('uLamp'), lamps);
    gl.uniform1f(P.ground.u('uDetail'), 1);
    const on = tune.bare ? [] : words.filter((w) => near(w.stop) > 0);
    for (let k = 0; k < 3; k++) {
      const w = on[k];
      bind(P.ground, `uWordTex[${k}]`, 7 + k, w?.tex ?? uN.t);
      gl.uniform4f(P.ground.u(`uWordBox[${k}]`), w?.half[0] ?? 1, w?.half[1] ?? 1, w && L.lake > 0.5 ? near(w.stop) : 0, 0);
      gl.uniform3fv(P.ground.u(`uWordAt[${k}]`), w?.at ?? [0, 0, 0]);
      gl.uniform3fv(P.ground.u(`uWordR[${k}]`), w?.r ?? [1, 0, 0]);
      gl.uniform3fv(P.ground.u(`uWordU[${k}]`), w?.u ?? [0, 1, 0]);
    }
    // Tiles the camera can see, sorted by how fine they need to be.
    const lists: number[][] = lods.map(() => []);
    const D = SIZE / T;
    const bias = small ? 0.6 : 1;
    tall.forEach(([lo, hi], k) => {
      const [tx, ty] = [(k % T) * D, Math.floor(k / T) * D];
      const out = [0, 0, 0, 0, 0];
      for (let c = 0; c < 8; c++) {
        const q: V3 = [tx + (c & 1 ? D : 0), c & 2 ? hi + 0.4 : lo - 0.4, ty + (c & 4 ? D : 0)];
        const [cx, cy, , cw] = [0, 1, 2, 3].map((r) => view4[r]! * q[0] + view4[4 + r]! * q[1] + view4[8 + r]! * q[2] + view4[12 + r]!) as [number, number, number, number];
        if (cx < -cw) out[0]!++;
        if (cx > cw) out[1]!++;
        if (cy < -cw) out[2]!++;
        if (cy > cw) out[3]!++;
        if (cw < 0) out[4]!++;
      }
      if (out.some((c) => c === 8)) return;
      const d = Math.hypot(clamp(eye[0], tx, tx + D) - eye[0], Math.max(eye[1] - hi, 0), clamp(eye[2], ty, ty + D) - eye[2]) * (fov / 34);
      const lod = clamp(Math.floor(Math.log2(Math.max(d / (9 * bias), 1)) + (small ? 0 : 0)), 0, lods.length - 1);
      lists[lod]!.push(tx, ty, D);
    });
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(lists.flat()));
    let from = 0;
    lists.forEach((l, k) => {
      if (l.length) {
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 12, from * 4);
        gl.drawElementsInstanced(gl.TRIANGLES, lods[k]!.n, gl.UNSIGNED_INT, lods[k]!.at, l.length / 3);
      }
      from += l.length;
    });

    common(P.sky);
    gl.bindVertexArray(empty);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    if (L.glow > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(P.ribbon.p);
      gl.uniformMatrix4fv(P.ribbon.u('uView'), false, view4);
      gl.uniform2f(P.ribbon.u('uScreen'), S.w / 2, S.h / 2);
      gl.uniform1f(P.ribbon.u('uWidth'), (line === 'sale' ? 3.2 : 2.6) * (S.h / 900));
      gl.uniform3fv(P.ribbon.u('uColor'), L.glowC);
      gl.uniform4f(P.ribbon.u('uGlow'), grow, L.glow, t * 0.5, 0);
      gl.bindVertexArray(ribbons[line].vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ribbons[line].n);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.flat);
    gl.blitFramebuffer(0, 0, S.w, S.h, 0, 0, S.w, S.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.blitFramebuffer(0, 0, S.w, S.h, 0, 0, S.w, S.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST);

    /* ---- Air ---- */
    const [past, next] = [S.air[frameNo % 2]!, S.air[(frameNo + 1) % 2]!];
    common(P.air);
    bind(P.air, 'uDepth', 6, S.depth.t);
    bind(P.air, 'uPast', 7, past.a.t);
    bind(P.air, 'uPastFar', 8, past.far.t);
    gl.uniformMatrix4fv(P.air.u('uPastView'), false, pastView ?? view4);
    gl.uniform4f(P.air.u('uMarch'), small ? 20 : 26, frameNo, fresh ? 0.9 : 0, flash);
    fill(next.to, S.aw, S.ah);
    pastView = view4;
    frameNo++;
    fresh = 1;

    gl.useProgram(P.join.p);
    bind(P.join, 'uPicture', 0, S.color.t);
    bind(P.join, 'uDepth', 1, S.depth.t);
    bind(P.join, 'uAir', 2, next.a.t);
    bind(P.join, 'uAirFar', 3, next.far.t);
    gl.uniformMatrix4fv(P.join.u('uRay'), false, ray);
    gl.uniform3fv(P.join.u('uEye'), eye);
    gl.uniform2f(P.join.u('uHalf'), S.aw, S.ah);
    fill(S.joinTo, S.w, S.h);

    /* ---- Glow ---- */
    gl.useProgram(P.down.p);
    S.bloom.forEach((b, k) => {
      const src = k ? S.bloom[k - 1]!.t : S.joined;
      bind(P.down, 'uPicture', 0, src.t);
      gl.uniform2f(P.down.u('uPx'), 0.9 / src.w, 0.9 / src.h);
      fill(b.to, b.t.w, b.t.h);
    });
    gl.useProgram(P.up.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (let k = S.bloom.length - 2; k >= 0; k--) {
      const src = S.bloom[k + 1]!.t;
      bind(P.up, 'uPicture', 0, src.t);
      gl.uniform2f(P.up.u('uPx'), 1 / src.w, 1 / src.h);
      gl.uniform1f(P.up.u('uMix'), 0.62);
      fill(S.bloom[k]!.to, S.bloom[k]!.t.w, S.bloom[k]!.t.h);
    }
    gl.disable(gl.BLEND);

    gl.useProgram(P.print.p);
    bind(P.print, 'uPicture', 0, S.joined.t);
    bind(P.print, 'uBloom', 1, S.bloom[0]!.t.t);
    gl.uniform4f(P.print.u('uLook'), L.look[0] * (1 + flash * 0.5), L.look[1], L.look[2], L.look[3]);
    gl.uniform3fv(P.print.u('uTint'), L.tint);
    gl.uniform3fv(P.print.u('uShadow'), L.shadow);
    gl.uniform4f(P.print.u('uScreen'), W, H, t, plain ? 1 : 0);
    gl.uniform2f(P.print.u('uWeather'), L.rain, L.flakes);
    fill(null, W, H);

    /* ---- Words go on last, so their edges stay sharp. Ridges and cloud still cover them. ---- */
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(P.word.p);
    gl.uniformMatrix4fv(P.word.u('uView'), false, view4);
    gl.uniformMatrix4fv(P.word.u('uRay'), false, ray);
    gl.uniform3fv(P.word.u('uEye'), eye);
    gl.uniform1f(P.word.u('uTime'), t);
    gl.uniform2f(P.word.u('uSize'), W, H);
    gl.uniform3fv(P.word.u('uInk'), L.ink);
    bind(P.word, 'uDepth', 1, S.depth.t);
    bind(P.word, 'uAir', 2, next.a.t);
    bind(P.word, 'uAirFar', 3, next.far.t);
    bind(P.word, 'uNoise', 5, uNoise, gl.TEXTURE_3D);
    for (const w of on) {
      bind(P.word, 'uText', 7, w.tex);
      // The wave lifts the words as it goes under them.
      let at3 = w.at;
      if (w.stop === 5) {
        const d = Math.hypot(w.at[0] - EPI[0], w.at[2] - EPI[1]) - wave;
        const e = Math.exp(-d * d * 0.03) * quakeNow * L.quake;
        at3 = [w.at[0] + Math.sin(t * 41) * e * 0.5, w.at[1] + e * (1.6 + Math.sin(t * 53) * 0.5), w.at[2] + Math.sin(t * 47) * e * 0.5];
      }
      gl.uniform3fv(P.word.u('uAt'), at3);
      gl.uniform3fv(P.word.u('uR'), w.r);
      gl.uniform3fv(P.word.u('uU'), w.u);
      gl.uniform2fv(P.word.u('uHalf'), w.half);
      gl.uniform1f(P.word.u('uOn'), near(w.stop));
      gl.uniform2f(P.word.u('uFill'), w.stop === 6 ? mix(w.foot, w.head, mix(1, filled, smooth(0.6, 3.4, at === 6 ? since : 0))) : 9, 0.003);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);

    /* ---- Plant names, pinned to the ground ---- */
    const pins = last === 7 && p > 6.76;
    root.classList.toggle('whole', pins);
    if (pins)
      for (const l of labels) {
        const q = world(l.at);
        const c = [0, 1, 3].map((r) => view4[r]! * q[0] + view4[4 + r]! * q[1] + view4[8 + r]! * q[2] + view4[12 + r]!) as V3;
        const [px, py] = [((c[0] / c[2] + 1) / 2) * (W / DPR), ((1 - c[1] / c[2]) / 2) * (H / DPR)];
        
        l.el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
      }
  }

  const tune: { p: number | null; since: number | null; bare: boolean } = { p: null, since: null, bare: false };
  for (const s of scenes)
    for (const l of (canvas.clientWidth / canvas.clientHeight < 0.9 ? s.tall : s.wide).lines) {
      typeset(l.text);
      await breathe();
    }
  size();
  new ResizeObserver(size).observe(canvas);

  /* ---------- Keep up with the screen, whatever the machine ---------- */
  let raf = 0;
  let before = 0;
  const keepUp = pace();
  const tick = (now: number) => {
    const gap = now - before;
    before = now;
    draw(now, clamp(gap / 1000, 0, 0.1));
    const q = keepUp(gap);
    if (q) {
      scale *= q / sharp;
      sharp = q;
      build();
    }
    raf = requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (!e?.isIntersecting) return;
    before = performance.now();
    raf = requestAnimationFrame(tick);
  });
  canvas.addEventListener('webglcontextlost', () => {
    io.disconnect();
    cancelAnimationFrame(raf);
    root.classList.remove('live');
    root.classList.add('still');
  });
  if (root.classList.contains('still')) return;
  // The first frame makes the driver finish every program. Let it, then look at the second.
  draw(performance.now(), 0.016);
  await caughtUp(gl);
  draw(performance.now(), 0.016);
  look(gl);
  // The valley rises out of whichever photograph was standing in for it.
  const photoNow = root.querySelector<HTMLImageElement>('.stop.on img')?.currentSrc;
  if (photoNow) canvas.parentElement!.style.backgroundImage = `url('${photoNow}')`;
  root.classList.add('live');
  io.observe(root);
  if (import.meta.env.DEV) Object.assign(window, { __valley: { scenes, tune, along, heightAt, compose, info: () => ({ W, H, scale, w: screen?.w, h: screen?.h }) } });
}

/** River km of the dam, and how high its lake stands above the sea. */
const DAM = 79;
const LAKE = 0.72;
/** The stretch of river the surge is drawn on. */
const FLOOD: [number, number] = [13, 62];
const CABLE: [number, number] = [44, 32];
const SALE: [number, number] = [50, 60];
/** Epicentre of the Gorkha earthquake, 25 April 2015, 61 km west of Rasuwagadhi. */
const EPI = [-33.1, 16.9] as const;
