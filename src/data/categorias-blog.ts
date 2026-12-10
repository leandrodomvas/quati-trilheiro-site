// Categorias do blog. São diferentes das categorias da vitrine (que são tipos de produto):
// aqui é o tipo de ajuda que o artigo dá. Categoria sem artigo publicado fica escondida.
export const categoriasBlog = [
  {
    slug: 'como-escolher',
    nome: 'Como escolher',
    descricao: 'Guias para escolher cada equipamento sem cair em ficha técnica bonita e produto ruim.',
  },
  {
    slug: 'comparativos',
    nome: 'Comparativos',
    descricao: 'Barato contra caro, modelo contra modelo: onde vale pagar mais e onde não vale.',
  },
  {
    slug: 'primeira-trilha',
    nome: 'Primeira trilha',
    descricao: 'O que levar, o que vestir e o que evitar quando você está começando.',
  },
  {
    slug: 'cuidados-e-manutencao',
    nome: 'Cuidados e manutenção',
    descricao: 'Como limpar, guardar e fazer o equipamento durar mais.',
  },
  {
    slug: 'seguranca',
    nome: 'Segurança',
    descricao: 'Primeiros socorros, navegação e os itens que não podem faltar.',
  },
] as const;

export type CategoriaBlog = (typeof categoriasBlog)[number];
export const SLUGS_CATEGORIAS_BLOG = categoriasBlog.map((c) => c.slug) as [string, ...string[]];
export const categoriaBlogPorSlug = (slug: string) => categoriasBlog.find((c) => c.slug === slug);
