/** All money is integer paise. */
export const rupeesToPaise = (r: number) => Math.round(r * 100);

/** Commission split, e.g. ₹5,000 at 10% => platform ₹500, seller ₹4,500 (example only; rate is admin-configurable). */
export function splitCommission(totalPaise: number, ratePercent: number) {
  const commission = Math.round((totalPaise * ratePercent) / 100);
  return { commission, sellerEarning: totalPaise - commission };
}
