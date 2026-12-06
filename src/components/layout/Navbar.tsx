import Link from "next/link";
import Mark from "@/components/brand/Mark";
import MobileMenu from "@/components/layout/MobileMenu";
import { NavSession } from "@/components/layout/useHasSession";
import Nameplate from "@/components/layout/Nameplate";
import { nav, site } from "@/lib/site";

export default function Navbar() {

  const brand = (
    <Link
      href="/"
      className="flex items-center gap-2.5"
      aria-label="Swift Coding Club 首页"
    >
      <Mark size={9} />
      <span className="font-display text-[21px] leading-none tracking-[-0.01em]">
        Swift Coding Club
      </span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-paper">
      <div className="container-page">
        <Nameplate>
          <div className="flex h-[76px] items-center justify-between">
            {brand}
            <p className="label">
              AI × Quant · 西南财经大学 · Est. {site.est}
            </p>
          </div>
        </Nameplate>

        <div className="flex h-[52px] items-center justify-between border-t border-rule">
          <div className="md:hidden">{brand}</div>

          <nav aria-label="主导航" className="hidden items-center gap-7 md:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group inline-flex items-baseline gap-2"
              >
                <span className="text-[13.5px] transition-colors group-hover:text-red">
                  {item.cn}
                </span>
                <span className="font-mono text-[10px] tracking-[0.02em] text-ink-3 transition-colors group-hover:text-red">
                  {item.en}
                </span>
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            {/* Session state is resolved on the client so the public site can
                stay statically rendered; see useHasSession.ts. */}
            <NavSession
              signedInSlot={
                <>
                  <Link
                    href="/internal/members"
                    className="font-mono text-[12px] text-ink-3 transition-colors hover:text-red"
                  >
                    成员区
                  </Link>
                  <a
                    href="/internal/signout"
                    className="font-mono text-[12px] text-ink-3 transition-colors hover:text-red"
                  >
                    退出
                  </a>
                </>
              }
              signedOutSlot={
                <>
                  <Link
                    href="/internal/signin"
                    className="hidden font-mono text-[12px] text-ink-3 transition-colors hover:text-red sm:inline-flex"
                  >
                    成员登录
                  </Link>
                  <Link
                    href="/join"
                    className="btn btn-solid btn-sm hidden sm:inline-flex"
                  >
                    申请加入
                  </Link>
                </>
              }
            />

            <MobileMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
