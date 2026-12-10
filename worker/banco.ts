import type { Env } from './tipos';

// Cria as tabelas na primeira vez (não precisa rodar nada à mão).
let pronto = false;

export async function prepararBanco(env: Env) {
  if (pronto) return;
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS cliques (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL,
        produto TEXT NOT NULL,
        loja TEXT NOT NULL,
        origem TEXT,
        pais TEXT,
        dispositivo TEXT,
        bot INTEGER NOT NULL DEFAULT 0
      )`,
    ),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_cliques_ts ON cliques(ts)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_cliques_produto ON cliques(produto)'),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS precos (
        chave TEXT PRIMARY KEY,
        produto TEXT NOT NULL,
        loja TEXT NOT NULL,
        preco REAL,
        preco_original REAL,
        disponivel INTEGER NOT NULL DEFAULT 1,
        verificado_em TEXT,
        fonte TEXT,
        erro TEXT,
        tentativa_em TEXT
      )`,
    ),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT, atualizado_em TEXT)'),
  ]);
  // Coluna para produtos com variação de preço (ex.: tamanhos). Ignora o erro se já existir.
  try {
    await env.DB.prepare('ALTER TABLE precos ADD COLUMN preco_max REAL').run();
  } catch {
    /* já existe */
  }
  pronto = true;
}

export async function lerConfig(env: Env, chave: string): Promise<string | null> {
  const r = await env.DB.prepare('SELECT valor FROM config WHERE chave = ?').bind(chave).first<{ valor: string }>();
  return r?.valor ?? null;
}

export async function gravarConfig(env: Env, chave: string, valor: string) {
  await env.DB.prepare(
    `INSERT INTO config (chave, valor, atualizado_em) VALUES (?, ?, ?)
     ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em`,
  )
    .bind(chave, valor, new Date().toISOString())
    .run();
}
