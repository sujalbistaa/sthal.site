/** The few WebGL2 lines every scene needs. */
export interface Target {
  f: WebGLFramebuffer;
  t: WebGLTexture;
  w: number;
  h: number;
}
export interface Program {
  use: () => void;
  u: (name: string) => WebGLUniformLocation | null;
}

export const QUAD = `#version 300 es
out vec2 uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

/** True where the visitor's device asks for less motion and they have not asked for it back. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.motion !== 'on';

/** A driver can fail without saying so. A picture with nothing in it counts as a failure. */
export function look(gl: WebGL2RenderingContext) {
  const px = new Uint8Array(4);
  const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
  for (let i = 1; i < 6; i++)
    for (let j = 1; j < 6; j++) {
      gl.readPixels(Math.floor((w * i) / 6), Math.floor((h * j) / 6), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (px[0]! + px[1]! + px[2]! > 12) return;
    }
  throw new Error(`black picture, gl error ${gl.getError()}`);
}

/** Lets the page draw a frame. Setting a scene up in slices keeps the scroll smooth. */
export const breathe = () =>
  new Promise<void>((ok) => {
    const timer = setTimeout(ok, 120);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(ok);
    });
  });

/** Resolves when the graphics chip has caught up, without making the page wait for it. */
export async function caughtUp(gl: WebGL2RenderingContext) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  for (let i = 0; fence && i < 200 && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await breathe();
  gl.deleteSync(fence);
}

/**
 * Says how sharp a scene may be, from how fast its frames arrive. Fewer pixels, never fewer frames.
 * The first drop is a test: where it changes nothing (a phone saving power draws 30 a second
 * whatever we do), the full picture comes back and stays.
 */
export function pace(floor = 0) {
  const ladder = [0.62, 0.82, 0.66, 0.52, 0.42].map((q) => Math.max(q, floor));
  let step = 0;
  let count = 0;
  let sum = 0;
  let first = 0;
  let done = false;
  return (gap: number) => {
    if (done || gap > 200 || count++ < 14) return;
    sum += gap;
    if (count < 50) return;
    const mean = sum / 36;
    count = sum = 0;
    if (step === 1) {
      if (mean > first * 0.9) {
        done = true;
        return 1;
      }
      return ladder[step++];
    }
    if (mean < 19.5) return;
    first ||= mean;
    done = step >= ladder.length;
    return ladder[step++];
  };
}

export function kit(canvas: HTMLCanvasElement, options: WebGLContextAttributes = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', ...options });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('no webgl2 with float buffers');
  gl.getExtension('OES_texture_float_linear');

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const made: { p: WebGLProgram; parts: WebGLShader[] }[] = [];
  const program = (frag: string, vert = QUAD): Program => {
    const p = gl.createProgram();
    const parts = [shader(gl.VERTEX_SHADER, vert), shader(gl.FRAGMENT_SHADER, frag)];
    parts.forEach((s) => gl.attachShader(p, s));
    gl.linkProgram(p);
    made.push({ p, parts });
    const at = new Map<string, WebGLUniformLocation | null>();
    return {
      use: () => gl.useProgram(p),
      u: (name) => {
        if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
        return at.get(name)!;
      },
    };
  };
  /** The driver compiles off to the side. Asking too early would freeze the page until it is done. */
  const ready = async () => {
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    while (parallel && made.some(({ p }) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) await breathe();
    for (const { p, parts } of made.splice(0)) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([...parts.map((s) => gl.getShaderInfoLog(s)), gl.getProgramInfoLog(p)].join(''));
      if (!parallel) await breathe();
    }
  };
  const texture = (wrap: number = gl.CLAMP_TO_EDGE, min: number = gl.LINEAR) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const target = (w: number, h: number, format: number = gl.RGBA16F, wrap?: number, min?: number): Target => {
    const t = texture(wrap, min);
    gl.texStorage2D(gl.TEXTURE_2D, min === gl.LINEAR_MIPMAP_LINEAR ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  };
  const drop = (...targets: (Target | undefined)[]) =>
    targets.forEach((x) => {
      if (!x) return;
      gl.deleteFramebuffer(x.f);
      gl.deleteTexture(x.t);
    });
  const bind = (p: Program, name: string, unit: number, t: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(p.u(name), unit);
  };
  const into = (x: Target | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, x ? x.f : null);
    gl.viewport(0, 0, x ? x.w : canvas.width, x ? x.h : canvas.height);
  };
  const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  return { gl, program, ready, texture, target, drop, bind, into, quad };
}

/**
 * Starts a scene shortly before it is needed and draws it only while it can be seen.
 * `make` returns the function that draws one frame.
 */
export function stage(section: HTMLElement, make: () => Promise<(t: number, dt: number, gap: number) => void>, fold = 'not all') {
  // Where a pinned scene does not fit, the section shows its photograph and its words instead.
  const low = matchMedia(fold);
  let failed = false;
  const settle = () => section.classList.toggle('still', failed || low.matches);
  low.addEventListener('change', settle);
  settle();
  let draw: ((t: number, dt: number, gap: number) => void) | undefined;
  let seen = false;
  let running = false;
  let last = 0;
  const loop = (t: number) => {
    if (!seen || !draw) {
      running = false;
      return;
    }
    if (!section.classList.contains('still')) draw(t, Math.min(Math.max((t - last) / 1000, 0.001), 1 / 30), t - last);
    last = t;
    requestAnimationFrame(loop);
  };
  const wake = () => {
    if (running || !seen || !draw) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    seen = !!e?.isIntersecting;
    wake();
  }).observe(section);
  new IntersectionObserver(
    ([e], io) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      make().then(
        (d) => {
          draw = d;
          section.classList.add('live');
          wake();
        },
        (err: unknown) => {
          failed = true;
          settle();
          section.dataset.why = String(err);
          console.info('Scene not started:', err);
        },
      );
    },
    { rootMargin: '250% 0px' },
  ).observe(section);
}
