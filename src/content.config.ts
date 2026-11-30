import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const docs = defineCollection({
  loader: glob({ base: './src/content/docs', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    slug: z.string(),
    section: z.enum(['Install', 'Integrate', 'Identity', 'Operate', 'Use']),
    order: z.number(),
    sourcePath: z.string(),
    sourceCommit: z.string(),
  }),
});

export const collections = { docs };
