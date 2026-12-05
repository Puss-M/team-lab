"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";
import { signOutAction } from "@/lib/members/actions";

/**
 * Workbench shell for the internal space.
 *
 * Two chromes, one DOM: a compact top bar with real desktop navigation and a
 * bottom tab bar on phones (most members arrive by scanning a QR code). The v0
 * mistake was hiding both the tabs and the menu button at >=768px, which left
 * desktop with no way to reach 地球/去向/经验/项目 or sign out at all.
 *
 * Search is a plain GET form so it works without JS, and `/` focuses it.
 */

export type ShellMember = {
  id: string;
  name: string;
  role: "admin" | "member";
  avatar?: string;
  setupDone: number;
  setupTotal: number;
};

const tabs = [
  { href: "/internal", cn: "首页", en: "Home", match: (p: string) => p === "/internal" },
  {
    href: "/internal/members",
    cn: "找人",
    en: "People",
    match: (p: string) => p.startsWith("/internal/members"),
  },
  {
    href: "/internal/map",
    cn: "地球",
    en: "Map",
    match: (p: string) =>
      p.startsWith("/internal/map") || p.startsWith("/internal/destinations"),
  },
  {
    href: "/internal/notices",
    cn: "收件",
    en: "Inbox",
    match: (p: string) =>
      p.startsWith("/internal/notices") || p.startsWith("/internal/asks"),
  },
  {
    href: "/internal/me",
    cn: "我",
    en: "Me",
    match: (p: string) =>
      p.startsWith("/internal/me") ||
      p.startsWith("/internal/settings") ||
      p.startsWith("/internal/setup"),
  },
];

/** Primary desktop row: the things people do daily. */
const primaryNav = [
  { href: "/internal/feed", cn: "新鲜事" },
  { href: "/internal/members", cn: "找人" },
  { href: "/internal/experiences", cn: "经验" },
  { href: "/internal/map", cn: "地球" },
  { href: "/internal/events", cn: "活动" },
];

const groups = [
  {
    cn: "日常",
    en: "Daily",
    links: [
      { href: "/internal/feed", cn: "新鲜事" },
      { href: "/internal/announcements", cn: "公告" },
      { href: "/internal/events", cn: "活动" },
    ],
  },
  {
    cn: "实验室",
    en: "Lab",
    links: [
      { href: "/internal/members", cn: "找人" },
      { href: "/internal/map", cn: "地球" },
      { href: "/internal/destinations", cn: "去向" },
      { href: "/internal/experiences", cn: "经验" },
      { href: "/internal/projects", cn: "项目" },
      { href: "/internal/resources", cn: "资源" },
      { href: "/internal/docs", cn: "资料" },
    ],
  },
  {
    cn: "我",
    en: "Me",
    links: [
      { href: "/internal/me", cn: "我的档案" },
      { href: "/internal/asks", cn: "我的求助" },
      { href: "/internal/setup", cn: "档案设置" },
      { href: "/internal/settings", cn: "账号安全" },
    ],
  },
];

/** Everything not in the primary row, for the desktop "更多" menu. */
const moreNav = [
  { href: "/internal/destinations", cn: "去向" },
  { href: "/internal/projects", cn: "项目" },
  { href: "/internal/resources", cn: "资源" },
  { href: "/internal/announcements", cn: "公告" },
  { href: "/internal/docs", cn: "资料" },
  { href: "/internal/asks", cn: "我的求助" },
];

const adminNav = [
  { href: "/internal/applications", cn: "加入申请" },
  { href: "/internal/invites", cn: "邀请码" },
  { href: "/internal/people", cn: "成员管理" },
  { href: "/internal/handover", cn: "数据与交接" },
  { href: "/internal/yearbook", cn: "年鉴" },
];

export default function Shell({
  member,
  unread,
  children,
}: {
  member: ShellMember;
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/internal";
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const needsSetup = member.setupDone < member.setupTotal;

  // Close the mobile sheet whenever navigation happens.
  if (closedFor !== pathname) {
    setClosedFor(pathname);
    if (open) setOpen(false);
    // A native <details> stays open across a client-side navigation, which left
    // the menu floating over the page you had just navigated to.
    if (moreOpen) setMoreOpen(false);
  }

  // Dismiss the desktop menu on Escape or a click outside it.
  useEffect(() => {
    if (!moreOpen) return;
    function onDown(event: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  // `/` jumps to search, like every other tool. Ignored while typing.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (typing) return;
      const input = document.getElementById("wb-q");
      if (input instanceof HTMLInputElement) {
        event.preventDefault();
        input.focus();
        input.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isActive = (href: string) =>
    href === "/internal" ? pathname === "/internal" : pathname.startsWith(href);

  return (
    <div className="wb">
      <header className="wb-bar">
        <div className="wb-bar-inner">
          <Link href="/internal" className="wb-brand" aria-label="实验室首页">
            <span aria-hidden="true" className="wb-brand-dot" />
            <span className="wb-brand-cn">实验室</span>
            <span className="wb-brand-en">Inside</span>
          </Link>

          {/* Desktop primary navigation */}
          <nav className="wb-primary" aria-label="主导航">
            {primaryNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`wb-primary-link${isActive(item.href) ? " is-active" : ""}`}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.cn}
              </Link>
            ))}
            <div className="wb-nav-more" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((value) => !value)}
                aria-expanded={moreOpen}
                className="wb-nav-more-trigger"
              >
                更多
              </button>
              {moreOpen ? (
              <div className="wb-nav-more-panel">
                {moreNav.map((item) => (
                  <Link key={item.href} href={item.href}>
                    {item.cn}
                  </Link>
                ))}
                {member.role === "admin" ? (
                  <>
                    <p className="wb-nav-more-title">管理</p>
                    {adminNav.map((item) => (
                      <Link key={item.href} href={item.href}>
                        {item.cn}
                      </Link>
                    ))}
                  </>
                ) : null}
                <p className="wb-nav-more-title">账号</p>
                <Link href="/internal/settings">账号安全</Link>
                <form action={signOutAction}>
                  <button type="submit">退出登录</button>
                </form>
              </div>
              ) : null}
            </div>
          </nav>

          <div className="wb-bar-actions">
            <form action="/internal/search" className="wb-search" role="search">
              <label htmlFor="wb-q" className="sr-only">
                搜索
              </label>
              <input
                id="wb-q"
                name="q"
                type="search"
                placeholder="搜索 · 按 / 聚焦"
                autoComplete="off"
              />
            </form>

            <Link
              href="/internal/notices"
              className="wb-icon-btn"
              aria-label={unread > 0 ? `收件箱，${unread} 条未读` : "收件箱"}
            >
              收件
              {unread > 0 ? (
                <span className="wb-badge">{unread > 99 ? "99+" : unread}</span>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="wb-icon-btn wb-only-phone"
              aria-expanded={open}
              aria-controls="wb-sheet"
            >
              菜单
            </button>

            <Link href="/internal/me" className="wb-avatar-link wb-only-wide">
              <Avatar name={member.name} src={member.avatar} size={26} />
              <span className="wb-avatar-name">{member.name}</span>
            </Link>
          </div>
        </div>

        {open ? (
          <div id="wb-sheet" className="wb-sheet">
            <form action="/internal/search" role="search" className="mb-3">
              <label htmlFor="wb-sheet-q" className="sr-only">
                搜索
              </label>
              <input
                id="wb-sheet-q"
                name="q"
                type="search"
                placeholder="搜索人、动态、经验、项目…"
                autoComplete="off"
                className="wb-input"
              />
            </form>
            {groups.map((group) => (
              <div key={group.cn} className="wb-sheet-group">
                <p className="wb-sheet-title">{group.cn}</p>
                <div className="wb-sheet-links">
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={isActive(link.href) ? "is-active" : undefined}
                    >
                      {link.cn}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            {member.role === "admin" ? (
              <div className="wb-sheet-group">
                <p className="wb-sheet-title">管理</p>
                <div className="wb-sheet-links">
                  {adminNav.map((item) => (
                    <Link key={item.href} href={item.href}>
                      {item.cn}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="wb-sheet-foot">
              <Link href="/" className="wb-quiet">
                返回公开站
              </Link>
              <form action={signOutAction}>
                <button type="submit" className="wb-quiet">
                  退出
                </button>
              </form>
            </div>
          </div>
        ) : null}
      </header>

      {needsSetup ? (
        <Link href="/internal/setup" className="wb-nudge">
          档案填了 {member.setupDone}/{member.setupTotal}，补完才会出现在「找人」里
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}

      <main id="main" className="wb-main">
        {children}
      </main>

      <nav className="wb-tabs" aria-label="主导航">
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          const badge = tab.href === "/internal/notices" && unread > 0 ? unread : 0;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`wb-tab${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <span className="wb-tab-cn">{tab.cn}</span>
              {badge > 0 ? (
                <span className="wb-badge">{badge > 99 ? "99+" : badge}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
