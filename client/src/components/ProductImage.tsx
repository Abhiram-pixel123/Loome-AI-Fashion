import clsx from 'clsx';
import { GarmentArt, parseArt } from '../features/studio/GarmentArt';

/** Renders uploaded photos, or generated illustrations for demo "art:" images. */
export function ProductImage({ url, alt, className }: { url?: string | null; alt: string; className?: string }) {
  if (url?.startsWith('art:')) {
    const p = parseArt(url);
    if (!p.avatar) return <GarmentArt {...p.spec} className={clsx('h-full w-full', className)} title={alt} />;
  }
  if (!url) return <div className={clsx('h-full w-full bg-paper-2', className)} aria-label={alt} />;
  return <img src={url} alt={alt} loading="lazy" decoding="async" className={clsx('h-full w-full object-cover', className)} />;
}

export function Avatar({ url, name, className = 'h-10 w-10' }: { url?: string | null; name: string; className?: string }) {
  if (url && !url.startsWith('art:')) return <img src={url} alt="" className={clsx('rounded-full object-cover', className)} />;
  const color = url?.startsWith('art:') ? parseArt(url).color ?? '#6E1F2E' : '#6E1F2E';
  return (
    <span aria-hidden className={clsx('inline-flex shrink-0 items-center justify-center rounded-full font-display text-white', className)} style={{ background: color }}>
      {name.trim()[0]?.toUpperCase()}
    </span>
  );
}
