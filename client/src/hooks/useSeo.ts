import { useEffect } from 'react';

/** Per-page title/description/Open Graph tags for public pages. */
export function useSeo(title: string, description?: string) {
  useEffect(() => {
    document.title = title.includes('LOOME') ? title : `${title} · LOOME`;
    const set = (sel: string, attr: string, val: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(sel);
      if (!el) {
        el = document.createElement('meta');
        const [k, v] = sel.replace(/[[\]"]/g, '').split('=');
        el.setAttribute(k, v);
        document.head.appendChild(el);
      }
      el.setAttribute(attr, val);
    };
    set('meta[property="og:title"]', 'content', document.title);
    if (description) {
      set('meta[name="description"]', 'content', description);
      set('meta[property="og:description"]', 'content', description);
    }
  }, [title, description]);
}
