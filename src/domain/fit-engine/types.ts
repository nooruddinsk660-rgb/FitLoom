export type FitPref = "slim" | "regular" | "relaxed";
export interface BodyMeasurements { chestCm?: number; shoulderCm?: number }
export interface SizeRow { size: string; order: number; inStock: boolean; chestCm?: number; shoulderCm?: number }
export interface ProductFit { cut: FitPref; stretch: number; brand: string; sizes: SizeRow[] }
export type Outcome = "kept" | "too_tight" | "too_loose";
export interface PastPurchase { brand: string; sizeOrder: number; outcome: Outcome }
export interface FitInput { body: BodyMeasurements; preferredFit?: FitPref; history: PastPurchase[]; product: ProductFit }
export interface FitResult {
  status: "ok" | "insufficient_data";
  recommendedSize?: string; alternativeSize?: string; score?: number;
  confidence: "high" | "medium" | "low" | "none";
  factors: string[]; missing: string[]; explanation: string;
}
