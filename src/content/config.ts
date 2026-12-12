import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string().optional(),
    description: z.string(),
    heading: z.string(),
    intro: z.string(),
    updated: z.string().default('December 2026'),
    game: z.string().default('draw-battle'),
    order: z.number().default(99),
    draft: z.boolean().default(false),
  }),
});

export const collections = { guides };
