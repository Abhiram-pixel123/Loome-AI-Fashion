import crypto from 'node:crypto';
export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 60);
export const uniqueSlug = (s: string) => `${slugify(s)}-${crypto.randomBytes(3).toString('hex')}`;
