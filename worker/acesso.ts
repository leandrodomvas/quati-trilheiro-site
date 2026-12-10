import type { Env } from './tipos';

// Confere o "passe" que o Cloudflare Access coloca em cada pedido depois do login por e-mail.
// O Access já barra quem não entrou; esta conferência garante que ninguém chega ao painel
// por outro caminho (por exemplo, o endereço workers.dev) sem ter passado pelo login.

type Jwk = JsonWebKey & { kid: string };
let chavesCache: { quando: number; chaves: Jwk[] } | null = null;

const b64url = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

async function chaves(equipe: string): Promise<Jwk[]> {
  if (chavesCache && Date.now() - chavesCache.quando < 60 * 60 * 1000) return chavesCache.chaves;
  const r = await fetch(`${equipe.replace(/\/+$/, '')}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`Access: não consegui ler as chaves (${r.status})`);
  const j = (await r.json()) as { keys: Jwk[] };
  chavesCache = { quando: Date.now(), chaves: j.keys };
  return j.keys;
}

// O AUD é opcional: o Worker do painel só é alcançável passando pelo Access, e a assinatura,
// o emissor (time leandro-0ed) e o e-mail já são conferidos.
export const accessLigado = (env: Env) => Boolean(env.ACCESS_TEAM_DOMAIN);

/** Devolve o e-mail de quem entrou pelo Access, ou null se o passe não for válido. */
export async function emailDoAccess(req: Request, env: Env): Promise<string | null> {
  if (!accessLigado(env)) return null;
  const token = req.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  try {
    const cabeca = JSON.parse(new TextDecoder().decode(b64url(partes[0]))) as { kid?: string; alg?: string };
    const dados = JSON.parse(new TextDecoder().decode(b64url(partes[1]))) as {
      aud?: string | string[];
      exp?: number;
      iss?: string;
      email?: string;
    };
    if (cabeca.alg !== 'RS256') return null;
    const jwk = (await chaves(env.ACCESS_TEAM_DOMAIN!)).find((k) => k.kid === cabeca.kid);
    if (!jwk) return null;
    const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      chave,
      b64url(partes[2]),
      new TextEncoder().encode(`${partes[0]}.${partes[1]}`),
    );
    if (!ok) return null;
    const auds = Array.isArray(dados.aud) ? dados.aud : [dados.aud];
    if (env.ACCESS_AUD && !auds.includes(env.ACCESS_AUD)) return null;
    if (!dados.exp || dados.exp * 1000 < Date.now()) return null;
    if (dados.iss && dados.iss.replace(/\/+$/, '') !== env.ACCESS_TEAM_DOMAIN!.replace(/\/+$/, '')) return null;
    const email = (dados.email ?? '').toLowerCase();
    const liberados = (env.PAINEL_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (liberados.length && !liberados.includes(email)) return null;
    return email || null;
  } catch {
    return null;
  }
}
