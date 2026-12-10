import produtosBrutos from '../data/produtos.json';
import videosBrutos from '../data/videos.json';
import lojas from '../data/lojas.json';
import { departamentos, type Departamento } from '../data/categorias';

export type LojaId = keyof typeof lojas;

export type Oferta = {
  loja: LojaId;
  link: string;
  url?: string;
  ref?: { shopId?: string; itemId?: string; item?: string; produto?: string };
  precoManual?: { valor: number; original?: number; em: string };
  precoExemplo?: { valor: number; original?: number };
};

export type Selo = 'aprovado' | 'vale-o-preco' | 'atencao' | 'nao-compraria';

export type Produto = {
  id: string;
  exemplo?: boolean;
  nome: string;
  marca?: string;
  departamento: string;
  tipo: string;
  imagem: string;
  selo?: Selo | null;
  resumo: string;
  paraQuem?: string;
  videos: string[];
  destaque?: boolean;
  adicionadoEm: string;
  ofertas: Oferta[];
};

export type Video = {
  slug: string;
  titulo: string;
  youtubeId: string;
  publicadoEm: string;
  resumo: string;
};

// Produtos de exemplo só entram na prévia (EXEMPLOS=1). No site de verdade, nunca.
const mostrarExemplos = process.env.EXEMPLOS === '1';
export const modoExemplo = mostrarExemplos;

export const produtos: Produto[] = (produtosBrutos as Produto[]).filter(
  (p) => mostrarExemplos || !p.exemplo,
);

export const videos: Video[] = videosBrutos as Video[];

export const nomeLoja = (id: string) => (lojas as Record<string, { nome: string }>)[id]?.nome ?? 'Loja';
export const verNa = (id: string) => (lojas as Record<string, { botao: string }>)[id]?.botao ?? 'Ver na loja';

export const selos: Record<Selo, { texto: string; explica: string }> = {
  aprovado: { texto: 'Aprovado', explica: 'O Quati indica sem ressalva.' },
  'vale-o-preco': { texto: 'Vale o preço?', explica: 'Bom, mas depende do quanto você vai usar.' },
  atencao: { texto: 'Atenção', explica: 'Tem um porém importante. Leia antes de comprar.' },
  'nao-compraria': { texto: 'Não compraria', explica: 'O Quati não compraria, mas você pode discordar: o link está aqui.' },
};

// Todo produto tem botão de compra, inclusive "Não compraria": é a opinião do Quati,
// e a pessoa pode discordar (decisão do Leandro, 10/12/2026).
export const temCompra = (p: Produto) => p.ofertas.length > 0;

export const produtosDoDepartamento = (slug: string) => produtos.filter((p) => p.departamento === slug);

export const departamentosComProdutos = (): Departamento[] =>
  departamentos.filter((d) => produtosDoDepartamento(d.slug).length > 0);

export const tiposComProdutos = (d: Departamento) =>
  d.tipos.filter((t) => produtos.some((p) => p.departamento === d.slug && p.tipo === t.slug));

export const produtosDoVideo = (slug: string) => produtos.filter((p) => p.videos.includes(slug));

export const videosComProdutos = () => videos.filter((v) => produtosDoVideo(v.slug).length > 0);

export const videoPorSlug = (slug: string) => videos.find((v) => v.slug === slug);

export const nomeDoTipo = (dep: string, tipo: string) =>
  departamentos.find((d) => d.slug === dep)?.tipos.find((t) => t.slug === tipo)?.nome ?? '';

export const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Link de saída: passa pelo Worker, que conta o clique e manda para a loja.
export const linkSaida = (p: Produto, o: Oferta, origem: string) =>
  `/ir/${p.id}/${o.loja}?de=${encodeURIComponent(origem)}`;
