/**
 * The shirt, generated from four numbers in the size chart: chest, shoulder, length and sleeve.
 * Pure TypeScript, no WebGL. A pattern block, not a simulation: a lofted torso and two tapered sleeves.
 *
 * Honest geometry: the four chart numbers are drawn exactly and can be read back from the mesh (`measureShirt`).
 * Everything else (neck size, shoulder slope, body depth, sleeve taper, the angle of the arms) is a fixed form proportion in `FORM`.
 * The chart does not give those numbers, so the viewer says they are illustrative and never reports them as measurements.
 *
 * Units are centimetres. Y is up, the shoulder line is at y = 0, Z points to the front.
 * The topology is identical for every size, so two sizes can be blended vertex by vertex.
 */
export interface ShirtMeasurements { chestCm: number; shoulderCm: number; lengthCm: number; sleeveCm: number }
/** Which categories get a 3D viewer. Shirts only for now; each new garment needs its own geometry and tests. */
export const SHIRT_VIEWER_CATEGORIES: readonly string[] = ["shirts"];
export type SpotName = "chest" | "shoulder" | "length" | "sleeve";
export const SPOTS: readonly SpotName[] = ["chest", "shoulder", "length", "sleeve"];

export const RING_POINTS = 48;   // around the body, divisible by 4 so the sides, front and back are vertices
export const SLEEVE_POINTS = 24; // around a sleeve, divisible by 4
export const SLEEVE_RINGS = 16;  // along a sleeve

/** Form proportions the size chart does not provide. Drawn, labelled illustrative, never claimed as measurements. */
export const FORM = {
  neckHalfWidth: 8.5, neckHalfDepth: 7.5, shoulderDrop: 4.5, shoulderHalfDepth: 6.5,
  chestDepthRatio: 0.38, armpitFraction: 0.34, sleeveAngleDeg: 22, capLength: 12, upperArmRadius: 9.8, cuffRadius: 4.8, tipRadius: 1.5,
} as const;

/** What the chart must hold, and sensible limits, before a shirt is drawn. Anything else gets no 3D. */
export const SHIRT_LIMITS = { chestCm: [60, 200], shoulderCm: [25, 80], lengthCm: [30, 120], sleeveCm: [10, 100] } as const;
export function drawableShirt(row: Partial<Record<keyof ShirtMeasurements, number | null | undefined>>): ShirtMeasurements | null {
  const out = {} as ShirtMeasurements;
  for (const k of Object.keys(SHIRT_LIMITS) as (keyof ShirtMeasurements)[]) {
    const v = row[k]; const [lo, hi] = SHIRT_LIMITS[k];
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) return null;
    out[k] = v;
  }
  return out;
}

// ---- vertex layout --------------------------------------------------------------------------------------------------
const N = RING_POINTS, NS = SLEEVE_POINTS, M = SLEEVE_RINGS;
const SEGMENTS = [3, 8, 8] as const; // rings between neck | shoulder | chest | hem
const RING_COUNT = 4 + SEGMENTS.reduce((a, b) => a + b, 0);
const RING_SHOULDER = SEGMENTS[0] + 1, RING_CHEST = RING_SHOULDER + SEGMENTS[1] + 1, RING_HEM = RING_COUNT - 1;
const TORSO_VERTS = RING_COUNT * N, SLEEVE_VERTS = M * NS;
const ring = (r: number, k: number) => r * N + (k % N);
const sleeveV = (side: 0 | 1, j: number, k: number) => TORSO_VERTS + side * SLEEVE_VERTS + j * NS + (k % NS);
const EXTRA = TORSO_VERTS + 2 * SLEEVE_VERTS; // sleeve axis end points: tipR, cuffR, tipL, cuffL
const VERTEX_COUNT = EXTRA + 4;
const FRONT = N / 4, LEFT = N / 2; // ring point at +z, and at -x. Point 0 is +x.

export interface SpotDef { anchor: number; line: number[]; loop: boolean }
export interface ShirtTopology { index: Uint16Array; seamIndex: Uint16Array; spots: Record<SpotName, SpotDef>; vertexCount: number;
  ids: { shoulderR: number; shoulderL: number; neckFront: number; hemFront: number; tipR: number; cuffR: number; tipL: number; cuffL: number; chestRing: number[] } }

function buildTopology(): ShirtTopology {
  const tri: number[] = [], seam: number[] = [];
  const tube = (rings: number, pts: number, v: (j: number, k: number) => number) => {
    for (let j = 0; j < rings - 1; j++) for (let k = 0; k < pts; k++) {
      const a = v(j, k), b = v(j, k + 1), c = v(j + 1, k), d = v(j + 1, k + 1);
      tri.push(a, c, b, b, c, d);
    }
  };
  tube(RING_COUNT, N, (r, k) => ring(r, k));
  tube(M, NS, (j, k) => sleeveV(0, j, k));
  tube(M, NS, (j, k) => sleeveV(1, j, k));

  const loop = (v: (k: number) => number, pts: number) => { for (let k = 0; k < pts; k++) seam.push(v(k), v(k + 1)); };
  const path = (vs: number[]) => { for (let i = 0; i < vs.length - 1; i++) seam.push(vs[i], vs[i + 1]); };
  loop((k) => ring(0, k), N);                       // neck opening
  loop((k) => ring(RING_HEM, k), N);                // hem
  loop((k) => ring(RING_SHOULDER, k), N);           // yoke line
  const down = (k: number) => Array.from({ length: RING_COUNT - RING_SHOULDER }, (_, i) => ring(RING_SHOULDER + i, k));
  path(down(0)); path(down(LEFT));                  // side seams
  path(Array.from({ length: RING_COUNT }, (_, r) => ring(r, FRONT))); // centre front
  const capRing = Math.min(M - 1, Math.max(1, Math.round((FORM.capLength / 60) * (M - 1)))); // armhole, near the end of the cap
  for (const side of [0, 1] as const) {
    path(Array.from({ length: M }, (_, j) => sleeveV(side, j, NS / 2))); // underarm seam
    loop((k) => sleeveV(side, M - 1, k), NS);        // cuff
    loop((k) => sleeveV(side, capRing, k), NS);      // armhole
  }
  const chestRing = Array.from({ length: N }, (_, k) => ring(RING_CHEST, k));
  const mid = Math.floor((RING_COUNT - 1) / 2);
  return {
    index: Uint16Array.from(tri), seamIndex: Uint16Array.from(seam), vertexCount: VERTEX_COUNT,
    spots: {
      chest: { anchor: ring(RING_CHEST, 0), line: chestRing, loop: true },
      shoulder: { anchor: ring(RING_SHOULDER, 0), line: [ring(RING_SHOULDER, 0), ring(RING_SHOULDER, LEFT)], loop: false },
      length: { anchor: ring(mid, FRONT), line: Array.from({ length: RING_COUNT }, (_, r) => ring(r, FRONT)), loop: false },
      sleeve: { anchor: EXTRA + 1, line: [EXTRA, EXTRA + 1], loop: false },
    },
    ids: { shoulderR: ring(RING_SHOULDER, 0), shoulderL: ring(RING_SHOULDER, LEFT), neckFront: ring(0, FRONT), hemFront: ring(RING_HEM, FRONT),
      tipR: EXTRA, cuffR: EXTRA + 1, tipL: EXTRA + 2, cuffL: EXTRA + 3, chestRing },
  };
}
export const SHIRT_TOPOLOGY: ShirtTopology = buildTopology();

// ---- geometry ---------------------------------------------------------------------------------------------------------
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
const sgnPow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
/** A point on a superellipse: n = 2 is an ellipse, larger is boxier. Angle 0 is +x, a quarter turn is +z. */
function superPoint(a: number, b: number, n: number, k: number, pts: number): [number, number] {
  const t = (2 * Math.PI * k) / pts;
  return [a * sgnPow(clean(Math.cos(t)), 2 / n), b * sgnPow(clean(Math.sin(t)), 2 / n)];
}
const polygonPerimeter = (xz: [number, number][]) => xz.reduce((s, p, i) => { const q = xz[(i + 1) % xz.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);

const CHEST_EXPONENT = 2.6;
/** Half-width that makes the drawn chest ring exactly `chestCm` around, by the same polygon the viewer draws. */
function chestHalfWidth(chestCm: number) {
  const unit = Array.from({ length: N }, (_, k) => superPoint(1, FORM.chestDepthRatio, CHEST_EXPONENT, k, N));
  return chestCm / polygonPerimeter(unit);
}

interface Keyframe { y: number; a: number; b: number; n: number }
function keyframes(m: ShirtMeasurements): Keyframe[] {
  const a = chestHalfWidth(m.chestCm), b = a * FORM.chestDepthRatio;
  return [
    { y: 0, a: FORM.neckHalfWidth, b: FORM.neckHalfDepth, n: 2.2 },
    { y: -FORM.shoulderDrop, a: m.shoulderCm / 2, b: FORM.shoulderHalfDepth, n: 3.2 },
    { y: -m.lengthCm * FORM.armpitFraction, a, b, n: CHEST_EXPONENT },
    { y: -m.lengthCm, a, b, n: CHEST_EXPONENT },
  ];
}

export function shirtPositions(m: ShirtMeasurements): Float32Array {
  const out = new Float32Array(VERTEX_COUNT * 3);
  const put = (i: number, x: number, y: number, z: number) => { out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; };

  const kf = keyframes(m);
  let r = 0;
  for (let seg = 0; seg < 3; seg++) {
    const steps = SEGMENTS[seg] + 1;
    for (let s = 0; s < steps; s++, r++) {
      const t = seg === 2 ? 0 : smooth(s / steps); // below the chest line the body hangs straight
      const A = kf[seg], B = kf[seg + 1];
      const y = lerp(A.y, B.y, s / steps), a = lerp(A.a, B.a, t), b = lerp(A.b, B.b, t), n = lerp(A.n, B.n, t);
      for (let k = 0; k < N; k++) { const [x, z] = superPoint(a, b, n, k, N); put(ring(r, k), x, y, z); }
    }
  }
  const last = kf[3];
  for (let k = 0; k < N; k++) { const [x, z] = superPoint(last.a, last.b, last.n, k, N); put(ring(RING_HEM, k), x, last.y, z); }

  const theta = (FORM.sleeveAngleDeg * Math.PI) / 180;
  for (const side of [0, 1] as const) {
    const sg = side === 0 ? 1 : -1;
    const p0 = [sg * (m.shoulderCm / 2), -FORM.shoulderDrop, 0];
    const u = [sg * Math.sin(theta), -Math.cos(theta), 0], e1 = [sg * Math.cos(theta), Math.sin(theta), 0];
    const cap = Math.min(FORM.capLength, m.sleeveCm);
    for (let j = 0; j < M; j++) {
      const s = (m.sleeveCm * j) / (M - 1);
      const rad = s < cap ? lerp(FORM.tipRadius, FORM.upperArmRadius, smooth(s / cap))
        : lerp(FORM.upperArmRadius, FORM.cuffRadius, m.sleeveCm > cap ? (s - cap) / (m.sleeveCm - cap) : 1);
      for (let k = 0; k < NS; k++) {
        const ph = (2 * Math.PI * k) / NS, cx = clean(Math.cos(ph)) * rad, cz = clean(Math.sin(ph)) * rad * 0.92;
        put(sleeveV(side, j, k), p0[0] + u[0] * s + e1[0] * cx, p0[1] + u[1] * s + e1[1] * cx, p0[2] + cz);
      }
    }
    put(EXTRA + side * 2, p0[0], p0[1], p0[2]);
    put(EXTRA + side * 2 + 1, p0[0] + u[0] * m.sleeveCm, p0[1] + u[1] * m.sleeveCm, 0);
  }
  return out;
}

/** Reads the four chart numbers back out of the drawn mesh. The tests use this to prove the picture matches the chart. */
export function measureShirt(pos: Float32Array): ShirtMeasurements {
  const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const ids = SHIRT_TOPOLOGY.ids;
  const chest = ids.chestRing.reduce((s, v, i) => s + dist(P(v), P(ids.chestRing[(i + 1) % ids.chestRing.length])), 0);
  return {
    chestCm: chest,
    shoulderCm: dist(P(ids.shoulderR), P(ids.shoulderL)),
    lengthCm: P(ids.neckFront)[1] - P(ids.hemFront)[1],
    sleeveCm: dist(P(ids.tipR), P(ids.cuffR)),
  };
}
export const sleeveLeftCm = (pos: Float32Array) => { const i = SHIRT_TOPOLOGY.ids; return Math.hypot(pos[i.tipL * 3] - pos[i.cuffL * 3], pos[i.tipL * 3 + 1] - pos[i.cuffL * 3 + 1], pos[i.tipL * 3 + 2] - pos[i.cuffL * 3 + 2]); };

/** Blend two sizes. Same topology, so this is a plain per-number blend. `out` may be `a` or `b`. */
export function lerpPositions(out: Float32Array, a: Float32Array, b: Float32Array, t: number) {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}

export interface Bounds { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number; radius: number }
export function boundsOf(pos: Float32Array): Bounds {
  const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity, radius: 0 };
  for (let i = 0; i < pos.length; i += 3) {
    b.minX = Math.min(b.minX, pos[i]); b.maxX = Math.max(b.maxX, pos[i]);
    b.minY = Math.min(b.minY, pos[i + 1]); b.maxY = Math.max(b.maxY, pos[i + 1]);
    b.minZ = Math.min(b.minZ, pos[i + 2]); b.maxZ = Math.max(b.maxZ, pos[i + 2]);
  }
  b.radius = Math.hypot(b.maxX - b.minX, b.maxY - b.minY) / 2;
  return b;
}

/** Front-view outline for the poster, taken from the same vertices the 3D shirt uses. */
export function shirtOutline(pos: Float32Array) {
  const at = (i: number): [number, number] => [pos[i * 3], pos[i * 3 + 1]];
  const right = Array.from({ length: RING_COUNT }, (_, r) => at(ring(r, 0)));
  const left = Array.from({ length: RING_COUNT }, (_, r) => at(ring(r, LEFT)));
  const sleeves = ([0, 1] as const).map((side) => {
    const outer = Array.from({ length: M }, (_, j) => at(sleeveV(side, j, 0)));
    const inner = Array.from({ length: M }, (_, j) => at(sleeveV(side, j, NS / 2)));
    return [...outer, ...inner.reverse()];
  });
  return { body: [...right, ...left.reverse()], sleeves, neck: { left: at(ring(0, LEFT)), right: at(ring(0, 0)) } };
}
