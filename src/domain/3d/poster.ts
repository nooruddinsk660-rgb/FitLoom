import { shirtOutline } from "./shirt";

/** The poster: a flat front view drawn from the very same vertices as the 3D shirt, so it works with no WebGL and cannot disagree with it. */
export function shirtPoster(pos: Float32Array) {
  const o = shirtOutline(pos);
  const pts = [...o.body, ...o.sleeves.flat()];
  const pad = 6, bottomRoom = 10; // room under the garment for the scale bar
  const minX = Math.min(...pts.map((p) => p[0])) - pad, maxX = Math.max(...pts.map((p) => p[0])) + pad;
  const top = -Math.max(...pts.map((p) => p[1])) - pad, bottom = -Math.min(...pts.map((p) => p[1])) + pad + bottomRoom; // SVG y points down
  const f = (n: number) => (Math.round(n * 100) / 100).toString();
  const poly = (ps: [number, number][]) => `M${ps.map(([x, y]) => `${f(x)} ${f(-y)}`).join(" L")} Z`;
  const [nl, nr] = [o.neck.left, o.neck.right];
  return {
    viewBox: `${f(minX)} ${f(top)} ${f(maxX - minX)} ${f(bottom - top)}`,
    width: maxX - minX, height: bottom - top,
    body: poly(o.body), sleeves: o.sleeves.map(poly),
    neck: `M${f(nl[0])} ${f(-nl[1])} Q0 ${f(-nl[1] + 6)} ${f(nr[0])} ${f(-nr[1])}`,
    centre: `M0 ${f(-nl[1] + 3)} L0 ${f(-Math.min(...o.body.map((p) => p[1])))}`,
    scaleBar: { x: minX + pad, y: bottom - 4, length: 10 }, // 10 cm
  };
}
