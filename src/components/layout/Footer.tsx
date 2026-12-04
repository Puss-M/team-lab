import Link from "next/link";
import { nav, site } from "@/lib/site";
import Mark from "@/components/brand/Mark";

export default function Footer() {
  return (
    <footer className="border-t border-rule">
      <div className="container-page">
        <div className="grid gap-10 py-14 md:grid-cols-12 md:gap-6 md:py-16">
          <div className="md:col-span-7">
            <div className="flex items-start gap-3">
              <Mark size={11} className="mt-3" />
              <p className="display text-[clamp(2.2rem,4.6vw,3.75rem)] text-ink">
                Swift Coding Club
              </p>
            </div>
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-ink-3">
              {site.org}。我们写代码，也写研究——把课堂外的想法做成能跑的东西，再把过程写下来。
            </p>
          </div>

          <div className="md:col-span-2 md:col-start-9">
            <p className="label">站内</p>
            <ul className="mt-4 space-y-2.5">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-label={`${item.cn} ${item.en}`}
                    className="link-quiet inline-block text-[14px]"
                  >
                    {item.cn}
                    <span className="ml-1.5 font-mono text-[10px] text-ink-3">
                      {item.en}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="label">联系</p>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              <li>
                <a href={`mailto:${site.email}`} className="link-quiet">
                  {site.email}
                </a>
              </li>
              <li>
                <a
                  href={site.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-quiet"
                >
                  站点源码
                </a>
              </li>
              <li>
                <Link href="/internal/members" className="link-quiet">
                  成员区
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-rule py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="label">
            © {new Date().getFullYear()} Swift Coding Club · 用 AI 重塑金融
          </p>
          <p className="label">{site.location} · 30.57°N 104.07°E</p>
        </div>
      </div>
    </footer>
  );
}
