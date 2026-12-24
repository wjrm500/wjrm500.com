import { getCollection, type CollectionEntry } from 'astro:content';

export const SITE_TITLE = 'Will May Learns How to Develop Software';
export const SITE_DESCRIPTION = 'A collection of long, rambling posts about my software projects';

export type Post = CollectionEntry<'posts'>;

/** Published posts, newest first. Drafts show up in `astro dev` only. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', (p) => import.meta.env.DEV || !p.data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export type Project = CollectionEntry<'projects'>;

export async function getProjects(): Promise<Project[]> {
  return (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
}

/** Before AI means before December 2022, when Will started using ChatGPT. */
export const ERAS = [
  {
    id: 'now',
    title: 'Now',
    when: '2026',
    label: 'Built by AI, directed by Will',
    how: 'Claude, Anthropic’s AI, writes most of the code, and often all of it. Will decides what to make, how it should work and when it’s good enough. A new app can be live the day after it’s begun.',
  },
  {
    id: 'with',
    title: 'With AI',
    when: 'December 2022 – 2025',
    label: 'Built with AI’s help',
    how: 'AI was the helper, and took on more each year. ChatGPT, and later Claude, wrote parts of the code, and Will fitted them together with his own.',
  },
  {
    id: 'before',
    title: 'Before AI',
    when: 'Up to late 2022',
    label: 'Built by hand, before AI',
    how: 'Will wrote the code himself, and learned how as he went. One project could take months.',
  },
] as const;

export const STATUS = { live: '', download: 'To download', retired: 'Retired', private: 'Not open to the public' } as const;

/** Projects with a playable version, found by file name. */
const toys = Object.keys(import.meta.glob('./toys/*.ts'));
export const hasToy = (id: string) => toys.includes(`./toys/${id}.ts`);

export const projectStyle = ({ data: { colours: c } }: Project) =>
  `--ground:${c.ground};--on-ground:${c.ink};--pop:${c.accent};--on-pop:${c.onAccent}`;

/** The WordPress permalink shape: /2025/12/20/slug */
export function postUrl(post: Post): string {
  const d = post.data.date;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}/${post.id}`;
}

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Minutes to read at about 230 words a minute, ignoring Markdown image and link targets. */
export function readingTime(post: Post): number {
  const words = (post.body ?? '').replace(/\]\([^)]*\)/g, ']').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
