import { getCollection, type CollectionEntry } from 'astro:content';
import { modoExemplo } from './catalogo';
import { categoriasBlog } from '../data/categorias-blog';
import cursosBrutos from '../data/cursos.json';

export type Post = CollectionEntry<'blog'>;

export type Curso = { id: string; nome: string; descricao: string; link: string; preco?: string; botao?: string };
export const cursos = cursosBrutos as Curso[];
export const cursoPorId = (id?: string) => (id ? cursos.find((c) => c.id === id) : undefined);

/** Artigos visíveis, do mais novo para o mais antigo.
 *  Rascunho só aparece no computador (npm run dev); exemplo só na prévia (EXEMPLOS=1). */
export async function posts(): Promise<Post[]> {
  const todos = await getCollection('blog', ({ data }) => {
    if (data.exemplo && !modoExemplo) return false;
    if (data.rascunho && import.meta.env.PROD) return false;
    return true;
  });
  return todos.sort((a, b) => b.data.data.valueOf() - a.data.data.valueOf());
}

export async function categoriasComPosts() {
  const lista = await posts();
  return categoriasBlog.filter((c) => lista.some((p) => p.data.categoria === c.slug));
}

/** Até `n` artigos parecidos: mesma categoria e tags em comum primeiro. */
export function relacionados(post: Post, todos: Post[], n = 3): Post[] {
  return todos
    .filter((p) => p.id !== post.id)
    .map((p) => {
      let pontos = p.data.categoria === post.data.categoria ? 2 : 0;
      pontos += p.data.tags.filter((t) => post.data.tags.includes(t)).length;
      if (post.data.video && p.data.video === post.data.video) pontos += 3;
      return { p, pontos };
    })
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || b.p.data.data.valueOf() - a.p.data.data.valueOf())
    .slice(0, n)
    .map((x) => x.p);
}

const fmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const formatarData = (d: Date) => fmt.format(d);
export const dataIso = (d: Date) => d.toISOString().slice(0, 10);

/** Minutos de leitura (200 palavras por minuto). */
export const tempoLeitura = (texto = '') => Math.max(1, Math.round(texto.trim().split(/\s+/).length / 200));
