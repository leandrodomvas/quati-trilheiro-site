import type { Env } from './tipos';
import { prepararBanco } from './banco';
import { acharOferta } from './catalogo';
import { atualizarPrecos, carregarPrecos, htmlDoPreco } from './precos';
import { autorizado, pedirSenha, rotaPainel } from './painel';
import { accessLigado, emailDoAccess } from './acesso';

const ROBO = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|curl|wget|python|headless|lighthouse/i;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const ehPainel = url.pathname === '/painel' || url.pathname.startsWith('/painel/');
    const noHostDoPainel = Boolean(env.PAINEL_HOST) && url.hostname === env.PAINEL_HOST;

    // O painel abre só no endereço protegido pelo Access (workers.dev).
    // Quem digitar quatitrilheiro.com.br/painel é levado para lá.
    if (ehPainel && env.PAINEL_HOST && !noHostDoPainel) {
      return Response.redirect(`https://${env.PAINEL_HOST}${url.pathname}${url.search}`, 302);
    }
    // No endereço do painel, o resto do site manda para o domínio próprio (evita site duplicado).
    if (noHostDoPainel && !ehPainel) {
      return Response.redirect(`${env.SITE_URL}${url.pathname}${url.search}`, 301);
    }

    // Link de saída: /ir/<produto>/<loja>?de=<origem>
    if (url.pathname.startsWith('/ir/')) return saida(req, env, ctx, url);

    // Painel
    if (ehPainel) {
      if (accessLigado(env)) {
        // Login por código no e-mail (Cloudflare Access).
        if (!(await emailDoAccess(req, env))) {
          return new Response('Acesso negado: entre em quatitrilheiro.com.br/painel e faça o login com o código enviado ao seu e-mail.', {
            status: 403,
            headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
          });
        }
      } else if (!autorizado(req, env)) {
        return pedirSenha(env);
      }
      await prepararBanco(env);
      return rotaPainel(req, env, url);
    }

    if (!env.ASSETS) return Response.redirect(`${env.SITE_URL}${url.pathname}${url.search}`, 301);
    const resposta = await env.ASSETS.fetch(req);
    const tipo = resposta.headers.get('Content-Type') ?? '';
    if (!tipo.includes('text/html')) return resposta;
    return comPrecos(resposta, env);
  },

  // Cron (a cada 4 h): confere os preços na Shopee e no Mercado Livre.
  async scheduled(_evento: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        await prepararBanco(env);
        await atualizarPrecos(env);
      })(),
    );
  },
} satisfies ExportedHandler<Env>;

async function saida(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const [, , produto = '', loja = ''] = url.pathname.replace(/\/+$/, '').split('/');
  const oferta = acharOferta(decodeURIComponent(produto), decodeURIComponent(loja));
  if (!oferta) return Response.redirect(`${url.origin}/`, 302);

  const ua = req.headers.get('User-Agent') ?? '';
  const bot = ROBO.test(ua) ? 1 : 0;
  const origem = (url.searchParams.get('de') ?? origemPeloReferer(req)).slice(0, 80);
  const pais = (req.cf?.country as string | undefined) ?? null;
  const dispositivo = /mobile|android|iphone|ipad/i.test(ua) ? 'celular' : 'computador';

  // Grava o clique sem atrasar o redirecionamento.
  ctx.waitUntil(
    (async () => {
      try {
        await prepararBanco(env);
        await env.DB.prepare(
          'INSERT INTO cliques (ts, produto, loja, origem, pais, dispositivo, bot) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
          .bind(new Date().toISOString(), produto, loja, origem, pais, dispositivo, bot)
          .run();
      } catch (e) {
        console.error('Falha ao gravar clique', e);
      }
    })(),
  );

  return new Response(null, {
    status: 302,
    headers: {
      Location: oferta.link,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer-when-downgrade',
    },
  });
}

function origemPeloReferer(req: Request): string {
  const ref = req.headers.get('Referer');
  if (!ref) return 'direto';
  try {
    const u = new URL(ref);
    if (/youtube\.com|youtu\.be/.test(u.hostname)) return 'yt-sem-identificacao';
    return u.hostname.replace(/^www\./, '');
  } catch {
    return 'direto';
  }
}

// Coloca o preço do dia em cada <p data-preco="produto:loja"> da página.
async function comPrecos(resposta: Response, env: Env): Promise<Response> {
  let precos;
  try {
    await prepararBanco(env);
    precos = await carregarPrecos(env);
  } catch (e) {
    console.error('Sem preços (banco indisponível)', e);
    return resposta; // a página continua funcionando com "Confira o preço na loja"
  }
  const agora = Date.now();
  const nova = new HTMLRewriter()
    .on('[data-preco]', {
      element(el) {
        const chave = el.getAttribute('data-preco') ?? '';
        const [produto, loja] = chave.split(':');
        const oferta = acharOferta(produto, loja);
        if (!oferta || oferta.precoExemplo) return;
        const conteudo = htmlDoPreco(oferta, precos.get(chave), agora);
        if (conteudo) el.setInnerContent(conteudo, { html: true });
      },
    })
    .transform(resposta);
  const h = new Headers(nova.headers);
  h.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return new Response(nova.body, { status: nova.status, headers: h });
}
