import { departamentosComProdutos, videosComProdutos } from '../lib/catalogo';
import { site } from '../lib/site';

export function GET() {
  const caminhos = [
    '/',
    '/videos/',
    '/sobre/',
    ...departamentosComProdutos().map((d) => `/categoria/${d.slug}/`),
    ...videosComProdutos().map((v) => `/video/${v.slug}/`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${caminhos.map((c) => `  <url><loc>${site.url}${c}</loc></url>`).join('\n')}
</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
