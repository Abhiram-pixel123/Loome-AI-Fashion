/**
 * Lightweight, deterministic intent parser used for retrieval (and as the
 * full fallback when no AI provider is configured).
 */
export interface Intent {
  occasion?: string;
  categories: string[];
  colors: string[];
  city?: string;
  maxPrice?: number; // rupees
  verifiedOnly: boolean;
  wantsDesigners: boolean;
  traditional: boolean;
  keywords: string[];
}

const OCCASIONS: Record<string, string[]> = {
  wedding: ['wedding', 'shaadi', 'marriage', 'reception', 'sangeet', 'mehendi', 'haldi'],
  festive: ['festival', 'diwali', 'eid', 'pongal', 'onam', 'navratri', 'puja', 'festive'],
  party: ['party', 'cocktail', 'night out', 'birthday'],
  office: ['office', 'work', 'formal', 'interview', 'meeting'],
  casual: ['casual', 'everyday', 'daily', 'college', 'brunch'],
};
const CATEGORY_WORDS: Record<string, string[]> = {
  sarees: ['saree', 'sari'], kurtis: ['kurti', 'kurta'], dresses: ['dress', 'gown'], shirts: ['shirt'],
  trousers: ['trouser', 'pant'], 'ethnic-wear': ['ethnic', 'traditional', 'lehenga', 'sherwani'], 'western-wear': ['western'],
  'wedding-wear': ['bridal', 'wedding'], 'party-wear': ['party'], accessories: ['dupatta', 'stole', 'accessor', 'bag', 'potli'],
};
const COLORS = ['red', 'maroon', 'pink', 'gold', 'ivory', 'white', 'black', 'blue', 'navy', 'green', 'emerald', 'yellow', 'mustard', 'orange', 'purple', 'beige', 'pastel', 'teal'];
export const CITIES = ['hyderabad', 'bengaluru', 'bangalore', 'mumbai', 'delhi', 'chennai', 'kolkata', 'jaipur', 'pune', 'lucknow', 'ahmedabad', 'kochi', 'varanasi', 'surat'];

export function parseIntent(text: string): Intent {
  const t = text.toLowerCase();
  const occasion = Object.entries(OCCASIONS).find(([, words]) => words.some((w) => t.includes(w)))?.[0];
  const categories = Object.entries(CATEGORY_WORDS).filter(([, w]) => w.some((x) => t.includes(x))).map(([k]) => k);
  const colors = COLORS.filter((c) => new RegExp(`\\b${c}\\b`).test(t));
  let city = CITIES.find((c) => t.includes(c));
  if (city === 'bangalore') city = 'bengaluru';
  const price = t.match(/(?:under|below|less than|within|budget(?: of)?)\s*(?:rs\.?|₹|inr)?\s*([0-9][0-9,]*)\s*(k)?/);
  let maxPrice = price ? Number(price[1].replace(/,/g, '')) * (price[2] ? 1000 : 1) : undefined;
  if (!maxPrice && /\b(affordable|cheap|budget)\b/.test(t)) maxPrice = 4000;
  const stop = new Set(['what', 'should', 'wear', 'find', 'suggest', 'show', 'me', 'for', 'the', 'a', 'an', 'to', 'in', 'near', 'from', 'who', 'with', 'and', 'or', 'of', 'my', 'i', 'is', 'are', 'that', 'some', 'outfit', 'outfits', 'designers', 'designer', 'tailor', 'tailors', 'works', 'well', 'good', 'colors', 'colours', 'this', 'occasion', 'verified', 'affordable', 'under', 'specialize', 'specializes', 'specialise']);
  const keywords = t.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !stop.has(w)).slice(0, 8);
  return {
    occasion, categories, colors, city, maxPrice,
    verifiedOnly: /\bverified\b/.test(t),
    wantsDesigners: /\b(designer|tailor|boutique|who makes|specialis|specializ)/.test(t),
    traditional: /\b(traditional|ethnic|classic|heritage|handloom)\b/.test(t),
    keywords,
  };
}

/** General style guidance used by the rule-based fallback (styling conventions, not data claims). */
export const STYLE_GUIDE: Record<string, { tip: string; colors: string[] }> = {
  wedding: { tip: 'For weddings, rich fabrics like silk, brocade and organza with zari or embroidery work well. Guests usually avoid bridal red and pure white.', colors: ['emerald', 'mustard', 'wine', 'royal blue', 'pastel pink'] },
  festive: { tip: 'Festive occasions suit bright, celebratory colours and comfortable traditional silhouettes such as kurta sets, anarkalis or a light silk saree.', colors: ['marigold', 'magenta', 'teal', 'gold'] },
  party: { tip: 'For parties, structured silhouettes, satin or georgette, and one statement detail (a neckline or sleeve) keep the look modern.', colors: ['black', 'midnight blue', 'deep wine', 'metallics'] },
  office: { tip: 'For office wear, breathable cotton or linen in clean cuts with minimal print reads polished.', colors: ['navy', 'beige', 'white', 'olive'] },
  casual: { tip: 'Everyday outfits work best in breathable cotton and relaxed fits; block prints add character without effort.', colors: ['indigo', 'white', 'sage', 'rust'] },
};
