// Links para fora do site abrem com rel="noopener" (e "sponsored" se forem de loja),
// como o Google pede para links pagos/de afiliado.
const LOJAS = /(shopee|mercadolivre|mercadolibre|amazon|amzn|decathlon|magalu|netshoes|centauro)\./i;
export default function rehypeLinksExternos() {
  const visitar = (no) => {
    if (no.type === 'element' && no.tagName === 'a') {
      const href = String(no.properties?.href ?? '');
      if (/^https?:\/\//.test(href) && !href.includes('quatitrilheiro.com.br')) {
        no.properties.rel = LOJAS.test(href) ? ['sponsored', 'noopener'] : ['noopener'];
      }
    }
    (no.children ?? []).forEach(visitar);
  };
  return (tree) => visitar(tree);
}
