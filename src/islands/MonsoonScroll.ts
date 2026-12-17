/**
 * The monsoon, as water. A Devanagari word hangs from its headline, and in the
 * mark that headline is a river. Here it is one: the month hangs from the
 * surface, the surface sits at that month's average output, and each new month
 * drops in and pushes the water to its own level.
 *
 * Nothing loops. The canvas sleeps as soon as the water is still.
 */
import { calm } from './gl';

interface Data {
  /** name, range, generated, exported, imported; formatted for display */
  months: string[][];
  words: string[];
  output: number[];
  top: number;
  width: number;
  height: number;
  /** x, y, r, then the twelve radii scales */
  dots: number[][];
}
interface Sprite {
  img: HTMLCanvasElement;
  x: number;
  w: number;
}
interface Body {
  s: Sprite;
  y: number;
  v: number;
  wait: number;
  alpha: number;
  turn: number;
  state: 'fall' | 'hang' | 'sink' | 'lift';
}
interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

// Noto Sans Devanagari 500, in ems: thickness of the headline, and its centre above the baseline.
const HEADLINE = 0.083;
const HEADLINE_Y = 0.5805;
// How far the deepest vowel sign hangs below the headline, with room for the wave.
const TAIL = 0.88;
// The mark's headline: stroke 5, amplitude 2, wavelength 26.
const AMPLITUDE = 2 / 5;
const WAVELENGTH = 26 / 5;
const CELL = 8;
const STEP = 1 / 240;
const SPEED = 620;
const GRAVITY = 5200;

const section = document.querySelector<HTMLElement>('[data-monsoon]');
const canvas = section?.querySelector('canvas');
const ctx = canvas?.getContext('2d');

if (section && canvas && ctx) {
  const data = JSON.parse(section.dataset.monsoon ?? '{}') as Data;
  const $ = <T extends Element = HTMLElement>(s: string) => section.querySelector<T>(s)!;
  const pin = $('.pin');
  const fields = ['name', 'range', 'generated', 'exported', 'imported'].map((k) => $(`[data-${k}]`));
  const peak = $('[data-peak]');
  const readout = $('.readout');
  const title = $('.title');
  const scale = $('.scale');
  const bars = [...scale.children];
  const steps = [...section.querySelectorAll('[data-step]')];
  const still = {
    get matches() {
      return calm();
    },
  };
  const wide = matchMedia('(min-width: 64rem)');
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const colour = { paper: token('--paper'), water: token('--accent'), line: token('--data-4'), dot: token('--accent-on-ink'), spray: token('--data-3'), quiet: token('--data-2') };

  let month = -1;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let bed = 0;
  let ceiling = 0;
  let under = 0;
  let size = 0;
  let left = 0;
  let level = 0;
  let levelV = 0;
  let phase = 0;
  let shown = '';
  let height = new Float32Array(0);
  let speed = new Float32Array(0);
  let bodies: Body[] = [];
  let drops: Drop[] = [];
  let map = document.createElement('canvas');
  let mapBox = { x: 0, y: 0, k: 1 };
  let words = new Map<number, Sprite[]>();
  const swell = data.dots.map(() => 0);

  const target = () => data.output[month] ?? 0;
  const levelY = () => bed - (level / data.top) * (bed - ceiling);
  /** Distance of the surface from its level at x: the river wave, plus whatever is sloshing. */
  const surface = (x: number) => {
    const at = Math.min(Math.max(x / CELL, 0), height.length - 1.001);
    const i = Math.floor(at);
    const slosh = height[i]! + (height[i + 1]! - height[i]!) * (at - i);
    const t = size * HEADLINE;
    return slosh - t * AMPLITUDE * Math.sin((2 * Math.PI * (x - left)) / (t * WAVELENGTH) + phase);
  };
  const push = (x: number, reach: number, force: number) => {
    const a = Math.max(0, Math.floor((x - reach) / CELL));
    const b = Math.min(speed.length - 1, Math.ceil((x + reach) / CELL));
    for (let i = a; i <= b; i++) {
      const d = (i * CELL - x) / reach;
      if (Math.abs(d) < 1) speed[i]! += force * (size / 250) * (1 - d * d) ** 2;
    }
  };
  const spray = (x: number, reach: number, force: number) => {
    for (let i = 0; i < 9 && drops.length < 80; i++) {
      const side = Math.random() * 2 - 1;
      drops.push({ x: x + side * reach, y: levelY() - 4, vx: side * force * 0.45, vy: -force * (0.4 + Math.random() * 0.6), r: size * (0.008 + Math.random() * 0.014) });
    }
  };

  /** One sprite per akshara, so a word arrives in the pieces a reader hears. */
  const sprites = (i: number) => {
    const made = words.get(i);
    if (made) return made;
    const font = `500 ${size}px "Noto Deva"`;
    const word = data.words[i]!;
    const pad = size * 0.3;
    ctx.font = font;
    const list = [...new Intl.Segmenter('ne', { granularity: 'grapheme' }).segment(word)].map(({ segment, index }) => {
      const img = document.createElement('canvas');
      const width = ctx.measureText(segment).width;
      img.width = Math.ceil((width + pad * 2) * dpr);
      img.height = Math.ceil(size * 1.5 * dpr);
      const c = img.getContext('2d')!;
      c.scale(dpr, dpr);
      c.font = font;
      c.fillStyle = colour.paper;
      c.fillText(segment, pad, size * (0.5 + HEADLINE_Y));
      return { img, x: left + ctx.measureText(word.slice(0, index)).width - pad, w: width + pad * 2 };
    });
    words.set(i, list);
    return list;
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const y = levelY();
    const t = size * HEADLINE;

    ctx.beginPath();
    for (let x = 0; x <= w + 4; x += 4) ctx.lineTo(x, Math.min(y + surface(x), bed));
    const edge = new Path2D();
    for (let x = -4; x <= w + 4; x += 4) edge.lineTo(x, y + surface(x));
    ctx.lineTo(w + 4, bed);
    ctx.lineTo(0, bed);
    ctx.fillStyle = colour.water;
    ctx.fill();

    ctx.drawImage(map, 0, 0, w, h);
    ctx.fillStyle = colour.dot;
    ctx.beginPath();
    data.dots.forEach(([x, dy, r], i) => {
      const cx = mapBox.x + x! * mapBox.k;
      const cy = mapBox.y + dy! * mapBox.k;
      const rad = r! * mapBox.k * swell[i]!;
      ctx.moveTo(cx + rad, cy);
      ctx.arc(cx, cy, rad, 0, 7);
    });
    ctx.fill();

    // The gauge: the water is read against it, so it starts at zero.
    ctx.font = `400 14px Absans`;
    ctx.textAlign = 'right';
    for (let mw = 1000; mw <= data.top; mw += 1000) {
      const gy = Math.round(bed - (mw / data.top) * (bed - ceiling));
      ctx.fillStyle = colour.quiet;
      ctx.fillRect(w - 12, gy, 12, 1);
      if (Math.abs(gy - y) > t + 12) ctx.fillText(mw.toLocaleString('en-US'), w - 18, gy + 4);
    }

    // Letters and spray come and go beneath the heading, never across it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, under, w, bed - under);
    ctx.clip();
    ctx.fillStyle = colour.spray;
    for (const d of drops) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 7);
      ctx.fill();
    }

    if (month >= 0) {
      ctx.strokeStyle = colour.paper;
      ctx.lineWidth = t;
      ctx.lineJoin = 'round';
      ctx.stroke(edge);
    }
    for (const b of bodies) {
      if (b.wait > 0) continue;
      const { img, x, w: bw } = b.s;
      const top = y + b.y - size * 0.5;
      const hold = Math.max(0, 1 - Math.abs(b.y) / (size * 0.3));
      ctx.globalAlpha = Math.max(0, Math.min(1, b.alpha));
      if (hold === 0) {
        // Clear of the surface: a solid thing, free to turn.
        const cx = x + bw / 2;
        const cy = y + b.y + size * 0.25;
        ctx.translate(cx, cy);
        ctx.rotate(b.turn);
        ctx.drawImage(img, -bw / 2, top - cy, bw, size * 1.5);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        // Hanging: each sliver follows the water above it.
        const from = Math.round(x);
        for (let i = 0; i < bw; i++) {
          const sw = Math.min(dpr, img.width - i * dpr);
          if (sw > 0) ctx.drawImage(img, i * dpr, 0, sw, img.height, from + i, top + surface(from + i) * hold, sw / dpr, size * 1.5);
        }
      }
    }
    ctx.restore();

    const text = Math.round(level).toLocaleString('en-US');
    if (text !== shown) fields[2]!.textContent = shown = text;
  };

  /** Everything where it belongs, at once. */
  const settle = () => {
    level = target();
    levelV = 0;
    height.fill(0);
    speed.fill(0);
    drops = [];
    data.dots.forEach((d, i) => (swell[i] = month < 0 ? 0 : d[3 + month]!));
    bodies = month < 0 ? [] : sprites(month).map((s) => ({ s, y: 0, v: 0, wait: 0, alpha: 1, turn: 0, state: 'hang' }));
    draw();
  };

  const advance = (dt: number) => {
    const aim = target();
    let busy = false;

    // Critically damped: the gauge never reads more than the month did.
    levelV += ((aim - level) * 30 - levelV * 11) * dt;
    level += levelV * dt;
    if (Math.abs(aim - level) < 0.4 && Math.abs(levelV) < 2) level = aim;
    else busy = true;

    for (let t = 0; t < dt; t += STEP) {
      const n = height.length;
      const k = (SPEED / CELL) ** 2;
      for (let i = 0; i < n; i++) {
        const a = height[i ? i - 1 : 0]!;
        const b = height[i < n - 1 ? i + 1 : i]!;
        speed[i] = (speed[i]! + (k * (a + b - 2 * height[i]!) - 16 * height[i]!) * STEP) * 0.989;
      }
      for (let i = 0; i < n; i++) height[i]! += speed[i]! * STEP;
    }
    for (let i = 0; i < height.length && !busy; i++) busy = Math.abs(height[i]!) > 0.2 || Math.abs(speed[i]!) > 3;

    const y = levelY();
    for (const b of bodies) {
      if ((b.wait -= dt) > 0) {
        busy = true;
        continue;
      }
      if (b.state === 'fall') {
        b.v += GRAVITY * dt;
        if (b.y + b.v * dt >= 0) {
          const mid = b.s.x + b.s.w / 2;
          // Shallow water has less to give.
          push(mid, b.s.w * 0.6, b.v * 0.34 * Math.min(1, ((bed - y) / (size * 1.7)) ** 2));
          spray(mid, b.s.w * 0.3, Math.min(b.v * 0.42, 900));
          b.v *= 0.2;
          b.state = 'hang';
          b.y = 0;
        }
      } else if (b.state === 'hang') {
        b.v += (-b.y * 150 - b.v * 15) * dt;
        b.alpha = Math.min(1, b.alpha + dt * 5);
        if (Math.abs(b.y) < 0.2 && Math.abs(b.v) < 3) b.y = b.v = 0;
      } else if (b.state === 'sink') {
        b.v += 1500 * dt;
        b.alpha -= dt * 2.6;
      } else {
        b.v -= GRAVITY * 0.8 * dt;
      }
      b.y += b.v * dt;
      if (b.state !== 'hang') b.turn += b.v * dt * 0.0007 * (b.s.x % 2 > 1 ? 1 : -1) * (b.state === 'fall' ? 0 : 1);
      if (b.state !== 'hang' || b.v || b.alpha < 1) busy = true;
    }
    bodies = bodies.filter((b) => (b.state === 'sink' ? b.alpha > 0 : b.state !== 'lift' || y + b.y > under - size));

    for (const d of drops) {
      d.vy += 2200 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    drops = drops.filter((d) => d.y < y + surface(d.x));
    if (drops.length) busy = true;

    data.dots.forEach((d, i) => {
      const to = month < 0 ? 0 : d[3 + month]!;
      const gap = to - swell[i]!;
      if (Math.abs(gap) < 0.004) swell[i] = to;
      else {
        swell[i]! += gap * (1 - Math.exp(-dt * 6));
        busy = true;
      }
    });
    return busy;
  };

  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 24);
    last = now;
    const busy = advance(dt);
    draw();
    frame = busy ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame || still.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const show = (i: number) => {
    if (i === month || !data.months[i]) return;
    const forward = i > month;
    const before = target();
    month = i;
    data.months[i]!.forEach((text, f) => {
      if (f !== 2) fields[f]!.textContent = text;
    });
    bars.forEach((b, n) => b.classList.toggle('on', n === i));
    peak.classList.toggle('on', i === data.months.length - 1);
    if (!w) return;
    if (still.matches) return settle();

    // Forward, the old month lets go and sinks. Backward, it is pulled out again.
    bodies = bodies.filter((b) => b.wait <= 0).slice(-12);
    for (const b of bodies) {
      if (b.state === 'sink' || b.state === 'lift') continue;
      b.state = forward ? 'sink' : 'lift';
      if (!forward) push(b.s.x + b.s.w / 2, b.s.w * 0.6, -420);
    }
    const y = levelY();
    sprites(i).forEach((s, n) => {
      bodies.push(
        forward
          ? { s, y: under - y - size, v: 300, wait: 0.06 + n * 0.09, alpha: 1, turn: 0, state: 'fall' }
          : { s, y: size * 0.9, v: 0, wait: 0.12 + n * 0.07, alpha: 0, turn: 0, state: 'hang' },
      );
    });
    // The change of level comes in from the east, where the monsoon does.
    push(w, w * 0.22, (before - target()) * 0.55);
    wake();
  };

  const layout = () => {
    const box = pin.getBoundingClientRect();
    if (box.width === w && box.height === h) return;
    w = box.width;
    h = box.height;
    dpr = Math.min(Math.ceil(devicePixelRatio), 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    bed = scale.offsetTop - 16;
    left = title.offsetLeft;

    // The largest size at which the longest month still fits its space.
    ctx.font = '500 100px "Noto Deva"';
    const longest = Math.max(...data.words.map((s) => ctx.measureText(s).width)) / 100;
    under = Math.max(...[title, readout].map((el) => el.offsetTop + el.offsetHeight));
    ceiling = under + 32;
    // In the driest month the longest tail still clears the riverbed.
    const shallow = (Math.min(...data.output) / data.top) * (bed - ceiling);
    size = Math.min(shallow / TAIL, ((w - left * 2) * (wide.matches ? 0.6 : 0.94)) / longest);
    words = new Map();
    const n = Math.ceil(w / CELL) + 2;
    height = new Float32Array(n);
    speed = new Float32Array(n);

    const room = { y: under, h: bed - under };
    const k = wide.matches ? Math.min(w / data.width, (room.h * 1.02) / data.height) : (w * 1.02) / data.width;
    mapBox = { k, x: wide.matches ? w - data.width * k - left * 0.5 : (w - data.width * k) / 2, y: room.y + (room.h - data.height * k) / 2 };
    map = document.createElement('canvas');
    map.width = canvas.width;
    map.height = canvas.height;
    const m = map.getContext('2d')!;
    m.setTransform(dpr * k, 0, 0, dpr * k, mapBox.x * dpr, mapBox.y * dpr);
    m.strokeStyle = colour.line;
    m.lineJoin = 'round';
    document.querySelectorAll('#nepal path').forEach((p) => {
      m.lineWidth = parseFloat(getComputedStyle(p).strokeWidth) || 1;
      m.globalAlpha = p.matches('.r4') ? 0.6 : 1;
      m.stroke(new Path2D(p.getAttribute('d') ?? ''));
    });
    m.globalAlpha = 0.6;
    m.strokeStyle = colour.dot;
    m.lineWidth = 0.7;
    for (const [x, y, r] of data.dots) {
      m.beginPath();
      m.arc(x!, y!, r!, 0, 7);
      m.stroke();
    }
    settle();
  };

  Promise.all([document.fonts.load('500 100px "Noto Deva"', data.words[0]), document.fonts.load('400 14px Absans')]).finally(() => {
    new ResizeObserver(layout).observe(pin);
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', settle);

  // A one-pixel line at the top of the viewport decides which month we are in.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) show(steps.indexOf(e.target));
    },
    { rootMargin: '0px 0px -99.9% 0px' },
  );
  steps.forEach((s) => observer.observe(s));

  // Arriving from above, however the visitor got there, the year starts again.
  new IntersectionObserver(
    ([e]) => {
      if (e && e.intersectionRatio >= 0.5 && e.boundingClientRect.top > 1) show(0);
    },
    { threshold: 0.5 },
  ).observe(pin);

  // Scrolling is the current: it carries the wave along and tips the water a little.
  let scrolled = scrollY;
  addEventListener(
    'scroll',
    () => {
      const by = scrollY - scrolled;
      scrolled = scrollY;
      const box = section.getBoundingClientRect();
      if (month < 0 || still.matches || box.top > h || box.bottom < 0) return;
      phase -= by * 0.006;
      const tip = Math.max(-60, Math.min(60, by)) * 0.8;
      for (let i = 0; i < speed.length; i++) speed[i]! += tip * ((2 * i) / speed.length - 1);
      wake();
    },
    { passive: true },
  );

  // Touch the water and it answers.
  pin.addEventListener('pointerdown', (e) => {
    if (month < 0 || still.matches || (e.target as Element).closest('a')) return;
    push(e.clientX, 60, 700);
    spray(e.clientX, 24, 620);
    wake();
  });
}

export {};
