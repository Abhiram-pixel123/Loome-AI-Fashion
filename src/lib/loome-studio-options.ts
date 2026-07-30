export const GARMENT_TYPES = [
  { key: "kurta", label: "Kurta", base: 90 },
  { key: "shirt", label: "Shirt", base: 70 },
  { key: "suit", label: "Two-piece suit", base: 420 },
  { key: "blazer", label: "Blazer", base: 260 },
  { key: "dress", label: "Dress", base: 180 },
  { key: "gown", label: "Evening gown", base: 520 },
  { key: "lehenga", label: "Lehenga", base: 640 },
  { key: "saree_blouse", label: "Saree blouse", base: 110 },
  { key: "trousers", label: "Trousers", base: 95 },
] as const;

export const FABRICS = [
  { key: "cotton", label: "Organic cotton", mult: 1, sustain: 9 },
  { key: "linen", label: "Linen", mult: 1.15, sustain: 9 },
  { key: "silk", label: "Mulberry silk", mult: 1.8, sustain: 6 },
  { key: "wool", label: "Merino wool", mult: 1.6, sustain: 7 },
  { key: "tweed", label: "Tweed", mult: 1.5, sustain: 7 },
  { key: "velvet", label: "Velvet", mult: 1.45, sustain: 5 },
  { key: "chiffon", label: "Chiffon", mult: 1.2, sustain: 4 },
  { key: "denim", label: "Selvedge denim", mult: 1.3, sustain: 6 },
] as const;

export const COLORS = [
  { key: "ink", label: "Ink", hex: "#1c1917" },
  { key: "cream", label: "Cream", hex: "#f5f0e6" },
  { key: "terracotta", label: "Terracotta", hex: "#b45f3f" },
  { key: "olive", label: "Olive", hex: "#5f6b45" },
  { key: "wine", label: "Wine", hex: "#5c1f2b" },
  { key: "sand", label: "Sand", hex: "#cbb89d" },
  { key: "midnight", label: "Midnight", hex: "#1f2a44" },
  { key: "ivory", label: "Ivory", hex: "#fbf8f1" },
] as const;

export const SLEEVES = ["Sleeveless", "Cap", "Short", "Three-quarter", "Full", "Bishop", "Bell"] as const;
export const NECKLINES = ["Round", "V-neck", "Mandarin", "Boat", "Sweetheart", "Collared", "Halter"] as const;
export const FITS = ["Slim", "Tailored", "Regular", "Relaxed", "Oversized"] as const;
export const EMBELLISHMENTS = [
  { key: "none", label: "None", add: 0, sustain: 0 },
  { key: "thread", label: "Thread embroidery", add: 60, sustain: -1 },
  { key: "zardozi", label: "Zardozi work", add: 180, sustain: -2 },
  { key: "beadwork", label: "Beadwork", add: 130, sustain: -2 },
  { key: "block_print", label: "Hand block print", add: 45, sustain: 0 },
  { key: "digital_print", label: "Digital print", add: 30, sustain: -1 },
] as const;

export type DesignConfig = {
  garment: string;
  fabric: string;
  colors: string[];
  sleeve: string;
  neckline: string;
  fit: string;
  embellishment: string;
  inspiration_urls: string[];
  measurements: Record<string, string>;
  notes: string;
  budget: string;
  occasion: string;
};

export const EMPTY_DESIGN: DesignConfig = {
  garment: "",
  fabric: "",
  colors: [],
  sleeve: "",
  neckline: "",
  fit: "",
  embellishment: "none",
  inspiration_urls: [],
  measurements: {},
  notes: "",
  budget: "",
  occasion: "",
};

export const MEASUREMENT_FIELDS = [
  "Chest", "Waist", "Hip", "Shoulder", "Sleeve length", "Garment length", "Neck", "Inseam",
] as const;

export function estimateDesign(cfg: DesignConfig) {
  const g = GARMENT_TYPES.find((x) => x.key === cfg.garment);
  const f = FABRICS.find((x) => x.key === cfg.fabric);
  const e = EMBELLISHMENTS.find((x) => x.key === cfg.embellishment);
  if (!g) return { price: 0, days: 0, sustainability: 0 };

  const price = Math.round(g.base * (f?.mult ?? 1) + (e?.add ?? 0));
  const days = Math.round(7 + g.base / 90 + (e?.add ?? 0) / 45);
  const sustainability = Math.max(1, Math.min(10, (f?.sustain ?? 6) + (e?.sustain ?? 0)));
  return { price, days, sustainability };
}

export const STUDIO_STEPS = [
  "Garment",
  "Fabric",
  "Colour",
  "Sleeve",
  "Neckline",
  "Fit",
  "Embellishment",
  "Inspiration",
  "Measurements",
  "Review",
] as const;
