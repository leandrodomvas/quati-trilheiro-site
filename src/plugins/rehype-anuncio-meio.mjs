// Coloca um espaço de anúncio no meio dos artigos longos.
// Só em artigos com 4 ou mais subtítulos (##). Entra logo ANTES do subtítulo do meio:
// sempre entre duas seções, nunca dentro de uma lista ou de um parágrafo.
// O espaço fica vazio e invisível até o AdSense ser configurado (src/lib/site.ts).
export default function rehypeAnuncioMeio({ minSecoes = 4 } = {}) {
  return (tree) => {
    const indices = [];
    tree.children.forEach((no, i) => {
      if (no.type === 'element' && no.tagName === 'h2') indices.push(i);
    });
    if (indices.length < minSecoes) return;
    const alvo = indices[Math.floor(indices.length / 2)];
    tree.children.splice(alvo, 0, {
      type: 'element',
      tagName: 'div',
      properties: { className: ['anuncio'], dataPosicao: 'meio' },
      children: [],
    });
  };
}
