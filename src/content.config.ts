import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { SLUGS_CATEGORIAS_BLOG } from './data/categorias-blog';

// Cada arquivo .md em src/content/blog vira um artigo em /blog/<nome-do-arquivo>/.
// Arquivos que começam com "_" (ex.: _modelo.md) são ignorados.
// O formato de cada campo está explicado no README e no _modelo.md.
const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/[^_]*.md' }),
  schema: ({ image }) =>
    z.object({
      titulo: z.string().max(70, 'Título com até 70 caracteres (o Google corta o resto).'),
      descricao: z
        .string()
        .min(70, 'Descrição curta demais: escreva entre 70 e 160 caracteres.')
        .max(160, 'Descrição com até 160 caracteres (aparece no Google).'),
      data: z.coerce.date(),
      atualizado: z.coerce.date().optional(),
      categoria: z.enum(SLUGS_CATEGORIAS_BLOG),
      tags: z.array(z.string()).default([]),

      // Foto de capa (opcional). Sem foto, o artigo usa a arte de mapa do site.
      capa: image().optional(),
      capaAlt: z.string().optional(),
      capaCredito: z.object({ autor: z.string(), fonte: z.string(), url: z.string().url().optional() }).optional(),

      // Ligações com o resto do site:
      video: z.string().optional(), // slug de src/data/videos.json: mostra o vídeo e leva para a página dele
      produtos: z.array(z.string()).default([]), // ids de src/data/produtos.json: cartões com preço no fim
      curso: z.string().optional(), // id de src/data/cursos.json: chamada para o curso

      // Fontes consultadas (o canal sempre cita as fontes). Aparecem no fim do artigo.
      fontes: z.array(z.object({ nome: z.string(), url: z.string().url().optional() })).default([]),

      // true = não aparece no site publicado (só no computador, com npm run dev).
      rascunho: z.boolean().default(false),
      // true = artigo de exemplo: só aparece na prévia (EXEMPLOS=1), nunca no site de verdade.
      exemplo: z.boolean().default(false),
    }),
});

export const collections = { blog };
