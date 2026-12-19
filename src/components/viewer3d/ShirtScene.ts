/**
 * The only file that imports three. It is loaded on demand, so pages without a 3D viewer carry none of it.
 * Imperative on purpose: named imports keep the bundle small, and the lifecycle (resize, context loss, disposal) stays explicit.
 * Draws on demand, never in a constant loop: an idle viewer costs nothing.
 */
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, HemisphereLight, Line, LineBasicMaterial, LineLoop, LineSegments, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { SHIRT_TOPOLOGY, SPOTS, type SpotName } from "@/domain/3d/shirt";

export const GROUND = "#FAF7F2", INK = "#14110F", CLARET = "#6E1428";
export interface View { yaw: number; pitch: number; zoom: number }
export type ScreenSpots = Record<SpotName, { x: number; y: number }>;
export interface SceneOptions {
  positions: Float32Array; fill: string; centreY: number; halfWidth: number; halfHeight: number;
  antialias: boolean; maxPixelRatio: number; animate: boolean;
  onFrame: (spots: ScreenSpots) => void; onLost: () => void;
}
const FOV = 28, MORPH_MS = 320, VIEW_MS = 240;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function createShirtScene(canvas: HTMLCanvasElement, o: SceneOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: o.antialias, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.maxPixelRatio));
  renderer.setClearColor(new Color(GROUND));

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 2000);
  scene.add(new HemisphereLight(0xffffff, 0xcfc6b4, 1.15));
  const key = new DirectionalLight(0xffffff, 1.0); key.position.set(0.4, 0.8, 1); scene.add(key);
  const back = new DirectionalLight(0xffffff, 0.55); back.position.set(-0.4, 0.3, -1); scene.add(back);

  const pos = new BufferAttribute(Float32Array.from(o.positions), 3);
  const bodyGeo = new BufferGeometry(); bodyGeo.setAttribute("position", pos); bodyGeo.setIndex(new BufferAttribute(SHIRT_TOPOLOGY.index, 1));
  const material = new MeshLambertMaterial({ color: new Color(o.fill), flatShading: true, side: DoubleSide });
  const body = new Mesh(bodyGeo, material); body.frustumCulled = false; scene.add(body);

  const seamGeo = new BufferGeometry(); seamGeo.setAttribute("position", pos); seamGeo.setIndex(new BufferAttribute(SHIRT_TOPOLOGY.seamIndex, 1));
  const seamMat = new LineBasicMaterial({ color: new Color(INK), transparent: true, opacity: 0.4 });
  const seams = new LineSegments(seamGeo, seamMat); seams.frustumCulled = false; scene.add(seams);

  // The highlight for the measurement being explained. Its points are read from the shirt, so it follows a size change.
  const maxLine = Math.max(...SPOTS.map((k) => SHIRT_TOPOLOGY.spots[k].line.length));
  const overlayAttr = new BufferAttribute(new Float32Array(maxLine * 3), 3);
  const overlayGeo = new BufferGeometry(); overlayGeo.setAttribute("position", overlayAttr);
  const overlayMat = new LineBasicMaterial({ color: new Color(CLARET), depthTest: false, transparent: true });
  const openLine = new Line(overlayGeo, overlayMat), closedLine = new LineLoop(overlayGeo, overlayMat);
  for (const l of [openLine, closedLine]) { l.frustumCulled = false; l.renderOrder = 10; l.visible = false; scene.add(l); }
  let spot: SpotName | null = null;

  const target = new Vector3(0, o.centreY, 0);
  const halfFov = Math.tan((FOV * Math.PI) / 360);
  let baseDistance = 300;
  let view: View = { yaw: 0, pitch: 6, zoom: 1 };
  let width = 1, height = 1;

  const place = () => {
    const d = baseDistance / view.zoom, yaw = (view.yaw * Math.PI) / 180, pitch = (view.pitch * Math.PI) / 180;
    camera.position.set(target.x + d * Math.sin(yaw) * Math.cos(pitch), target.y + d * Math.sin(pitch), target.z + d * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(target);
  };
  const refreshOverlay = () => {
    openLine.visible = closedLine.visible = false;
    if (!spot) return;
    const def = SHIRT_TOPOLOGY.spots[spot], a = pos.array as Float32Array, out = overlayAttr.array as Float32Array;
    def.line.forEach((v, i) => { out[i * 3] = a[v * 3]; out[i * 3 + 1] = a[v * 3 + 1]; out[i * 3 + 2] = a[v * 3 + 2]; });
    overlayGeo.setDrawRange(0, def.line.length);
    overlayAttr.needsUpdate = true;
    (def.loop ? closedLine : openLine).visible = true;
  };
  const project = (): ScreenSpots => {
    const a = pos.array as Float32Array, v = new Vector3(), out = {} as ScreenSpots;
    for (const s of SPOTS) {
      const i = SHIRT_TOPOLOGY.spots[s].anchor; v.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]).project(camera);
      out[s] = { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height };
    }
    return out;
  };

  let raf = 0, morph: { from: Float32Array; to: Float32Array; t0: number } | null = null, move: { from: View; to: View; t0: number } | null = null, dirty = true, dead = false;
  const frame = (now: number) => {
    raf = 0; if (dead) return;
    if (morph) {
      const t = Math.min(1, (now - morph.t0) / MORPH_MS), e = easeOut(t), arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i++) arr[i] = morph.from[i] + (morph.to[i] - morph.from[i]) * e;
      pos.needsUpdate = true; refreshOverlay(); if (t >= 1) morph = null;
    }
    if (move) {
      const t = Math.min(1, (now - move.t0) / VIEW_MS), e = easeOut(t);
      view = { yaw: move.from.yaw + (move.to.yaw - move.from.yaw) * e, pitch: move.from.pitch + (move.to.pitch - move.from.pitch) * e, zoom: move.from.zoom + (move.to.zoom - move.from.zoom) * e };
      if (t >= 1) move = null;
    }
    place(); renderer.render(scene, camera); dirty = false; o.onFrame(project());
    if (morph || move) raf = requestAnimationFrame(frame);
  };
  const request = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };

  const resize = () => {
    const r = canvas.getBoundingClientRect(); width = Math.max(1, Math.round(r.width)); height = Math.max(1, Math.round(r.height));
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    baseDistance = Math.max(o.halfHeight / halfFov, o.halfWidth / (halfFov * camera.aspect)) * 1.1; // fit the biggest size, whatever the shape of the stage
    dirty = true; request();
  };
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null; ro?.observe(canvas);
  const lost = (e: Event) => { e.preventDefault(); dead = true; if (raf) cancelAnimationFrame(raf); o.onLost(); };
  canvas.addEventListener("webglcontextlost", lost);
  resize();

  return {
    setShirt(next: Float32Array, animate: boolean) {
      if (!animate) { (pos.array as Float32Array).set(next); pos.needsUpdate = true; morph = null; refreshOverlay(); dirty = true; request(); return; }
      morph = { from: Float32Array.from(pos.array as Float32Array), to: next, t0: performance.now() }; request();
    },
    setFill(hex: string) { material.color.set(hex); dirty = true; request(); },
    setView(next: View, animate: boolean) {
      if (!animate) { view = next; move = null; dirty = true; request(); return; }
      move = { from: { ...view }, to: next, t0: performance.now() }; request();
    },
    setSpot(next: SpotName | null) { spot = next; refreshOverlay(); dirty = true; request(); },
    /** True when WebGL started but drew nothing: a few sample pixels are all the background. Some drivers do this. */
    looksBlank(): boolean {
      try {
        const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), seen = new Set<string>();
        for (const fx of [0.05, 0.3, 0.5, 0.7]) for (const fy of [0.2, 0.4, 0.55, 0.75]) {
          gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); seen.add(px.join(","));
        }
        return seen.size <= 1;
      } catch { return false; }
    },
    renderNow() { place(); renderer.render(scene, camera); o.onFrame(project()); },
    dispose() {
      dead = true; if (raf) cancelAnimationFrame(raf); ro?.disconnect(); canvas.removeEventListener("webglcontextlost", lost);
      bodyGeo.dispose(); seamGeo.dispose(); overlayGeo.dispose(); material.dispose(); seamMat.dispose(); overlayMat.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
    get dirty() { return dirty; },
  };
}
export type ShirtScene = ReturnType<typeof createShirtScene>;
