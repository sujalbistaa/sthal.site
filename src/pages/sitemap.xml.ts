import type { APIRoute } from 'astro';
const pages = ['/', '/atlas/', '/studies/', '/method/', '/about/', '/request/'];
// A sitemap needs full addresses, so it is empty until the site has one.
export const GET: APIRoute = ({ site }) =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${site ? pages.map((p) => `<url><loc>${new URL(p, site).href}</loc></url>`).join('') : ''}</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
