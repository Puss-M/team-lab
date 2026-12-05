import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import "../globals.css";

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
