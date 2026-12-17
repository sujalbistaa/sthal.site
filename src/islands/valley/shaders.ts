/**
 * The valley, lit like a photograph. Distances are in kilometres: x east, y up, z south.
 * Ground height, river and colour are measured. Light, air, cloud and water are computed.
 */
const head = `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp sampler3D;
`;

const common = `
uniform sampler2D uH, uW, uN, uShade, uPhoto, uGlowMap;
uniform sampler3D uNoise;
uniform float uSize, uTime, uStars, uSkyK, uCirrus, uSnow, uStorm;
uniform vec3 uEye, uSun, uSunC, uSkyHi, uSkyLo, uHazeC;
uniform vec3 uHaze;   // thickness, scale height, glow around the sun
uniform vec4 uCloud;  // top, depth of the layer, cover, density
uniform vec4 uFlood;  // front (river km), rise, length of the surge, strength
uniform vec2 uLake;   // river km of the dam, water level
uniform vec4 uQuake;  // height, epicentre, radius now
uniform float uRise;

float ground(vec2 p) { vec2 t = textureLod(uH, p / uSize, 0.).rg; return t.r + t.g; }
float sat(float x) { return clamp(x, 0., 1.); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec3 p) { return textureLod(uNoise, p, 0.).r; }

/** Water surface over a place: the river, the lake behind a dam, or a surge passing through. */
float level(vec2 p, out float away, out float s) {
  vec4 w = textureLod(uW, p / uSize, 0.);
  s = (w.g + 4.) * 10.; away = w.b;
  float l = w.r + 4. + uRise;
  l += uFlood.w * uFlood.y * smoothstep(0., .5, uFlood.x - s) * mix(.35, 1., exp(-max(uFlood.x - s, 0.) / uFlood.z));
  if (s < uLake.x) l = max(l, uLake.y);
  return l;
}
vec2 quake(vec2 p) {
  float d = distance(p, uQuake.yz) - uQuake.w;
  float e = exp(-d * d * .05) * uQuake.x;
  return vec2(e * sin(d * 2.1), e * (2.1 * cos(d * 2.1) - .1 * d * sin(d * 2.1)));
}
/** x: height below which a place is in the mountains' shadow. */
vec2 ceilingAt(vec2 p) { vec2 c = textureLod(uShade, p / uSize, 0.).rg; return vec2(c.r + 4., c.g); }
float sunlit(vec3 p) { vec2 c = ceilingAt(p.xz); float w = .012 + c.y * .012; return smoothstep(-w * .6, w, p.y - c.x); }

float cloudTop(vec2 p) {
  float b = textureLod(uNoise, vec3((p + uTime * vec2(.012, .004)) * .041, .31), 0.).r;
  return uCloud.x + (b - .5) * uCloud.y * 1.5;
}
float cloudAt(vec3 p, float fine) {
  float lo = uCloud.x - uCloud.y * 1.6;
  if (uCloud.w <= 0. || p.y < lo) return 0.;
  vec3 q = p + uTime * vec3(.012, 0., .004);
  float big = textureLod(uNoise, vec3(q.xz * .041, .31), 0.).g;
  float top = cloudTop(p.xz);
  float d = sat((top - p.y) / (uCloud.y * .55)) * smoothstep(lo, lo + uCloud.y * .4, p.y);
  d *= smoothstep(1. - uCloud.z, 1.25 - uCloud.z, big + .12);
  if (d <= 0.) return 0.;
  float e = textureLod(uNoise, q * vec3(.16, .24, .16), 0.).r;
  d = sat(d - (1. - e) * .78);
  if (fine > 0. && d > 0.) d = sat(d - (1. - textureLod(uNoise, q * .71 + e * .1, 0.).r) * .3 * (1. - d));
  return d * uCloud.w;
}

vec3 sky(vec3 rd) {
  float y = max(rd.y, 0.);
  vec3 c = mix(uSkyLo, uSkyHi, 1. - exp(-y * uSkyK));
  float g = max(dot(rd, uSun), 0.);
  c += uSunC * uHaze.z * (pow(g, 4.) * .05 + pow(g, 48.) * .18 + pow(g, 700.) * 1.2) * exp(-y * 1.5);
  c += uSunC * smoothstep(.99990, .99996, g) * 30.;
  if (uCirrus > 0.) {
    vec2 q = rd.xz / (rd.y + .16);
    float w = noise(vec3(q * .035 + uTime * .0006, .6));
    float m = noise(vec3(q.x * .10 + w * .25, q.y * .03 + uTime * .0008, .2)) * .65 + noise(vec3(q.x * .34 + w * .5, q.y * .10, .7)) * .35;
    m = smoothstep(.46, .86, m + w * .18) * smoothstep(0., .14, rd.y) * uCirrus;
    c = mix(c, uSkyLo * .9 + uSunC * (.10 + .5 * pow(g, 6.)), m);
  }
  if (uStorm > 0.) {
    // The underside of a storm: lumps lit from the gap at the horizon.
    vec2 q = rd.xz / (rd.y + .09) * .6 + uTime * .006;
    float w = noise(vec3(q * .05, .15)), a = noise(vec3(q * .13 + w * .35, .4)), b = noise(vec3(q * .41 + a * .3, .65)), d = noise(vec3(q * 1.1 + b * .2, .9));
    float m = w * .4 + a * .75 + b * .34 + d * .14 - .98;
    vec3 v = mix(uSkyHi * .55, uSkyLo * 1.05, sat(.4 + m * 3.2)); v = mix(uSkyLo * 1.5, v, smoothstep(.0, .2, rd.y + m * .05));
    c = mix(c, v, uStorm);
  }
  if (uStars > 0.) {
    vec3 a = abs(rd); vec2 f = a.y > max(a.x, a.z) ? rd.xz / a.y : a.x > a.z ? rd.zy / a.x + 7. : rd.xy / a.z + 13.;
    f *= 190.; vec2 i = floor(f); float h = hash(i);
    vec2 o = vec2(hash(i + 3.1), hash(i + 7.7)) * .7 + .15;
    float m = smoothstep(.975, 1., h);
    c += uStars * m * m * 5. * smoothstep(.16, .0, length(fract(f) - o)) * smoothstep(.02, .25, rd.y) * mix(vec3(1., .85, .7), vec3(.75, .87, 1.), hash(i + 1.3));
  }
  return c;
}

/** Air between the eye and a point, thinner with height. */
vec3 airOut(float y0, float dy, float t) {
  float k = dy * t / uHaze.y;
  float od = uHaze.x * exp(-y0 / uHaze.y) * t * (abs(k) < 1e-3 ? 1. : (1. - exp(-k)) / k);
  return exp(-od * vec3(.62, .85, 1.2));
}
vec3 airLight(vec3 rd) {
  float g = max(dot(rd, uSun), 0.);
  return uHazeC + uSunC * uHaze.z * (pow(g, 5.) * .07 + pow(g, 40.) * .14);
}
vec3 haze(vec3 c, vec3 ro, vec3 rd, float t) { vec3 a = airOut(ro.y, rd.y, t); return c * a + airLight(rd) * (1. - a); }
`;

/** Full screen triangle. */
export const screenVertex = `#version 300 es
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 1., 1.); }`;

/* ---- Worked out once, or whenever the sun moves ---- */

/** Tiling cloud noise. R: billows, G: large shapes. */
export const noiseFragment = `${head}
in vec2 vUv; uniform float uZ; out vec4 o;
vec3 h3(vec3 p, float n) { p = mod(p, n); p = fract(p * vec3(.1031, .1030, .0973) + .11); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float worley(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i; float d = 1.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z); vec3 r = g + h3(i + g, n) - f; d = min(d, dot(r, r)); }
  return 1. - sqrt(d); }
float perlin(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); float r = 0.;
  for (int k = 0; k < 8; k++) { vec3 g = vec3(k & 1, (k >> 1) & 1, k >> 2); vec3 w = mix(1. - u, u, g); r += dot(h3(i + g, n) * 2. - 1., f - g) * w.x * w.y * w.z; }
  return r; }
void main() { vec3 p = vec3(vUv, uZ);
  float w = worley(p, 4.) * .6 + worley(p, 9.) * .28 + worley(p, 18.) * .12;
  float f = perlin(p, 4.) + perlin(p, 8.) * .5 + perlin(p, 16.) * .25 + perlin(p, 32.) * .125;
  float big = perlin(p + .3, 3.) + perlin(p, 6.) * .5 + perlin(p, 12.) * .25;
  o = vec4(clamp(w * .72 + f * .34 + .12, 0., 1.), clamp(big * .75 + .5, 0., 1.), 0., 1.); }`;

/** Slope of the ground, and how much sky each place sees. */
export const slopeFragment = `${head}
in vec2 vUv; uniform sampler2D uH; uniform float uSize, uN; out vec4 o;
float g(vec2 p) { vec2 t = textureLod(uH, p, 0.).rg; return t.r + t.g; }
void main() {
  float e = 1. / uN, d = uSize / uN;
  float a = g(vUv + vec2(-e, -e)), b = g(vUv + vec2(0, -e)), c = g(vUv + vec2(e, -e)), l = g(vUv + vec2(-e, 0)), r = g(vUv + vec2(e, 0)), x = g(vUv + vec2(-e, e)), y = g(vUv + vec2(0, e)), z = g(vUv + e);
  vec3 n = normalize(vec3((a + 2. * l + x - c - 2. * r - z) / 8. / d, 1., (a + 2. * b + c - x - 2. * y - z) / 8. / d));
  float h = g(vUv), open = 0.;
  for (int i = 0; i < 12; i++) { float q = (float(i) + fract(sin(dot(vUv, vec2(917.3, 413.7))) * 4357.5)) * .5235988; vec2 v = vec2(cos(q), sin(q)); float m = 0.;
    for (int k = 1; k < 13; k++) { float t = .05 * pow(1.42, float(k)); m = max(m, (g(vUv + v * t / uSize) - h) / t); }
    float s = m / sqrt(1. + m * m); open += 1. - s; }
  o = vec4(n.xz * .5 + .5, open / 12., 1.); }`;

/** For every place, the height its neighbours' shadows reach. */
export const shadeFragment = `${head}
in vec2 vUv; uniform sampler2D uH; uniform float uSize, uSteps; uniform vec3 uSun; out vec4 o;
float g(vec2 p) { vec2 t = textureLod(uH, p, 0.).rg; return t.r + t.g; }
void main() {
  vec2 d = normalize(uSun.xz) / uSize; float k = uSun.y / length(uSun.xz), best = 0., far = 0.;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float end = min(8. / max(k, .02), 48.), n = uSteps;
  for (float i = 0.; i < n; i++) { float f = (i + .2 + j * .8) / n; float t = .05 + end * f * f; vec2 p = vUv + d * t; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) break;
    float h = g(p) - t * k; if (h > best) { best = h; far = t; } }
  o = vec4(best - 4., far, 0., 1.); }`;

/* ---- The ground ---- */

export const groundVertex = `${head}${common}
layout(location = 0) in vec3 aAt;   // corner inside a tile, z: skirt
layout(location = 1) in vec3 aTile; // where the tile is, and its size
uniform mat4 uView;
out vec3 vP; out vec2 vQ; out float vWall;
void main() {
  vec2 q = aTile.xy + aAt.xy * aTile.z; vQ = q;
  float a, s, h = ground(q), l = level(q, a, s);
  h = max(h, l) + quake(q).x;
  vec2 b = min(q, uSize - q);
  // The outer rim goes all the way down: a block of earth, cut clean.
  vWall = aAt.z * step(min(b.x, b.y), .001); vP = vec3(q.x, mix(h - aAt.z * .25, -2.2, vWall), q.y);
  gl_Position = uView * vec4(vP, 1.);
}`;

export const groundFragment = `${head}${common}
in vec3 vP; in vec2 vQ; in float vWall; out vec4 o;
uniform sampler2D uWordTex[3];
uniform vec4 uWordBox[3];      // half width, half height, on, fill line
uniform vec3 uWordAt[3], uWordR[3], uWordU[3];
uniform vec3 uWaterC, uGlowC, uLampC;
uniform vec4 uWater;           // roughness, mud, wetness of the land, reflections (steps)
uniform vec4 uGlow;            // how far along, strength, pulse, reach
uniform vec3 uLamp[4];
uniform float uDetail;

vec3 photo(vec2 uv, out float snow) {
  vec3 a = texture(uPhoto, uv).rgb; a *= a * .32 + .68;
  snow = smoothstep(.62, .9, min(a.r, a.g));
  return a;
}
vec3 lightOn(vec3 alb, float snow, vec3 n, float open, vec3 p, float lit) {
  float d = max(dot(n, uSun), 0.);
  vec3 amb = mix(uSkyLo, uSkyHi, .35 + .4 * n.y) * open * open;
  vec3 bounce = uSunC * (.035 + .05 * snow) * (1.15 - open) * step(0., uSun.y);
  vec3 c = alb * (uSunC * d * lit + amb + bounce);
  // Snow lets light through and throws a little of it on.
  c += snow * lit * uSunC * vec3(.05, .07, .1) * sat(dot(n, uSun) * .5 + .5);
  return c;
}
float shadowOfClouds(vec3 p) {
  if (uCloud.w <= 0.) return 1.;
  float t = max(uCloud.x - uCloud.y * .4 - p.y, 0.) / max(uSun.y, .12);
  vec3 q = p + uSun * t;
  return exp(-2.2 * cloudAt(vec3(q.x, uCloud.x - uCloud.y * .4, q.z), 0.));
}
vec3 plain(vec2 q, vec3 p) { float s; vec3 a = photo(q / uSize, s); vec4 m = texture(uN, q / uSize); vec2 k = m.xy * 2. - 1.; vec3 n = vec3(k.x, sqrt(max(1. - dot(k, k), .02)), k.y);
  float line = smoothstep(uSnow - .2, uSnow + .35, p.y + (n.y - .75) * 1.2); s = max(s, line); a = mix(a * .42, vec3(.82, .86, .92), s);
  return lightOn(a, s, n, m.z, p, sunlit(p)); }

void main() {
  vec2 uv = vQ / uSize;
  float t = distance(uEye, vP); vec3 rd = (vP - uEye) / t;
  float away, s, h = ground(vQ), l = level(vQ, away, s), deep = l - h;
  vec4 m = texture(uN, uv); vec2 k = m.xy * 2. - 1.;
  vec3 n = vec3(k.x, sqrt(max(1. - dot(k, k), .02)), k.y);
  float lit = sunlit(vP + vec3(0., .006, 0.)) ;
  vec2 qk = quake(vQ); vec2 out_ = normalize(vQ - uQuake.yz);
  n = normalize(n - vec3(out_.x, 0., out_.y) * qk.y);
  vec3 c;
  if (vWall > .0001) { // cut face: bands of rock, darker with depth
    vec2 b = min(vQ, uSize - vQ); vec3 wn = b.x < b.y ? vec3(vQ.x < uSize * .5 ? -1. : 1., 0., 0.) : vec3(0., 0., vQ.y < uSize * .5 ? -1. : 1.);
    float bend = noise(vec3(vQ * .06, .2)) * 2.4; float band = noise(vec3(.3, (vP.y + bend) * .55, .7)) * .6 + noise(vec3(vQ * .4, (vP.y + bend) * 2.2)) * .4;
    vec3 rock = mix(vec3(.05, .045, .042), vec3(.17, .14, .12), smoothstep(.3, .8, band)) * smoothstep(-2.6, h, vP.y);
    o = vec4(haze(rock * (uSunC * max(dot(wn, uSun), 0.) + mix(uSkyLo, uSkyHi, .5) + uSunC * .05), uEye, rd, t), 1.); return; }
  float edge = fwidth(deep) + .0015;
  deep += uFlood.w * (texture(uNoise, vec3(vQ * 4.1, .5)).r - .55) * .035;
  float wet = smoothstep(0., edge, deep);

  /* Land */
  float snow; vec3 a = photo(uv, snow);
  float near = exp(-t * .16) * uDetail;
  vec3 q3 = vec3(vQ.x, h * 1.6, vQ.y);
  float d1 = texture(uNoise, q3 * 5.3).r, d2 = texture(uNoise, q3 * 17.).r;
  float big = noise(q3 * .9);
  // The photograph stops at ten metres. Crowns of trees and rubble take over below that.
  float px = 1. / 4096.;
  float lx = dot(texture(uPhoto, uv + vec2(px, 0.)).rgb - texture(uPhoto, uv - vec2(px, 0.)).rgb, vec3(1.));
  float ly = dot(texture(uPhoto, uv + vec2(0., px)).rgb - texture(uPhoto, uv - vec2(0., px)).rgb, vec3(1.));
  n = normalize(n - vec3(lx, 0., ly) * .9 * (1. - snow) );
  float rough = mix(1., .25, snow);
  a *= max(1. + ((d1 - .56) * 1.7 + (d2 - .56) * 2.6 * near) * near * rough, .15);
  n = normalize(n + (vec3(d1, d2, noise(q3 * 11. + .4)) - .55) * vec3(1., .2, 1.) * 1.7 * near * rough);
  float steep = n.y;
  float line = smoothstep(-.12, .22, vP.y - uSnow + (steep - .72) * 1.6 + (big - .5) * .9 + (d1 - .5) * .25 * near);
  float fresh = line * smoothstep(.34, .6, steep + (d1 - .5) * .2);
  snow = max(snow, fresh);
  vec3 alb = mix(a * .42, vec3(.84, .87, .92), snow);
  alb *= mix(1., .55, uWater.z * (1. - snow));
  float shade = lit * shadowOfClouds(vP);
  c = lightOn(alb, snow, n, m.z, vP, shade);
  vec3 hv = normalize(uSun - rd);
  c += uSunC * shade * (pow(max(dot(n, hv), 0.), 30.) * .05 * snow + pow(max(dot(n, hv), 0.), 18.) * .08 * uWater.z * (1. - snow));

  /* Light lying on the ground: the cable, the line, the powerhouses */
  vec3 gm = texture(uGlowMap, uv).rgb;
  if (uGlow.y > 0.) {
    float on = smoothstep(uGlow.x + .01, uGlow.x - .02, gm.g);
    float run = exp(-pow((fract(gm.g * 2. - uGlow.z) - .5) * 9., 2.));
    float r = gm.r + gm.b;
    c += (dot(a, vec3(.4)) + a * .3 + .02) * uGlowC * uGlow.y * on * (.012 / (r * r + .006) ) * exp(-r * uGlow.w) * (.55 + 1.6 * run);
  }
  if (uLampC.r > 0.) for (int i = 0; i < 4; i++) { vec3 v = uLamp[i] + vec3(0., .05, 0.) - vP; float r2 = dot(v, v); c += (a * .8 + .05) * uLampC * .01 / (r2 + .004) * exp(-r2 * 3.); }

  /* Water */
  if (wet > 0.) {
    float mud = uWater.y;
    vec2 flow = vec2(s * 3., away * 14.);
    float calm = uWater.x;
    vec2 wv = vec2(0.); float amp = 1., f = 9.;
    for (int i = 0; i < 4; i++) { vec3 w = vec3(vQ * f + float(i) * 1.7, uTime * (.018 + .01 * float(i))); float fade = exp(-t * f * .018);
      wv += (vec2(textureLod(uNoise, w, 0.).r, textureLod(uNoise, w.yxz + .37, 0.).r) - .56) * amp * fade; f *= 2.3; amp *= .7; }
    vec3 wn = normalize(vec3(wv.x * calm, 1., wv.y * calm) - vec3(out_.x, 0., out_.y) * qk.y);
    vec3 r = reflect(rd, wn); r.y = abs(r.y) + .002; r = normalize(r);
    vec3 refl = sky(r); float hit = 0., rt = .02, prev = 0.;
    for (float i = 0.; i < uWater.w; i++) { vec3 p = vP + r * rt; if (p.y > 8. || rt > 60.) break;
      if (p.y < ground(p.xz)) { float lo = prev, hi = rt; for (int j = 0; j < 5; j++) { float mid = (lo + hi) * .5; vec3 u = vP + r * mid; if (u.y < ground(u.xz)) hi = mid; else lo = mid; } rt = hi; hit = 1.; break; }
      prev = rt; rt = rt * 1.17 + .018; }
    if (hit > 0.) { vec3 p = vP + r * rt; refl = haze(plain(p.xz, p), vP, r, rt); }
    else rt = 99.;
    for (int i = 0; i < 3; i++) if (uWordBox[i].z > 0.) {
      vec3 z = cross(uWordR[i], uWordU[i]); float den = dot(r, z); float tt = dot(uWordAt[i] - vP, z) / den;
      if (tt > 0. && tt < rt) { vec3 u = vP + r * tt - uWordAt[i]; vec2 b = vec2(dot(u, uWordR[i]), dot(u, uWordU[i])) / uWordBox[i].xy;
        if (abs(b.x) < 1. && abs(b.y) < 1.) { vec2 tuv = b * vec2(.5, -.5) + .5; float ink = i == 0 ? textureLod(uWordTex[0], tuv, 1.).r : i == 1 ? textureLod(uWordTex[1], tuv, 1.).r : textureLod(uWordTex[2], tuv, 1.).r; refl = mix(refl, vec3(2.2), ink * uWordBox[i].z * (.35 + .65 * smoothstep(.75, .35, 1. - tuv.y))); } } }
    float fr = .02 + .98 * pow(1. - max(dot(-rd, wn), 0.), 5.); fr = mix(fr, fr * .6, sat(calm * .6));
    vec3 day = uSunC * max(uSun.y, 0.) * shade + mix(uSkyLo, uSkyHi, .6);
    vec3 body = mix(alb * .55, uWaterC, 1. - exp(-max(deep, 0.) * mix(34., 400., mud))) * day;
    float foam = 0.;
    if (mud > 0. || away < .12) { float st = texture(uNoise, vec3(flow.x * .8 - uTime * .55, flow.y * .5, uTime * .05)).r * .6 + texture(uNoise, vec3(flow.x * 2.7 - uTime * 1.1, flow.y * 1.6, .4)).r * .4;
      foam = smoothstep(mix(.56, .5, mud), mix(.8, .72, mud), st) * mix(.35, .95, mud) * smoothstep(uLake.y + .002, uLake.y + .006, l);
      foam = max(foam, mud * .8 * smoothstep(.012, .0, deep) * smoothstep(.35, .6, st)); 
      foam = max(foam, mud * exp(-pow((uFlood.x - s) * 1.6, 2.)) * smoothstep(.3, .6, st)); }
    vec3 wc = body * (1. - fr) + refl * fr * mix(1., .55, mud);
    float gl = max(dot(r, uSun), 0.);
    wc += uSunC * shade * (pow(gl, 900.) * 14. + pow(gl, 90.) * .35) * (1. - mud * .7) * (.1 + fr);
    wc = mix(wc, day * vec3(.62, .62, .6), foam * .8);
    c = mix(c, wc, wet);
  }
  o = vec4(haze(c, uEye, rd, t), 1.);
}`;

export const skyFragment = `${head}${common}
in vec2 vUv; uniform mat4 uRay; out vec4 o;
void main() { vec4 f = uRay * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(f.xyz / f.w - uEye);
  vec3 c = sky(rd); vec3 a = airOut(uEye.y, max(rd.y, .0), 60.); c = mix(airLight(rd), c, mix(a, vec3(1.), smoothstep(-.02, .22, rd.y)));
  o = vec4(c, 1.); }`;

/* ---- Words: flat, crisp, standing at a real distance, so ridges and cloud can pass in front ---- */
export const wordVertex = `#version 300 es
uniform mat4 uView; uniform vec3 uAt, uR, uU; uniform vec2 uHalf; out vec2 vUv; out vec3 vP;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUv = vec2(p.x, 1. - p.y); p = p * 2. - 1.; vP = uAt + uR * p.x * uHalf.x + uU * p.y * uHalf.y; gl_Position = uView * vec4(vP, 1.); }`;
export const wordFragment = `${head}
in vec2 vUv; in vec3 vP; uniform sampler2D uText, uDepth, uAir, uAirFar; uniform sampler3D uNoise; uniform vec3 uInk, uEye; uniform vec2 uFill, uSize; uniform float uOn, uTime; uniform mat4 uRay; out vec4 o;
/** 1 where nothing solid stands between the eye and the word. */
float open(vec2 q, float d) { vec4 f = uRay * vec4(q * 2. - 1., textureLod(uDepth, q, 0.).r * 2. - 1., 1.); return smoothstep(-.003, .003, distance(f.xyz / f.w, uEye) / d - 1.); }
void main() {
  vec2 t = texture(uText, vUv).rg; float a = t.r;
  if (uFill.x < 1.) { float y = uFill.x + sin(vUv.x * 46. + uTime * 1.1) * .004; a = mix(t.g, t.r, smoothstep(uFill.y, -uFill.y, (1. - vUv.y) - y)); }
  a *= smoothstep(0., .3, uOn * 1.3 - textureLod(uNoise, vec3(vUv.x * 1.7, vUv.y * .5, .5), 0.).r);
  if (a < .004) discard;
  vec2 q = gl_FragCoord.xy / uSize, e = .75 / uSize; float d = distance(uEye, vP);
  float v = open(q, d) * .2; for (int i = 0; i < 4; i++) v += open(q + e * vec2((i & 1) == 1 ? 1.4 : -.6, (i & 2) == 2 ? .6 : -1.4), d) * .2;
  vec4 m = texture(uAir, q); float near = smoothstep(d * 1.02, d * .9, texture(uAirFar, q).r);
  o = vec4(uInk, a * v * mix(1., m.a, near)); }`;

/* ---- Lines of light ---- */
export const ribbonVertex = `#version 300 es
layout(location = 0) in vec3 aA; layout(location = 1) in vec3 aB; layout(location = 2) in float aT;
uniform mat4 uView; uniform vec2 uScreen; uniform float uWidth; out float vT; out float vX;
void main() { vec4 a = uView * vec4(aA, 1.), b = uView * vec4(aB, 1.); vec2 p = a.xy / a.w * uScreen, q = b.xy / b.w * uScreen; vec2 d = normalize(q - p + 1e-5), n = vec2(-d.y, d.x);
  float e = float(gl_VertexID & 1), k = float(gl_VertexID >> 1) * 2. - 1.; vec4 c = e < .5 ? a : b; c.xy += (n * k + d * (e * 2. - 1.) * .4) * uWidth / uScreen * c.w; c.z -= .0006 * c.w; vT = aT + e * .004; vX = k; gl_Position = c; }`;
export const ribbonFragment = `${head}
in float vT, vX; uniform vec3 uColor; uniform vec4 uGlow; out vec4 o;
void main() { if (vT > uGlow.x) discard; float run = exp(-pow((fract(vT * 2. - uGlow.z) - .5) * 9., 2.)); float tip = exp(-(uGlow.x - vT) * 60.) * step(uGlow.x, .995);
  float a = exp(-vX * vX * 3.); o = vec4(uColor * (1.2 + 5. * run + 8. * tip) * a * uGlow.y, 1.); }`;

/* ---- Air: cloud and shafts of light, at half size and gathered over frames ---- */
export const airFragment = `${head}${common}
in vec2 vUv; uniform sampler2D uDepth, uPast, uPastFar; uniform mat4 uRay, uPastView; uniform vec4 uMarch; // steps, frame, keep, flash
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oFar;
float phase(float c, float g) { float k = 1. + g * g - 2. * g * c; return (1. - g * g) / (k * sqrt(k)); }
void main() {
  float z = textureLod(uDepth, vUv, 0.).r;
  vec4 f = uRay * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vec3 P = f.xyz / f.w; vec3 rd = P - uEye; float T = length(rd); rd /= T; float seen = T; if (z >= 1.) T = 75.;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(uMarch.y, 64.), vec2(.06711056, .00583715))));
  vec3 sum = vec3(0.); float trans = 1., far = 0., wsum = 1e-4;
  float lo = uCloud.x - uCloud.y * 1.6, hi = uCloud.x + uCloud.y * .9;
  float t0 = 0., t1 = T;
  if (abs(rd.y) > 1e-4) { float a = (lo - uEye.y) / rd.y, b = (hi - uEye.y) / rd.y; t0 = max(0., min(a, b)); t1 = min(T, max(a, b)); } else if (uEye.y < lo || uEye.y > hi) t1 = -1.;
  float cs = dot(rd, uSun); float ph = mix(phase(cs, .72), phase(cs, -.15), .5) * .55 + .12;
  if (uCloud.w > 0. && t1 > t0) {
    float n = uMarch.x, was = t0;
    for (float i = 0.; i < n; i++) {
      float u = (i + j) / n; float t = t0 + (t1 - t0) * u * mix(u, 1., sat(1. - (t1 - t0) * .02)); float dt = max(t - was, .002); was = t;
      vec3 p = uEye + rd * t; float d = cloudAt(p, exp(-t * .06));
      if (d <= .003) continue;
      float through = 0., st = .09; vec3 q = p; for (int k = 0; k < 3; k++) { q += uSun * st; through += cloudAt(q, 0.) * st; st *= 2.4; }
      float od = through * 7.;
      float beam = (exp(-od) * .75 + exp(-od * .22) * .3) * sunlit(p);
      float up = sat((p.y - (cloudTop(p.xz) - uCloud.y * .8)) / (uCloud.y * .8));
      vec3 L = uSunC * beam * ph * 1.25 * (1. - exp(-d * 9.) * .35) + mix(uSkyLo, uSkyHi, .45) * mix(.45, 1.15, up) + uMarch.w * vec3(.8, .9, 1.2) * exp(-od * .2);
      float ex = exp(-d * dt * 7.);
      L = haze(L, uEye, rd, t);
      sum += trans * (1. - ex) * L; far += trans * (1. - ex) * t; wsum += trans * (1. - ex); trans *= ex;
      if (trans < .01) { trans = 0.; break; }
    }
  }
  // Shafts: take back the light that the mountains keep from the air.
  if (uHaze.z > 0.) { vec3 lost = vec3(0.); const float N = 14.; float end = min(T, 45.); float g = max(dot(rd, uSun), 0.);
    vec3 glow = uSunC * uHaze.z * (pow(g, 5.) * .07 + pow(g, 40.) * .14); vec3 before = vec3(1.);
    for (float i = 0.; i < N; i++) { float t = end * pow((i + 1.) / N, 1.5), m = end * pow((i + j) / N, 1.5); vec3 a = airOut(uEye.y, rd.y, t); vec3 p = uEye + rd * m; lost += (before - a) * (1. - sunlit(p)); before = a; }
    sum -= lost * glow * trans; }
  far /= wsum; if (wsum < .02) far = T;
  vec4 now = vec4(sum, trans);
  vec4 c = uPastView * vec4(uEye + rd * min(far, 70.), 1.); vec2 u = c.xy / c.w * .5 + .5;
  float keep = uMarch.z; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) keep = 0.;
  float was = textureLod(uPastFar, u, 0.).g; keep *= exp(-abs(was - min(seen, 99.)) / (seen * .08 + .02));
  o = mix(now, textureLod(uPast, u, 0.), keep); oFar = vec4(far, min(seen, 99.), 0., 1.);
}`;

/** Lay the half size air over the sharp picture without smearing it across ridges. */
export const joinFragment = `${head}
in vec2 vUv; uniform sampler2D uPicture, uDepth, uAir, uAirFar; uniform mat4 uRay; uniform vec3 uEye; uniform vec2 uHalf; out vec4 o;
void main() {
  vec4 f = uRay * vec4(vUv * 2. - 1., textureLod(uDepth, vUv, 0.).r * 2. - 1., 1.); float T = min(distance(f.xyz / f.w, uEye), 99.);
  vec2 q = vUv * uHalf - .5; ivec2 i = ivec2(floor(q)); vec2 w = q - vec2(i); vec4 a = vec4(0.); float n = 0.; ivec2 top = ivec2(uHalf) - 1;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { ivec2 p = clamp(i + ivec2(x, y), ivec2(0), top); float k = (x == 1 ? w.x : 1. - w.x) * (y == 1 ? w.y : 1. - w.y) + .002; k *= exp(-abs(texelFetch(uAirFar, p, 0).g - T) / (T * .03 + .01)) + 1e-4; a += texelFetch(uAir, p, 0) * k; n += k; }
  a /= n; o = vec4(max(texture(uPicture, vUv).rgb * a.a + a.rgb, 0.), 1.); }`;

export const downFragment = `${head}
in vec2 vUv; uniform sampler2D uPicture; uniform vec2 uPx; out vec4 o;
void main() { vec3 c = vec3(0.); for (int y = -1; y < 2; y += 2) for (int x = -1; x < 2; x += 2) c += min(texture(uPicture, vUv + vec2(x, y) * uPx).rgb, vec3(24.)); o = vec4(c * .25, 1.); }`;
export const upFragment = `${head}
in vec2 vUv; uniform sampler2D uPicture; uniform vec2 uPx; uniform float uMix; out vec4 o;
void main() { vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += texture(uPicture, vUv + vec2(x, y) * uPx).rgb * float((2 - abs(x)) * (2 - abs(y))); o = vec4(c / 16., uMix); }`;

/** Develop the picture: exposure, film curve, colour, grain, rain. */
export const printFragment = `${head}
in vec2 vUv; uniform sampler2D uPicture, uBloom; uniform vec4 uLook; uniform vec3 uTint, uShadow; uniform vec4 uScreen; uniform vec2 uWeather; out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 v) {
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = (clamp(log2(max(v, 1e-10)), -12.47393, 4.026069) + 12.47393) / 16.5;
  vec3 a = v * v, b = a * a; v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  return v; }
/* Finds an edge by its brightness and blurs along it, never across. */
float lit(vec3 c) { float l = dot(c, vec3(.3, .59, .11)) * uLook.x; return l / (1. + l); }
vec3 soft(vec2 u) {
  vec2 px = 1. / vec2(textureSize(uPicture, 0)); vec3 m = texture(uPicture, u).rgb;
  float a = lit(texture(uPicture, u + vec2(-1, 1) * px).rgb), b = lit(texture(uPicture, u + px).rgb), c = lit(texture(uPicture, u - px).rgb), d = lit(texture(uPicture, u + vec2(1, -1) * px).rgb), e = lit(m);
  float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
  if (hi - lo < max(.03, hi * .11)) return m;
  vec2 w = vec2(c + d - a - b, a + c - b - d); float k = 1. / (min(abs(w.x), abs(w.y)) + max((a + b + c + d) * .03, .008)); w = clamp(w * k, -8., 8.) * px;
  vec3 n = .5 * (texture(uPicture, u - w / 6.).rgb + texture(uPicture, u + w / 6.).rgb);
  vec3 f = n * .5 + .25 * (texture(uPicture, u - w * .5).rgb + texture(uPicture, u + w * .5).rgb);
  float l = lit(f); return l < lo || l > hi ? n : f; }
void main() {
  vec2 q = vUv - .5; float asp = uScreen.x / uScreen.y;
  vec3 c = uScreen.w > 0. ? soft(vUv) : texture(uPicture, vUv).rgb; vec3 b = texture(uBloom, vUv).rgb;
  c = mix(c, b, uLook.y);
  if (uWeather.x > 0.) { float r = 0.; for (float i = 0.; i < 3.; i++) { float k = 1. + i * .7; vec2 p = vec2(vUv.x * asp + vUv.y * .13, vUv.y) * vec2(70., 2.6) * k; p.y += uScreen.z * (5.5 + i * 1.2); vec2 c2 = floor(p); p.y += hash(vec2(c2.x, i)) * 9.; c2 = floor(p); vec2 f = fract(p); float h = hash(c2 + i * 17.); r += step(.72, h) * smoothstep(.5, .0, abs(f.x - .5) * 6.) * smoothstep(0., .5, f.y) * smoothstep(1., .5, f.y) / k; } c += r * uWeather.x * (b * .5 + .02); }
  if (uWeather.y > 0.) { float r = 0.; for (float i = 0.; i < 5.; i++) { float k = 5. + i * 5.; vec2 p = vec2(vUv.x * asp, vUv.y) * k; p += vec2(sin(uScreen.z * .4 + i * 2.) * .5 + uScreen.z * .12 * (i + 1.), uScreen.z * (1.1 + i * .22)); vec2 c2 = floor(p); vec2 f = fract(p) - .5; vec2 d = vec2(hash(c2 + i * 7.), hash(c2 + 3. + i * 13.)) - .5; float s = .02 + .05 * hash(c2 + 9.); r += smoothstep(s, s * .3, length(f - d * .75)) * step(.45, hash(c2 + i)) * (.35 + .65 / (i + 1.)); } c += r * uWeather.y * (b * .6 + .12); }
  c *= uLook.x * (1. - dot(q, q) * .75);
  c = film(c);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = pow(max(c, 0.), vec3(uLook.w)); float l2 = dot(c, vec3(.2126, .7152, .0722));
  c = max(l2 + uLook.z * (c - l2), 0.);
  c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * c;
  c = clamp(c, 0., 1.);
  c = mix(c + uShadow * (1. - l) * (1. - l), c * uTint, l);
  c += (hash(gl_FragCoord.xy + fract(uScreen.z) * 61.) - .5) * .022 * (1. - l * .6);
  o = vec4(clamp(c, 0., 1.), 1.); }`;
