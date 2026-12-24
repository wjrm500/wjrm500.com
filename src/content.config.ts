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

// The things Will has made. Each gets a page at /apps/<folder>, a place among the icons on the home
// page and, if src/toys/<folder>.ts exists, a playable version. `mark` and `wordmark` are the
// project's own artwork, never something drawn for this site.
// Only list what is public. Something private goes in only when Will asks for it by name, as
// `status: private`, with no link and nothing about who uses it.
const colour = z.string().regex(/^#[0-9a-f]{6}$/);
const projects = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      line: z.string(),
      order: z.number(),
      status: z.enum(['live', 'download', 'retired', 'private']),
      years: z.string(),
      // When the version you can see now was mostly made: see ERAS in src/lib.ts.
      era: z.enum(['now', 'with', 'before']),
      // For something that started in an earlier era than the one it is listed under.
      began: z.string().optional(),
      // The same idea made by hand and again with AI, set side by side. `project` is the first one's folder.
      twice: z.object({ first: z.string(), project: z.string().optional(), then: z.string(), now: z.string() }).optional(),
      // One app that has been through several ways of working, oldest first.
      stages: z.array(z.object({ when: z.string(), how: z.string() })).optional(),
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
