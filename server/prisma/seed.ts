/**
 * DEVELOPMENT SEED DATA — ENTIRELY FICTIONAL.
 * Every designer, customer, product, order, payment and review created here
 * is invented for local development and demos. None of it represents real
 * businesses, people or activity.
 *
 * Product images use "art:" URLs, which the frontend renders as generated
 * garment illustrations so the demo works offline with no stock photos.
 */
import { PrismaClient, type OptionType, type OrderStatus, type SellerType } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { putAtKey } from '../src/services/storage/index.js';

const prisma = new PrismaClient();
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const rnd = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rand = rnd(42);
const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)];

const CATEGORIES = [
  ['Sarees', 'sarees'], ['Kurtis', 'kurtis'], ['Dresses', 'dresses'], ['Shirts', 'shirts'], ['Trousers', 'trousers'],
  ['Ethnic Wear', 'ethnic-wear'], ['Western Wear', 'western-wear'], ['Wedding Wear', 'wedding-wear'], ['Party Wear', 'party-wear'],
  ['Custom Designs', 'custom-designs'], ['Accessories', 'accessories'],
] as const;

const FABRICS = [
  ['Cotton', 'Breathable everyday cotton', 'cotton'], ['Linen', 'Crisp, airy linen', 'linen'], ['Silk', 'Lustrous mulberry silk', 'silk'],
  ['Chanderi', 'Light sheer handloom weave', 'chanderi'], ['Georgette', 'Flowing crinkled drape', 'georgette'], ['Khadi', 'Hand-spun handwoven cotton', 'khadi'],
  ['Velvet', 'Rich pile for festive wear', 'velvet'], ['Organza', 'Crisp sheer finish', 'organza'], ['Banarasi Brocade', 'Woven zari brocade', 'brocade'],
] as const;

const COLORS = [
  ['Ivory', '#F3EDE2'], ['Maroon', '#6E1F2E'], ['Emerald', '#1F5E4A'], ['Mustard', '#C9962B'], ['Indigo', '#2C3E73'], ['Blush', '#E7B7B0'],
  ['Black', '#1C1B1A'], ['Teal', '#1E6B6E'], ['Rust', '#A4502F'], ['Sage', '#9CAE93'], ['Magenta', '#A3245E'], ['Gold', '#B8913A'],
] as const;

type Spec = { title: string; cat: string; garment: string; price: number; days: number; color: string; pattern: string; custom: boolean; mto: boolean; tags: string[]; fabric: string; desc: string };

const DESIGNERS: { name: string; email: string; biz: string; type: SellerType; city: string; state: string; years: number; tagline: string; bio: string; spec: string[]; services: string[]; start: number; cap: [number, number, number]; products: Spec[] }[] = [
  {
    name: 'Ananya Rao', email: 'ananya.studio@example.com', biz: 'Ananya Rao Atelier', type: 'DESIGNER', city: 'Hyderabad', state: 'Telangana', years: 9,
    tagline: 'Handloom silhouettes with a contemporary edge', bio: 'A fictional design studio for demos. Known (in this demo) for reworking Pochampally ikat and Gadwal weaves into modern drapes.',
    spec: ['ethnic', 'handloom', 'sarees', 'wedding'], services: ['Custom sarees', 'Blouse tailoring', 'Bridal consultations'], start: 3500, cap: [12, 2, 10],
    products: [
      { title: 'Pochampally Ikat Saree', cat: 'sarees', garment: 'saree', price: 7800, days: 10, color: '#6E1F2E', pattern: 'ikat', custom: true, mto: true, tags: ['traditional', 'wedding', 'festive', 'handloom', 'silk'], fabric: 'Silk', desc: 'A double-ikat silk saree woven in geometric diamonds, finished with a contrast pallu. Blouse piece included and can be stitched to your measurements.' },
      { title: 'Gadwal Temple Border Saree', cat: 'wedding-wear', garment: 'saree', price: 12500, days: 14, color: '#C9962B', pattern: 'border', custom: true, mto: true, tags: ['wedding', 'bridal', 'traditional', 'zari'], fabric: 'Silk', desc: 'Cotton body with a pure silk temple border and zari pallu, a classic choice for wedding ceremonies.' },
      { title: 'Ikat Panelled Kurti', cat: 'kurtis', garment: 'kurti', price: 2400, days: 6, color: '#2C3E73', pattern: 'ikat', custom: true, mto: false, tags: ['casual', 'office', 'handloom', 'cotton'], fabric: 'Cotton', desc: 'Straight-cut cotton kurti with ikat side panels and a mandarin collar. Comfortable for long workdays.' },
      { title: 'Handloom Cotton Dupatta', cat: 'accessories', garment: 'accessory', price: 1200, days: 3, color: '#A3245E', pattern: 'stripes', custom: false, mto: false, tags: ['accessories', 'handloom', 'festive'], fabric: 'Cotton', desc: 'Lightweight handloom dupatta with tasselled ends, pairs with plain kurtas.' },
    ],
  },
  {
    name: 'Imran Qureshi', email: 'qureshi.tailors@example.com', biz: 'Qureshi Master Tailors', type: 'TAILOR', city: 'Lucknow', state: 'Uttar Pradesh', years: 22,
    tagline: 'Three generations of fine tailoring (fictional)', bio: 'A fictional family tailoring house used for demo data. Specialises in sherwanis, bandhgalas and chikankari work.',
    spec: ['chikankari', 'menswear', 'ethnic', 'wedding', 'traditional'], services: ['Made-to-measure sherwani', 'Alterations', 'Chikankari embroidery'], start: 2500, cap: [25, 4, 8],
    products: [
      { title: 'Chikankari Cotton Kurta', cat: 'ethnic-wear', garment: 'kurti', price: 3200, days: 8, color: '#F3EDE2', pattern: 'chikankari', custom: true, mto: true, tags: ['traditional', 'festive', 'chikankari', 'summer'], fabric: 'Cotton', desc: 'Hand-embroidered chikankari on soft mulmul cotton. Each piece takes several days of shadow-work embroidery.' },
      { title: 'Ivory Wedding Sherwani', cat: 'wedding-wear', garment: 'jacket', price: 24000, days: 21, color: '#F3EDE2', pattern: 'brocade', custom: true, mto: true, tags: ['wedding', 'groom', 'traditional', 'brocade'], fabric: 'Banarasi Brocade', desc: 'Structured brocade sherwani with hand-finished buttons and a silk lining. Made to measure.' },
      { title: 'Classic Bandhgala Jacket', cat: 'party-wear', garment: 'jacket', price: 9800, days: 12, color: '#1C1B1A', pattern: 'solid', custom: true, mto: true, tags: ['party', 'formal', 'reception'], fabric: 'Velvet', desc: 'A tailored velvet bandhgala with a sharp mandarin collar, ideal for receptions.' },
      { title: 'Linen Straight Trousers', cat: 'trousers', garment: 'trouser', price: 2200, days: 5, color: '#9CAE93', pattern: 'solid', custom: true, mto: false, tags: ['office', 'casual', 'summer', 'linen'], fabric: 'Linen', desc: 'Relaxed straight-leg linen trousers with a flat front. Hemmed to your length on request.' },
    ],
  },
  {
    name: 'Meera Pillai', email: 'meera.kochi@example.com', biz: 'Kasavu & Co.', type: 'BOUTIQUE', city: 'Kochi', state: 'Kerala', years: 6,
    tagline: 'Kerala handloom, softly modern', bio: 'A fictional Kochi boutique created for demo purposes, working with kasavu and natural-dye cottons.',
    spec: ['kasavu', 'handloom', 'sarees', 'festive', 'traditional'], services: ['Kasavu sarees', 'Set mundu', 'Custom blouses'], start: 1800, cap: [15, 3, 6],
    products: [
      { title: 'Kasavu Set Saree', cat: 'sarees', garment: 'saree', price: 4600, days: 5, color: '#F3EDE2', pattern: 'border', custom: false, mto: false, tags: ['traditional', 'festive', 'onam', 'handloom'], fabric: 'Cotton', desc: 'Off-white handloom saree with a gold kasavu border, a Kerala festive classic.' },
      { title: 'Temple Print Midi Dress', cat: 'dresses', garment: 'dress', price: 3400, days: 7, color: '#1E6B6E', pattern: 'motif', custom: true, mto: true, tags: ['casual', 'brunch', 'western', 'cotton'], fabric: 'Cotton', desc: 'A fit-and-flare midi dress block-printed with temple motifs, with pockets.' },
      { title: 'Kasavu Border Kurti', cat: 'kurtis', garment: 'kurti', price: 2100, days: 4, color: '#F3EDE2', pattern: 'border', custom: true, mto: false, tags: ['festive', 'casual', 'onam'], fabric: 'Cotton', desc: 'A-line kurti with kasavu trims at the hem and sleeves.' },
    ],
  },
  {
    name: 'Rohan Mehta', email: 'rohan.label@example.com', biz: 'Studio Mehta', type: 'DESIGNER', city: 'Mumbai', state: 'Maharashtra', years: 7,
    tagline: 'Modern Indian occasionwear', bio: 'A fictional Mumbai label for demo data, focused on fusion party and cocktail wear.',
    spec: ['party', 'fusion', 'western', 'cocktail'], services: ['Cocktail dresses', 'Indo-western sets', 'Styling sessions'], start: 4500, cap: [10, 2, 9],
    products: [
      { title: 'Draped Cocktail Gown', cat: 'party-wear', garment: 'dress', price: 11800, days: 12, color: '#6E1F2E', pattern: 'solid', custom: true, mto: true, tags: ['party', 'cocktail', 'reception', 'georgette'], fabric: 'Georgette', desc: 'A one-shoulder draped georgette gown with a fluid skirt. Made to order in your size.' },
      { title: 'Satin Co-ord Set', cat: 'western-wear', garment: 'shirt', price: 6400, days: 8, color: '#1E6B6E', pattern: 'solid', custom: true, mto: true, tags: ['party', 'western', 'modern'], fabric: 'Silk', desc: 'Relaxed shirt and wide trousers in a soft satin finish.' },
      { title: 'Indo-Western Cape Set', cat: 'ethnic-wear', garment: 'lehenga', price: 14500, days: 15, color: '#B8913A', pattern: 'embroidered', custom: true, mto: true, tags: ['festive', 'sangeet', 'fusion', 'wedding'], fabric: 'Organza', desc: 'Organza cape over a fitted bustier and flared skirt, with hand-embroidered edges.' },
      { title: 'Black Tuxedo Shirt', cat: 'shirts', garment: 'shirt', price: 3900, days: 6, color: '#1C1B1A', pattern: 'solid', custom: true, mto: false, tags: ['party', 'formal', 'western'], fabric: 'Cotton', desc: 'A crisp cotton shirt with a pleated bib and concealed placket.' },
    ],
  },
  {
    name: 'Kavya Sharma', email: 'kavya.jaipur@example.com', biz: 'Neel Block Prints', type: 'CREATOR', city: 'Jaipur', state: 'Rajasthan', years: 4,
    tagline: 'Hand block-printed everyday wear', bio: 'A fictional Jaipur creator for demos, printing with hand-carved wooden blocks and natural dyes.',
    spec: ['block print', 'casual', 'cotton', 'sustainable'], services: ['Block-printed kurtas', 'Custom prints', 'Small-batch orders'], start: 1200, cap: [30, 5, 5],
    products: [
      { title: 'Indigo Dabu Kurti', cat: 'kurtis', garment: 'kurti', price: 1650, days: 4, color: '#2C3E73', pattern: 'floral', custom: true, mto: false, tags: ['casual', 'office', 'block print', 'cotton', 'affordable'], fabric: 'Cotton', desc: 'Mud-resist dabu printed kurti in natural indigo. Every piece varies slightly, by nature of the craft.' },
      { title: 'Sanganeri Floral Dress', cat: 'dresses', garment: 'dress', price: 2300, days: 5, color: '#E7B7B0', pattern: 'floral', custom: true, mto: false, tags: ['casual', 'brunch', 'summer', 'affordable'], fabric: 'Cotton', desc: 'Tiered cotton dress with delicate Sanganeri florals and a smocked waist.' },
      { title: 'Block Print Shirt', cat: 'shirts', garment: 'shirt', price: 1450, days: 3, color: '#A4502F', pattern: 'motif', custom: false, mto: false, tags: ['casual', 'menswear', 'block print', 'affordable'], fabric: 'Cotton', desc: 'Relaxed short-sleeve shirt with hand-blocked motifs.' },
      { title: 'Printed Palazzo Trousers', cat: 'trousers', garment: 'trouser', price: 1100, days: 3, color: '#C9962B', pattern: 'motif', custom: false, mto: false, tags: ['casual', 'summer', 'affordable'], fabric: 'Cotton', desc: 'Elasticated palazzos in soft cotton with all-over block print.' },
    ],
  },
  {
    name: 'Sunita Banerjee', email: 'sunita.kolkata@example.com', biz: 'Tant Ghar', type: 'BOUTIQUE', city: 'Kolkata', state: 'West Bengal', years: 12,
    tagline: 'Bengal weaves for every day (fictional)', bio: 'A fictional Kolkata boutique for demo data, working with tant, jamdani and kantha.',
    spec: ['jamdani', 'kantha', 'sarees', 'traditional', 'handloom'], services: ['Jamdani sarees', 'Kantha stoles', 'Custom blouses'], start: 2000, cap: [8, 1, 9],
    products: [
      { title: 'Dhakai Jamdani Saree', cat: 'sarees', garment: 'saree', price: 9200, days: 9, color: '#9CAE93', pattern: 'motif', custom: false, mto: false, tags: ['traditional', 'festive', 'handloom', 'puja'], fabric: 'Cotton', desc: 'Fine muslin jamdani with floating motifs woven on the loom.' },
      { title: 'Kantha Stitch Stole', cat: 'accessories', garment: 'accessory', price: 1900, days: 4, color: '#A3245E', pattern: 'embroidered', custom: false, mto: false, tags: ['accessories', 'kantha', 'winter'], fabric: 'Silk', desc: 'Tussar silk stole with running-stitch kantha embroidery.' },
      { title: 'Red-Border Garad Saree', cat: 'wedding-wear', garment: 'saree', price: 6800, days: 8, color: '#F3EDE2', pattern: 'border', custom: false, mto: false, tags: ['wedding', 'puja', 'traditional', 'festive'], fabric: 'Silk', desc: 'Garad silk saree with a classic red border, worn for pujas and weddings.' },
    ],
  },
  {
    name: 'Arjun Nair', email: 'arjun.blr@example.com', biz: 'Fold & Form', type: 'DESIGNER', city: 'Bengaluru', state: 'Karnataka', years: 5,
    tagline: 'Minimal, sustainable essentials', bio: 'A fictional Bengaluru label for demos, making minimalist garments in khadi and linen.',
    spec: ['minimal', 'sustainable', 'khadi', 'western', 'office'], services: ['Capsule wardrobes', 'Made-to-measure shirts'], start: 2200, cap: [18, 3, 6],
    products: [
      { title: 'Khadi Overshirt', cat: 'shirts', garment: 'shirt', price: 3100, days: 6, color: '#F3EDE2', pattern: 'solid', custom: true, mto: false, tags: ['casual', 'office', 'khadi', 'sustainable'], fabric: 'Khadi', desc: 'Boxy handspun khadi overshirt with horn buttons.' },
      { title: 'Linen Wrap Dress', cat: 'western-wear', garment: 'dress', price: 4200, days: 7, color: '#9CAE93', pattern: 'solid', custom: true, mto: true, tags: ['office', 'brunch', 'western', 'linen'], fabric: 'Linen', desc: 'A true wrap dress in washed linen with adjustable ties.' },
      { title: 'Pleated Wide Trousers', cat: 'trousers', garment: 'trouser', price: 3300, days: 6, color: '#1C1B1A', pattern: 'solid', custom: true, mto: false, tags: ['office', 'western', 'minimal'], fabric: 'Linen', desc: 'High-rise double-pleated trousers with a wide leg.' },
      { title: 'Custom Capsule Kurta', cat: 'custom-designs', garment: 'kurti', price: 2800, days: 8, color: '#1F5E4A', pattern: 'solid', custom: true, mto: true, tags: ['custom', 'office', 'minimal'], fabric: 'Khadi', desc: 'Design your own minimalist kurta: choose fabric, neck, sleeves and length in Loome Studio.' },
    ],
  },
  {
    name: 'Fatima Sheikh', email: 'fatima.hyd@example.com', biz: 'Zardozi House', type: 'TAILOR', city: 'Hyderabad', state: 'Telangana', years: 15,
    tagline: 'Hand embroidery for brides (fictional)', bio: 'A fictional Hyderabad workshop for demo data, specialising in zardozi and khada dupatta sets.',
    spec: ['bridal', 'zardozi', 'wedding', 'embroidery', 'ethnic', 'traditional'], services: ['Bridal lehengas', 'Khada dupatta', 'Embroidery on your fabric'], start: 6000, cap: [6, 1, 18],
    products: [
      { title: 'Zardozi Bridal Lehenga', cat: 'wedding-wear', garment: 'lehenga', price: 48000, days: 30, color: '#6E1F2E', pattern: 'embroidered', custom: true, mto: true, tags: ['wedding', 'bridal', 'traditional', 'zardozi', 'velvet'], fabric: 'Velvet', desc: 'Velvet lehenga with hand zardozi work in antique gold. Made entirely to measure with fittings by video call.' },
      { title: 'Khada Dupatta Set', cat: 'ethnic-wear', garment: 'kurti', price: 18500, days: 21, color: '#1F5E4A', pattern: 'embroidered', custom: true, mto: true, tags: ['wedding', 'traditional', 'hyderabadi', 'nikah'], fabric: 'Silk', desc: 'A traditional Hyderabadi khada dupatta ensemble with kurta, chooridar and a six-yard dupatta.' },
      { title: 'Embroidered Anarkali', cat: 'party-wear', garment: 'dress', price: 9500, days: 14, color: '#B8913A', pattern: 'embroidered', custom: true, mto: true, tags: ['festive', 'party', 'eid', 'traditional'], fabric: 'Georgette', desc: 'Floor-length georgette anarkali with an embroidered yoke.' },
    ],
  },
];

const STYLE_OPTIONS: Record<string, [OptionType, string, string, number][]> = {
  common: [
    ['FIT', 'Regular fit', 'regular', 0], ['FIT', 'Slim fit', 'slim', 0], ['FIT', 'Relaxed fit', 'relaxed', 0],
    ['PATTERN', 'Solid', 'solid', 0], ['PATTERN', 'Floral', 'floral', 300], ['PATTERN', 'Geometric', 'ikat', 300], ['PATTERN', 'Stripes', 'stripes', 200],
    ['EMBROIDERY', 'None', 'none', 0], ['EMBROIDERY', 'Neckline embroidery', 'neck', 800], ['EMBROIDERY', 'All-over embroidery', 'allover', 2500],
  ],
  kurti: [
    ['NECKLINE', 'Round', 'round', 0], ['NECKLINE', 'V-neck', 'v', 0], ['NECKLINE', 'Mandarin collar', 'mandarin', 150], ['NECKLINE', 'Boat neck', 'boat', 100],
    ['SLEEVE', 'Sleeveless', 'none', 0], ['SLEEVE', 'Short', 'short', 0], ['SLEEVE', 'Three-quarter', 'three-quarter', 0], ['SLEEVE', 'Full', 'full', 100],
    ['LENGTH', 'Hip length', 'short', 0], ['LENGTH', 'Knee length', 'knee', 150], ['LENGTH', 'Calf length', 'calf', 300],
  ],
  dress: [
    ['NECKLINE', 'Round', 'round', 0], ['NECKLINE', 'V-neck', 'v', 0], ['NECKLINE', 'Sweetheart', 'sweetheart', 300], ['NECKLINE', 'Boat neck', 'boat', 0],
    ['SLEEVE', 'Sleeveless', 'none', 0], ['SLEEVE', 'Short', 'short', 0], ['SLEEVE', 'Full', 'full', 200],
    ['LENGTH', 'Knee length', 'knee', 0], ['LENGTH', 'Midi', 'calf', 300], ['LENGTH', 'Floor length', 'floor', 800],
  ],
  shirt: [
    ['NECKLINE', 'Classic collar', 'collar', 0], ['NECKLINE', 'Mandarin collar', 'mandarin', 0],
    ['SLEEVE', 'Short', 'short', 0], ['SLEEVE', 'Full', 'full', 150],
    ['LENGTH', 'Regular', 'short', 0], ['LENGTH', 'Longline', 'knee', 300],
  ],
  jacket: [['NECKLINE', 'Mandarin collar', 'mandarin', 0], ['SLEEVE', 'Full', 'full', 0], ['LENGTH', 'Hip length', 'short', 0], ['LENGTH', 'Knee length', 'knee', 1500]],
  lehenga: [['NECKLINE', 'Sweetheart', 'sweetheart', 0], ['NECKLINE', 'Round', 'round', 0], ['NECKLINE', 'V-neck', 'v', 0], ['SLEEVE', 'Sleeveless', 'none', 0], ['SLEEVE', 'Short', 'short', 0], ['SLEEVE', 'Three-quarter', 'three-quarter', 300], ['LENGTH', 'Floor length', 'floor', 0]],
  saree: [['STYLE', 'Classic drape', 'classic', 0], ['STYLE', 'Pre-draped', 'predraped', 1500], ['NECKLINE', 'Blouse: round', 'round', 0], ['NECKLINE', 'Blouse: sweetheart', 'sweetheart', 300], ['SLEEVE', 'Blouse: short', 'short', 0], ['SLEEVE', 'Blouse: elbow', 'three-quarter', 200]],
  trouser: [['FIT', 'Straight', 'regular', 0], ['FIT', 'Wide leg', 'relaxed', 200], ['LENGTH', 'Ankle', 'calf', 0], ['LENGTH', 'Full', 'floor', 0]],
};

async function main() {
  // `--if-empty` (used on deploy) never wipes a database that already has users.
  if (process.argv.includes('--if-empty') && (await prisma.user.count()) > 0) {
    console.log('Database already has data; skipping demo seed.');
    return;
  }
  console.log('Seeding FICTIONAL development data…');
  await prisma.$transaction([
    prisma.message.deleteMany(), prisma.conversation.deleteMany(), prisma.notification.deleteMany(), prisma.disputeEvidence.deleteMany(), prisma.dispute.deleteMany(),
    prisma.review.deleteMany(), prisma.sellerSettlement.deleteMany(), prisma.refund.deleteMany(), prisma.productionStage.deleteMany(), prisma.orderCustomization.deleteMany(),
    prisma.orderItem.deleteMany(), prisma.order.deleteMany(), prisma.payment.deleteMany(), prisma.cartItem.deleteMany(), prisma.quoteRequest.deleteMany(),
    prisma.favorite.deleteMany(), prisma.inventoryItem.deleteMany(), prisma.customizationOption.deleteMany(), prisma.productImage.deleteMany(), prisma.product.deleteMany(),
    prisma.portfolioItem.deleteMany(), prisma.sellerVerification.deleteMany(), prisma.sellerCapacity.deleteMany(), prisma.sellerProfile.deleteMany(),
    prisma.fileObject.deleteMany(), prisma.aiRecommendation.deleteMany(), prisma.auditLog.deleteMany(), prisma.loginEvent.deleteMany(), prisma.measurement.deleteMany(),
    prisma.address.deleteMany(), prisma.customerProfile.deleteMany(), prisma.session.deleteMany(), prisma.verificationToken.deleteMany(), prisma.user.deleteMany(),
    prisma.category.deleteMany(), prisma.fabric.deleteMany(), prisma.color.deleteMany(), prisma.platformSetting.deleteMany(),
  ]);

  const pw = await bcrypt.hash('LoomeDemo1', 10);
  const adminPw = await bcrypt.hash('LoomeAdmin1', 10);
  const verified = new Date();

  const categories = await Promise.all(CATEGORIES.map(([name, slug], i) => prisma.category.create({ data: { name, slug, sortOrder: i } })));
  const cat = (slug: string) => categories.find((c) => c.slug === slug)!;
  const fabrics = await Promise.all(FABRICS.map(([name, description, texture]) => prisma.fabric.create({ data: { name, description, texture } })));
  const colors = await Promise.all(COLORS.map(([name, hex]) => prisma.color.create({ data: { name, hex } })));
  await prisma.platformSetting.create({ data: { key: 'commissionRatePercent', value: 10 } });

  const admin = await prisma.user.create({ data: { name: 'LOOME Admin', email: 'admin@loome.dev', passwordHash: adminPw, role: 'ADMIN', emailVerifiedAt: verified } });

  const customers = await Promise.all(
    [['Priya Sharma', 'priya@example.com', 'Hyderabad', 'Telangana'], ['Aditya Verma', 'aditya@example.com', 'Bengaluru', 'Karnataka'], ['Neha Kapoor', 'neha@example.com', 'Mumbai', 'Maharashtra']].map(([name, email, city, state], i) =>
      prisma.user.create({
        data: {
          name, email, passwordHash: pw, role: 'CUSTOMER', emailVerifiedAt: verified,
          customerProfile: { create: { stylePreferences: { occasions: ['wedding', 'festive'], colors: ['emerald', 'ivory'] } } },
          addresses: { create: { label: 'Home', fullName: name, phone: `98765432${10 + i}`, line1: `${12 + i} Demo Residency, Lake Road`, city, state, postalCode: ['500034', '560038', '400050'][i], isDefault: true } },
          measurements: { create: { label: 'My measurements', chest: 86 + i * 6, waist: 70 + i * 6, hips: 94 + i * 4, shoulder: 37 + i, sleeveLength: 56, height: 160 + i * 8 } },
        },
        include: { addresses: true, measurements: true },
      }),
    ),
  );

  const allProducts: { id: string; sellerId: string; price: number; title: string; garment: string; color: string; pattern: string; sizes: string[]; returnPolicy: string }[] = [];
  const sellers = [];
  for (const [di, d] of DESIGNERS.entries()) {
    const user = await prisma.user.create({ data: { name: d.name, email: d.email, passwordHash: pw, role: 'SELLER', emailVerifiedAt: verified, createdAt: daysAgo(200 - di * 10) } });
    const seller = await prisma.sellerProfile.create({
      data: {
        userId: user.id, businessName: d.biz, slug: d.biz.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), sellerType: d.type,
        tagline: d.tagline, bio: d.bio, specializations: d.spec, services: d.services, city: d.city, state: d.state, experienceYears: d.years,
        startingPrice: d.start * 100, pricingInfo: 'Prices vary with fabric and embroidery. Custom pieces are quoted after a consultation.',
        contactEmail: d.email, avatarUrl: `art:avatar:${COLORS[di % COLORS.length][1]}:${d.biz[0]}`,
        status: 'APPROVED', isVerified: true, verifiedAt: daysAgo(150 - di * 10), createdAt: daysAgo(200 - di * 10),
        capacity: { create: { maxActiveOrders: d.cap[0], dailyCapacity: d.cap[1], avgProductionDays: d.cap[2] } },
        verifications: { create: { status: 'APPROVED', kycDocType: 'PAN', kycDocLast4: '1234', bankAccountName: d.biz, bankAccountLast4: '4321', bankIfsc: 'DEMO0000001', reviewerId: admin.id, kycOk: true, portfolioOk: true, reviewedAt: daysAgo(150 - di * 10), reviewNotes: 'Demo approval' } },
        portfolio: { create: d.products.slice(0, 3).map((p, i) => ({ title: p.title, imageUrl: `art:${p.garment}:${p.color}:${p.pattern}`, sortOrder: i })) },
      },
    });
    sellers.push({ ...seller, user });
    for (const p of d.products) {
      const sizes = p.garment === 'saree' || p.garment === 'accessory' ? [] : ['XS', 'S', 'M', 'L', 'XL'];
      const options: { type: OptionType; label: string; value: string; priceDelta: number; fabricId?: string; colorId?: string; sortOrder: number }[] = [];
      if (p.custom) {
        let i = 0;
        const fabricSet = [p.fabric, ...fabrics.map((f) => f.name).filter((n) => n !== p.fabric).slice(0, 3)];
        for (const [fi, fname] of fabricSet.entries()) {
          const f = fabrics.find((x) => x.name === fname)!;
          options.push({ type: 'FABRIC', label: f.name, value: f.texture!, priceDelta: fi === 0 ? 0 : (fname === 'Silk' || fname === 'Velvet' || fname === 'Banarasi Brocade' ? 2500 : 500) * 100, fabricId: f.id, sortOrder: i++ });
        }
        const colorSet = [colors.find((c) => c.hex === p.color) ?? colors[0], ...colors.filter((c) => c.hex !== p.color).slice(0, 5)];
        for (const c of colorSet) options.push({ type: 'COLOR', label: c.name, value: c.hex, priceDelta: 0, colorId: c.id, sortOrder: i++ });
        for (const [type, label, value, delta] of [...(STYLE_OPTIONS[p.garment] ?? []), ...(p.garment === 'accessory' ? [] : STYLE_OPTIONS.common)]) {
          if (p.garment === 'trouser' && type === 'FIT' && STYLE_OPTIONS.trouser.some((x) => x[0] === 'FIT') && STYLE_OPTIONS.common.some((x) => x[2] === value && x[0] === 'FIT')) continue;
          options.push({ type, label, value, priceDelta: delta * 100, sortOrder: i++ });
        }
      }
      const prod = await prisma.product.create({
        data: {
          sellerId: seller.id, categoryId: cat(p.cat).id, title: p.title, slug: p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + `-${di}`,
          description: p.desc, basePrice: p.price * 100, sizes, tags: p.tags, garmentType: p.garment, isCustomizable: p.custom, madeToOrder: p.mto,
          productionDays: p.days, returnPolicy: p.mto ? 'ALTERATION_ONLY' : 'STANDARD_RETURN', status: 'ACTIVE', isFeatured: rand() > 0.6,
          createdAt: daysAgo(120 - allProducts.length * 3),
          images: { create: [
            { url: `art:${p.garment}:${p.color}:${p.pattern}`, alt: p.title, sortOrder: 0 },
            { url: `art:${p.garment}:${p.color}:${p.pattern}:back`, alt: `${p.title} back view`, sortOrder: 1 },
          ] },
          options: { create: options },
          inventory: { create: p.mto ? [] : (sizes.length ? sizes : ['ONE']).map((size) => ({ size, quantity: Math.floor(rand() * 8) + 1 })) },
        },
      });
      if (!sizes.length && !p.mto) await prisma.product.update({ where: { id: prod.id }, data: { sizes: [] } });
      allProducts.push({ id: prod.id, sellerId: seller.id, price: p.price * 100, title: p.title, garment: p.garment, color: p.color, pattern: p.pattern, sizes, returnPolicy: p.mto ? 'ALTERATION_ONLY' : 'STANDARD_RETURN' });
    }
  }

  // Pending application (for the admin verification queue)
  const kycKey = 'private/kyc/demo-kyc.pdf';
  try {
    await putAtKey(kycKey, Buffer.from('%PDF-1.4\n% Fictional demo KYC placeholder document\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'));
  } catch (e) {
    // Not fatal: only the demo applicant's placeholder document would be missing.
    console.warn('Could not store the demo KYC placeholder file:', (e as Error).message);
  }
  const pendingUser = await prisma.user.create({ data: { name: 'Lakshmi Iyer', email: 'lakshmi.chennai@example.com', passwordHash: pw, role: 'SELLER', emailVerifiedAt: verified } });
  const kycFile = await prisma.fileObject.create({ data: { ownerId: pendingUser.id, storageKey: kycKey, purpose: 'KYC', visibility: 'PRIVATE', mimeType: 'application/pdf', sizeBytes: 80, originalName: 'demo-kyc.pdf' } });
  await prisma.sellerProfile.create({
    data: {
      userId: pendingUser.id, businessName: 'Kanchi Loom Studio', slug: 'kanchi-loom-studio', sellerType: 'DESIGNER', city: 'Chennai', state: 'Tamil Nadu',
      tagline: 'Kanjeevaram, reimagined', bio: 'A fictional applicant used to demo the verification queue.', specializations: ['kanjeevaram', 'sarees', 'wedding'], services: ['Kanjeevaram sarees'],
      experienceYears: 3, startingPrice: 500000, status: 'PENDING_REVIEW', avatarUrl: 'art:avatar:#6E1F2E:K',
      capacity: { create: {} },
      portfolio: { create: [{ title: 'Peacock Kanjeevaram', imageUrl: 'art:saree:#1E6B6E:border' }, { title: 'Temple Gold Saree', imageUrl: 'art:saree:#B8913A:motif' }] },
      verifications: { create: { status: 'SUBMITTED', kycDocType: 'PAN', kycDocLast4: '9F2K', kycFileId: kycFile.id, bankAccountName: 'Kanchi Loom Studio', bankAccountLast4: '7781', bankIfsc: 'DEMO0000002' } },
    },
  });

  // Fictional orders across lifecycle stages
  const lifecycle: OrderStatus[] = ['PAYMENT_CONFIRMED', 'SELLER_ACCEPTED', 'MATERIAL_PREPARATION', 'CUTTING', 'STITCHING', 'EMBROIDERY', 'QUALITY_CHECK', 'PACKAGING', 'SHIPPED', 'DELIVERED'];
  const plan: { status: OrderStatus; age: number }[] = [
    ...Array.from({ length: 14 }, (_, i) => ({ status: 'DELIVERED' as OrderStatus, age: 150 - i * 9 })),
    { status: 'SHIPPED', age: 9 }, { status: 'PACKAGING', age: 8 }, { status: 'STITCHING', age: 6 }, { status: 'CUTTING', age: 5 },
    { status: 'MATERIAL_PREPARATION', age: 4 }, { status: 'SELLER_ACCEPTED', age: 3 }, { status: 'PAYMENT_CONFIRMED', age: 1 }, { status: 'PAYMENT_CONFIRMED', age: 0 },
    { status: 'EMBROIDERY', age: 7 }, { status: 'QUALITY_CHECK', age: 7 },
  ];
  const reviewTexts = [
    [5, 'Beautiful finish and the fit was spot on. Communication was quick.'],
    [5, 'The fabric feels lovely and the colour matched the preview closely.'],
    [4, 'Lovely work. Took a couple of days longer than estimated but worth it.'],
    [4, 'Great stitching quality. Sleeves were slightly long, the alteration was easy.'],
    [5, 'Exactly what I wanted for the wedding. Thank you!'],
    [3, 'Nice piece, though the colour was a little darker than expected.'],
  ] as const;
  let n = 1000;
  for (const [i, step] of plan.entries()) {
    const customer = customers[i % customers.length];
    const product = i < 3 ? allProducts.find((p) => p.title === 'Indigo Dabu Kurti')! : pick(allProducts);
    const qty = 1;
    const subtotal = product.price * qty;
    const commission = Math.round(subtotal * 0.1);
    const created = daysAgo(step.age + 2);
    const payment = await prisma.payment.create({
      data: { userId: customer.id, provider: 'mock', providerOrderId: `order_seed_${n}`, providerPaymentId: `pay_seed_${n}`, idempotencyKey: `seed-${n}`, amount: subtotal, method: pick(['upi', 'card', 'netbanking']), status: 'CAPTURED', capturedAt: created, createdAt: created },
    });
    const idx = lifecycle.indexOf(step.status);
    const deliveredAt = step.status === 'DELIVERED' ? daysAgo(step.age - 12 > 0 ? step.age - 12 : 0) : null;
    const order = await prisma.order.create({
      data: {
        orderNumber: `LM-DEMO-${n++}`, customerId: customer.id, sellerId: product.sellerId, paymentId: payment.id, status: step.status,
        subtotal, total: subtotal, commissionRate: 10, commissionAmount: commission, sellerEarning: subtotal - commission,
        shippingAddress: { fullName: customer.name, phone: customer.addresses[0].phone, line1: customer.addresses[0].line1, city: customer.addresses[0].city, state: customer.addresses[0].state, postalCode: customer.addresses[0].postalCode },
        estimatedDeliveryDate: new Date(created.getTime() + 14 * DAY), deliveredAt,
        trackingCarrier: idx >= lifecycle.indexOf('SHIPPED') ? 'Demo Courier' : null, trackingNumber: idx >= lifecycle.indexOf('SHIPPED') ? `DEMO${n}TRK` : null,
        createdAt: created,
        items: { create: { productId: product.id, title: product.title, imageUrl: `art:${product.garment}:${product.color}:${product.pattern}`, size: product.sizes.length ? 'M' : null, quantity: qty, unitPrice: product.price, lineTotal: subtotal } },
        stages: { create: [{ status: 'PLACED', createdAt: created }, ...lifecycle.slice(0, idx + 1).filter((s) => s !== 'EMBROIDERY' || step.status === 'EMBROIDERY').map((s, k) => ({ status: s, createdAt: new Date(created.getTime() + k * 0.8 * DAY) }))] },
      },
    });
    await prisma.sellerSettlement.create({
      data: {
        sellerId: product.sellerId, orderId: order.id, grossAmount: subtotal, commissionAmount: commission, netAmount: subtotal - commission,
        status: step.status === 'DELIVERED' ? (step.age > 60 ? 'PAID' : 'ELIGIBLE') : 'PENDING',
        eligibleAt: deliveredAt ? new Date(deliveredAt.getTime() + 7 * DAY) : null, paidAt: step.status === 'DELIVERED' && step.age > 60 ? daysAgo(step.age - 25) : null,
        reference: step.status === 'DELIVERED' && step.age > 60 ? `DEMO-PAYOUT-${n}` : null, createdAt: created,
      },
    });
    if (step.status === 'DELIVERED' && i % 3 !== 2) {
      const [rating, text] = reviewTexts[i % reviewTexts.length];
      await prisma.review.create({ data: { orderId: order.id, productId: product.id, sellerId: product.sellerId, customerId: customer.id, rating, text, createdAt: deliveredAt! } });
    }
  }

  // Ratings
  for (const p of allProducts) {
    const a = await prisma.review.aggregate({ where: { productId: p.id }, _avg: { rating: true }, _count: true });
    await prisma.product.update({ where: { id: p.id }, data: { ratingAvg: a._avg.rating ?? 0, ratingCount: a._count } });
  }
  for (const s of sellers) {
    const a = await prisma.review.aggregate({ where: { sellerId: s.id }, _avg: { rating: true }, _count: true });
    await prisma.sellerProfile.update({ where: { id: s.id }, data: { ratingAvg: a._avg.rating ?? 0, ratingCount: a._count } });
  }

  // A conversation and a quote request
  const priya = customers[0];
  const ananya = sellers[0];
  const convo = await prisma.conversation.create({ data: { customerId: priya.id, sellerId: ananya.id, productId: allProducts[0].id, subject: 'Blouse stitching' } });
  await prisma.message.createMany({ data: [
    { conversationId: convo.id, senderId: priya.id, body: 'Hi! Can the blouse be stitched with elbow sleeves?', createdAt: daysAgo(2), readAt: daysAgo(2) },
    { conversationId: convo.id, senderId: ananya.user.id, body: 'Yes, of course. Choose "Blouse: elbow" in Studio or add a note with your order.', createdAt: daysAgo(1) },
  ] });
  const khada = allProducts.find((p) => p.title === 'Khada Dupatta Set')!;
  await prisma.quoteRequest.create({ data: { customerId: priya.id, sellerId: khada.sellerId, productId: khada.id, spec: { options: [], listPrice: khada.price }, measurementId: priya.measurements[0].id, message: 'Looking for this in emerald silk for a nikah in March.' } });

  await prisma.auditLog.create({ data: { actorId: admin.id, action: 'SEED_COMPLETED', entityType: 'system', metadata: { note: 'Fictional development data' } } });
  console.log(`Done: ${DESIGNERS.length + 1} fictional sellers, ${allProducts.length} products, ${plan.length} orders.`);
  console.log('Logins (password LoomeDemo1): priya@example.com (customer), ananya.studio@example.com (seller). Admin: admin@loome.dev / LoomeAdmin1');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
