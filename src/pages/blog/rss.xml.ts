import { posts } from '../../lib/blog';
import { site } from '../../lib/site';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Feed RSS do blog (para leitores de feed e para avisar o Google de artigo novo).
export async function GET() {
  const lista = (await posts()).slice(0, 30);
  const itens = lista
    .map((p) => {
      const url = `${site.url}/blog/${p.id}/`;
      return `    <item>
      <title>${esc(p.data.titulo)}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <description>${esc(p.data.descricao)}</description>
      <pubDate>${p.data.data.toUTCString()}</pubDate>
    </item>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Blog ${esc(site.nome)}</title>
    <link>${site.url}/blog/</link>
    <description>Guias e comparativos de equipamento de trilha e camping leve.</description>
    <language>pt-BR</language>
${itens}
  </channel>
</rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
