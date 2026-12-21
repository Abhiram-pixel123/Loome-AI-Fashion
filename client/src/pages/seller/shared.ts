import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Designer, LoadLevel, SellerStatus } from '../../types';

export interface Load { activeOrders: number; pendingAcceptance: number; maxActiveOrders: number; dailyCapacity: number; avgProductionDays: number; availableSlots: number; utilization: number; level: LoadLevel; acceptingOrders: boolean; queueDelayDays: number }
export interface SellerMe {
  seller: Designer & { status: SellerStatus; contactEmail: string | null; contactPhone: string | null; capacity: { maxActiveOrders: number; dailyCapacity: number; avgProductionDays: number; autoPause: boolean; manuallyPaused: boolean } | null; portfolio: { id: string; title: string; imageUrl: string }[] };
  verification: { id: string; status: string; kycDocType: string; kycDocLast4: string; bankAccountLast4: string | null; bankIfsc: string | null; reviewNotes: string | null; submittedAt: string; reviewedAt: string | null } | null;
  load: Load;
}
export const useSellerMe = () => useQuery({ queryKey: ['seller', 'me'], queryFn: () => api.get<SellerMe>('/seller/me') });
