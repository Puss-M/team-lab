import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/mdx";

const base = "https://team.gofintech.cn";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getAllPosts();

  const staticRoutes: MetadataRoute.Sitemap = ["", "/blog", "/join"].map(
    (path) => ({
      url: `${base}${path}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: path === "" ? 1 : 0.7,
    })
  );

  const postRoutes: MetadataRoute.Sitemap = posts.map((post) => {
    const date = post.date ? new Date(post.date) : null;
    return {
      url: `${base}/blog/${post.slug}`,
      lastModified: date && !Number.isNaN(date.getTime()) ? date : undefined,
      changeFrequency: "yearly",
      priority: 0.6,
    };
  });

  return [...staticRoutes, ...postRoutes];
}
