"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { nav, site } from "@/lib/site";
import { useHasSession } from "@/components/layout/useHasSession";

/**
 * Session state is read on the client (see useHasSession) so the public site
 * stays statically rendered. The member's name is not available here without a
 * fetch, so the entry point is generic.
 */
export default function MobileMenu() {
  const signedIn = useHasSession() === true;
  const [open, setOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !sheetRef.current) return;
      const focusables = sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        aria-label="打开导航"
        className="-mr-1 flex h-11 w-11 items-center justify-center md:hidden"
      >
        <span aria-hidden="true" className="flex w-[18px] flex-col gap-[5px]">
          <span className="h-px w-full bg-ink" />
          <span className="h-px w-full bg-ink" />
        </span>
      </button>

      {open ? (
        <div
          id="mobile-navigation"
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="站点导航"
          className="fixed inset-0 z-[70] flex flex-col bg-paper md:hidden"
        >
          <div className="container-page flex h-[52px] shrink-0 items-center justify-between border-b border-rule">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5"
            >
              <span aria-hidden="true" className="h-2.5 w-2.5 bg-red" />
              <span className="font-display text-[21px] leading-none">
                Swift Coding Club
              </span>
            </Link>
            <button
              ref={closeRef}
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="关闭导航"
              className="flex h-11 w-11 items-center justify-center"
            >
              <span aria-hidden="true" className="relative block h-4 w-4">
                <span className="absolute left-0 top-1/2 h-px w-full rotate-45 bg-ink" />
                <span className="absolute left-0 top-1/2 h-px w-full -rotate-45 bg-ink" />
              </span>
            </button>
          </div>

          <nav
            aria-label="移动端导航"
            className="container-page flex min-h-0 flex-1 flex-col overflow-y-auto py-10"
          >
            <div>
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline justify-between border-b border-rule py-6"
                >
                  <span className="display-cn text-[38px] text-ink">
                    {item.cn}
                  </span>
                  <span className="label">{item.en}</span>
                </Link>
              ))}
            </div>
            <p className="label mt-auto pt-10">
              AI × Quant · 西南财经大学
              <br />
              Est. {site.est} · Chengdu
            </p>
          </nav>

          <div className="container-page shrink-0 space-y-4 border-t border-rule py-7">
            <a href={`mailto:${site.email}`} className="label block">
              {site.email}
            </a>
            {signedIn ? (
              <Link
                href="/internal/members"
                onClick={() => setOpen(false)}
                className="btn btn-solid w-full"
              >
                进入成员区
              </Link>
            ) : (
              <div className="flex flex-col gap-3">
                <Link
                  href="/join"
                  onClick={() => setOpen(false)}
                  className="btn btn-solid"
                >
                  申请加入
                </Link>
                <Link
                  href="/internal/signin"
                  onClick={() => setOpen(false)}
                  className="btn btn-line"
                >
                  成员登录
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
