/* Fill it with Christmas. Designed and created by MotionPlay Labs. Version 4.
   physics: small position-based rigid body solver (each piece is a cluster of spheres)
   look:    glazed ceramic, studio softboxes, contact shading from neighbouring pieces */
import * as THREE from './three.module.min.js';
import { check, LIMIT } from './guard.js';
const $ = (s) => document.querySelector(s), stage = $('#stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[Math.random() * a.length | 0];

/* ---------- tuning ---------- */
const AREA = 108;          // frame area in world units, any screen shape
const DEPTH = 1.35;        // half depth of the pile
const PACK = 0.42;         // how much ornament is forced in, as a share of the box
const MAX = 380, BULBS = 110;
const SIZE = { tree: 1.18, horse: 1.12, cat: 1.1, bear: 1.12, nut: 1.02, ball: 1.05, drop: 1.12, harl: 1.12, bell: 1.02, snow: 1.3, holly: 1.05, cane: 1.12, danfo: 1.06, drum: 1.02, ank: 1.12 };
const MIX = { tree: 12, horse: 13, cat: 9, bear: 8, nut: 9, ball: 13, drop: 9, harl: 8, bell: 11, snow: 6, holly: 7, cane: 11, danfo: 9, drum: 9, ank: 11 };
const LEAN = { tree: .32, horse: .3, cat: .3, bear: .32, nut: .24, ball: .7, drop: .5, harl: .5, bell: .55, snow: 3, holly: 3, cane: .9, danfo: .28, drum: .55, ank: .6 };

/* ---------- who it is from: /christmas/Ada/ on our own site, #Ada where only a hash survives ---------- */
const FRAMED = /claudeusercontent|\.frame\./.test(location.hostname), BASE = new URL('.', document.baseURI).pathname, HOME = FRAMED ? 'https://claude.ai/artifact/VaX4AKv29vgjgnin5WY7A8' : location.origin + BASE, COUNTER = 'https://mpl-card-counter.netlify.app/api/e';
const enc = (n) => encodeURIComponent(n.replace(/-/g, '--').replace(/ /g, '-')), dec = (n) => decodeURIComponent(n).replace(/--/g, '\u0001').replace(/-/g, ' ').replace(/\u0001/g, '-');
const linkFor = (n) => FRAMED ? HOME + '#' + enc(n) : HOME + enc(n) + '/';
if (!FRAMED && location.hash === '#analytics') location.replace(BASE + 'analytics/');
let FROM = 'Justin', shared = false;
{ let raw = ''; try { raw = dec(location.hash.slice(1) || (FRAMED ? '' : location.pathname.replace(BASE, '').replace(/\/$|index\.html$/g, ''))); } catch (e) { raw = '?'; }
  if (raw) { const c = check(raw); shared = c.ok; FROM = c.ok ? c.name : ''; if (!c.ok && !FRAMED) history.replaceState(0, '', BASE + location.search); } }

/* ---------- anonymous counts, only on our own site. No names, no addresses ---------- */
const track = (() => { const off = FRAMED || /^localhost$|^127\./.test(location.hostname) || /[?&]qa=1/.test(location.search), id = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0'); let v; try { v = localStorage.v || (localStorage.v = id()); } catch (e) { v = id(); }
  const src = /[?&]src=email/.test(location.search) ? 'email' : shared ? 'shared' : 'direct', m = matchMedia('(pointer: coarse)').matches ? 1 : 0, once = {};
  return (ev, one) => { if (off || (one && once[ev])) return; once[ev] = 1; const b = JSON.stringify({ ev, v, src, m }); if (!navigator.sendBeacon?.(COUNTER, b)) fetch(COUNTER, { method: 'POST', body: b, keepalive: true }).catch(() => {}); }; })();

/* ---------- renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#fallback').hidden = false; $('#intro').hidden = true; throw e; }
renderer.setClearColor(0xcbcdda, 1);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 5, 120);
{ // the studio: a dim room with softboxes, only ever seen as reflections in the glaze
  const s = new THREE.Scene(), box = new THREE.BoxGeometry();
  const add = (c, k, p, d) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.scale.set(...d); m.lookAt(0, 0, 0); s.add(m); };
  const room = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc9cbe0).multiplyScalar(.85), side: THREE.BackSide })); room.scale.set(30, 30, 30); s.add(room);
  add(0xfffaf2, 17, [-5.5, 7, 8], [3.6, 3.6, .1]);     // key window, upper left
  add(0xffffff, 5, [0, 12, 1], [12, 7, .1]);            // overhead bank
  add(0xeef2ff, 6, [11, 2, 4], [1.6, 9, .1]);           // right strip
  add(0xffe6d0, 2.2, [-11, -1, 2], [2.5, 9, .1]);       // warm left fill
  add(0xa8794c, .9, [0, -13, 0], [29, 29, .1]);          // dark floor, gives metal its contrast
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, .012).texture; scene.environmentIntensity = .92;
}
const key = new THREE.DirectionalLight(0xfff4e6, 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .035; key.shadow.bias = -.0006; key.shadow.radius = 5;
key.position.set(-5, 8, 13); scene.add(key, key.target);

/* ---------- neighbour spheres, read by the shader for contact shading ---------- */
const NB = 12, ROW = NB + 8, nbData = new Float32Array(ROW * MAX * 4), nbTex = new THREE.DataTexture(nbData, ROW, MAX, THREE.RGBAFormat, THREE.FloatType);
const mat = new THREE.MeshPhysicalMaterial({ roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: 1 });
mat.onBeforeCompile = (s) => {
  s.uniforms.nbTex = { value: nbTex };
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
    attribute vec3 aX; attribute vec3 iI; uniform sampler2D nbTex;
    varying vec3 vL; varying float vAO; varying float vU; varying vec3 vG; flat varying int vM; flat varying int vT;`)
  .replace('#include <begin_vertex>', `#include <begin_vertex>
    vL = position; vM = int(aX.x + .5); vU = aX.z; vT = int(iI.x + .5);
    vec3 wp = (instanceMatrix * vec4(position, 1.)).xyz, wn = normalize(mat3(instanceMatrix) * normal);
    float ao = aX.y; int row = int(iI.y + .5);
    for (int i = 0; i < ${NB}; i++) { vec4 q = texelFetch(nbTex, ivec2(i, row), 0); if (q.w <= 0.) break;
      vec3 d = q.xyz - wp; float l = max(length(d), 1e-3), k = min(q.w / l, 1.); ao *= 1. - .9 * k * k * clamp(dot(wn, d / l) * .8 + .28, 0., 1.); }
    vG = vec3(0.); for (int i = 0; i < 4; i++) { vec4 q = texelFetch(nbTex, ivec2(${NB} + i * 2, row), 0); if (q.w <= .001) continue; vec3 d = q.xyz - wp; float l = length(d); vG += texelFetch(nbTex, ivec2(${NB} + 1 + i * 2, row), 0).rgb * q.w * max(dot(wn, d / l) * .7 + .3, 0.) / (.16 + l * l * 1.9); }
    vAO = ao * mix(.42, 1., smoothstep(-1.5, .5, wp.z));`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vL; varying float vAO; varying float vU; varying vec3 vG; flat varying int vM; flat varying int vT;
    vec3 S(int h) { vec3 c = vec3(float((h >> 16) & 255), float((h >> 8) & 255), float(h & 255)) / 255.; return pow(c, vec3(2.2)); }
    vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float speck(vec3 p, float f) { p = p * f + 40.; vec3 c = floor(p), g = fract(p); vec3 r = h3(c); float d = length((g - .3 - r * .4) * vec3(1.)); float R = r.x > .5 ? .07 + .11 * r.y : 0.; float w = fwidth(d) * .6 + .015; return R > 0. ? 1. - smoothstep(R - w, R + w, d) : 0.; }
    float st(float x, float e) { float w = min(fwidth(x), .5) + 1e-4; return smoothstep(e - w, e + w, x); }`)
  .replace('#include <color_fragment>', `
    vec3 c = vec3(.9); float gold = 0., sp = 0.;
    float ang = atan(vL.z, vL.x) / 6.2831853;
    if (vM == 0) { c = S(0x1c6a41); sp = 1.; }
    else if (vM == 1) { c = S(0xc3141f); sp = 1.; }
    else if (vM == 2) gold = 1.;
    else if (vM == 3) c = S(0xf3f1ec);
    else if (vM == 4) { if (vT == 0) { c = S(0xf0a2b8); } else if (vT == 1) { c = S(0xc8141f); sp = 1.; } else if (vT == 2) gold = 1.; else if (vT == 3) { c = S(0x93c4e6); sp = .55; } else { c = S(0x1c6a41); sp = 1.; } }
    else if (vM == 5) { float q = ang * 14., f = abs(fract(q) - .5) * 2., w = fwidth(q); w = w > .6 ? .12 : w * 2.; float k = 1. - smoothstep(.24 - w, .24 + w, f); float odd = step(.5, fract(floor(q) * .5 + .25)); c = mix(S(0xf6f2ec), mix(S(0xb8182a), S(0x27305f), odd), k); }
    else if (vM == 6) { float q = ang * 8., f = abs(fract(q) - .5) * 2.; float y = abs(vL.y - .1) / .25; float e = f + y, w = min(fwidth(e), .3); c = mix(S(0xba1524), S(0xf0bd2c), smoothstep(1. - w, 1. + w, e)); sp = .5; }
    else if (vM == 7) { float f = abs(fract(vU) - .5) * 2.; c = mix(vT == 4 ? S(0x1d7447) : S(0xc8141f), S(0xf7f4ef), st(f, .5)); }
    else if (vM == 8) c = S(0x232c63);
    else if (vM == 9) c = S(0xf0c4a2);
    else if (vM == 10) c = S(0xee93a4);
    else if (vM == 11) c = S(0x17182a);
    else if (vM == 12) { c = S(0x9dcaea); sp = .5; }
    else if (vM == 13) { c = S(0xf5f2ec); vec3 a = vec3(vL.x, vL.y, abs(vL.z)); float d = min(min(length((a - vec3(-.14, .03, .2)) * vec3(1., .85, 1.)) - .115, length((a - vec3(.14, .06, .2)) * vec3(1., .85, 1.)) - .105), min(length(vL - vec3(.62, .52, .13)) - .13, vL.y + .4)); c = mix(S(0xe2912a), c, st(d, 0.)); }
    else if (vM == 14) c = S(0x17603a);
    else if (vM == 15) c = S(0xa80f22);
    else if (vM == 16) c = S(0xc4141f);
    else if (vM == 17) { c = S(0xffc21a); float w = fwidth(vL.y) + .002, y = vL.y + .075; float k = (1. - smoothstep(.022 - w, .022 + w, abs(y - .035))) + (1. - smoothstep(.022 - w, .022 + w, abs(y + .035))); c = mix(c, S(0x17182a), clamp(k, 0., 1.)); if (vT == 9) gold = 1.; }
    else if (vM == 18) { float g = sin(vL.y * 34. + sin(vL.x * 9.) * 2. + vL.z * 7.) * .5 + .5; c = mix(S(0x6b3216), S(0x97511f), g * .7); }
    else if (vM == 19) { float r = length(vL.xz); c = mix(S(0xf3dfb4), S(0xd9b27a), smoothstep(.12, .34, r)); }
    else if (vM == 20) {   // wax print: rows of ringed medallions with petals and dots
      vec3 ink = vT == 0 ? S(0x14265e) : S(0x0d5a4c), hot = vT == 0 ? S(0xf06a16) : S(0xc8162a), sun = S(0xffc52b), pale = S(0xfff1d2);
      float la = asin(clamp(vL.y * 2., -1., 1.)), row = floor(la / .6283 + .5), n = max(floor(8. * cos(row * .6283) + .5), 3.), u = fract(ang * n + row * .5) - .5;
      vec2 q = vec2(u * 6.2832 / n * cos(la), la - row * .6283) / .6283; float r = length(q), a = atan(q.y, q.x), w = fwidth(r); w = w > .3 ? .02 : w + .006;
      c = ink; float pet = .43 + .05 * cos(a * 10.); c = mix(c, hot, 1. - smoothstep(pet - w, pet + w, r)); c = mix(c, pale, 1. - smoothstep(.345 - w, .345 + w, r)); c = mix(c, ink, 1. - smoothstep(.30 - w, .30 + w, r));
      c = mix(c, sun, (1. - smoothstep(.25 - w, .25 + w, r)) * step(-.2, cos(a * 8.))); c = mix(c, hot, 1. - smoothstep(.13 - w, .13 + w, r)); c = mix(c, pale, 1. - smoothstep(.06 - w, .06 + w, r));
      float dd = length(vec2(abs(q.x) - 3.1416 / n * cos(la) / .6283, abs(q.y) - .42)); c = mix(c, sun, 1. - smoothstep(.085 - w, .085 + w, dd)); }
    else if (vM == 21) c = S(0x2c3b52);
    else if (vM == 22) c = S(0xc9ccd4);
    if (sp > 0.) c = mix(c, S(0xf4ecd8), max(speck(vL, 7.5), speck(vL.zxy + 3., 11.) * .85) * sp);
    if (gold > 0.) c = S(0xffd06a);
    diffuseColor.rgb = c;`)
  .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gold > 0. ? .17 : .34;')
  .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gold;')
  .replace('#include <aomap_fragment>', `
    float ao = clamp(vAO, 0., 1.); vec3 tint = pow(vec3(ao), vec3(.86, 1.02, 1.0));
    reflectedLight.indirectDiffuse *= tint; reflectedLight.directDiffuse *= mix(vec3(1.), tint, .62); reflectedLight.directDiffuse += diffuseColor.rgb * vG * .34; reflectedLight.directSpecular += vG * (gold > 0. ? c * .3 : vec3(.035));
    float so = smoothstep(.0, .72, ao); reflectedLight.indirectSpecular *= mix(.06, 1., so); clearcoatSpecularIndirect *= mix(.04, 1., so); clearcoatSpecularDirect *= so;`);
};

/* ---------- pieces ---------- */
const K = {};     // kind -> { mesh, col, bodies }
async function load() {
  const [{ meta, data }] = await Promise.all([import('./pieces.js'), document.fonts ? document.fonts.load('30px Hand').catch(() => 0) : 0]), buf = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
  for (const k in meta) {
    const m = meta[k], n = m.nv, g = new THREE.BufferGeometry(); let o = m.o;
    const P = new Int16Array(buf.slice(o, o += n * 8)), N = new Int8Array(buf.slice(o, o += n * 4)), E = new Uint8Array(buf.slice(o, o += n * 4)), U = new Float32Array(buf.slice(o, o += n * 4)), T = new Uint16Array(buf.slice(o, o + m.nt * 6));
    const p = new Float32Array(n * 3), q = new Float32Array(n * 3), x = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { p[i * 3 + j] = P[i * 4 + j] / 32767 * 1.4; q[i * 3 + j] = N[i * 4 + j] / 127; } x[i * 3] = E[i * 4]; x[i * 3 + 1] = E[i * 4 + 1] / 255; x[i * 3 + 2] = U[i]; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('aX', new THREE.BufferAttribute(x, 3)); g.setIndex(new THREE.BufferAttribute(T, 1));
    const cap = k === 'ball' ? 240 : 70, mesh = new THREE.InstancedMesh(g, mat, cap);
    const info = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); g.setAttribute('iI', info); info.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    let R = 0, vol = 0; for (const c of m.col) { R = Math.max(R, Math.hypot(c[0], c[1], c[2]) + c[3]); vol += 4.19 * c[3] ** 3; }
    K[k] = { mesh, info, cap, col: m.col, R, vol: vol * (m.col.length > 1 ? .82 : 1) };
  }
}
let bodies = [], volume = 0, bag = [];
const Q = THREE.Quaternion, E3 = new THREE.Euler();
function nextKind() { if (!bag.length) { for (const k in MIX) for (let i = 0; i < MIX[k]; i++) bag.push(k); for (let i = bag.length; i--;) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); }
function add(kind, x, y, z, size, delay) {
  let k = kind || nextKind(); if (bodies.length >= MAX) return null;
  if (bodies.reduce((n, b) => n + (b.k === k), 0) >= K[k].cap) k = 'ball';
  const S = SIZE[k] * (size || rnd(.86, 1.12) * (k === 'ball' && Math.random() < .5 ? .72 : 1)), l = LEAN[k];
  const turn = k === 'horse' || k === 'cat' || k === 'danfo' ? (Math.random() < .5 ? Math.PI : 0) : 0;
  const tq = new Q().setFromEuler(E3.set(rnd(-.22, .28), turn + rnd(-.45, .45), rnd(-l, l), 'ZYX'));
  const q = tq.clone().multiply(new Q().setFromEuler(E3.set(rnd(-1.6, 1.6), rnd(-1.6, 1.6), rnd(-1.6, 1.6))));
  const tint = k === 'ball' ? pick([0, 0, 1, 1, 2, 2, 3, 3, 4]) : k === 'horse' ? pick([1, 1, 3]) : k === 'cane' ? pick([1, 1, 4]) : k === 'ank' ? pick([0, 0, 1]) : k === 'drum' ? 2 : 0;
  const vol = K[k].vol * S ** 3;
  const b = { k, S, s: .02, sv: 0, x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, rx: 0, ry: 0, rz: 0, q, tq, tint, im: 1 / (vol + .06), R: K[k].R, wob: 0, wv: 0, delay: delay || 0, col: K[k].col, o: new Float32Array(K[k].col.length * 4), nb: [], ph: rnd(0, 6.28) };
  bodies.push(b); volume += vol; return b;
}

/* ---------- physics ---------- */
const box = { w: 4, h: 7, ew: 0, eh: 0 }, finger = { on: false, x: 0, y: 0, tx: 0, ty: 0 };
function spheres(b) {   // rotate the collision spheres into world space
  const { x, y, z, w } = b.q, s = b.s, o = b.o, c = b.col;
  for (let i = 0; i < c.length; i++) { const a = c[i], X = a[0], Y = a[1], Z = a[2], tx = 2 * (y * Z - z * Y), ty = 2 * (z * X - x * Z), tz = 2 * (x * Y - y * X); o[i * 4] = (X + w * tx + y * tz - z * ty) * s; o[i * 4 + 1] = (Y + w * ty + z * tx - x * tz) * s; o[i * 4 + 2] = (Z + w * tz + x * ty - y * tx) * s; o[i * 4 + 3] = a[3] * s; }
}
const dq = new Q(), qe = new Q();
function turn(b, x, y, z) { dq.set(x * .5, y * .5, z * .5, 0).multiply(b.q); const q = b.q; q.set(q.x + dq.x, q.y + dq.y, q.z + dq.z, q.w + dq.w).normalize(); }
let pairs = [], hits = [];
function findPairs() {
  pairs.length = 0; const cells = new Map(), C = 1.7;
  for (const b of bodies) { b.nb.length = 0; if (b.delay > 0) continue; const k = (Math.floor(b.x / C) + 50) * 4096 + Math.floor(b.y / C) + 50; b.ck = k; (cells.get(k) || cells.set(k, []).get(k)).push(b); }
  for (const [k, A] of cells) for (const n of [0, 1, 4095, 4096, 4097]) { const B = cells.get(k + n); if (!B) continue;
    for (let i = 0; i < A.length; i++) for (let j = n ? 0 : i + 1; j < B.length; j++) { const a = A[i], b = B[j], dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, R = a.R * a.s + b.R * b.s + .3; if (dx * dx + dy * dy + dz * dz > R * R) continue;
      for (let p = 0; p < a.o.length; p += 4) for (let r = 0; r < b.o.length; r += 4) {
        const ex = a.x + a.o[p] - b.x - b.o[r], ey = a.y + a.o[p + 1] - b.y - b.o[r + 1], ez = a.z + a.o[p + 2] - b.z - b.o[r + 2], g = Math.sqrt(ex * ex + ey * ey + ez * ez) - a.o[p + 3] - b.o[r + 3];
        if (g < .15) pairs.push(a, p, b, r); if (g < .5) { a.nb.push([g - b.o[r + 3] * .3, b, r]); b.nb.push([g - a.o[p + 3] * .3, a, p]); } } } }
}
function shove(b, p, nx, ny, nz, d) {   // move one body so its sphere clears by d along n
  const o = b.o, I = 2.2 / (b.s * b.s * b.R * b.R + .02), rx = o[p] - nx * o[p + 3], ry = o[p + 1] - ny * o[p + 3], rz = o[p + 2] - nz * o[p + 3];
  b.x += nx * d; b.y += ny * d; b.z += nz * d; const k = d * I * .3; b.rx += (ry * nz - rz * ny) * k; b.ry += (rz * nx - rx * nz) * k; b.rz += (rx * ny - ry * nx) * k;
}
function step(h, t) {
  const free = scatter && blown, drag = Math.exp(-(free ? .35 : full ? 4.2 : 2.4) * h), sd = Math.exp(-(free ? .3 : full ? 7 : 4.6) * h), few = bodies.length < 4;
  for (const b of bodies) {
    if (b.delay > 0) { b.delay -= h; if (b.delay <= 0) { sound.pop(b.x, b.note || 0, b.S); if (b.kick) { b.vx = b.kick[0]; b.vy = b.kick[1]; b.vz = b.kick[2]; } } else continue; }
    b.sv += ((b.S - b.s) * 230 - b.sv * 15) * h; b.s = Math.max(.02, b.s + b.sv * h);       // springs up past its size, then back
    b.wv += (-b.wob * 420 - b.wv * 11) * h; b.wob = clamp(b.wob + b.wv * h, -.14, .14);
    const pull = few ? 1.6 : 1.15; if (free) b.vy -= 9 * h; else if (scatter) { b.vx -= b.x * 26 * h; b.vy -= b.y * 26 * h; } else { b.vx -= b.x * pull * .35 * h; b.vy -= b.y * pull * .3 * h; b.vz += ((b.gold ? 2.4 : 0) - b.z) * (b.gold ? 14 : 1.4) * h; }
    if (few) { b.vy += Math.sin(t * 1.7 + b.ph) * .5 * h; b.wz += Math.sin(t * 1.3 + b.ph) * .9 * h; b.wy += Math.cos(t * .9 + b.ph) * 1.6 * h; }
    qe.copy(b.q).conjugate().premultiply(b.tq); if (qe.w < 0) qe.set(-qe.x, -qe.y, -qe.z, -qe.w);
    const a = 2 * Math.acos(Math.min(1, qe.w)), k = a > 1e-4 ? a / Math.sqrt(1 - qe.w * qe.w + 1e-9) * (free ? 0 : 30) * h : 0;
    b.wx = (b.wx + qe.x * k) * sd; b.wy = (b.wy + qe.y * k) * sd; b.wz = (b.wz + qe.z * k) * sd;
    b.vx *= drag; b.vy *= drag; b.vz *= drag; b.px = b.x; b.py = b.y; b.pz = b.z;
    b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; turn(b, b.wx * h, b.wy * h, b.wz * h); b.rx = b.ry = b.rz = 0; spheres(b);
  }
  const W = box.w, H = box.h;
  for (let it = 0; it < (free ? 0 : 3); it++) {
    for (let i = 0; i < pairs.length; i += 4) {
      const a = pairs[i], p = pairs[i + 1], b = pairs[i + 2], r = pairs[i + 3], A = a.o, B = b.o;
      const dx = a.x + A[p] - b.x - B[r], dy = a.y + A[p + 1] - b.y - B[r + 1], dz = a.z + A[p + 2] - b.z - B[r + 2], R = A[p + 3] + B[r + 3], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, pen = (R - d) * .42, m = a.im + b.im;
      if (!it && pen > .004) { const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz; if (rv < -1.1) hits.push(-rv, a, b); }
      shove(a, p, nx, ny, nz, pen * a.im / m); shove(b, r, -nx, -ny, -nz, pen * b.im / m);
    }
    for (const b of bodies) { if (b.delay > 0) continue;
      for (let p = 0; p < b.o.length; p += 4) { const o = b.o, r = o[p + 3], X = b.x + o[p], Y = b.y + o[p + 1], Z = b.z + o[p + 2];
        let e = Math.abs(X) + r - W; if (e > 0) shove(b, p, X > 0 ? -1 : 1, 0, 0, e * .6); e = Math.abs(Y) + r - H; if (e > 0) shove(b, p, 0, Y > 0 ? -1 : 1, 0, e * .6); e = Math.abs(Z) + r * .8 - DEPTH; if (e > 0) shove(b, p, 0, 0, Z > 0 ? -1 : 1, e * .6);
        if (finger.on && !sign.grab && finger.r > 0) { const dx = X - finger.x, dy = Y - finger.y, dz = Z - .75, d = Math.hypot(dx, dy, dz), R = r + finger.r; if (d < R && d > 1e-4) shove(b, p, dx / d, dy / d, dz / d * .4, (R - d) * .3); }
      }
      if (b.rx || b.ry || b.rz) { const l = Math.hypot(b.rx, b.ry, b.rz), m = l > .12 ? .12 / l : 1; b.rx *= m; b.ry *= m; b.rz *= m; turn(b, b.rx, b.ry, b.rz); const f = .22 / h; b.wx = clamp(b.wx + b.rx * f, -9, 9); b.wy = clamp(b.wy + b.ry * f, -9, 9); b.wz = clamp(b.wz + b.rz * f, -9, 9); b.rx = b.ry = b.rz = 0; spheres(b); }
    }
  }
  for (const b of bodies) { if (b.delay > 0) continue; b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h; b.vz = (b.z - b.pz) / h; const v = Math.hypot(b.vx, b.vy, b.vz), m = free ? 1 : v > 13 ? 13 / v : v < (full ? .14 : .035) ? .55 : 1; b.vx *= m; b.vy *= m; b.vz *= m; }
}

/* ---------- what a touch does ---------- */
let started = false, full = false, fullAt = 0, wave = 0, waveAt = 0, taps = 0, lastTouch = 0, clock = 0;
const target = () => PACK * 8 * box.w * box.h * DEPTH * .74, progress = () => clamp(volume / target(), 0, 1);
function ripple(x, y, R, f) { for (const b of bodies) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) + .01; if (d > R) continue; const k = f * (1 - d / R) ** 1.4; b.vx += dx / d * k; b.vy += dy / d * k; b.vz -= k * .25; b.wv += k * .55; b.wz += rnd(-1, 1) * k * .5; b.wx += rnd(-1, 1) * k * .5; b.wy += rnd(-1, 1) * k * .6; } }
function burst(x, y, n, force) {
  if (scatter) return; lastTouch = clock; say('');
  if (!started) { started = true; stage.classList.add('started'); track('play', 1); }
  x = clamp(x, -box.w + .5, box.w - .5); y = clamp(y, -box.h + .5, box.h - .5);
  if (done && gold && !gold.found && Math.hypot(gold.x - x, gold.y - y) < .85) return found();
  ripple(x, y, full ? 3.2 : 2.6, full ? 5 : force * .5); navigator.vibrate?.(9);
  if (lights.on) rings.push({ x, y, t: 0 });
  if (full && !done) { sound.thud(x); return; }
  if (done) {   // it never runs out: new ones shove in, old ones slip away
    sound.thud(x); n = Math.min(n, 4); const old = bodies.filter((b) => !b.gold && !b.dying && b.delay <= 0 && Math.hypot(b.x - x, b.y - y) > 2.2).sort((a, b) => a.z - b.z);
    for (let i = 0; i <= n; i++) { const b = old[Math.random() * old.length * .6 | 0]; if (b) { b.dying = true; b.S = 0; } }
    let top = null; for (const b of bodies) if (!b.gold && Math.hypot(b.x - x, b.y - y) < .8 && (!top || b.z > top.z)) top = b; if (top) { top.vz += 7; top.wy += rnd(9, 14) * (Math.random() < .5 ? -1 : 1); top.wv += 3; }
  }
  const note = done ? 5 + (Math.random() * 4 | 0) : Math.floor(progress() * 9), a0 = rnd(0, 6.28);
  for (let i = 0; i < n && (done || volume < target()); i++) {
    const a = a0 + i / n * 6.28 + rnd(-.3, .3), r = rnd(.1, .4), v = force * rnd(.55, 1.1), b = add(null, x + Math.cos(a) * r, y + Math.sin(a) * r, rnd(.2, .9), 0, i * .026 + .001); if (!b) break;
    b.kick = [Math.cos(a) * v, Math.sin(a) * v, rnd(-1, 2)]; b.note = note + [0, 2, 4, 1, 3][i % 5]; b.wx = rnd(-7, 7); b.wy = rnd(-7, 7); b.wz = rnd(-7, 7);
  }
}
function plugHoles() {   // look for daylight from the front and send small baubles into it
  const c = .16, nx = Math.ceil(2 * box.w / c), ny = Math.ceil(2 * box.h / c), g = new Uint8Array(nx * ny); let made = 0;
  for (const b of bodies) for (let p = 0; p < b.o.length; p += 4) { const X = b.x + b.o[p] + box.w, Y = b.y + b.o[p + 1] + box.h, r = b.o[p + 3] * .97; for (let j = Math.max(0, Math.floor((Y - r) / c)); j <= Math.min(ny - 1, (Y + r) / c); j++) for (let i = Math.max(0, Math.floor((X - r) / c)); i <= Math.min(nx - 1, (X + r) / c); i++) if (((i + .5) * c - X) ** 2 + ((j + .5) * c - Y) ** 2 < r * r) g[j * nx + i] = 1; }
  const cells = []; for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if (!g[j * nx + i]) cells.push([i, j]);
  for (let i = cells.length; i--;) { const j = Math.random() * (i + 1) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; }
  for (const [i, j] of cells) { if (g[j * nx + i] || made >= 24) continue; let r = 1; while (r < 4) { let ok = true; for (let q = -r; q <= r && ok; q++) for (let w = -r; w <= r; w++) { const u = i + w, v = j + q; if (u < 0 || v < 0 || u >= nx || v >= ny || g[v * nx + u] === 1) { ok = false; break; } } if (!ok) break; r++; }
    const S = clamp(r * c * 2 + .16, .4, .8), b = add(Math.random() < .12 ? 'bell' : 'ball', (i + .5) * c - box.w, (j + .5) * c - box.h, rnd(-.5, .1), S, made * .02 + .001); if (!b) break; b.note = 6 + made % 6; made++;
    for (let q = -3; q <= 3; q++) for (let w = -3; w <= 3; w++) { const u = i + w, v = j + q; if (u >= 0 && v >= 0 && u < nx && v < ny) g[v * nx + u] = 2; } }
  return made;
}
let hint = ''; const say = (t) => { if (t === hint) return; hint = t; const n = $('#nudge'); if (t) n.textContent = t; n.classList.toggle('on', !!t); };
let done = false, scatter = 0, blown = false, gold = null, doneAt = 0, plays = 0;
function flow(dt) {
  if (scatter) { scatter += dt; if (scatter > .26 && !blown) { blown = true; blow(); } if (scatter > 1.75) reset(); return; }
  for (let i = bodies.length; i--;) if (bodies[i].dying && bodies[i].s < .07) { volume -= K[bodies[i].k].vol; bodies.splice(i, 1); }
  if (!started) return;
  if (!full && volume >= target() * .995) { full = true; fullAt = clock; wave = 0; waveAt = clock + .3; hold = false; }
  if (full && !done && wave < 5 && clock > waveAt) { const n = plugHoles(); wave = n ? wave + 1 : 5; waveAt = clock + .42; if (wave >= 5) { fullAt = clock; sound.bloom(); navigator.vibrate?.([12, 40, 18]); ripple(0, 0, 12, 2.2); track('full', 1); } }
  if (full && !done && wave >= 5 && clock - fullAt > 1.1) { done = true; doneAt = clock; drop(); hideGold(); }
  if (done && !lights.on && clock - doneAt > 1.5) { lights.on = true; lights.t = 0; sound.spark(); stage.classList.add('done'); track('complete'); }
  if (!full && clock - lastTouch > 2.8) say('keep tapping');
  if (done && gold && !gold.found && clock - doneAt > 8 && clock - lastTouch > 4) say('one danfo is solid gold. find it');
}
function hideGold() {   // turn one visible danfo to gold, away from the sign
  let bs = 1e9; gold = null; for (const b of bodies) { if (b.k !== 'danfo' || Math.abs(b.y - sign.rest) < sign.h / 2 + .75) continue; let hid = 0; for (const o of bodies) if (o !== b && o.z > b.z && Math.hypot(o.x - b.x, o.y - b.y) < .75) hid++; if (hid < bs) { bs = hid; gold = b; } }
  gold = gold || add('danfo', rnd(-.6, .6) * box.w, (Math.random() < .5 ? -1 : 1) * box.h * .78, 1, .9, .01); if (gold) { gold.gold = true; gold.tint = 9; }
}
function found() { gold.found = true; gold.sv += 9; gold.S *= 1.45; gold.wy += 22; gold.wv += 4; for (const t of [0, -.25, -.5]) rings.push({ x: gold.x, y: gold.y, t }); ripple(gold.x, gold.y, 9, 7); lights.party = 5; sound.bloom(); navigator.vibrate?.([15, 40, 15, 40, 30]); say('you found it!'); track('gold', 1); setTimeout(() => say(''), 4000); }
function again() {   // breathe in, then everything flies
  if (scatter) return; scatter = .001; blown = false; say(''); closeSheet(); stage.classList.remove('done'); sound.inhale(); track('again'); sign.grab = null; sign.goal = 'up'; sign.vy = -2.5; finger.on = hold = false;
}
function blow() {
  for (const b of bodies) { if (b.delay > 0) { b.S = 0; b.s = .001; continue; } const a = Math.atan2(b.y, b.x) + rnd(-.3, .3), v = rnd(9, 24); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v + rnd(2, 7); b.vz = rnd(-4, 26); b.wx = rnd(-16, 16); b.wy = rnd(-16, 16); b.wz = rnd(-16, 16); }
  lights.blow(); sound.scatter(); navigator.vibrate?.([30, 30, 12]);
}
function reset() {
  bodies = []; volume = 0; bag = []; full = started = done = false; wave = 0; scatter = 0; gold = null; taps = 0; plays++; lights.on = false; lights.party = 0; rings.length = 0; stage.classList.remove('started', 'go'); void stage.offsetWidth; stage.classList.add('go', 'quick'); intro();
}
const STARS = ['drum', 'danfo', 'ank', 'tree', 'nut', 'bear', 'horse'];
function intro() { const k = STARS[plays % STARS.length]; add(k, 0, -box.h * .16, 0, k === 'tree' ? 1.12 : 1.3, .25); lastTouch = clock; }

/* ---------- the sign: corrugated card on two ropes ---------- */
const sign = { w: 5.7, h: 3.7, y: 30, vy: 0, x: 0, vx: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, rest: .3, up: 0, goal: 'away', hit: false, grab: null, z: DEPTH + .95 };
const pad = document.createElement('canvas'); pad.width = 1140; pad.height = 740; const padTex = new THREE.CanvasTexture(pad); padTex.colorSpace = THREE.SRGBColorSpace; padTex.anisotropy = 8;
const kraft = (() => { const c = document.createElement('canvas'); c.width = 1140; c.height = 740; const x = c.getContext('2d'); x.fillStyle = '#dab07a'; x.fillRect(0, 0, 1140, 740);
  for (let i = 0; i < 1140; i += 11) { x.fillStyle = `rgba(90,52,18,${.028 + Math.random() * .03})`; x.fillRect(i, 0, 5, 740); }   // flutes showing through
  for (let i = 0; i < 5200; i++) { x.strokeStyle = Math.random() < .5 ? `rgba(255,226,178,${Math.random() * .2})` : `rgba(84,46,14,${Math.random() * .2})`; x.lineWidth = .6 + Math.random(); const a = Math.random() * 6.28, l = 4 + Math.random() * 16, X = Math.random() * 1140, Y = Math.random() * 740; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); }
  const g = x.createRadialGradient(570, 350, 200, 570, 370, 720); g.addColorStop(0, 'rgba(255,225,175,.13)'); g.addColorStop(1, 'rgba(80,42,10,.26)'); x.fillStyle = g; x.fillRect(0, 0, 1140, 740); return c; })();
function write(from) {
  const x = pad.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.drawImage(kraft, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = x.strokeStyle = '#2b1a12'; x.textAlign = 'center'; x.lineJoin = x.lineCap = 'round';
  const line = (t, y, size, max, thick, rot) => { x.font = `${size}px Hand, cursive`; const m = x.measureText(t).width; if (m > max) { size *= max / m; x.font = `${size}px Hand, cursive`; } x.save(); x.translate(570, y); x.rotate(rot); x.lineWidth = thick * Math.min(1, size / 70); x.strokeText(t, 0, 0); x.fillText(t, 0, 0); x.restore(); };
  if (from) { line('Merry', 236, 178, 900, 9, -.035); line('Christmas', 434, 178, 960, 9, -.03); line('from ' + from, 610, 104, 980, 6, -.02); } else { line('Merry', 300, 200, 900, 10, -.035); line('Christmas', 530, 200, 980, 10, -.03); }
  padTex.needsUpdate = true;
}
const signG = new THREE.Group(), ropes = []; signG.visible = false; scene.add(signG);
{ const { w, h } = sign, s = new THREE.Shape(), P = [], edge = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) { const t = i / n; P.push([ax + (bx - ax) * t + rnd(-.012, .012), ay + (by - ay) * t + rnd(-.012, .012)]); } };
  edge(-w / 2 + .05, -h / 2, w / 2 - .04, -h / 2 + .03, 22); edge(w / 2, -h / 2 + .06, w / 2 - .02, h / 2 - .05, 16); edge(w / 2 - .06, h / 2, -w / 2 + .07, h / 2 - .02, 22); edge(-w / 2, h / 2 - .07, -w / 2 + .02, -h / 2 + .05, 16);
  P.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const hx = w * .39, hy = h / 2 - .3; for (const k of [-1, 1]) { const o = new THREE.Path(); o.absarc(k * hx, hy, .085, 0, 6.283, true); s.holes.push(o); }
  const g = new THREE.ExtrudeGeometry(s, { depth: .11, bevelEnabled: false, curveSegments: 14 }); padTex.repeat.set(1 / w, 1 / h); padTex.offset.set(.5, .5);
  const e = document.createElement('canvas'); e.width = 64; e.height = 32; const x = e.getContext('2d'); x.fillStyle = '#d3a873'; x.fillRect(0, 0, 64, 32); x.strokeStyle = '#6d431d'; x.lineWidth = 5; x.beginPath(); for (let i = -4; i <= 68; i++) x.lineTo(i, 16 + Math.sin(i / 64 * 6.283) * 8); x.stroke(); x.fillStyle = '#c0925c'; x.fillRect(0, 0, 64, 4); x.fillRect(0, 28, 64, 4);
  const et = new THREE.CanvasTexture(e); et.colorSpace = THREE.SRGBColorSpace; et.wrapS = et.wrapT = THREE.RepeatWrapping; et.repeat.set(7, 9);
  const board = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ map: padTex, bumpMap: padTex, bumpScale: 1.2, roughness: .95 }), new THREE.MeshStandardMaterial({ map: et, roughness: 1 })]); board.castShadow = board.receiveShadow = true; signG.add(board);
  const r = document.createElement('canvas'); r.width = 64; r.height = 64; const q = r.getContext('2d'); q.fillStyle = '#b98d55'; q.fillRect(0, 0, 64, 64); for (let i = -64; i < 128; i += 21.33) { q.strokeStyle = '#6a4520'; q.lineWidth = 4; q.beginPath(); q.moveTo(i, 64); q.lineTo(i + 64, 0); q.stroke(); q.strokeStyle = '#e3c08a'; q.lineWidth = 5; q.beginPath(); q.moveTo(i + 9, 64); q.lineTo(i + 73, 0); q.stroke(); }
  const tex = (a, b) => { const t = new THREE.CanvasTexture(r); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(a, b); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: .95 }); }, rm = tex(1, 34), km = tex(3, 2);
  for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.062, .062, 1, 10, 1, true), rm); m.castShadow = true; m.visible = false; m.frustumCulled = false; scene.add(m); ropes.push({ m, hx: k * hx, hy });
    const kn = new THREE.Mesh(new THREE.TorusKnotGeometry(.085, .048, 60, 8, 2, 3), km); kn.position.set(k * hx, hy - .02, .17); kn.scale.z = .7; kn.castShadow = true; signG.add(kn);
    for (const a of [-.35, .3]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.045, .058, .3, 8), km); t.position.set(k * hx + a * .4, hy - .24, .16); t.rotation.z = a; t.castShadow = true; signG.add(t); } } }
function drop() { Object.assign(sign, { y: box.h + 4, vy: 0, x: 0, vx: rnd(-1, 1), rx: -.5, ry: rnd(-.35, .35), rz: rnd(-.1, .1), wx: 0, wy: 0, wz: 0, goal: 'down', hit: false, up: 0 }); signG.visible = true; for (const r of ropes) r.m.visible = true; sound.whoosh(); }
function swing(h) {
  const s = sign; if (s.goal === 'away') return; const Y = s.rest + s.up;
  if (s.goal === 'up') { s.vy += 60 * h; s.y += s.vy * h; if (s.y > box.h + 7) { s.goal = 'away'; signG.visible = false; for (const r of ropes) r.m.visible = false; } }
  else { if (!s.hit) { s.vy -= 38 * h; if (s.y < Y) { s.hit = true; s.wx += 5.5; s.wz += rnd(-1.6, 1.6); s.wy += rnd(-2, 2); ripple(0, Y, 5.5, 7); sound.thump(); navigator.vibrate?.(35); } } else s.vy += ((Y - s.y) * (s.y < Y ? 230 : 90) - s.vy * 9) * h; if (s.grab) s.vy += clamp(finger.ty - s.grab[1] - s.y, -1.2, 1.6) * 190 * h; s.y += s.vy * h; }
  s.vx += (s.grab ? (finger.tx - s.grab[0] - s.x) * 55 - s.vx * 6 : -s.x * 5) * h; s.vx *= Math.exp(-.55 * h); s.x += s.vx * h;
  s.wz += (-s.x * .035 - s.rz) * 34 * h; s.wz *= Math.exp(-1.5 * h); s.rz += s.wz * h; s.wx += -s.rx * 30 * h; s.wx *= Math.exp(-1.7 * h); s.rx = clamp(s.rx + s.wx * h, -.75, .75); s.wy += -s.ry * 20 * h; s.wy *= Math.exp(-1.3 * h); s.ry = clamp(s.ry + s.wy * h, -.7, .7);
  if (s.hit && !s.grab && !calm) { s.vx += Math.sin(clock * .7) * .1 * h; s.wy += Math.sin(clock * .53) * .16 * h; }
}
const onSign = (x, y) => done && sign.goal === 'down' && sign.hit && Math.abs(x - sign.x) < sign.w * .53 && Math.abs(y - sign.y) < sign.h * .53;
const UP = new THREE.Vector3(0, 1, 0), Va = new THREE.Vector3(), Vb = new THREE.Vector3();
function poseSign() { if (!signG.visible) return; signG.position.set(sign.x, sign.y, sign.z); signG.rotation.set(sign.rx, sign.ry, sign.rz); signG.updateMatrixWorld();
  for (const r of ropes) { Va.set(r.hx, r.hy + .04, .15).applyMatrix4(signG.matrixWorld); Vb.set(r.hx * .94, box.h + 9, sign.z - .2); const l = Va.distanceTo(Vb); r.m.position.copy(Va).add(Vb).multiplyScalar(.5); r.m.quaternion.setFromUnitVectors(UP, Vb.sub(Va).normalize()); r.m.scale.set(1, l, 1); } }

/* ---------- fairy lights: one wire round the edge, then threaded through the gaps ---------- */
const rings = [], PAL = [['#ffb13b', '#ff2f3e', '#22c55e', '#3aa0ff', '#ff5fb0'], ['#ffc15a', '#ffd58a', '#ffab3d'], ['#ff2f3e', '#fff0d8'], ['#ff7a1a', '#ffd021', '#18b888', '#7a5cff']].map((p) => p.map((c) => new THREE.Color(c)));
const lights = (() => {
  const L = { on: false, t: 0, party: 0, list: [], dusk: 0 }, prof = [[0, -.2], [.05, -.19], [.092, -.1], [.105, 0], [.075, .09], [.055, .11], [.06, .12], [.06, .22], [.03, .24], [0, .24]].map((p) => new THREE.Vector2(...p));
  const cA = new THREE.InstancedBufferAttribute(new Float32Array(BULBS * 4), 4); cA.setUsage(THREE.DynamicDrawUsage); const bG = new THREE.LatheGeometry(prof, 12), hG = new THREE.PlaneGeometry(1, 1); bG.setAttribute('aC', cA); hG.setAttribute('aC', cA);
  const bulbs = new THREE.InstancedMesh(bG, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec4 aC; varying vec4 vC; varying vec3 vN; varying float vY; void main() { vC = aC; vY = position.y; vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec4 vC; varying vec3 vN; varying float vY; void main() { vec3 n = normalize(vN); if (n.z < 0.) n = -n; vec3 c = pow(vC.rgb, vec3(.4545)); float e = clamp(vC.a, 0., 1.), k = n.z; vec3 g = mix(c * (.34 + .3 * k), mix(c, vec3(1., .97, .88), clamp(pow(k, 1.6) * .85, 0., 1.)) * 1.08, e); g += pow(max(dot(n, normalize(vec3(-.45, .6, .7))), 0.), 40.) * .8; if (vY > .095) g = vec3(.05, .2, .13) * (.6 + .9 * max(dot(n, normalize(vec3(-.4, .5, .8))), 0.)); gl_FragColor = vec4(g, 1.); }' }), BULBS);
  const wire = new THREE.InstancedMesh(new THREE.CylinderGeometry(.021, .021, 1, 5, 1, true), new THREE.MeshStandardMaterial({ color: 0x123f2b, roughness: .6 }), BULBS * 4);
  const halo = new THREE.InstancedMesh(hG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
    vertexShader: 'attribute vec4 aC; varying vec4 vC; varying vec2 vP; void main() { vC = aC; vP = position.xy * 2.; vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz + vec3(0., 0., .32), 1.); p.xy += position.xy * 2.5 * (.75 + .25 * aC.a); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec4 vC; varying vec2 vP; void main() { float r = length(vP); if (r > 1.) discard; float f = pow(1. - r, 2.6) * .62 + pow(max(1. - r * 3.4, 0.), 2.) * .5; gl_FragColor = vec4(pow(vC.rgb, vec3(.4545)) * f * min(vC.a, 1.5), 1.); }' }), BULBS); halo.renderOrder = 5;
  for (const m of [bulbs, wire, halo]) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  const surface = (x, y) => { let z = -DEPTH; for (const b of bodies) { if (Math.abs(b.x - x) > 1.4 || Math.abs(b.y - y) > 1.4) continue; for (let p = 0; p < b.o.length; p += 4) { const dx = b.x + b.o[p] - x, dy = b.y + b.o[p + 1] - y, r = b.o[p + 3], d = r * r - dx * dx - dy * dy; if (d > 0) z = Math.max(z, b.z + b.o[p + 2] + Math.sqrt(d)); } } return z; };
  L.string = () => { const out = [], X = box.w + .2, Y = box.h + .2, gap = Math.max(.98, 4 * (X + Y) / 48), put = (x, y, edge) => { if (out.length < BULBS) out.push({ x, y, z: 0, tz: 0, e: 0, edge, r: rnd(0, 6.28), sp: rnd(.6, 1.7), vx: 0, vy: 0, vz: 0, tilt: edge ? Math.atan2(y / Y, x / X) + 1.57 + rnd(-.5, .5) : rnd(-3, 3) }); };
    const run = (ax, ay, bx, by) => { const n = Math.round(Math.hypot(bx - ax, by - ay) / gap); for (let i = 0; i < n; i++) { const t = i / n; put(ax + (bx - ax) * t + (ax === bx ? rnd(-.09, .09) : 0), ay + (by - ay) * t + (ay === by ? rnd(-.09, .09) : 0), true); } };
    run(-X, Y, X, Y); run(X, Y, X, -Y); run(X, -Y, -X, -Y); run(-X, -Y, -X, Y);
    const left = BULBS - out.length, rows = Math.max(3, Math.round(Math.sqrt(left * box.h / box.w))), per = Math.floor(left / rows);
    for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) { const t = (i + .5) / per * 2 - 1, d = r % 2 ? -1 : 1; let bx = 0, by = 0, bz = 9; for (let q = 0; q < 9; q++) { const x = clamp(t * d * box.w * .93 + rnd(-.36, .36), -box.w + .15, box.w - .15), y = clamp(box.h * (1 - (r + .5) / rows * 2) + Math.sin(t * 4 + r) * .4 + rnd(-.36, .36), -box.h + .2, box.h - .2), z = surface(x, y); if (z < bz) { bz = z; bx = x; by = y; } } put(bx, by, false); }
    const pal = PAL[plays % PAL.length]; out.forEach((b, i) => { b.c = pal[i % pal.length]; b.z = b.tz = b.edge ? .15 : surface(b.x, b.y) + .05; b.t0 = i / out.length * 1.7 + rnd(0, .12); }); L.list = out; };
  L.blow = () => { for (const b of L.list) { const a = Math.atan2(b.y, b.x), v = rnd(8, 20); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v + 3; b.vz = rnd(0, 14); } };
  let fr = 0;
  L.step = (dt) => {
    const lit = L.on && !scatter; L.dusk += ((lit ? 1 : 0) - L.dusk) * (1 - Math.exp(-dt * (lit ? 1.5 : 4)));
    if (L.on && !L.list.length) L.string(); if (!L.on) { L.list = []; return; }
    L.t += dt; L.party = Math.max(0, L.party - dt); for (const r of rings) r.t += dt; while (rings.length && rings[0].t > 2.2) rings.shift(); fr++;
    const T = L.t, mode = Math.floor(T / 6.5) % 4, mix = Math.min(1, (T % 6.5) / .8);
    L.list.forEach((b, i) => { const pat = (m) => m === 0 ? .62 + .42 * Math.sin(T * 2.1 * b.sp + b.r) * Math.sin(T * 1.3 + b.r * 3) + (Math.sin(T * 5 * b.sp + b.r * 9) > .93 ? .5 : 0) : m === 1 ? ((i - Math.floor(T * 3.2)) % 4 + 4) % 4 === 0 ? 1.25 : .3 : m === 2 ? .3 + .95 * Math.max(0, Math.sin(b.y * .7 + b.x * .35 - T * 2.6)) : .5 + .55 * Math.sin(Math.hypot(b.x, b.y - sign.rest) * .95 - T * 2.7);
      let e = calm ? .85 : pat(mode) * mix + pat((mode + 3) % 4) * (1 - mix); if (L.party > 0 && !calm) e = .35 + 1.1 * Math.max(0, Math.sin(T * 6 + b.r * 2));
      const on = T - b.t0; if (on < 0) e = 0; else if (on < .75 && !calm) e = Math.sin(on * 41 * b.sp + b.r) + on * 1.5 > .55 ? 1.1 : .06;   // old bulbs catching
      for (const r of rings) if (r.t > 0) e += 1.5 * Math.exp(-(((Math.hypot(b.x - r.x, b.y - r.y) - r.t * 8.5) / .8) ** 2)) * Math.exp(-r.t * .8);
      if (blown) { b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } else if (!b.edge) { if ((i + fr) % 6 === 0) b.tz = surface(b.x, b.y) + .05; b.z += (b.tz - b.z) * Math.min(1, dt * 9); }
      b.e += (clamp(e, 0, 1.6) - b.e) * Math.min(1, dt * 22); });
  };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3(), B = new THREE.Vector3(), s2 = new THREE.Vector3(), eu = new THREE.Euler();
  L.draw = () => { const l = L.list, n = l.length; bulbs.count = halo.count = n; let w = 0;
    for (let i = 0; i < n; i++) { const b = l[i]; M.compose(p.set(b.x, b.y, b.z), q.setFromEuler(eu.set(.5, 0, b.tilt)), s1); bulbs.setMatrixAt(i, M); halo.setMatrixAt(i, M); cA.setXYZW(i, b.c.r, b.c.g, b.c.b, b.e);
      const c = l[i + 1]; if (!c || blown || Math.hypot(c.x - b.x, c.y - b.y) > 3) continue; const f = (t, o) => { const S = 4 * t * (1 - t); return o.set(b.x + (c.x - b.x) * t, b.y + (c.y - b.y) * t - S * .13, b.z + (c.z - b.z) * t - S * .05); };
      for (let k = 0; k < 4; k++) { f(k / 4, A); f((k + 1) / 4, B); const len = A.distanceTo(B); p.copy(A).add(B).multiplyScalar(.5); q.setFromUnitVectors(UP, B.sub(A).normalize()); wire.setMatrixAt(w++, M.compose(p, q, s2.set(1, len * 1.04, 1))); } }
    wire.count = w; wire.instanceMatrix.needsUpdate = bulbs.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = cA.needsUpdate = true; };
  L.near = (b, i) => { let o = (i * ROW + NB) * 4; if (!L.list.length) { for (let k = 0; k < 4; k++) nbData[o + k * 8 + 3] = 0; return; }
    if (!b.lt || (fr + i) % 12 === 0 || b.src !== L.list) { b.lt = L.list.map((l) => [(l.x - b.x) ** 2 + (l.y - b.y) ** 2 + (l.z - b.z) ** 2, l]).sort((x, y) => x[0] - y[0]).slice(0, 4).map((x) => x[1]); b.src = L.list; }
    for (const l of b.lt) { nbData[o] = l.x; nbData[o + 1] = l.y; nbData[o + 2] = l.z + .22; nbData[o + 3] = l.e; nbData[o + 4] = l.c.r; nbData[o + 5] = l.c.g; nbData[o + 6] = l.c.b; o += 8; } };
  return L;
})();
const DAY = new THREE.Color(0xcbcdda), DUSK = new THREE.Color(0x9497bb), SKY = new THREE.Color();
function mood() { const d = lights.dusk; scene.environmentIntensity = .92 - .4 * d; key.intensity = 2.1 - 1.15 * d; renderer.setClearColor(SKY.copy(DAY).lerp(DUSK, d), 1); }

/* ---------- sound: soft pops that climb a pentatonic scale, and small muted porcelain ticks ---------- */
const sound = (() => {
  let ac, out, wet, noise, on = true, lastT = 0, lastP = 0; const SC = [0, 2, 4, 7, 9];
  const hz = (n) => 261.63 * 2 ** ((SC[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
  const wake = () => { try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const cmp = ac.createDynamicsCompressor(); cmp.threshold.value = -16; cmp.ratio.value = 5; cmp.attack.value = .002; cmp.release.value = .12; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6200; const shelf = ac.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 240; shelf.gain.value = 3.5;
      out = ac.createGain(); out.gain.value = .85; out.connect(shelf); shelf.connect(lp); lp.connect(cmp); cmp.connect(ac.destination);
      const n = ac.sampleRate * .7 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .35; d[i] = y * Math.exp(-i / ac.sampleRate * 8); } }
      const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .3; wet.connect(cv); cv.connect(out);
      noise = ac.createBuffer(1, 2048, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < 2048; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 160); }
    if (ac.state !== 'running') ac.resume(); } catch (e) { ac = null; } };
  const to = (x) => { const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = clamp(x / box.w, -1, 1) * .45; p.connect(out); p.connect(wet); return p; };
  const tone = (d, f0, f1, g, dec, t, glide) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + (glide || .03)); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .0025); a.gain.setTargetAtTime(0, t + .004, dec); o.connect(a); a.connect(d); o.start(t); o.stop(t + dec * 7 + .02); };
  const tick = (d, f, g, t) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.1; a.gain.value = g; s.connect(b); b.connect(a); a.connect(d); s.start(t); };
  const sweep = (a, b, len, g) => { const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); if (!sweep.b) { sweep.b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = sweep.b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } s.buffer = sweep.b; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + len * .6); v.gain.linearRampToValueAtTime(0, t + len); s.connect(f); f.connect(v); v.connect(out); s.start(t); s.stop(t + len + .02); };
  const ok = () => ac && on && ac.state === 'running';
  return { wake,
    pop(x, n, S) { if (!ok()) return; const t = Math.max(ac.currentTime, lastP + .018); if (t > ac.currentTime + .12) return; lastP = t; const f = hz(n), d = to(x), g = clamp(.17 * S, .06, .2); tone(d, f * .52, f, g, .038, t, .022); tone(d, f * 2, f * 2, g * .28, .02, t); tone(d, f * 3.93, f * 3.93, g * .1, .011, t); tick(d, 1900, g * .5, t); },
    tick(x, v) { if (!ok()) return; const t = ac.currentTime; if (t - lastT < .032) return; lastT = t; const f = rnd(820, 1240), d = to(x), g = clamp(v * .011, .008, .06); tone(d, f, f, g, .013, t); tone(d, f * 2.42, f * 2.42, g * .4, .007, t); tick(d, 2600, g * .7, t); },
    thud(x) { if (!ok()) return; const t = ac.currentTime, d = to(x); tone(d, 230, 118, .34, .05, t, .05); tone(d, 523, 523, .07, .035, t); tick(d, 900, .2, t); },
    bloom() { if (!ok()) return; const t = ac.currentTime + .05, d = to(0); [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => { tone(d, hz(n), hz(n), .1, .42, t + i * .065); tone(d, hz(n) * 4, hz(n) * 4, .018, .1, t + i * .065); }); tone(d, 131, 131, .2, .5, t); },
    whoosh() { if (ok()) sweep(300, 1500, .5, .1); },
    thump() { if (!ok()) return; const t = ac.currentTime, d = to(0); tone(d, 150, 62, .5, .085, t, .07); tone(d, 290, 210, .16, .03, t); tick(d, 620, .5, t); tick(d, 1500, .16, t + .012); for (let i = 0; i < 5; i++) tick(d, rnd(500, 900), .05, t + .16 + i * rnd(.05, .09)); },
    knock(x) { if (!ok()) return; const t = ac.currentTime, d = to(x); tone(d, 215, 150, .26, .035, t, .03); tick(d, 760, .3, t); },
    spark() { if (!ok()) return; const t = ac.currentTime + .05; for (let i = 0; i < 22; i++) { const u = t + i * .075 + rnd(0, .03), d = to(rnd(-4, 4)); tick(d, rnd(1500, 2600), .06, u); if (i % 3 === 0) tone(d, hz(5 + i / 3), hz(5 + i / 3), .05, .16, u); } },
    inhale() { if (ok()) sweep(1200, 260, .24, .1); },
    scatter() { if (!ok()) return; const t = ac.currentTime, d = to(0); tone(d, 170, 55, .5, .12, t, .12); sweep(500, 2400, .7, .16); for (let i = 0; i < 20; i++) { const n = 12 - i * .6 | 0; tone(to(rnd(-4, 4)), hz(n), hz(n) * .97, .085, .045, t + .02 + i * .034 + rnd(0, .015)); } },
    toggle() { on = !on; if (on) wake(); return on; } };
})();
function playHits() {
  if (hits.length) { let best = 0, bi = 0; for (let i = 0; i < hits.length; i += 3) { const v = hits[i], a = hits[i + 1], b = hits[i + 2]; a.wv += v * .09; b.wv -= v * .09; if (v > best) { best = v; bi = i; } } sound.tick(hits[bi + 1].x, best); hits.length = 0; }
}

/* ---------- layout ---------- */
let W, H, ppu, off, dpr = Math.min(devicePixelRatio || 1, 2.5), dist;
function frameFor(w, h, m) { const fw = Math.min(w - m.x * 2, (h - m.t - m.b) * 1.5), fh = h - m.t - m.b, as = fw / fh; return { hw: Math.sqrt(AREA * as) / 2, hh: Math.sqrt(AREA / as) / 2, ppu: fw / Math.sqrt(AREA * as), off: (m.t - m.b) / 2 }; }
function aim(w, h, f) { cam.aspect = w / h; dist = h / f.ppu / 2 / Math.tan(cam.fov * Math.PI / 360) + .9; cam.setViewOffset(w, h, 0, -f.off, w, h); ppu = f.ppu; off = f.off; }
function layout() {
  W = stage.clientWidth; H = stage.clientHeight; const f = frameFor(W, H, { x: Math.max(24, W * .062), t: 54, b: H < 480 ? 108 : 164 });
  box.w = f.hw; box.h = f.hh; aim(W, H, f); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  $('#intro').style.top = `calc(50% + ${off - box.h * ppu * .16 - 238}px)`;
  const s = key.shadow.camera, r = Math.max(box.w, box.h) + 2.6; s.left = -Math.min(r, box.w + 3); s.right = Math.min(r, box.w + 3); s.top = box.h + 3; s.bottom = -box.h - 3; s.near = 2; s.far = 32; s.updateProjectionMatrix();
}
const world = (e) => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left - W / 2) / ppu, -(e.clientY - r.top - H / 2 - off) / ppu]; };

/* ---------- pointer ---------- */
let hold = false, holdT = 0, look = [0, 0];
stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,.sheet,.saveWrap')) return; sound.wake(); if (sheetOpen) { closeSheet(); return; } if (scatter) return; const [x, y] = world(e); finger.x = finger.tx = x; finger.y = finger.ty = y; finger.r = 0; finger.moved = 0; finger.on = true; try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  if (onSign(x, y)) { const lx = (x - sign.x) / sign.w, ly = (y - sign.y) / sign.h; sign.grab = [x - sign.x, y - sign.y]; sign.wx += 2.2 - ly * 5; sign.wy += lx * 7; sign.wz += lx * 1.4; sound.knock(x); rings.push({ x, y, t: 0 }); lastTouch = clock; return; }
  hold = !full; holdT = 0; taps++; burst(x, y, Math.min(15, 7 + taps), 7.5); });
stage.addEventListener('pointermove', (e) => { const [x, y] = world(e); look = [clamp(x / box.w, -1, 1), clamp(y / box.h, -1, 1)]; if (finger.on) { finger.moved += Math.hypot(x - finger.tx, y - finger.ty); finger.tx = x; finger.ty = y; if (full) lastTouch = clock; } });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { finger.on = hold = false; sign.grab = null; });
stage.addEventListener('contextmenu', (e) => { if (!e.target.closest('.saveWrap,input')) e.preventDefault(); });
stage.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); if (e.target !== stage || (e.key !== ' ' && e.key !== 'Enter')) return; e.preventDefault(); sound.wake(); taps++; burst(rnd(-.6, .6) * box.w, rnd(-.6, .6) * box.h, 12, 7.5); });
$('#sound').onclick = (e) => e.currentTarget.setAttribute('aria-pressed', String(sound.toggle()));
$('#again').onclick = () => { sound.wake(); again(); };

/* ---------- share: put your own name on it, see it on the sign, send it ---------- */
let sheetOpen = false, mine = ''; const nameBox = $('#name'), msg = $('#msg'), sends = document.querySelectorAll('.send button');
const WHY = { empty: 'This is the name on the sign.', long: `Keep it under ${LIMIT + 1} characters.`, letters: 'Letters only please, no numbers or links.', unkind: 'Let\u2019s keep it kind. Try another name.' };
nameBox.maxLength = LIMIT + 8;
function judge() { const c = check(nameBox.value); mine = c.ok ? c.name : ''; msg.textContent = c.ok ? 'Looking good. Send it to someone.' : WHY[c.why]; msg.classList.toggle('no', !c.ok && c.why !== 'empty'); for (const b of sends) b.disabled = !c.ok; write(c.ok ? c.name : c.why === 'empty' ? FROM : ''); }
nameBox.oninput = () => { judge(); if (mine) sign.wx += .5; };
function openSheet() { sheetOpen = true; stage.classList.add('sharing'); $('#sheet').inert = false; const r = $('#sheet').offsetHeight; sign.up = Math.max(0, (r / 2 - 10) / ppu); judge(); track('share_open', 1); if (matchMedia('(pointer: fine)').matches) nameBox.focus({ preventScroll: true }); }
function closeSheet() { if (!sheetOpen) return; sheetOpen = false; stage.classList.remove('sharing'); $('#sheet').inert = true; nameBox.blur(); sign.up = 0; if (mine) FROM = mine; write(FROM); }
$('#share').onclick = () => { sound.wake(); openSheet(); }; $('#sheetX').onclick = closeSheet;
const words = () => `Merry Christmas from ${mine}. Tap the screen to fill it up, then put your name on it and share yours: ${linkFor(mine)}`;
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const i = document.createElement('textarea'); i.value = t; document.body.append(i); i.select(); const ok = document.execCommand('copy'); i.remove(); return ok; } }
$('#copy').onclick = async () => { if (!mine) return; msg.textContent = await copy(linkFor(mine)) ? 'Link copied. Paste it anywhere.' : linkFor(mine); track('s_copy'); };
$('#wa').onclick = () => { if (!mine) return; track('s_whatsapp'); const a = document.createElement('a'); a.href = 'https://wa.me/?text=' + encodeURIComponent(words()); a.target = '_blank'; a.rel = 'noopener'; a.click(); };
$('#more').onclick = async () => { if (!mine) return; try { if (!navigator.share) throw 0; await navigator.share({ title: 'Merry Christmas', text: `Merry Christmas from ${mine}. Tap the screen to fill it up, then put your name on it and share yours:`, url: linkFor(mine) }); track('s_more'); } catch (e) { if (e && e.name === 'AbortError') return; msg.textContent = await copy(words()) ? 'Message copied. Paste it anywhere.' : linkFor(mine); track('s_copy'); } };
if (FRAMED || !navigator.share) $('#more').textContent = 'Copy message';
$('#save').onclick = async () => { if (!mine) return; track('s_picture'); const url = poster(); if (!FRAMED && navigator.canShare) { try { const f = new File([await (await fetch(url)).blob()], 'Merry Christmas.jpg', { type: 'image/jpeg' }); if (navigator.canShare({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } }
  $('#saveImg').src = url; $('#saveHint').textContent = matchMedia('(pointer: coarse)').matches ? 'Press and hold the picture to save it.' : 'Right-click the picture to save it.'; $('#saveWrap').hidden = false; };
$('#saveClose').onclick = () => { $('#saveWrap').hidden = true; };
function poster() {
  const wide = W / H > .8, w = wide ? 1600 : 1080, h = wide ? 1200 : 1920, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const p = Math.min((w - 90) / (2 * box.w + .9), (h - 260) / (2 * box.h + .9)), up = sign.up, y = sign.y, hold = [sign.rx, sign.ry, sign.rz, sign.x]; sign.y = sign.rest; sign.rx = .02; sign.ry = -.05; sign.rz = -.015; sign.x = 0;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); aim(w, h, { ppu: p, off: -44 }); cam.updateProjectionMatrix(); draw(true); x.drawImage(renderer.domElement, 0, 0);
  sign.up = up; sign.y = y; [sign.rx, sign.ry, sign.rz, sign.x] = hold; layout(); draw();
  x.fillStyle = x.strokeStyle = '#23253a'; x.textAlign = 'center'; x.font = '58px Hand, cursive'; x.lineWidth = 1; const pl = 'put your name on yours'; x.fillText(pl, w / 2, h - 96); x.strokeText(pl, w / 2, h - 96); x.font = '500 26px system-ui, -apple-system, Arial, sans-serif'; x.fillText('motionplaylabs.com/christmas  ·  Designed and created by MotionPlay Labs', w / 2, h - 44); return c.toDataURL('image/jpeg', .92);
}

if (window.visualViewport) visualViewport.addEventListener('resize', () => { const v = visualViewport; $('#sheet').style.bottom = Math.max(0, innerHeight - v.height - v.offsetTop) + 'px'; });   // stay above the keyboard

/* ---------- frame ---------- */
const M4 = new THREE.Matrix4(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
function tick(dt) {
  clock += dt;
  if (finger.on) { finger.x += (finger.tx - finger.x) * .5; finger.y += (finger.ty - finger.y) * .5; finger.r = finger.moved > .25 ? Math.min(.95, finger.r + dt * 6) : finger.r; }
  if (hold && !full) { holdT += dt; if (holdT > .3) { holdT = .16; burst(finger.x, finger.y, 4, 6.5); } }
  flow(dt); swing(dt); lights.step(dt);
  findPairs(); const n = 2; for (let i = 0; i < n; i++) step(dt / n, clock); playHits();
}
function draw(still) {
  const sway = calm || still ? 0 : 1; mood(); poseSign(); lights.draw(); cam.position.set((Math.sin(clock * .33) * .9 + look[0] * .8) * sway, (Math.sin(clock * .27 + 1) * .6 + look[1] * .5) * sway, dist); cam.lookAt(0, 0, 0);
  for (const k in K) K[k].mesh.count = 0;
  for (let i = 0; i < bodies.length; i++) { const b = bodies[i], m = K[b.k], n = m.mesh.count++; const s = b.delay > 0 ? 0.0001 : b.s;
    M4.compose(P3.set(b.x, b.y, b.z), b.q, S3.set(s * (1 - b.wob * .5), s * (1 + b.wob), s * (1 - b.wob * .5))); m.mesh.setMatrixAt(n, M4); m.info.setXYZ(n, b.tint, i, 0);
    b.nb.sort((p, q) => p[0] - q[0]); let o = i * ROW * 4; for (let j = 0; j < NB; j++, o += 4) { const c = b.nb[j]; if (!c) { nbData[o + 3] = 0; break; } const e = c[1], p = c[2]; nbData[o] = e.x + e.o[p]; nbData[o + 1] = e.y + e.o[p + 1]; nbData[o + 2] = e.z + e.o[p + 2]; nbData[o + 3] = e.o[p + 3]; } }
  bodies.forEach(lights.near);
  for (const k in K) { K[k].mesh.instanceMatrix.needsUpdate = true; K[k].info.needsUpdate = true; } nbTex.needsUpdate = true;
  renderer.render(scene, cam);
}
let last = 0, slow = 0, run = true;
function loop(t) {
  if (!run) return; requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t;
  slow = slow * .95 + (raw > .024 && raw < .3 ? .05 : 0); if (slow > .6 && dpr > 1.25) { dpr = Math.max(1.25, dpr * .82); slow = 0; layout(); }   // keep it fluid on older phones
  tick(clamp(raw, .008, 1 / 40)); draw();
}

let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (sheetOpen) return; layout(); if (lights.on && !scatter) lights.list = []; }, 120); });
document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) { last = performance.now(); requestAnimationFrame(loop); } });
load().then(() => { write(FROM); layout(); track('open', 1); stage.classList.add('go'); intro(); if (/[?]test/.test(location.search)) { window.T = { tick, draw, burst, again, sign, lights, gold: () => gold, poster, box, bodies: () => bodies, st: () => ({ n: bodies.length, full, wave, done, scatter, dusk: lights.dusk, vol: volume, p: progress(), max: Math.max(...bodies.map((b) => Math.hypot(b.vx, b.vy, b.vz))) }) }; draw(); } else requestAnimationFrame(loop); })
  .catch((e) => { console.error(e); $('#fallback').hidden = false; $('#intro').hidden = true; });
