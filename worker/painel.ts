import type { Env, LinhaPreco } from './tipos';
import { acharProduto, nomeLoja, ofertasReais, precoAutomatico } from './catalogo';
import { atualizarPrecos, carregarPrecos, htmlDoPreco, salvarTokensML, limparCache } from './precos';
import { gravarConfig, lerConfig } from './banco';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const fmtNum = (n: number) => n.toLocaleString('pt-BR');
const fmtData = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : '—';

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function autorizado(req: Request, env: Env): boolean {
  if (!env.PAINEL_SENHA) return false;
  const h = req.headers.get('Authorization') ?? '';
  if (!h.startsWith('Basic ')) return false;
  try {
    const [, senha = ''] = atob(h.slice(6)).split(':');
    return iguais(senha, env.PAINEL_SENHA);
  } catch {
    return false;
  }
}

export function pedirSenha(env: Env) {
  if (!env.PAINEL_SENHA) {
    return new Response('Painel desligado: falta ligar o login por e-mail (Cloudflare Access) ou criar o segredo PAINEL_SENHA.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  return new Response('Senha necessária', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Painel Quati Trilheiro", charset="UTF-8"' },
  });
}

export async function rotaPainel(req: Request, env: Env, url: URL): Promise<Response> {
  const caminho = url.pathname.replace(/\/+$/, '');

  if (caminho === '/painel/atualizar-precos' && req.method === 'POST') {
    await atualizarPrecos(env);
    return Response.redirect(`${url.origin}/painel?atualizado=1`, 303);
  }

  if (caminho === '/painel/ml/conectar') {
    if (!env.ML_CLIENT_ID) return texto('Crie antes os segredos ML_CLIENT_ID e ML_CLIENT_SECRET.', 400);
    const estado = crypto.randomUUID();
    await gravarConfig(env, 'ml_estado', estado);
    const destino = new URL('https://auth.mercadolivre.com.br/authorization');
    destino.searchParams.set('response_type', 'code');
    destino.searchParams.set('client_id', env.ML_CLIENT_ID);
    destino.searchParams.set('redirect_uri', `${url.origin}/painel/ml/retorno`);
    destino.searchParams.set('state', estado);
    return Response.redirect(destino.toString(), 302);
  }

  if (caminho === '/painel/ml/retorno') {
    const code = url.searchParams.get('code');
    const estado = url.searchParams.get('state');
    if (!code || !estado || estado !== (await lerConfig(env, 'ml_estado'))) {
      return texto('Retorno do Mercado Livre inválido. Tente conectar de novo pelo painel.', 400);
    }
    const r = await fetch('https://api.mercadolibre.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: env.ML_CLIENT_ID ?? '',
        client_secret: env.ML_CLIENT_SECRET ?? '',
        code,
        redirect_uri: `${url.origin}/painel/ml/retorno`,
      }),
    });
    const j = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; message?: string };
    if (!j.access_token || !j.refresh_token) return texto(`O Mercado Livre recusou: ${j.message ?? r.status}`, 400);
    await salvarTokensML(env, j.access_token, j.refresh_token, j.expires_in ?? 21600);
    await atualizarPrecos(env);
    return Response.redirect(`${url.origin}/painel?ml=conectado`, 303);
  }

  if (caminho === '/painel/cliques.csv') return csvCliques(env);

  if (caminho === '/painel') return new Response(await paginaPainel(env, url), { headers: html() });

  return texto('Página do painel não encontrada.', 404);
}

const html = () => ({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
const texto = (t: string, status = 200) =>
  new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

// Dias no fuso de Brasília (UTC-3, sem horário de verão desde 2019).
const DIA_SP = "date(ts, '-3 hours')";

async function csvCliques(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT ts, produto, loja, origem, pais, dispositivo FROM cliques WHERE bot = 0 ORDER BY ts DESC LIMIT 50000`,
  ).all<Record<string, string>>();
  const linhas = ['data_hora,produto,loja,origem,pais,dispositivo'].concat(
    results.map((r) => [r.ts, r.produto, r.loja, r.origem, r.pais, r.dispositivo].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')),
  );
  return new Response(linhas.join('\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="cliques-quati-trilheiro.csv"' },
  });
}

async function paginaPainel(env: Env, url: URL): Promise<string> {
  const db = env.DB;
  const [totais, porDia, porProduto, porOrigem, porLoja, bots] = await Promise.all([
    db
      .prepare(
        `SELECT
          SUM(CASE WHEN ${DIA_SP} = date('now', '-3 hours') THEN 1 ELSE 0 END) AS hoje,
          SUM(CASE WHEN ts >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS d7,
          SUM(CASE WHEN ts >= datetime('now', '-30 days') THEN 1 ELSE 0 END) AS d30,
          COUNT(*) AS total
        FROM cliques WHERE bot = 0`,
      )
      .first<{ hoje: number; d7: number; d30: number; total: number }>(),
    db
      .prepare(
        `SELECT ${DIA_SP} AS dia, COUNT(*) AS n FROM cliques
         WHERE bot = 0 AND ts >= datetime('now', '-30 days') GROUP BY dia ORDER BY dia`,
      )
      .all<{ dia: string; n: number }>(),
    db
      .prepare(
        `SELECT produto, loja, COUNT(*) AS n FROM cliques
         WHERE bot = 0 AND ts >= datetime('now', '-30 days') GROUP BY produto, loja ORDER BY n DESC LIMIT 60`,
      )
      .all<{ produto: string; loja: string; n: number }>(),
    db
      .prepare(
        `SELECT COALESCE(origem, 'desconhecida') AS origem, COUNT(*) AS n FROM cliques
         WHERE bot = 0 AND ts >= datetime('now', '-30 days') GROUP BY origem ORDER BY n DESC LIMIT 30`,
      )
      .all<{ origem: string; n: number }>(),
    db
      .prepare(
        `SELECT loja, COUNT(*) AS n FROM cliques WHERE bot = 0 AND ts >= datetime('now', '-30 days') GROUP BY loja ORDER BY n DESC`,
      )
      .all<{ loja: string; n: number }>(),
    db.prepare(`SELECT COUNT(*) AS n FROM cliques WHERE bot = 1 AND ts >= datetime('now', '-30 days')`).first<{ n: number }>(),
  ]);

  const t = { hoje: totais?.hoje ?? 0, d7: totais?.d7 ?? 0, d30: totais?.d30 ?? 0, total: totais?.total ?? 0 };

  // Série de 30 dias completa (dias sem clique = 0).
  const mapaDia = new Map(porDia.results.map((r) => [r.dia, r.n]));
  const dias: { dia: string; n: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - 3 * 3_600_000 - i * 86_400_000).toISOString().slice(0, 10);
    dias.push({ dia: d, n: mapaDia.get(d) ?? 0 });
  }

  // Produtos: soma por produto com o detalhe por loja.
  const agrupado = new Map<string, { n: number; lojas: Record<string, number> }>();
  for (const r of porProduto.results) {
    const g = agrupado.get(r.produto) ?? { n: 0, lojas: {} };
    g.n += r.n;
    g.lojas[r.loja] = (g.lojas[r.loja] ?? 0) + r.n;
    agrupado.set(r.produto, g);
  }
  const produtosOrdenados = [...agrupado.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 25);

  // Preços
  const precos = await carregarPrecos(env);
  const ofertas = ofertasReais();
  const ultima = JSON.parse((await lerConfig(env, 'ultima_atualizacao')) ?? 'null') as
    | { em: string; total: number; ok: number; falhas: string[] }
    | null;
  const mlConectado = Boolean(await lerConfig(env, 'ml_refresh'));
  const shopeeOk = Boolean(env.SHOPEE_APP_ID && env.SHOPEE_SECRET);

  const aviso =
    url.searchParams.get('atualizado') === '1'
      ? '<p class="ok">Preços atualizados agora.</p>'
      : url.searchParams.get('ml') === 'conectado'
        ? '<p class="ok">Mercado Livre conectado. Os preços já foram conferidos.</p>'
        : '';

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel | Quati Trilheiro</title><meta name="robots" content="noindex"><style>${CSS}</style></head><body>
<header><strong>Painel do Quati Trilheiro</strong><a href="/">Ver o site</a></header>
<main>
${aviso}
<section class="tiles" aria-label="Cliques nos links de loja">
  ${tile('Cliques hoje', t.hoje)}${tile('Últimos 7 dias', t.d7)}${tile('Últimos 30 dias', t.d30)}${tile('Desde o começo', t.total)}
</section>
<p class="nota">Conta cada clique num botão de loja (no site e nos links da descrição dos vídeos). Robôs ficam de fora (${fmtNum(bots?.n ?? 0)} nos últimos 30 dias). Vendas e comissões aparecem nos painéis da Shopee e do Mercado Livre.</p>

<section><h2>Cliques por dia, últimos 30 dias</h2>${grafico(dias)}
<details><summary>Ver em tabela</summary><table><thead><tr><th>Dia</th><th>Cliques</th></tr></thead><tbody>
${dias.map((d) => `<tr><td>${d.dia.split('-').reverse().slice(0, 2).join('/')}</td><td>${d.n}</td></tr>`).join('')}
</tbody></table></details></section>

<div class="duas">
<section><h2>Produtos mais clicados (30 dias)</h2>
${
  produtosOrdenados.length
    ? `<table><thead><tr><th>Produto</th><th>Cliques</th><th>Por loja</th></tr></thead><tbody>${produtosOrdenados
        .map(
          ([id, g]) =>
            `<tr><td>${esc(acharProduto(id)?.nome ?? id)}</td><td class="num">${fmtNum(g.n)}</td><td>${Object.entries(g.lojas)
              .map(([l, n]) => `${esc(nomeLoja(l))}: ${n}`)
              .join('<br>')}</td></tr>`,
        )
        .join('')}</tbody></table>`
    : '<p class="vazio">Nenhum clique ainda.</p>'
}
</section>
<section><h2>De onde vieram os cliques (30 dias)</h2>
${tabelaSimples(porOrigem.results.map((r) => [nomeOrigem(r.origem), r.n]), 'Origem')}
<h2 class="h2-espaco">Por loja (30 dias)</h2>
${tabelaSimples(porLoja.results.map((r) => [nomeLoja(r.loja), r.n]), 'Loja')}
</section>
</div>

<section><h2>Preços</h2>
<div class="status">
  <span class="${shopeeOk ? 'bom' : 'ruim'}">Shopee: ${shopeeOk ? 'conectada' : 'falta App ID e Secret'}</span>
  <span class="${mlConectado ? 'bom' : 'ruim'}">Mercado Livre: ${mlConectado ? 'conectado' : 'não conectado'}</span>
  <span>Última conferência: ${ultima ? `${fmtData(ultima.em)} (${ultima.ok} de ${ultima.total} ok)` : 'ainda não rodou'}</span>
</div>
<div class="acoes">
  <form method="post" action="/painel/atualizar-precos"><button type="submit">Conferir os preços agora</button></form>
  ${env.ML_CLIENT_ID ? `<a class="botao-sec" href="/painel/ml/conectar">${mlConectado ? 'Reconectar' : 'Conectar'} o Mercado Livre</a>` : ''}
  <a class="botao-sec" href="/painel/cliques.csv">Baixar os cliques (planilha)</a>
</div>
${ofertas.length ? tabelaPrecos(ofertas, precos) : '<p class="vazio">Nenhum produto cadastrado ainda.</p>'}
${ultima?.falhas?.length ? `<details open><summary>Problemas na última conferência</summary><ul>${ultima.falhas.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></details>` : ''}
</section>
</main></body></html>`;
}

function nomeOrigem(o: string) {
  if (o.startsWith('yt-')) return `YouTube: ${o.slice(3)}`;
  if (o.startsWith('video-')) return `Site, página do vídeo ${o.slice(6)}`;
  if (o.startsWith('categoria-')) return `Site, categoria ${o.slice(10)}`;
  if (o.startsWith('inicio')) return 'Site, página inicial';
  return o;
}

const tile = (rotulo: string, n: number) => `<div class="tile"><span>${rotulo}</span><strong>${fmtNum(n)}</strong></div>`;

function tabelaSimples(linhas: [string, number][], coluna: string) {
  if (!linhas.length) return '<p class="vazio">Nenhum clique ainda.</p>';
  return `<table><thead><tr><th>${coluna}</th><th>Cliques</th></tr></thead><tbody>${linhas
    .map(([a, n]) => `<tr><td>${esc(a)}</td><td class="num">${fmtNum(n)}</td></tr>`)
    .join('')}</tbody></table>`;
}

function tabelaPrecos(ofertas: ReturnType<typeof ofertasReais>, precos: Map<string, LinhaPreco>) {
  const linhas = ofertas.map(({ produto, oferta }) => {
    const l = precos.get(`${produto.id}:${oferta.loja}`);
    const mostrado = htmlDoPreco(oferta, l);
    const situacao = mostrado
      ? '<span class="bom">aparecendo no site</span>'
      : precoAutomatico(oferta.loja)
        ? '<span class="ruim">escondido (sem conferência recente)</span>'
        : '<span class="neutro">manual: atualize o preço ou fica "Confira na loja"</span>';
    return `<tr><td>${esc(produto.nome)}</td><td>${esc(nomeLoja(oferta.loja))}</td><td>${mostrado ? mostrado.replace(/<span class="preco-quando">.*?<\/span>/, '') : '—'}</td><td>${fmtData(l?.verificado_em ?? oferta.precoManual?.em ?? null)}</td><td>${situacao}${l?.erro ? `<br><small>${esc(l.erro)}</small>` : ''}</td></tr>`;
  });
  return `<table class="precos"><thead><tr><th>Produto</th><th>Loja</th><th>Preço</th><th>Conferido</th><th>Situação</th></tr></thead><tbody>${linhas.join('')}</tbody></table>`;
}

function grafico(dias: { dia: string; n: number }[]) {
  const max = Math.max(1, ...dias.map((d) => d.n));
  const L = 720, A = 180, base = A - 22, larg = L / dias.length;
  const barras = dias
    .map((d, i) => {
      const h = d.n ? Math.max(3, (d.n / max) * (base - 10)) : 0;
      const x = i * larg + 1, w = larg - 2;
      const rot = d.dia.split('-').reverse().slice(0, 2).join('/');
      const rotulo = i % 5 === 4 || i === 0 ? `<text x="${x + w / 2}" y="${A - 6}" text-anchor="middle">${rot}</text>` : '';
      // Área de toque da altura toda, maior que a barra, com o valor no tooltip.
      return `<g><rect class="alvo" x="${i * larg}" y="0" width="${larg}" height="${base}"><title>${rot}: ${d.n} ${d.n === 1 ? 'clique' : 'cliques'}</title></rect>${
        h ? `<path class="barra" d="M${x},${base} v${-(h - 4)} q0,-4 4,-4 h${w - 8} q4,0 4,4 v${h - 4} z"/>` : ''
      }${rotulo}</g>`;
    })
    .join('');
  return `<svg class="grafico" viewBox="0 0 ${L} ${A}" role="img" aria-label="Cliques por dia nos últimos 30 dias; máximo de ${max} num dia">
<line x1="0" x2="${L}" y1="${base}" y2="${base}" class="eixo"/><text x="0" y="12" class="max">máx. ${max}</text>${barras}</svg>`;
}

const CSS = `
:root{--musgo:#1f3b2d;--laranja:#f28c28;--liquen:#e7ece2;--borda:#cfd8c9;--tinta:#16231b;--suave:#4a5a4f}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--tinta);background:#f5f7f3;line-height:1.5}
header{display:flex;justify-content:space-between;align-items:center;background:var(--musgo);color:#fff;padding:.9rem 1.25rem}
header a{color:#fff}main{max-width:1100px;margin:0 auto;padding:1.25rem}
h2{font-size:1.05rem;margin:0 0 .75rem}.h2-espaco{margin-top:1.5rem}
section{background:#fff;border:1px solid var(--borda);border-radius:10px;padding:1.1rem;margin-bottom:1rem}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:.75rem;background:none;border:0;padding:0}
.tile{background:#fff;border:1px solid var(--borda);border-radius:10px;padding:.9rem 1rem;display:grid}
.tile span{font-size:.85rem;color:var(--suave)}.tile strong{font-size:2rem;line-height:1.1;color:var(--musgo)}
.nota{font-size:.85rem;color:var(--suave);margin:0 0 1rem}
.duas{display:grid;grid-template-columns:1.3fr 1fr;gap:1rem;margin-bottom:1rem}.duas section{margin:0}
table{width:100%;border-collapse:collapse;font-size:.9rem}th{text-align:left;color:var(--suave);font-weight:600;border-bottom:1px solid var(--borda);padding:.4rem}
td{padding:.45rem .4rem;border-bottom:1px solid #eef1ec;vertical-align:top}td.num{text-align:right;font-variant-numeric:tabular-nums}
.grafico{width:100%;height:auto;display:block}.grafico .barra{fill:var(--musgo)}.grafico .alvo{fill:transparent}
.grafico g:hover .barra{fill:var(--laranja)}.grafico text{font-size:11px;fill:var(--suave)}.grafico .eixo{stroke:var(--borda)}
details{margin-top:.75rem;font-size:.9rem}summary{cursor:pointer;color:var(--musgo);font-weight:600}
.status{display:flex;flex-wrap:wrap;gap:.5rem 1rem;font-size:.9rem;margin-bottom:.75rem}
.bom{color:#2f7d4a;font-weight:600}.bom::before{content:"✓ "}.ruim{color:#c4501b;font-weight:600}.ruim::before{content:"! "}.neutro{color:var(--suave)}
.acoes{display:flex;flex-wrap:wrap;gap:.6rem;margin-bottom:1rem}.acoes form{margin:0}
button,.botao-sec{font:inherit;font-weight:600;font-size:.9rem;padding:.55rem .9rem;border-radius:8px;border:2px solid var(--laranja);background:var(--laranja);color:var(--tinta);cursor:pointer;text-decoration:none;display:inline-block}
.botao-sec{background:#fff;border-color:var(--musgo);color:var(--musgo)}
.precos .preco-valor{font-weight:700}.precos .preco-antes{color:var(--suave);font-size:.8rem;margin-left:.3rem}
.ok{background:#e3f2e7;border:1px solid #9ccfaa;color:#1e5a32;padding:.6rem .9rem;border-radius:8px}
.vazio{color:var(--suave);font-size:.9rem}small{color:var(--suave)}
:focus-visible{outline:3px solid var(--laranja);outline-offset:2px}
@media(max-width:760px){.tiles{grid-template-columns:1fr 1fr}.duas{grid-template-columns:1fr}.precos{display:block;overflow-x:auto}}
`;

export { limparCache };
