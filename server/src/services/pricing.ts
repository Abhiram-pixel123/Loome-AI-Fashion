import type { CustomizationOption, Product, QuoteRequest } from '@prisma/client';
import { badRequest } from '../lib/errors.js';

/**
 * Server-side price computation. The client never sends prices; it sends
 * product + selected option ids, and the server derives the amount.
 */
export function priceLine(
  product: Pick<Product, 'basePrice' | 'isCustomizable'> & { options: CustomizationOption[] },
  optionIds: string[],
  quote?: Pick<QuoteRequest, 'quotedPrice' | 'status'> | null,
) {
  const selected = optionIds.map((id) => {
    const o = product.options.find((x) => x.id === id);
    if (!o) throw badRequest('One of the selected customization options is not available.');
    return o;
  });
  const types = new Set<string>();
  for (const o of selected) {
    if (types.has(o.type)) throw badRequest(`Only one ${o.type.toLowerCase()} can be selected.`);
    types.add(o.type);
  }
  if (selected.length && !product.isCustomizable) throw badRequest('This product is not customizable.');
  if (quote) {
    if (quote.status !== 'ACCEPTED' || quote.quotedPrice == null) throw badRequest('Quote is not accepted.');
    return { unitPrice: quote.quotedPrice, selected };
  }
  const unitPrice = product.basePrice + selected.reduce((s, o) => s + o.priceDelta, 0);
  return { unitPrice, selected };
}
