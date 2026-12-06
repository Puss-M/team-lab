import fs from 'fs';
import { cache } from 'react';
import type { ReactElement } from 'react';
import path from 'path';
import { compileMDX } from 'next-mdx-remote/rsc';
import rehypePrism from 'rehype-prism-plus';
import remarkGfm from 'remark-gfm';
import YAML from 'yaml';

const rootDir = process.cwd();

/** Splits `---\nyaml\n---\nbody` without compiling the body. */
function splitFrontmatter(source: string): { data: Record<string, unknown>; body: string } {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: source };
  try {
    const parsed = YAML.parse(match[1]);
    return {
      data: parsed && typeof parsed === 'object' ? parsed : {},
      body: match[2] ?? '',
    };
  } catch {
    return { data: {}, body: source };
  }
}

function toMeta(data: Record<string, unknown>, slug: string): PostMeta {
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    title: str(data.title) || slug,
    date: str(data.date) || '',
    description: str(data.description) || str(data.summary) || '',
    authors: list(data.authors),
    tags: list(data.tags),
    slug,
    draft: data.draft === true,
  };
}

export interface PostMeta {
  title: string;
  date: string;
  description?: string;
  authors?: string[];
  tags?: string[];
  slug: string;
  draft?: boolean;
}

export type Frontmatter = Omit<PostMeta, 'slug'> & {
  summary?: string;
  source?: string;
};

export const getPostBySlug = cache(async function getPostBySlug(slug: string, type: 'blog' | 'internal' = 'blog'): Promise<{ meta: PostMeta; content: ReactElement } | null> {
  if (!slug) {
    console.error("getPostBySlug called with undefined slug!");
    return null;
  }
  
  const realSlug = slug.replace(/\.mdx$/, '');
  const dir = type === 'blog' ? 'data/blog' : 'content/private/docs';

  // `slug` comes from a URL segment, so `../` would escape the content
  // directory and read any file on disk. Normalise and verify containment.
  const baseDir = path.resolve(rootDir, dir);
  const filePath = path.resolve(baseDir, `${realSlug}.mdx`);
  if (!filePath.startsWith(baseDir + path.sep)) {
    console.error(`Rejected path traversal in slug: ${slug}`);
    return null;
  }

  if (!fs.existsSync(filePath)) {
    return null;
  }

  const fileContent = fs.readFileSync(filePath, 'utf8');

  if (!fileContent || fileContent.trim() === '') {
    console.warn(`Empty file found: ${filePath}`);
    return null;
  }

  try {
    const { frontmatter, content } = await compileMDX<Frontmatter>({
      source: fileContent,
      options: {
        parseFrontmatter: true,
        mdxOptions: {
          remarkPlugins: [remarkGfm],
          rehypePlugins: [[rehypePrism, { showLineNumbers: false }]],
        },
      },
    });
    
    // Provide defaults for missing fields to prevent crashes
    const safeMeta: PostMeta = {
      title: frontmatter.title || realSlug,
      date: frontmatter.date || '',
      description: frontmatter.description || frontmatter.summary || '',
      authors: frontmatter.authors || [],
      tags: frontmatter.tags || [],
      slug: realSlug,
      draft: frontmatter.draft ?? false,
    };

    return { meta: safeMeta, content };
  } catch (err) {
    console.error(`Error compiling MDX for ${realSlug}:`, err);
    return null;
  }
});

/**
 * Metadata for every post, newest first.
 *
 * v0 called `getPostBySlug` for each file, which runs the full MDX pipeline
 * (remark/rehype/prism) purely to read the title and summary — 184ms for five
 * posts on the production box, on every homepage request. Parsing only the
 * frontmatter brings that to about 5ms.
 *
 * The body is still compiled on demand by `getPostBySlug` when a post is
 * actually rendered.
 */
export const getAllPosts = cache(async function getAllPosts(type: 'blog' | 'internal' = 'blog') {
  const dir = type === 'blog' ? 'data/blog' : 'content/private/docs';
  const postsDir = path.join(rootDir, dir);

  if (!fs.existsSync(postsDir)) return [];

  const posts: PostMeta[] = [];
  for (const file of fs.readdirSync(postsDir)) {
    if (!file.endsWith('.mdx')) continue;
    const slug = file.replace(/\.mdx$/, '');
    try {
      const raw = fs.readFileSync(path.join(postsDir, file), 'utf8');
      if (!raw.trim()) {
        console.warn(`Empty file found: ${file}`);
        continue;
      }
      const { data } = splitFrontmatter(raw);
      const meta = toMeta(data, slug);
      if (!meta.draft) posts.push(meta);
    } catch (err) {
      console.error(`Error reading frontmatter for ${file}:`, err);
    }
  }

  // ISO dates sort lexicographically; empty dates fall to the end.
  return posts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
});
