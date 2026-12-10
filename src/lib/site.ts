export const site = {
  nome: 'Quati Trilheiro',
  url: 'https://quatitrilheiro.com.br',
  canal: 'https://www.youtube.com/@quatitrilheiro',
  slogan: 'Compare antes de comprar',
  descricao:
    'Os equipamentos de trilha e camping leve que o Quati comparou nos vídeos, com o link da loja e o preço conferido.',
  // Quem assina os artigos do blog. Trocar quando o Leandro decidir (nome dele ou só a marca).
  autor: 'Quati Trilheiro',
  postsPorPagina: 12,
};

// Google AdSense. Enquanto `cliente` estiver vazio, nenhum anúncio carrega e os espaços ficam invisíveis
// (na prévia com exemplos eles aparecem como caixas tracejadas, para ver o lugar).
// Depois da aprovação: colar o ID de editor (ca-pub-...) e o ID de cada bloco criado no painel do AdSense.
// O ads.txt é gerado sozinho a partir do `cliente`.
export const adsense = {
  cliente: '',
  blocos: {
    inicio: '', // depois do sumário, antes do texto
    meio: '', // entre duas seções, no meio de artigos com 4 ou mais subtítulos
    fim: '', // depois do texto, antes dos produtos
  },
};
