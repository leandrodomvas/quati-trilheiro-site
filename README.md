# Site Quati Trilheiro (quatitrilheiro.com.br)

Vitrine de achados do canal Quati Trilheiro. Não é loja: cada produto leva para a Shopee, o Mercado Livre ou outra loja com link de afiliado.

- **Astro** gera as páginas (estáticas, leves, quase sem JavaScript).
- **Um Worker da Cloudflare** fica na frente e faz três coisas:
  1. **Conta os cliques**: todo botão de loja passa por `/ir/<produto>/<loja>?de=<origem>` antes de ir para a loja.
  2. **Painel** em `/painel` (login por código no e-mail, Cloudflare Access): cliques por dia, por produto, por loja e de onde vieram (site ou YouTube), mais a situação dos preços.
  3. **Preço do dia**: confere os preços na Shopee e no Mercado Livre a cada 4 horas e coloca o valor na página na hora em que ela é aberta.
- **Banco D1** (`quati-trilheiro`, já criado na conta da Cloudflare) guarda os cliques, os preços e os tokens.

## Regra do preço (credibilidade)

| Origem do preço | Aparece no site enquanto... | Depois disso |
| --- | --- | --- |
| Shopee e Mercado Livre (automático, a cada 4 h) | foi conferido nas últimas **24 h** | some e fica "Confira o preço na loja" |
| Outras lojas (preço digitado em `precoManual`) | foi conferido nas últimas **48 h** | some e fica "Confira o preço na loja" |

Ao lado de todo preço aparece quando ele foi conferido ("conferido hoje às 14:20"). Produto sem estoque mostra "Sem estoque na última conferência". Produto com variação de preço (tamanhos, cores) mostra "a partir de".

## Cadastrar um produto

Tudo fica em `src/data/produtos.json`. Um produto:

```json
{
  "id": "lanterna-nitecore-nu25",
  "nome": "Lanterna de cabeça Nitecore NU25",
  "marca": "Nitecore",
  "departamento": "luz-energia",
  "tipo": "lanterna-cabeca",
  "imagem": "https://http2.mlstatic.com/....webp",
  "selo": "aprovado",
  "resumo": "Por que o Quati indica, em 1 ou 2 frases.",
  "paraQuem": "Para quem é.",
  "videos": ["kit-trilha-300-vs-3000"],
  "adicionadoEm": "2026-12-15",
  "ofertas": [
    {
      "loja": "shopee",
      "link": "https://s.shopee.com.br/XXXX",
      "url": "https://shopee.com.br/Nome-do-produto-i.123456.7891011"
    },
    {
      "loja": "mercadolivre",
      "link": "https://meli.la/XXXX",
      "url": "https://www.mercadolivre.com.br/nome/p/MLB12345678"
    },
    {
      "loja": "decathlon",
      "link": "https://...link de afiliado...",
      "precoManual": { "valor": 199.99, "original": 249.99, "em": "2026-12-15T10:00:00-03:00" }
    }
  ]
}
```

- `link` = o **link de afiliado** (o que gera comissão).
- `url` = o **link normal do produto** (é dele que o site tira o código para conferir o preço). Na Shopee precisa ter `-i.LOJA.ITEM`; no Mercado Livre, `MLB...`.
- `departamento` e `tipo`: os nomes estão em `src/data/categorias.ts`. Departamento ou tipo sem produto fica escondido.
- `selo`: `aprovado`, `vale-o-preco`, `atencao` ou `nao-compraria`. Todos têm botão de compra: o veredito é opinião, a pessoa pode discordar.
- `videos`: o `slug` do vídeo em `src/data/videos.json`. A ordem dos produtos no arquivo é a ordem na página do vídeo.
- Lojas possíveis: `shopee`, `mercadolivre`, `amazon`, `decathlon`, `outra` (`src/data/lojas.json`).

Os produtos com `"exemplo": true` só aparecem na prévia (`npm run build:exemplos`). No site de verdade, nunca. Podem ser apagados quando entrarem os produtos do vídeo 1.

## Links para a descrição dos vídeos

- Página do vídeo (todos os produtos, na ordem): `https://quatitrilheiro.com.br/video/<slug>/`
- Um produto, contando o clique como vindo do YouTube: `https://quatitrilheiro.com.br/ir/<id>/<loja>?de=yt-<slug>`

Assim o painel mostra quantos cliques vieram de cada vídeo.

## Blog (quatitrilheiro.com.br/blog/)

Os artigos são arquivos Markdown em `src/content/blog/`. O nome do arquivo vira o endereço
(`como-escolher-mochila.md` → `/blog/como-escolher-mochila/`). Copie o `_modelo.md`: ele explica cada campo.

- **Fluxo:** o artigo entra com `rascunho: true` (não aparece no site). Depois que o Leandro aprova, vira `false` e o envio ao GitHub publica.
- **Enquanto não houver artigo publicado:** o link "Blog" não aparece no menu nem no rodapé, a página /blog/ fica fora do Google (noindex) e o blog não entra no mapa do site.
- **Categorias do blog** (tipo de ajuda, diferente das categorias da vitrine): `src/data/categorias-blog.ts`. Categoria sem artigo fica escondida.
- **Produtos no artigo:** `produtos: [id, id]` mostra os cartões com preço no fim, e o clique aparece no painel com a origem `blog-<artigo>`.
- **Vídeo:** `video: <slug>` mostra a capa do vídeo (sem carregar o player do YouTube) e leva à página de produtos do vídeo.
- **Cursos:** cadastre em `src/data/cursos.json` (`id`, `nome`, `descricao`, `link`, `preco`, `botao`) e use `curso: <id>` no artigo.
- **Fontes:** `fontes:` lista o que foi consultado (aparece no fim, como o canal faz).
- **Para o Google:** título até 70 caracteres e descrição de 70 a 160 (o build recusa fora disso); dados estruturados de artigo e de caminho; RSS em `/blog/rss.xml`; artigos no `sitemap.xml` com data de atualização; links de loja com `rel="sponsored"`.
- **Sumário:** aparece sozinho com 3 ou mais subtítulos (`##`); no computador fica à direita, acompanhando a leitura.
- **Artigos de exemplo** (`exemplo: true`): só aparecem na prévia (`npm run build:exemplos`).

### AdSense

Tudo em `src/lib/site.ts` (`adsense`). Enquanto `cliente` estiver vazio, nada carrega e os espaços não aparecem (na prévia aparecem como caixas tracejadas).
Posições: `inicio` (depois do sumário), `meio` (entre duas seções, em artigos com 4 ou mais subtítulos) e `fim` (depois do texto).
Depois da aprovação: colar o ID `ca-pub-...` e o ID de cada bloco. O `ads.txt` e a meta tag de verificação saem sozinhos, e a política de privacidade (`/privacidade/`) passa a falar dos cookies do Google.
Recomendação: deixar os anúncios automáticos do AdSense desligados e usar só essas posições.

## Publicar na Cloudflare (uma vez)

1. **GitHub**: este código vai para um repositório privado (ex.: `quati-trilheiro-site`).
2. **Cloudflare** → *Workers e Pages* → *Criar* → *Importar um repositório* → escolher o repositório.
   - Comando de build: `npm run build`
   - Comando de deploy: `npx wrangler deploy`
   - Depois disso, cada alteração enviada ao GitHub publica o site sozinha.
3. **Domínio** (registrado no Registro.br):
   - Cloudflare → *Adicionar um domínio* → `quatitrilheiro.com.br` → plano Free. A Cloudflare mostra 2 servidores DNS.
   - Registro.br → o domínio → *DNS* → *Alterar servidores DNS* → colar os 2 da Cloudflare. Leva de minutos a algumas horas.
   - Worker `quati-trilheiro-site` → *Configurações* → *Domínios e rotas* → *Adicionar* → *Domínio personalizado*: `quatitrilheiro.com.br` (e `www.quatitrilheiro.com.br`).
4. **Painel** (Worker `quati-trilheiro-painel`, configuração em `wrangler.painel.jsonc`):
   - Fica só em `https://quati-trilheiro-painel.leandro-0ed.workers.dev/painel`; `quatitrilheiro.com.br/painel` leva para lá.
   - Protegido pelo Cloudflare Access: aba *Access* do Worker → *Todo o tráfego* → política "Global OS - equipe" (leandro@domvas.com.br). O login pede o código enviado ao e-mail.
   - Ligado ao mesmo repositório, com comando de deploy `npx wrangler deploy -c wrangler.painel.jsonc`.
   - É ele que confere os preços a cada 4 horas, por isso os segredos ficam nele.
5. **Segredos**: Worker `quati-trilheiro-painel` → *Configurações* → *Variáveis e segredos* → *Adicionar* (tipo *Segredo*):
   - `SHOPEE_APP_ID` e `SHOPEE_SECRET`: em affiliate.shopee.com.br → *Open API*.
   - `ML_CLIENT_ID` e `ML_CLIENT_SECRET`: criar um aplicativo em developers.mercadolivre.com.br (DevCenter), com a URL de retorno `https://quati-trilheiro-painel.leandro-0ed.workers.dev/painel/ml/retorno`. Depois, no painel do site, clicar em **Conectar o Mercado Livre** e autorizar. O site renova o acesso sozinho.

Se o build falhar por permissão do banco D1, edite o token do *Workers Builds* (Minha conta → Tokens de API) e acrescente a permissão **D1: Editar**.

## Testar no computador

```bash
npm install
npm run build:exemplos   # prévia com produtos de exemplo
npx wrangler dev         # site + Worker em http://localhost:8787 (crie um .dev.vars com PAINEL_SENHA=... para testar o painel sem o Access)
```

## Logo

A foto do quati (a mesma do perfil do canal) está em `public/img/quati.jpg`, 256 × 256.
