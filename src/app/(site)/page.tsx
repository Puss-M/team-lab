import Hero from "@/components/home/Hero";
import Research from "@/components/home/Research";
import Journal from "@/components/home/Journal";
import Destinations from "@/components/home/Destinations";
import Archive from "@/components/home/Archive";
import Membership from "@/components/home/Membership";
import { getAllPosts } from "@/lib/mdx";

export default async function Home() {
  const posts = await getAllPosts();

  return (
    <>
      <Hero />
      <Research />
      <Journal posts={posts.slice(0, 4)} />
      <Destinations />
      <Archive />
      <Membership />
    </>
  );
}
