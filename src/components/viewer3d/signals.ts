import type { DeviceSignals } from "@/domain/3d/tier";

/** Reads what the browser will tell us. Every read is guarded: a missing API is a missing signal, never an error. */
export function detectSignals(): DeviceSignals {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const mq = (q: string) => { try { return window.matchMedia(q).matches; } catch { return false; } };
  const webgl = typeof WebGLRenderingContext !== "undefined"; // a cheap hint only: a real context is created when 3D is asked for, never during page load
  return {
    webgl, saveData: !!nav.connection?.saveData, deviceMemoryGb: nav.deviceMemory, cores: nav.hardwareConcurrency,
    reducedMotion: mq("(prefers-reduced-motion: reduce)"), coarsePointer: mq("(pointer: coarse)"),
  };
}

/** Really tries to get a WebGL context. Slow on some devices, so it runs only when the shopper asks for 3D. */
export function probeWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // do not hold a context just to ask
    return !!gl;
  } catch { return false; }
}
