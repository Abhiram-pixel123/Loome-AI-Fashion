// Browsing load: product lists (filters, search), product pages, designer pages, through nginx.
import autocannon from 'autocannon';
// usage: BASE=http://localhost:8080 CONN=64 DUR=20 node browse.mjs
const base = process.env.BASE ?? 'http://127.0.0.1:8080';
const list = await (await fetch(base + '/api/products?pageSize=48')).json();
const slugs = list.items.map((p) => p.slug);
const designers = (await (await fetch(base + '/api/designers?pageSize=20')).json()).items.map((d) => d.slug);
const paths = [
  '/api/products?sort=newest', '/api/products?category=sarees', '/api/products?q=silk', '/api/products?sort=rating&minRating=4',
  '/api/products?maxPrice=5000&customizable=true', '/api/designers?verified=true', '/api/categories',
  ...slugs.slice(0, 12).map((s) => `/api/products/${s}`), ...designers.slice(0, 4).map((s) => `/api/designers/${s}`),
];
let i = 0;
const r = await autocannon({
  url: base, connections: Number(process.env.CONN ?? 64), duration: Number(process.env.DUR ?? 20), pipelining: 1,
  requests: [{ setupRequest: (req) => ({ ...req, path: paths[i++ % paths.length] }) }],
});
console.log(JSON.stringify({
  label: process.env.LABEL, rps: Math.round(r.requests.average), p50: r.latency.p50, p97_5: r.latency.p97_5, p99: r.latency.p99,
  ok2xx: r['2xx'], non2xx: r.non2xx, errors: r.errors, timeouts: r.timeouts,
}));
