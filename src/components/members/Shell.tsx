"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Avatar from "./Avatar";

/**
 * Workbench shell for the internal space.
 *
 * Deliberately different from the public site: a compact top bar, a real bottom
 * tab bar on phones (most members arrive by scanning a QR code), and everything
 * else folded into a sheet. Nothing here is decorative — the first content line
 * has to fit above the fold on a 390px screen.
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
  { href: "/internal/members", cn: "找人", en: "People", match: (p: string) => p.startsWith("/internal/members") && !p.startsWith("/internal/members?") },
  { href: "/internal/map", cn: "地球", en: "Map", match: (p: string) => p.startsWith("/internal/map") || p.startsWith("/internal/destinations") },
  { href: "/internal/notices", cn: "收件", en: "Inbox", match: (p: string) => p.startsWith("/internal/notices") || p.startsWith("/internal/asks") },
  { href: "/internal/me", cn: "我", en: "Me", match: (p: string) => p.startsWith("/internal/me") || p.startsWith("/internal/settings") || p.startsWith("/internal/setup") },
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
  const needsSetup = member.setupDone < member.setupTotal;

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

          <div className="wb-bar-actions">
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
            {groups.map((group) => (
              <div key={group.cn} className="wb-sheet-group">
                <p className="wb-sheet-title">{group.cn}</p>
                <div className="wb-sheet-links">
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpen(false)}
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
                  <Link href="/internal/invites" onClick={() => setOpen(false)}>
                    邀请码
                  </Link>
                  <Link href="/internal/people" onClick={() => setOpen(false)}>
                    成员管理
                  </Link>
                  <Link href="/internal/handover" onClick={() => setOpen(false)}>
                    数据与交接
                  </Link>
                  <Link href="/internal/yearbook" onClick={() => setOpen(false)}>
                    年鉴
                  </Link>
                </div>
              </div>
            ) : null}
            <div className="wb-sheet-foot">
              <Link href="/" className="wb-quiet">
                返回公开站
              </Link>
              <form action="/internal/signout" method="get">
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
              {badge > 0 ? <span className="wb-badge">{badge > 99 ? "99+" : badge}</span> : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
