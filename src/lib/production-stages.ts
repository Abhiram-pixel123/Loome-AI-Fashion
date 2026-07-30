export const PRODUCTION_STAGES = [
  { key: "accepted", label: "Order Accepted" },
  { key: "measurements_confirmed", label: "Measurements Confirmed" },
  { key: "fabric_purchased", label: "Fabric Purchased" },
  { key: "pattern_design", label: "Pattern Design" },
  { key: "cutting", label: "Cutting" },
  { key: "stitching", label: "Stitching" },
  { key: "embroidery", label: "Embroidery / Printing" },
  { key: "quality_check", label: "Quality Check" },
  { key: "packaging", label: "Packaging" },
  { key: "pickup_scheduled", label: "Pickup Scheduled" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
] as const;

export type ProductionStage = (typeof PRODUCTION_STAGES)[number]["key"];

export const PRODUCTION_STAGE_KEYS = PRODUCTION_STAGES.map((s) => s.key) as ProductionStage[];

export function stageIndex(stage: string) {
  return PRODUCTION_STAGE_KEYS.indexOf(stage as ProductionStage);
}

export function stageLabel(stage: string) {
  return PRODUCTION_STAGES.find((s) => s.key === stage)?.label ?? stage.replace(/_/g, " ");
}

/** Rough delivery projection: remaining stages weighted by typical craft time. */
const STAGE_DAYS: Record<ProductionStage, number> = {
  accepted: 0.5,
  measurements_confirmed: 1,
  fabric_purchased: 2,
  pattern_design: 2,
  cutting: 1,
  stitching: 4,
  embroidery: 2,
  quality_check: 1,
  packaging: 0.5,
  pickup_scheduled: 0.5,
  out_for_delivery: 1.5,
  delivered: 0,
};

export function predictDeliveryDays(currentStage: string, sellerLoad = 1) {
  const idx = Math.max(0, stageIndex(currentStage));
  const remaining = PRODUCTION_STAGE_KEYS.slice(idx + 1).reduce((a, k) => a + STAGE_DAYS[k], 0);
  return Math.max(0, Math.round(remaining * sellerLoad));
}
