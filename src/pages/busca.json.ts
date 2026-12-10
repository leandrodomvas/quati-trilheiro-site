import { produtos, nomeDoTipo } from '../lib/catalogo';
import { departamentoPorSlug } from '../data/categorias';
import { posts } from '../lib/blog';
import { categoriaBlogPorSlug } from '../data/categorias-blog';

// Índice pequeno para a busca (gerado no build, sem servidor): produtos e artigos do blog.
export async function GET() {
  const indiceProdutos = produtos.map((p) => ({
    id: p.id,
    nome: p.nome,
    marca: p.marca ?? '',
    tipo: nomeDoTipo(p.departamento, p.tipo),
    departamento: departamentoPorSlug(p.departamento)?.nome ?? '',
    imagem: p.imagem,
    url: `/categoria/${p.departamento}/#${p.id}`,
  }));
  const indicePosts = (await posts()).map((p) => ({
    id: `blog-${p.id}`,
    nome: p.data.titulo,
    marca: p.data.tags.join(' '),
    tipo: `Artigo · ${categoriaBlogPorSlug(p.data.categoria)?.nome ?? 'Blog'}`,
    departamento: p.data.descricao,
    imagem: '/img/quati.jpg',
    url: `/blog/${p.id}/`,
  }));
  return new Response(JSON.stringify([...indiceProdutos, ...indicePosts]), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
