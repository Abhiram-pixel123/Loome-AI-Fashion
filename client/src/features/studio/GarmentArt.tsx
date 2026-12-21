import { useId, memo } from 'react';

/**
 * GarmentArt — a parametric 2D SVG garment renderer.
 *
 * It is used for (a) demo product imagery ("art:" URLs in seed data) and
 * (b) the Loome Studio 2D preview. It is deliberately labelled as a 2D
 * schematic: it is NOT a 3D model. The Studio talks to it through the
 * GarmentRenderer contract (see ./renderer.ts) so a Three.js / React Three
 * Fiber renderer using GLB assets can replace it later.
 */

export type Garment = 'kurti' | 'dress' | 'shirt' | 'jacket' | 'lehenga' | 'saree' | 'trouser' | 'accessory';
export type View = 'front' | 'back';

export interface GarmentSpec {
  garment: Garment;
  color: string;
  pattern?: string; // solid floral ikat stripes motif border chikankari brocade embroidered
  neckline?: string; // round v mandarin boat sweetheart collar
  sleeve?: string; // none short three-quarter full
  length?: string; // short knee calf floor
  fit?: string; // slim regular relaxed
  embroidery?: string; // none neck allover
  fabric?: string; // cotton silk velvet linen khadi organza chanderi georgette brocade
  style?: string; // saree drape: classic | predraped
  view?: View;
}

const DEFAULTS: Record<Garment, Partial<GarmentSpec>> = {
  kurti: { neckline: 'round', sleeve: 'three-quarter', length: 'knee', fit: 'regular' },
  dress: { neckline: 'v', sleeve: 'short', length: 'calf', fit: 'regular' },
  shirt: { neckline: 'collar', sleeve: 'full', length: 'short', fit: 'regular' },
  jacket: { neckline: 'mandarin', sleeve: 'full', length: 'knee', fit: 'slim' },
  lehenga: { neckline: 'sweetheart', sleeve: 'short', length: 'floor', fit: 'regular' },
  saree: { neckline: 'round', sleeve: 'short', length: 'floor', fit: 'regular' },
  trouser: { length: 'floor', fit: 'regular' },
  accessory: {},
};

const GARMENTS = Object.keys(DEFAULTS) as Garment[];

// ── colour helpers ──
function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hex: string, target: number, amt: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(c + (target - c) * amt).toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}
const lighten = (h: string, a: number) => mix(h, 255, a);
const darken = (h: string, a: number) => mix(h, 0, a);
function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const CX = 150;

// ── geometry ──
function neckShape(neck: string, view: View) {
  const half = { round: 22, v: 20, mandarin: 17, boat: 34, sweetheart: 26, collar: 18 }[neck] ?? 22;
  const depth = view === 'back' ? (neck === 'boat' ? 70 : 74) : ({ round: 94, v: 128, mandarin: 72, boat: 76, sweetheart: 104, collar: 84 }[neck] ?? 94);
  return { half, depth };
}

function neckPath(neck: string, view: View, half: number, depth: number) {
  const L = `${CX - half} 64`;
  if (view === 'front' && (neck === 'v' || neck === 'collar')) return `L ${CX} ${depth} L ${L}`;
  if (view === 'front' && neck === 'sweetheart')
    return `C ${CX + half} ${depth} ${CX + 8} ${depth - 18} ${CX} ${depth - 8} C ${CX - 8} ${depth - 18} ${CX - half} ${depth} ${L}`;
  return `Q ${CX} ${2 * depth - 64} ${L}`;
}

interface TopDims { waistY: number; wHalf: number; hemY: number; hHalf: number }

function topPath(neck: string, view: View, d: TopDims) {
  const { half, depth } = neckShape(neck, view);
  const { waistY, wHalf, hemY, hHalf } = d;
  return [
    `M ${CX - half} 64`, `L ${CX - 62} 78`, `Q ${CX - 66} 100 ${CX - 58} 128`,
    `Q ${CX - wHalf - 4} ${(128 + waistY) / 2} ${CX - wHalf} ${waistY}`, `L ${CX - hHalf} ${hemY}`,
    `Q ${CX} ${hemY + 7} ${CX + hHalf} ${hemY}`, `L ${CX + wHalf} ${waistY}`,
    `Q ${CX + wHalf + 4} ${(128 + waistY) / 2} ${CX + 58} 128`, `Q ${CX + 66} 100 ${CX + 62} 78`, `L ${CX + half} 64`,
    neckPath(neck, view, half, depth), 'Z',
  ].join(' ');
}

function sleevePaths(sleeve: string) {
  const ends: Record<string, [number, number, number, number]> = {
    short: [92, 144, 70, 152], 'three-quarter': [100, 208, 80, 214], full: [104, 266, 86, 270],
  };
  const e = ends[sleeve];
  if (!e) return [];
  const [ox, oy, ix, iy] = e;
  const side = (s: 1 | -1) =>
    `M ${CX + s * 62} 78 Q ${CX + s * 86} 86 ${CX + s * ox} ${oy} L ${CX + s * ix} ${iy} Q ${CX + s * 66} ${(iy + 128) / 2} ${CX + s * 58} 128 Z`;
  return [side(-1), side(1)];
}

function hemLine(d: TopDims) {
  return `M ${CX - d.hHalf} ${d.hemY - 3} Q ${CX} ${d.hemY + 4} ${CX + d.hHalf} ${d.hemY - 3}`;
}

const LENGTH_Y: Record<string, number> = { short: 238, knee: 306, calf: 352, floor: 386 };

function buildShapes(s: Required<Pick<GarmentSpec, 'garment' | 'neckline' | 'sleeve' | 'length' | 'fit' | 'view'>> & { style?: string }) {
  const { garment, neckline, sleeve, length, fit, view } = s;
  const fitW = { slim: 0, regular: 1, relaxed: 2 }[fit] ?? 1;
  const body: string[] = [];
  const sleeves: string[] = [];
  const extra: { d: string; kind: 'pallu' | 'dupatta' }[] = [];
  let hem: string | null = null;
  let neckDetail: string | null = null;

  if (garment === 'kurti' || garment === 'shirt' || garment === 'jacket') {
    const hemY = LENGTH_Y[length] ?? 306;
    const d: TopDims = {
      waistY: 186, wHalf: [46, 52, 60][fitW], hemY,
      hHalf: [54, 64, 78][fitW] + (garment === 'kurti' ? Math.max(0, hemY - 238) * 0.22 : 0),
    };
    body.push(topPath(neckline, view, d));
    sleeves.push(...sleevePaths(sleeve));
    hem = hemLine(d);
  } else if (garment === 'dress') {
    const hemY = LENGTH_Y[length] ?? 352;
    const d: TopDims = { waistY: 170, wHalf: 45, hemY, hHalf: [64, 92, 112][fitW] + (hemY - 300) * 0.25 };
    body.push(topPath(neckline, view, d));
    sleeves.push(...sleevePaths(sleeve));
    hem = hemLine(d);
  } else if (garment === 'lehenga') {
    body.push(topPath(neckline, view, { waistY: 140, wHalf: 46, hemY: 150, hHalf: 46 }));
    sleeves.push(...sleevePaths(sleeve));
    const skirt = `M ${CX - 46} 166 Q ${CX} 160 ${CX + 46} 166 L ${CX + 128} 384 Q ${CX} 396 ${CX - 128} 384 Z`;
    body.push(skirt);
    hem = `M ${CX - 126} 378 Q ${CX} 390 ${CX + 126} 378`;
    extra.push({ kind: 'dupatta', d: view === 'front' ? `M ${CX - 62} 80 L ${CX - 40} 74 L ${CX + 96} 300 L ${CX + 74} 316 Z` : `M ${CX - 64} 78 L ${CX + 64} 78 L ${CX + 80} 330 Q ${CX} 345 ${CX - 80} 330 Z` });
  } else if (garment === 'saree') {
    body.push(topPath(neckline, view, { waistY: 138, wHalf: 46, hemY: 148, hHalf: 46 }));
    sleeves.push(...sleevePaths(sleeve));
    body.push(`M ${CX - 50} 164 Q ${CX} 158 ${CX + 52} 164 L ${CX + 72} 388 Q ${CX} 394 ${CX - 68} 388 Z`);
    hem = `M ${CX - 68} 382 Q ${CX} 388 ${CX + 72} 382`;
    extra.push({
      kind: 'pallu',
      d: view === 'front' ? `M ${CX - 60} 76 L ${CX - 26} 68 L ${CX + 74} 248 L ${CX + 50} 270 Z` : `M ${CX - 62} 76 L ${CX - 22} 68 L ${CX - 6} 330 L ${CX - 74} 342 Z`,
    });
  } else if (garment === 'trouser') {
    const bottom = length === 'calf' ? 360 : 388;
    const outer = [54, 62, 76][fitW];
    const legW = [38, 48, 64][fitW];
    body.push(`M ${CX - 58} 176 L ${CX + 58} 176 L ${CX + outer} ${bottom} L ${CX + outer - legW} ${bottom} L ${CX + 3} 252 L ${CX - 3} 252 L ${CX - outer + legW} ${bottom} L ${CX - outer} ${bottom} Z`);
    neckDetail = `M ${CX - 58} 176 L ${CX + 58} 176 L ${CX + 58} 190 L ${CX - 58} 190 Z`;
  } else {
    // accessory: stole draped over the form
    body.push(`M ${CX - 42} 66 Q ${CX} 58 ${CX + 42} 66 L ${CX + 56} 92 L ${CX - 56} 92 Z`);
    body.push(`M ${CX - 58} 84 L ${CX - 26} 80 L ${CX - 32} 336 L ${CX - 70} 340 Z`);
    body.push(`M ${CX + 26} 80 L ${CX + 58} 84 L ${CX + 70} 300 L ${CX + 34} 304 Z`);
  }
  return { body, sleeves, extra, hem, neckDetail };
}

function Pattern({ id, kind, base }: { id: string; kind: string; base: string }) {
  const dark = luminance(base) < 0.55;
  const ink = dark ? lighten(base, 0.55) : darken(base, 0.35);
  const gold = '#D9B65E';
  switch (kind) {
    case 'floral':
      return (
        <pattern id={id} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="13" cy="8.5" rx="2.4" ry="4.2" fill={ink} opacity="0.55" transform={`rotate(${a} 13 13)`} />)}
          <circle cx="13" cy="13" r="1.8" fill={gold} opacity="0.8" />
          <circle cx="0" cy="0" r="1.2" fill={ink} opacity="0.4" />
        </pattern>
      );
    case 'ikat':
      return (
        <pattern id={id} width="28" height="36" patternUnits="userSpaceOnUse">
          <path d="M14 2 L26 18 L14 34 L2 18 Z" fill="none" stroke={ink} strokeWidth="3" opacity="0.5" strokeDasharray="5 2" />
          <path d="M14 10 L20 18 L14 26 L8 18 Z" fill={ink} opacity="0.35" />
        </pattern>
      );
    case 'stripes':
      return (
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="4" height="14" fill={ink} opacity="0.4" />
          <rect x="8" width="1.2" height="14" fill={gold} opacity="0.6" />
        </pattern>
      );
    case 'motif':
      return (
        <pattern id={id} width="30" height="34" patternUnits="userSpaceOnUse">
          <path d="M10 22 C2 16 6 4 14 6 C20 8 18 16 12 16 C9 16 9 12 12 12" fill="none" stroke={ink} strokeWidth="1.6" opacity="0.6" />
          <circle cx="24" cy="28" r="1.6" fill={gold} opacity="0.7" />
        </pattern>
      );
    case 'chikankari':
      return (
        <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="11" cy="11" r="4" fill="none" stroke={dark ? '#fff' : darken(base, 0.18)} strokeWidth="0.9" opacity="0.6" />
          {[0, 90, 180, 270].map((a) => <circle key={a} cx="11" cy="4" r="1" fill={dark ? '#fff' : darken(base, 0.2)} opacity="0.6" transform={`rotate(${a} 11 11)`} />)}
        </pattern>
      );
    case 'brocade':
      return (
        <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M10 0 L20 10 L10 20 L0 10 Z" fill="none" stroke={gold} strokeWidth="0.8" opacity="0.65" />
          <circle cx="10" cy="10" r="1.6" fill={gold} opacity="0.8" />
        </pattern>
      );
    case 'embroidered':
      return (
        <pattern id={id} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M12 6 C15 9 15 15 12 18 C9 15 9 9 12 6Z" fill={gold} opacity="0.55" />
          <circle cx="2" cy="2" r="1.2" fill={gold} opacity="0.7" />
        </pattern>
      );
    default:
      return null;
  }
}

function GarmentArtImpl(props: GarmentSpec & { className?: string; title?: string; showForm?: boolean; background?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const garment = GARMENTS.includes(props.garment) ? props.garment : 'kurti';
  const d = DEFAULTS[garment];
  const view = props.view ?? 'front';
  const spec = {
    garment, view,
    neckline: props.neckline ?? d.neckline ?? 'round',
    sleeve: props.sleeve ?? d.sleeve ?? 'none',
    length: props.length ?? d.length ?? 'knee',
    fit: props.fit ?? d.fit ?? 'regular',
    style: props.style,
  };
  const color = /^#[0-9a-f]{3,6}$/i.test(props.color) ? props.color : '#6E1F2E';
  const pattern = props.pattern ?? 'solid';
  const embroidery = props.embroidery ?? (pattern === 'embroidered' ? 'allover' : 'none');
  const fabric = props.fabric ?? 'cotton';
  const sheen = fabric === 'silk' || fabric === 'brocade' ? 0.32 : fabric === 'velvet' ? 0.12 : fabric === 'organza' || fabric === 'georgette' || fabric === 'chanderi' ? 0.22 : 0.1;
  const sheer = fabric === 'organza' || fabric === 'chanderi' ? 0.88 : 1;
  const base = fabric === 'velvet' ? darken(color, 0.12) : color;
  const shapes = buildShapes(spec);
  const patId = `p${uid}`;
  const embId = `e${uid}`;
  const shadeId = `s${uid}`;
  const sheenId = `h${uid}`;
  const texId = `t${uid}`;
  const accent = luminance(base) > 0.75 ? '#B8913A' : '#D9B65E';
  const borderColor = pattern === 'border' ? (luminance(base) > 0.7 ? '#B8913A' : lighten(base, 0.7)) : accent;
  const hasPattern = !['solid', 'border'].includes(pattern) && pattern !== 'embroidered';
  const matte = ['cotton', 'linen', 'khadi'].includes(fabric);
  const all = [...shapes.sleeves, ...shapes.body];
  const { half, depth } = neckShape(spec.neckline, view);

  return (
    <svg viewBox="0 0 300 400" className={props.className} role="img" aria-label={props.title ?? `${garment} illustration`}>
      <defs>
        <linearGradient id={shadeId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.22" />
          <stop offset="0.38" stopColor="#000" stopOpacity="0" />
          <stop offset="0.62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.26" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.42" stopColor="#fff" stopOpacity={sheen} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <pattern id={texId} width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0 L4 4" stroke="#000" strokeOpacity="0.05" strokeWidth="1" />
        </pattern>
        <Pattern id={patId} kind={pattern} base={base} />
        {embroidery === 'allover' && <Pattern id={embId} kind="embroidered" base={base} />}
        <radialGradient id={`bg${uid}`} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor={lighten(color, 0.86)} />
          <stop offset="1" stopColor={lighten(color, 0.72)} />
        </radialGradient>
      </defs>

      {props.background !== false && <rect width="300" height="400" fill={`url(#bg${uid})`} />}

      {props.showForm !== false && (
        <g aria-hidden>
          <ellipse cx={CX} cy="392" rx="46" ry="5" fill="#000" opacity="0.07" />
          <rect x={CX - 2.5} y="240" width="5" height="148" fill="#B9AC97" />
          <ellipse cx={CX} cy="34" rx="9" ry="5" fill="#CDBFA9" />
          <path d={`M ${CX - 13} 38 L ${CX + 13} 38 L ${CX + 15} 64 L ${CX - 15} 64 Z`} fill="#E3D8C6" />
          <path d={`M ${CX - 15} 62 Q ${CX - 60} 66 ${CX - 62} 80 Q ${CX - 64} 110 ${CX - 52} 140 Q ${CX - 46} 175 ${CX - 50} 190 Q ${CX - 64} 225 ${CX - 60} 246 L ${CX + 60} 246 Q ${CX + 64} 225 ${CX + 50} 190 Q ${CX + 46} 175 ${CX + 52} 140 Q ${CX + 64} 110 ${CX + 62} 80 Q ${CX + 60} 66 ${CX + 15} 62 Z`} fill="#E8DFD0" stroke="#D6C9B3" strokeWidth="1" />
        </g>
      )}

      <g opacity={sheer}>
        {all.map((p, i) => <path key={i} d={p} fill={base} />)}
        {matte && all.map((p, i) => <path key={`t${i}`} d={p} fill={`url(#${texId})`} />)}
        {hasPattern && all.map((p, i) => <path key={`p${i}`} d={p} fill={`url(#${patId})`} />)}
        {embroidery === 'allover' && shapes.body.map((p, i) => <path key={`e${i}`} d={p} fill={`url(#${embId})`} />)}
        {all.map((p, i) => <path key={`s${i}`} d={p} fill={`url(#${shadeId})`} />)}
        {all.map((p, i) => <path key={`h${i}`} d={p} fill={`url(#${sheenId})`} />)}
        {all.map((p, i) => <path key={`o${i}`} d={p} fill="none" stroke={darken(base, 0.3)} strokeOpacity="0.35" strokeWidth="1" />)}
      </g>

      {/* skirt folds */}
      {['dress', 'lehenga', 'saree'].includes(garment) && (
        <g stroke={darken(base, 0.35)} strokeOpacity="0.28" strokeWidth="1.4" fill="none">
          {(garment === 'saree' ? [-16, -8, 0, 8, 16] : [-50, -20, 20, 50]).map((o) => (
            <path key={o} d={`M ${CX + o * 0.3} ${garment === 'dress' ? 180 : 175} Q ${CX + o * 0.8} 290 ${CX + o * (garment === 'saree' ? 1.2 : 1.6)} 380`} />
          ))}
        </g>
      )}

      {shapes.hem && pattern === 'border' && <path d={shapes.hem} stroke={borderColor} strokeWidth="9" fill="none" opacity="0.9" />}
      {shapes.hem && embroidery !== 'none' && <path d={shapes.hem} stroke={accent} strokeWidth="2.5" strokeDasharray="1 5" strokeLinecap="round" fill="none" />}

      {shapes.extra.map((e, i) => (
        <g key={i}>
          <path d={e.d} fill={e.kind === 'dupatta' ? lighten(base, 0.25) : base} opacity={e.kind === 'dupatta' ? 0.72 : 1} />
          {hasPattern && <path d={e.d} fill={`url(#${patId})`} />}
          <path d={e.d} fill={`url(#${sheenId})`} />
          <path d={e.d} fill="none" stroke={pattern === 'border' || garment === 'saree' ? borderColor : accent} strokeWidth={garment === 'saree' ? 5 : 2} opacity="0.85" />
        </g>
      ))}

      {/* collars, plackets, buttons */}
      {spec.neckline === 'mandarin' && ['kurti', 'jacket', 'shirt'].includes(garment) && (
        <path d={`M ${CX - half} 64 Q ${CX} 70 ${CX + half} 64 L ${CX + half - 1} 54 Q ${CX} 60 ${CX - half + 1} 54 Z`} fill={darken(base, 0.12)} />
      )}
      {spec.neckline === 'collar' && garment === 'shirt' && (
        <g fill={lighten(base, 0.08)} stroke={darken(base, 0.3)} strokeOpacity="0.4">
          <path d={`M ${CX - half} 62 L ${CX - 4} ${view === 'front' ? 86 : 70} L ${CX - 30} 82 Z`} />
          <path d={`M ${CX + half} 62 L ${CX + 4} ${view === 'front' ? 86 : 70} L ${CX + 30} 82 Z`} />
        </g>
      )}
      {view === 'front' && (garment === 'shirt' || garment === 'jacket') && (
        <g>
          <line x1={CX} y1={depth} x2={CX} y2={(LENGTH_Y[spec.length] ?? 300) - 4} stroke={darken(base, 0.35)} strokeOpacity="0.45" />
          {Array.from({ length: 6 }, (_, i) => depth + 14 + i * 26).filter((y) => y < (LENGTH_Y[spec.length] ?? 300) - 10).map((y) => (
            <circle key={y} cx={CX + 5} cy={y} r="2.6" fill={garment === 'jacket' ? '#D9B65E' : lighten(base, 0.6)} />
          ))}
        </g>
      )}
      {shapes.neckDetail && <path d={shapes.neckDetail} fill={darken(base, 0.15)} />}
      {embroidery === 'neck' || embroidery === 'allover' || pattern === 'embroidered' ? (
        garment !== 'trouser' && garment !== 'accessory' && (
          <path d={`M ${CX - half - 6} 66 ${view === 'front' && (spec.neckline === 'v' || spec.neckline === 'collar') ? `L ${CX} ${depth + 10} L ${CX + half + 6} 66` : `Q ${CX} ${2 * depth - 50} ${CX + half + 6} 66`}`} stroke={accent} strokeWidth="5" strokeDasharray="0.1 6" strokeLinecap="round" fill="none" />
        )
      ) : null}

      {garment === 'accessory' && (
        <g stroke={accent} strokeWidth="1.5">
          {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={CX - 68 + i * 8} y1="340" x2={CX - 69 + i * 8} y2="354" />)}
          {[0, 1, 2, 3, 4].map((i) => <line key={`r${i}`} x1={CX + 36 + i * 8} y1="304" x2={CX + 37 + i * 8} y2="318" />)}
        </g>
      )}
    </svg>
  );
}

export const GarmentArt = memo(GarmentArtImpl);

/** Parses demo image URLs: art:<garment>:<hex>:<pattern>[:back] and art:avatar:<hex>:<letter>. */
export function parseArt(url: string) {
  const [, kind, color, a, b] = url.split(':');
  if (kind === 'avatar') return { avatar: true as const, color, letter: a ?? 'L' };
  return { avatar: false as const, spec: { garment: kind as Garment, color, pattern: a, view: (b === 'back' ? 'back' : 'front') as View } };
}
