import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono, Newsreader, Noto_Serif_SC } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const notoSerifSC = Noto_Serif_SC({
  weight: ["500", "600"],
  variable: "--font-noto-serif-sc",
  display: "swap",
  preload: false,
});

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://team.gofintech.cn"),
  title: {
    default: "Swift Coding Club · 研究通讯",
    template: "%s — Swift Coding Club",
  },
  description:
    "西南财经大学 AI 与量化交易社区。我们写代码，也写研究：因子挖掘、回测系统、LLM 工作流，以及把过程写下来的日志。",
  openGraph: {
    title: "Swift Coding Club · 研究通讯",
    description: "西南财经大学 AI 与量化交易社区。写代码，也写研究。",
    type: "website",
    locale: "zh_CN",
    siteName: "Swift Coding Club",
  },
};

/**
 * Root layout: fonts, colours, and the skip link. Deliberately holds no
 * navigation — the public site and the internal workbench each bring their own
 * chrome from their route group's layout.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${newsreader.variable} ${notoSerifSC.variable} ${archivo.variable} ${plexMono.variable}`}
    >
      <body className="antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-4 focus:py-3 focus:text-sm focus:text-paper"
        >
          跳到正文
        </a>
        {children}
      </body>
    </html>
  );
}
