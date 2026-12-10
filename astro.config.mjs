import { defineConfig } from 'astro/config';
import rehypeAnuncioMeio from './src/plugins/rehype-anuncio-meio.mjs';
import rehypeLinksExternos from './src/plugins/rehype-links-externos.mjs';

export default defineConfig({
  site: 'https://quatitrilheiro.com.br',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'always',
  },
  compressHTML: true,
  markdown: {
    rehypePlugins: [rehypeAnuncioMeio, rehypeLinksExternos],
  },
});
