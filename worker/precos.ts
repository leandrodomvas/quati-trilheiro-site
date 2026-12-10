import type { Env, LinhaPreco, Oferta, Produto } from './tipos';
import { ofertasReais, precoAutomatico } from './catalogo';
import { gravarConfig, lerConfig } from './banco';

// Regras de credibilidade do preço:
// - Shopee e Mercado Livre: conferido automaticamente a cada 4 h; some depois de 24 h sem conferir.
// - Outras lojas (preço digitado à mão): some depois de 48 h.
// Sem preço válido, a página mostra "Confira o preço na loja". Nunca um preço velho.
export const VALIDADE_AUTO_H = 24;
export const VALIDADE_MANUAL_H = 48;

const fusoSP = 'America/Sao_Paulo';

// ---------- Leitura (para as páginas) ----------

let cache: { quando: number; mapa: Map<string, LinhaPreco> } | null = null;

export async function carregarPrecos(env: Env): Promise<Map<string, LinhaPreco>> {
  if (cache && Date.now() - cache.quando < 5 * 60 * 1000) return cache.mapa;
  const { results } = await env.DB.prepare('SELECT * FROM precos').all<LinhaPreco>();
  const mapa = new Map(results.map((r) => [r.chave, r]));
  cache = { quando: Date.now(), mapa };
  return mapa;
}

export function limparCache() {
  cache = null;
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const horasDesde = (iso: string, agora: number) => (agora - new Date(iso).getTime()) / 3_600_000;

function quando(iso: string, agora: number): string {
  const d = new Date(iso);
  const dia = (x: Date) => x.toLocaleDateString('pt-BR', { timeZone: fusoSP });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: fusoSP, hour: '2-digit', minute: '2-digit' });
  const hoje = new Date(agora);
  const ontem = new Date(agora - 86_400_000);
  if (dia(d) === dia(hoje)) return `conferido hoje às ${hora}`;
  if (dia(d) === dia(ontem)) return `conferido ontem às ${hora}`;
  return `conferido em ${d.toLocaleDateString('pt-BR', { timeZone: fusoSP, day: '2-digit', month: '2-digit' })}`;
}

/** HTML do preço para colocar na página, ou null se não houver preço confiável. */
export function htmlDoPreco(oferta: Oferta, linha: LinhaPreco | undefined, agora = Date.now()): string | null {
  if (linha?.verificado_em && horasDesde(linha.verificado_em, agora) <= VALIDADE_AUTO_H) {
    if (!linha.disponivel) {
      return `<span class="preco-indisponivel">Sem estoque na última conferência</span><span class="preco-quando">${quando(linha.verificado_em, agora)}</span>`;
    }
    if (linha.preco != null) {
      const aPartir = linha.preco_max != null && linha.preco_max > linha.preco;
      const antes =
        linha.preco_original && linha.preco_original > linha.preco
          ? `<s class="preco-antes">${brl(linha.preco_original)}</s>`
          : '';
      return `<span class="preco-valor">${aPartir ? '<small>a partir de</small> ' : ''}${brl(linha.preco)}</span>${antes}<span class="preco-quando">${quando(linha.verificado_em, agora)}</span>`;
    }
  }
  const m = oferta.precoManual;
  if (m && horasDesde(m.em, agora) <= VALIDADE_MANUAL_H) {
    const antes = m.original && m.original > m.valor ? `<s class="preco-antes">${brl(m.original)}</s>` : '';
    return `<span class="preco-valor">${brl(m.valor)}</span>${antes}<span class="preco-quando">${quando(m.em, agora)}</span>`;
  }
  return null;
}

// ---------- Atualização (cron a cada 4 h) ----------

type Resultado = { preco: number | null; precoMax?: number | null; original?: number | null; disponivel: boolean };

async function sha256Hex(texto: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Pega shopId e itemId do link da Shopee (shopee.com.br/nome-i.SHOP.ITEM ou /product/SHOP/ITEM). */
export function idsShopee(o: Oferta): { shopId: string; itemId: string } | null {
  if (o.ref?.shopId && o.ref?.itemId) return { shopId: o.ref.shopId, itemId: o.ref.itemId };
  for (const u of [o.url, o.link]) {
    if (!u) continue;
    const a = u.match(/-i\.(\d+)\.(\d+)/) || u.match(/\/product\/(\d+)\/(\d+)/);
    if (a) return { shopId: a[1], itemId: a[2] };
  }
  return null;
}

async function precoShopee(env: Env, o: Oferta): Promise<Resultado> {
  if (!env.SHOPEE_APP_ID || !env.SHOPEE_SECRET) throw new Error('Shopee sem App ID/Secret configurados');
  const ids = idsShopee(o);
  if (!ids) throw new Error('Link da Shopee sem shopId/itemId: coloque o link completo do produto em "url"');
  const query = `{productOfferV2(shopId:${ids.shopId},itemId:${ids.itemId}){nodes{itemId price priceMin priceMax productName}}}`;
  const payload = JSON.stringify({ query });
  const ts = Math.floor(Date.now() / 1000).toString();
  const assinatura = await sha256Hex(env.SHOPEE_APP_ID + ts + payload + env.SHOPEE_SECRET);
  const r = await fetch('https://open-api.affiliate.shopee.com.br/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `SHA256 Credential=${env.SHOPEE_APP_ID}, Timestamp=${ts}, Signature=${assinatura}`,
    },
    body: payload,
  });
  const j = (await r.json()) as {
    data?: { productOfferV2?: { nodes?: { price?: string; priceMin?: string; priceMax?: string }[] } };
    errors?: { message: string }[];
  };
  if (j.errors?.length) throw new Error(`Shopee: ${j.errors[0].message}`);
  const n = j.data?.productOfferV2?.nodes?.[0];
  if (!n) return { preco: null, disponivel: false }; // produto saiu do ar ou do programa de afiliados
  const min = Number(n.priceMin ?? n.price);
  const max = Number(n.priceMax ?? n.price);
  return { preco: isFinite(min) ? min : null, precoMax: isFinite(max) ? max : null, disponivel: true };
}

/** Pega o código do anúncio (MLB123...) ou do produto de catálogo (/p/MLB123...). */
export function idMercadoLivre(o: Oferta): { tipo: 'item' | 'produto'; id: string } | null {
  if (o.ref?.produto) return { tipo: 'produto', id: o.ref.produto };
  if (o.ref?.item) return { tipo: 'item', id: o.ref.item };
  for (const u of [o.url, o.link]) {
    if (!u) continue;
    const p = u.match(/\/p\/(MLB\d+)/i);
    if (p) return { tipo: 'produto', id: p[1].toUpperCase() };
    const i = u.match(/MLB-?(\d{6,})/i);
    if (i) return { tipo: 'item', id: `MLB${i[1]}` };
  }
  return null;
}

async function tokenMercadoLivre(env: Env): Promise<string> {
  const acesso = await lerConfig(env, 'ml_access');
  const expira = Number((await lerConfig(env, 'ml_expira')) ?? 0);
  if (acesso && Date.now() < expira - 5 * 60 * 1000) return acesso;
  const refresh = await lerConfig(env, 'ml_refresh');
  if (!refresh || !env.ML_CLIENT_ID || !env.ML_CLIENT_SECRET) {
    throw new Error('Mercado Livre não conectado: use o botão "Conectar o Mercado Livre" no painel');
  }
  const r = await fetch('https://api.mercadolibre.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.ML_CLIENT_ID,
      client_secret: env.ML_CLIENT_SECRET,
      refresh_token: refresh,
    }),
  });
  const j = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; message?: string };
  if (!j.access_token) throw new Error(`Mercado Livre recusou a renovação: ${j.message ?? r.status}. Conecte de novo no painel.`);
  await salvarTokensML(env, j.access_token, j.refresh_token ?? refresh, j.expires_in ?? 21600);
  return j.access_token;
}

export async function salvarTokensML(env: Env, acesso: string, refresh: string, expiraEmSeg: number) {
  await gravarConfig(env, 'ml_access', acesso);
  await gravarConfig(env, 'ml_refresh', refresh);
  await gravarConfig(env, 'ml_expira', String(Date.now() + expiraEmSeg * 1000));
}

async function precoMercadoLivre(env: Env, o: Oferta): Promise<Resultado> {
  const ref = idMercadoLivre(o);
  if (!ref) throw new Error('Link do Mercado Livre sem o código MLB: coloque o link completo do produto em "url"');
  const token = await tokenMercadoLivre(env);
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  if (ref.tipo === 'produto') {
    const r = await fetch(`https://api.mercadolibre.com/products/${ref.id}`, { headers });
    if (r.status === 404) return { preco: null, disponivel: false };
    if (!r.ok) throw new Error(`Mercado Livre respondeu ${r.status}`);
    const j = (await r.json()) as { buy_box_winner?: { price?: number; original_price?: number | null } | null };
    const b = j.buy_box_winner;
    if (!b?.price) return { preco: null, disponivel: false };
    return { preco: b.price, original: b.original_price ?? null, disponivel: true };
  }
  const r = await fetch(`https://api.mercadolibre.com/items/${ref.id}`, { headers });
  if (r.status === 404) return { preco: null, disponivel: false };
  if (!r.ok) throw new Error(`Mercado Livre respondeu ${r.status}`);
  const j = (await r.json()) as { price?: number; original_price?: number | null; status?: string; available_quantity?: number };
  const ativo = j.status === 'active' && (j.available_quantity ?? 1) > 0;
  return { preco: j.price ?? null, original: j.original_price ?? null, disponivel: ativo };
}

async function buscarPreco(env: Env, o: Oferta): Promise<Resultado> {
  if (o.loja === 'shopee') return precoShopee(env, o);
  if (o.loja === 'mercadolivre') return precoMercadoLivre(env, o);
  throw new Error('Loja sem conferência automática');
}

export async function atualizarPrecos(env: Env) {
  const lista = ofertasReais().filter(({ oferta }) => precoAutomatico(oferta.loja));
  let ok = 0;
  const falhas: string[] = [];
  const agora = () => new Date().toISOString();

  for (const { produto, oferta } of lista) {
    const chave = `${produto.id}:${oferta.loja}`;
    try {
      const r = await buscarPreco(env, oferta);
      await env.DB.prepare(
        `INSERT INTO precos (chave, produto, loja, preco, preco_max, preco_original, disponivel, verificado_em, fonte, erro, tentativa_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'api', NULL, ?)
         ON CONFLICT(chave) DO UPDATE SET preco = excluded.preco, preco_max = excluded.preco_max,
           preco_original = excluded.preco_original, disponivel = excluded.disponivel,
           verificado_em = excluded.verificado_em, fonte = 'api', erro = NULL, tentativa_em = excluded.tentativa_em`,
      )
        .bind(chave, produto.id, oferta.loja, r.preco, r.precoMax ?? null, r.original ?? null, r.disponivel ? 1 : 0, agora(), agora())
        .run();
      ok++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      falhas.push(`${produto.nome} (${oferta.loja}): ${msg}`);
      // Guarda o erro, mas não apaga o último preço: ele some sozinho depois de 24 h.
      await env.DB.prepare(
        `INSERT INTO precos (chave, produto, loja, erro, tentativa_em) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(chave) DO UPDATE SET erro = excluded.erro, tentativa_em = excluded.tentativa_em`,
      )
        .bind(chave, produto.id, oferta.loja, msg.slice(0, 300), agora())
        .run();
    }
  }
  limparCache();
  const resumo = { em: agora(), total: lista.length, ok, falhas: falhas.slice(0, 20) };
  await gravarConfig(env, 'ultima_atualizacao', JSON.stringify(resumo));
  return resumo;
}

export type { Produto };
