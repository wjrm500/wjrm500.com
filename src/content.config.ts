import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/posts', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      description: z.string().optional(),
      categories: z.array(z.string()).default([]),
      cover: image().optional(),
      draft: z.boolean().default(false),
      // Comments carried over from WordPress. New ones are not collected.
      comments: z
        .array(z.object({ author: z.string(), date: z.coerce.date(), text: z.string() }))
        .default([]),
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/pages', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({ title: z.string(), description: z.string().optional() }),
});

// The things Will has made. Each gets a page at /apps/<folder>, a place in the pile on the home
// page and, if src/toys/<folder>.ts exists, a playable version. `mark` and `wordmark` are the
// project's own artwork, never something drawn for this site.
// Only list what is public: anything behind a password or built for family stays out.
const colour = z.string().regex(/^#[0-9a-f]{6}$/);
const projects = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      line: z.string(),
      order: z.number(),
      status: z.enum(['live', 'download', 'retired']),
      years: z.string(),
      // Shown wherever the project is. Before AI means before December 2022, when Will started using it.
      made: z.enum(['Built before AI', 'By hand, then with AI', 'Built with some AI help', 'Built with AI']),
      url: z.string().optional(),
      urlLabel: z.string().optional(),
      more: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
      mark: image().optional(),
      wordmark: image().optional(),
      colours: z.object({ ground: colour, ink: colour, accent: colour, onAccent: colour }),
      playNote: z.string().optional(),
      shots: z.array(z.object({ src: image(), alt: z.string() })).default([]),
      posts: z.array(z.string()).default([]),
    }),
});

export const collections = { posts, pages, projects };
