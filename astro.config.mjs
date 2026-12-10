import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://quatitrilheiro.com.br',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'always',
  },
  compressHTML: true,
});
