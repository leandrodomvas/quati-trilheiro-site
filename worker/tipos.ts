export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  SITE_URL: string;
  // Segredos (Configurações do Worker > Variáveis e segredos)
  PAINEL_SENHA?: string;
  SHOPEE_APP_ID?: string;
  SHOPEE_SECRET?: string;
  ML_CLIENT_ID?: string;
  ML_CLIENT_SECRET?: string;
}

export type LojaId = 'shopee' | 'mercadolivre' | 'amazon' | 'decathlon' | 'outra';

export interface Oferta {
  loja: LojaId;
  link: string;
  url?: string;
  ref?: { shopId?: string; itemId?: string; item?: string; produto?: string };
  precoManual?: { valor: number; original?: number; em: string };
  precoExemplo?: { valor: number; original?: number };
}

export interface Produto {
  id: string;
  exemplo?: boolean;
  nome: string;
  ofertas: Oferta[];
  selo?: string | null;
}

export interface LinhaPreco {
  chave: string;
  produto: string;
  loja: string;
  preco: number | null;
  preco_max: number | null;
  preco_original: number | null;
  disponivel: number;
  verificado_em: string | null;
  fonte: string | null;
  erro: string | null;
  tentativa_em: string | null;
}
