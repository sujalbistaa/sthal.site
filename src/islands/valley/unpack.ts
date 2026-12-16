/** Unpacks the measured ground and water away from the page, so the scroll never waits for them. */
const scope = self as unknown as { onmessage: (e: MessageEvent<number>) => void; postMessage(m: unknown, t?: Transferable[]): void };

export interface Ground {
  /** Height in kilometres, N by N. */
  h: Float32Array<ArrayBuffer>;
  /** The same as half floats: two numbers that add up, so a metre survives at any height. */
  px: Uint16Array<ArrayBuffer>;
  /** Water level, river kilometre and distance from the river, as half floats. */
  water: Uint16Array<ArrayBuffer>;
}

async function bytes(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const raw = new Uint8Array(await res.arrayBuffer());
  // Some hosts unpack on the way. Only unpack what is still packed.
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) return raw;
  return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
/** Whole numbers, stored as the error of guessing each from its three neighbours. Low bytes, then high bytes. */
function grid(b: Uint8Array, n: number, layer: number, scale: number) {
  const v = new Int32Array(n * n);
  const o = new Float32Array(n * n);
  const at = layer * n * n * 2;
  for (let i = 0; i < n * n; i++) {
    const z = b[at + i]! | (b[at + n * n + i]! << 8);
    const x = i % n;
    const left = x ? v[i - 1]! : 0;
    const up = i >= n ? v[i - n]! : 0;
    const both = x && i >= n ? v[i - n - 1]! : 0;
    v[i] = left + up - both + ((z >> 1) ^ -(z & 1));
    o[i] = v[i]! * scale;
  }
  return o;
}
const f = new Float32Array(1);
const u = new Uint32Array(f.buffer);
function half(v: number) {
  f[0] = v;
  const x = u[0]!;
  const sign = (x >>> 16) & 0x8000;
  const e = ((x >>> 23) & 255) - 112;
  const m = x & 0x7fffff;
  if (e >= 31) return sign | 0x7bff;
  if (e > 0) return sign | ((e << 10) + (m >> 13) + ((m >> 12) & 1));
  if (e < -10) return sign;
  return sign | (((m | 0x800000) >> (14 - e)) + (((m | 0x800000) >> (13 - e)) & 1));
}

scope.onmessage = async ({ data: N }) => {
  try {
    const [ground, river] = await Promise.all([bytes(`/data/valley/ground-${N}.bin`), bytes('/data/valley/water.bin')]);
    const h = grid(ground, N, 0, 0.001);
    const px = new Uint16Array(N * N * 2);
    for (let i = 0; i < N * N; i++) {
      const a = Math.floor(h[i]! * 8) / 8;
      px[i * 2] = half(a);
      px[i * 2 + 1] = half(h[i]! - a);
    }
    const W = 512;
    const [level, along, away] = [grid(river, W, 0, 0.001), grid(river, W, 1, 0.01), grid(river, W, 2, 0.002)];
    const water = new Uint16Array(W * W * 4);
    for (let i = 0; i < W * W; i++) {
      water[i * 4] = half(level[i]! - 4);
      water[i * 4 + 1] = half(along[i]! / 10 - 4);
      water[i * 4 + 2] = half(away[i]!);
    }
    scope.postMessage({ h, px, water } satisfies Ground, [h.buffer, px.buffer, water.buffer]);
  } catch (e) {
    scope.postMessage(String(e));
  }
};
