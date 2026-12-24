// sitemap.xml (index) + sitemap-N.xml (<= 45,000 urls each) + robots.txt
import fs from 'node:fs';
import path from 'node:path';

const xesc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const SITEMAP_MAX = 45000;

export function writeSitemaps(urls, outDir, siteUrl = 'https://namesince.com') {
  siteUrl = siteUrl.replace(/\/$/, '');
  const abs = loc => (/^https?:/.test(loc) ? loc : siteUrl + (loc.startsWith('/') ? '' : '/') + loc);
  const files = [];
  const chunks = [];
  for (let i = 0; i < urls.length; i += SITEMAP_MAX) chunks.push(urls.slice(i, i + SITEMAP_MAX));
  if (!chunks.length) chunks.push([]);
  const index = [];
  chunks.forEach((chunk, i) => {
    const name = `sitemap-${i + 1}.xml`;
    const body = chunk.map(u => `<url><loc>${xesc(abs(u.loc))}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n');
    fs.writeFileSync(path.join(outDir, name), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
    files.push(name);
    const lm = chunk.reduce((m, u) => (u.lastmod && u.lastmod > m ? u.lastmod : m), '');
    index.push(`<sitemap><loc>${xesc(`${siteUrl}/${name}`)}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}</sitemap>`);
  });
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${index.join('\n')}\n</sitemapindex>\n`);
  fs.writeFileSync(path.join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  files.push('sitemap.xml', 'robots.txt');
  return files;
}
