/** Decides how much 3D a device gets. Pure: the browser reads the signals, this decides. Everything works without WebGL. */
export type Tier = "none" | "low" | "mid" | "high";
export interface DeviceSignals { webgl: boolean; saveData: boolean; deviceMemoryGb?: number; cores?: number; reducedMotion: boolean; coarsePointer: boolean }
export interface ViewerPlan { tier: Tier; autoLoad: boolean; animate: boolean; maxPixelRatio: number; antialias: boolean }

export function planViewer(s: DeviceSignals): ViewerPlan {
  const animate = !s.reducedMotion;
  if (!s.webgl) return { tier: "none", autoLoad: false, animate, maxPixelRatio: 1, antialias: false };
  const weak = s.saveData || (s.deviceMemoryGb !== undefined && s.deviceMemoryGb <= 2) || (s.cores !== undefined && s.cores <= 2);
  if (weak) return { tier: "low", autoLoad: false, animate, maxPixelRatio: 1, antialias: false };
  const strong = (s.deviceMemoryGb ?? 0) >= 8 && (s.cores ?? 0) >= 8 && !s.coarsePointer;
  if (strong) return { tier: "high", autoLoad: true, animate, maxPixelRatio: 2, antialias: true };
  return { tier: "mid", autoLoad: false, animate, maxPixelRatio: 1.5, antialias: true };
}
