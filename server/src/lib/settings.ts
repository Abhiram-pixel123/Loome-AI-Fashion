import { prisma } from './prisma.js';

export const DEFAULT_SETTINGS = {
  commissionRatePercent: 10,
  shippingFeePaise: 0,
  shippingDays: 4,
  returnWindowDays: 7, // ready-made items
  customAlterationWindowDays: 10, // custom items: alteration/reproduction only
  capacityWarnThreshold: 0.8,
} as const;

export type Settings = { -readonly [K in keyof typeof DEFAULT_SETTINGS]: number };

export async function getSettings(): Promise<Settings> {
  const rows = await prisma.platformSetting.findMany();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in out && typeof r.value === 'number') (out as Record<string, number>)[r.key] = r.value;
  }
  return out;
}
