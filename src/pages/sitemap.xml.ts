import { departamentosComProdutos, videosComProdutos } from '../lib/catalogo';
import { posts, categoriasComPosts, dataIso } from '../lib/blog';
import { site } from '../lib/site';

export async function GET() {
  const lista = await posts();
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: '/' },
    { loc: '/videos/' },
    { loc: '/sobre/' },
    { loc: '/privacidade/' },
    ...departamentosComProdutos().map((d) => ({ loc: `/categoria/${d.slug}/` })),
    ...videosComProdutos().map((v) => ({ loc: `/video/${v.slug}/` })),
  ];
  // O blog só entra no mapa quando tem artigo publicado.
  if (lista.length > 0) {
    urls.push({ loc: '/blog/', lastmod: dataIso(lista[0].data.atualizado ?? lista[0].data.data) });
    (await categoriasComPosts()).forEach((c) => urls.push({ loc: `/blog/categoria/${c.slug}/` }));
    lista.forEach((p) => urls.push({ loc: `/blog/${p.id}/`, lastmod: dataIso(p.data.atualizado ?? p.data.data) }));
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((u) => `  <url><loc>${site.url}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
  .join('\n')}
</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
