import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { geminiEnabled, geminiJson } from '../services/ai/gemini.js';
import { parseIntent, STYLE_GUIDE } from '../services/ai/intent.js';
import { getSellerLoad } from '../services/capacity.js';
import { publicProductWhere, productCardSelect } from './catalog.js';

export const router = Router();

router.get('/status', (_req, res) => {
  res.json({ provider: geminiEnabled() ? 'gemini' : 'rules', label: geminiEnabled() ? 'AI-generated (Gemini)' : 'Rule-based suggestions (AI provider not configured)' });
});

/**
 * Customer assistant pipeline:
 *   message → intent parsing → retrieval from product/designer DB →
 *   (Gemini, grounded on retrieved items | rule-based composer) → response
 * The model may only reference items retrieved from our database.
 */
const assistantSchema = z.object({
  message: z.string().trim().min(2).max(500),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(1500) })).max(10).default([]),
});

router.post('/assistant', aiLimiter, validate(assistantSchema), ah(async (req, res) => {
  const { message, history } = req.body as z.infer<typeof assistantSchema>;
  const intent = parseIntent(message);

  const and: Prisma.ProductWhereInput[] = [publicProductWhere];
  if (intent.categories.length) and.push({ OR: intent.categories.map((slug) => ({ category: { slug } })) });
  if (intent.city) and.push({ seller: { city: { equals: intent.city, mode: 'insensitive' } } });
  if (intent.maxPrice) and.push({ basePrice: { lte: intent.maxPrice * 100 } });
  if (intent.verifiedOnly) and.push({ seller: { isVerified: true } });
  const terms = [...(intent.occasion ? [intent.occasion] : []), ...intent.colors, ...(intent.traditional ? ['traditional', 'ethnic'] : []), ...intent.keywords];
  const scored = terms.length ? { OR: terms.flatMap((w) => [{ tags: { has: w } }, { title: { contains: w, mode: 'insensitive' as const } }, { description: { contains: w, mode: 'insensitive' as const } }]) } : {};

  let products = await prisma.product.findMany({ where: { AND: [...and, scored] }, select: productCardSelect, orderBy: [{ ratingAvg: 'desc' }], take: 6 });
  if (products.length < 3) products = await prisma.product.findMany({ where: { AND: and }, select: productCardSelect, orderBy: [{ ratingAvg: 'desc' }], take: 6 });

  const sellerWhere: Prisma.SellerProfileWhereInput = {
    status: 'APPROVED',
    ...(intent.city ? { city: { equals: intent.city, mode: 'insensitive' } } : {}),
    ...(intent.verifiedOnly ? { isVerified: true } : {}),
    ...(intent.traditional || intent.keywords.length
      ? { OR: [...(intent.traditional ? ['ethnic', 'traditional', 'handloom', 'bridal'] : []), ...intent.keywords].map((w) => ({ specializations: { has: w } })) }
      : {}),
  };
  let designers = await prisma.sellerProfile.findMany({ where: sellerWhere, orderBy: { ratingAvg: 'desc' }, take: 4, select: { id: true, businessName: true, slug: true, city: true, specializations: true, isVerified: true, ratingAvg: true, startingPrice: true } });
  if (!designers.length && intent.wantsDesigners) designers = await prisma.sellerProfile.findMany({ where: { status: 'APPROVED', ...(intent.city ? { city: { equals: intent.city, mode: 'insensitive' } } : {}) }, orderBy: { ratingAvg: 'desc' }, take: 4, select: { id: true, businessName: true, slug: true, city: true, specializations: true, isVerified: true, ratingAvg: true, startingPrice: true } });

  let reply: string;
  let productIds = products.map((p) => p.id);
  let designerIds = designers.map((d) => d.id);
  let provider: 'gemini' | 'rules' = 'rules';

  const ai = await geminiJson<{ reply: string; productIds?: string[]; designerIds?: string[] }>(
    'You are LOOME\'s fashion assistant for an Indian marketplace of independent tailors and designers. Give concise, warm, practical styling advice (max 120 words). Only recommend products and designers from the provided JSON catalog, referencing them by id. Never invent items, prices, discounts or statistics. Respond as JSON: {"reply": string, "productIds": string[], "designerIds": string[]}.',
    JSON.stringify({
      conversation: history.slice(-6),
      question: message,
      catalog: {
        products: products.map((p) => ({ id: p.id, title: p.title, priceINR: p.basePrice / 100, category: p.category.name, seller: p.seller.businessName, city: p.seller.city, customizable: p.isCustomizable, tags: p.tags })),
        designers: designers.map((d) => ({ id: d.id, name: d.businessName, city: d.city, specializations: d.specializations, verified: d.isVerified })),
      },
    }),
  );
  if (ai?.reply) {
    provider = 'gemini';
    reply = ai.reply;
    const pIds = new Set(products.map((p) => p.id));
    const dIds = new Set(designers.map((d) => d.id));
    productIds = (ai.productIds ?? []).filter((id) => pIds.has(id));
    designerIds = (ai.designerIds ?? []).filter((id) => dIds.has(id));
  } else {
    const parts: string[] = [];
    const guide = intent.occasion ? STYLE_GUIDE[intent.occasion] : undefined;
    if (guide) parts.push(guide.tip, `Colours that tend to work: ${guide.colors.join(', ')}.`);
    else if (intent.traditional) parts.push('For a traditional look, consider handloom sarees, kurta sets or an anarkali in silk or cotton-silk with subtle zari.');
    else parts.push('Here is what I found in the LOOME catalogue based on your request.');
    if (intent.city) parts.push(`I focused on creators in ${intent.city[0].toUpperCase() + intent.city.slice(1)}.`);
    if (intent.maxPrice) parts.push(`Items are filtered to about ₹${intent.maxPrice.toLocaleString('en-IN')} or less.`);
    if (!products.length && !designers.length) parts.push('I could not find matching items. Try a broader request, like "festive kurtis" or "designers in Jaipur".');
    if (products.some((p) => p.isCustomizable)) parts.push('Customizable pieces can be tailored in Loome Studio to your measurements.');
    reply = parts.join(' ');
  }

  await prisma.aiRecommendation.create({ data: { userId: req.user?.id, kind: 'CUSTOMER_ASSISTANT', prompt: message, response: { reply, productIds, designerIds }, provider } });
  res.json({
    reply, provider,
    label: provider === 'gemini' ? 'AI-generated suggestion' : 'Rule-based suggestion',
    intent,
    products: products.filter((p) => productIds.includes(p.id)),
    designers: designers.filter((d) => designerIds.includes(d.id)),
  });
}));

// ── Seller AI tools (insights clearly labelled) ──
router.get('/seller/insights', requireRole('SELLER'), aiLimiter, ah(async (req, res) => {
  const sellerId = req.user!.sellerId!;
  const now = Date.now();
  const d60 = new Date(now - 60 * 86_400_000);
  const d120 = new Date(now - 120 * 86_400_000);
  const [load, recent, prior, lowStock, pendingQuotes, platformRecent, platformPrior] = await Promise.all([
    getSellerLoad(sellerId),
    prisma.orderItem.findMany({ where: { order: { sellerId, createdAt: { gte: d60 }, status: { notIn: ['PLACED', 'CANCELLED'] } } }, select: { quantity: true, product: { select: { category: { select: { name: true } } } } } }),
    prisma.orderItem.findMany({ where: { order: { sellerId, createdAt: { gte: d120, lt: d60 }, status: { notIn: ['PLACED', 'CANCELLED'] } } }, select: { quantity: true, product: { select: { category: { select: { name: true } } } } } }),
    prisma.inventoryItem.count({ where: { product: { sellerId, deletedAt: null, madeToOrder: false, status: 'ACTIVE' }, quantity: { lte: 2 } } }),
    prisma.quoteRequest.count({ where: { sellerId, status: 'REQUESTED' } }),
    prisma.orderItem.count({ where: { order: { createdAt: { gte: d60 }, status: { notIn: ['PLACED', 'CANCELLED'] } } } }),
    prisma.orderItem.count({ where: { order: { createdAt: { gte: d120, lt: d60 }, status: { notIn: ['PLACED', 'CANCELLED'] } } } }),
  ]);
  const tally = (rows: typeof recent) => rows.reduce<Record<string, number>>((m, r) => ((m[r.product.category.name] = (m[r.product.category.name] ?? 0) + r.quantity), m), {});
  const now60 = tally(recent);
  const prev60 = tally(prior);
  const insights: { kind: string; title: string; body: string; severity: 'info' | 'warning' | 'opportunity' }[] = [];

  for (const [cat, n] of Object.entries(now60)) {
    const before = prev60[cat] ?? 0;
    if (n >= 3 && n > before * 1.3) insights.push({ kind: 'demand', severity: 'opportunity', title: `${cat} demand is rising`, body: `You sold ${n} ${cat.toLowerCase()} units in the last 60 days versus ${before} in the 60 days before. Consider adding production capacity or new designs in this category.` });
  }
  if (load.level === 'full' || load.level === 'busy') insights.push({ kind: 'capacity', severity: 'warning', title: `Capacity at ${Math.round(load.utilization * 100)}%`, body: `You have ${load.activeOrders} active orders against a limit of ${load.maxActiveOrders}. New customers currently see an extra ${load.queueDelayDays} day(s) of queue time. Raise daily capacity or pause new orders to keep delivery promises realistic.` });
  else if (load.activeOrders === 0) insights.push({ kind: 'capacity', severity: 'info', title: 'You have open production slots', body: `All ${load.maxActiveOrders} slots are free. Featuring a customizable product or sharing your profile could bring in orders.` });
  if (lowStock) insights.push({ kind: 'inventory', severity: 'warning', title: `${lowStock} size(s) running low`, body: 'Some ready-made sizes have 2 or fewer units left. Restock or switch them to made-to-order.' });
  if (pendingQuotes) insights.push({ kind: 'quotes', severity: 'opportunity', title: `${pendingQuotes} quote request(s) waiting`, body: 'Customers who receive a quote quickly are more likely to order. Respond from the Quotes page.' });
  if (platformRecent > platformPrior && platformPrior > 0) insights.push({ kind: 'market', severity: 'info', title: 'Platform orders are up', body: `Orders across LOOME rose from ${platformPrior} to ${platformRecent} items in the last 60 days.` });
  if (!insights.length) insights.push({ kind: 'general', severity: 'info', title: 'Not enough data yet', body: 'Insights appear once you have a few weeks of orders. Keep your catalogue and capacity up to date.' });

  let provider: 'gemini' | 'rules' = 'rules';
  let summary: string | null = null;
  const ai = await geminiJson<{ summary: string }>(
    'You are a business advisor for an independent Indian fashion designer on LOOME. Summarise the given computed insights in 2-3 sentences of practical advice, including one marketing suggestion. Do not invent numbers. Respond as JSON {"summary": string}.',
    JSON.stringify({ insights, capacity: load }),
  );
  if (ai?.summary) { provider = 'gemini'; summary = ai.summary; }
  await prisma.aiRecommendation.create({ data: { userId: req.user!.id, kind: 'SELLER_INSIGHT', prompt: 'insights', response: { insights, summary }, provider } });
  res.json({ insights, summary, provider, label: provider === 'gemini' ? 'AI-generated recommendations' : 'Automated recommendations (rule-based)' });
}));

router.post('/seller/description', requireRole('SELLER'), aiLimiter, validate(z.object({
  title: z.string().trim().min(3).max(120), category: z.string().max(40).optional(), fabric: z.string().max(40).optional(), details: z.string().max(500).optional(),
})), ah(async (req, res) => {
  const d = req.body;
  const ai = await geminiJson<{ description: string; tags: string[] }>(
    'Write an elegant, honest product description (60-90 words) for a handcrafted garment on an Indian fashion marketplace, plus up to 6 lowercase tags. No exaggerated claims. JSON: {"description": string, "tags": string[]}',
    JSON.stringify(d),
  );
  if (ai?.description) return res.json({ ...ai, provider: 'gemini', label: 'AI-generated draft. Review before publishing.' });
  const description = `${d.title} — crafted${d.fabric ? ` in ${d.fabric.toLowerCase()}` : ''} by hand in our studio. ${d.details ? `${d.details.trim().replace(/\.?$/, '.')} ` : ''}Each piece is cut and finished to order with attention to fit and detail${d.category ? `, making it a versatile addition to your ${d.category.toLowerCase()} collection` : ''}.`;
  res.json({ description, tags: [d.category, d.fabric].filter(Boolean).map((t: string) => t.toLowerCase()), provider: 'rules', label: 'Template draft (AI provider not configured). Review before publishing.' });
}));

router.get('/seller/price-suggestion', requireRole('SELLER'), ah(async (req, res) => {
  const categoryId = z.uuid().parse(req.query.categoryId);
  const prices = (await prisma.product.findMany({ where: { ...publicProductWhere, categoryId }, select: { basePrice: true } })).map((p) => p.basePrice).sort((a, b) => a - b);
  if (prices.length < 3) return res.json({ enoughData: false, label: 'Automated (rule-based)' });
  const at = (q: number) => prices[Math.min(prices.length - 1, Math.floor(q * prices.length))];
  res.json({ enoughData: true, low: at(0.25), median: at(0.5), high: at(0.75), sample: prices.length, label: 'Automated (rule-based): based on active listings in this category' });
}));
