import produtosJson from '../src/data/produtos.json';
import lojasJson from '../src/data/lojas.json';
import type { Produto, Oferta } from './tipos';

export const produtos = produtosJson as unknown as Produto[];
const lojas = lojasJson as Record<string, { nome: string; precoAutomatico: boolean }>;

const porId = new Map(produtos.map((p) => [p.id, p]));

export const acharProduto = (id: string) => porId.get(id);
export const acharOferta = (id: string, loja: string): Oferta | undefined =>
  porId.get(id)?.ofertas.find((o) => o.loja === loja);
export const nomeLoja = (loja: string) => lojas[loja]?.nome ?? loja;
export const precoAutomatico = (loja: string) => lojas[loja]?.precoAutomatico ?? false;

// Todas as ofertas reais (sem os produtos de exemplo da prévia).
export const ofertasReais = () =>
  produtos
    .filter((p) => !p.exemplo)
    .flatMap((p) => p.ofertas.map((o) => ({ produto: p, oferta: o })));
