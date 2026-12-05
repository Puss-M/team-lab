import fs from 'fs';
import { cache } from 'react';
import type { ReactElement } from 'react';
import path from 'path';
import { compileMDX } from 'next-mdx-remote/rsc';
import rehypePrism from 'rehype-prism-plus';
import remarkGfm from 'remark-gfm';

const rootDir = process.cwd();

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

export const getAllPosts = cache(async function getAllPosts(type: 'blog' | 'internal' = 'blog') {
  const dir = type === 'blog' ? 'data/blog' : 'content/private/docs';
  const postsDir = path.join(rootDir, dir);
  
  if (!fs.existsSync(postsDir)) return [];
  
  const files = fs.readdirSync(postsDir);

  const posts = await Promise.all(
    files
      .filter(file => file.endsWith('.mdx'))
      .map(async (file) => {
        const post = await getPostBySlug(file, type);
        return post?.meta;
      })
  );

  // Filter out undefined/null posts
  const validPosts = posts.filter(
    (post): post is PostMeta => post !== undefined && post !== null && !post.draft
  );

  // ISO dates sort lexicographically; empty dates fall to the end.
  return validPosts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
});
