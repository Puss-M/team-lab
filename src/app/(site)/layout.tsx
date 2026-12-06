import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import "../globals.css";

/**
 * The public site is cacheable.
 *
 * Without this the homepage rendered `no-store` and every visit re-ran the
 * server component tree — measured at 280–340ms on the production box, which
 * across a cross-border link is the difference between "instant" and "slow".
 *
 * 60s is chosen against the content: the only live data on these pages is the
 * "where we are" counter, and a member filling in their city does not need it
 * reflected within the minute. Internal pages are unaffected — they live under
 * a different route group and stay `no-store`.
 */
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Swift Coding Club · 研究通讯",
};

/**
 * Layout for the public site only.
 *
 * The internal space is a tool, not a publication: it has its own chrome, and
 * inheriting this navbar/footer was the single biggest cause of the internal
 * pages reading like a magazine. Keeping them in separate route groups means
 * neither can accidentally inherit the other's shell.
 */
export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}
