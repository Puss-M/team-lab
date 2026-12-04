import { redirect } from "next/navigation";
import Link from "next/link";
import Mark from "@/components/brand/Mark";
import { currentMember } from "@/lib/members/session";
import { unreadCount } from "@/lib/members/store";
import { signOutAction } from "@/lib/members/actions";
import { site } from "@/lib/site";

const groups = [
  {
    cn: "日常",
    en: "Daily",
    links: [
      { href: "/internal/feed", cn: "新鲜事", en: "Feed" },
      { href: "/internal/announcements", cn: "公告", en: "Notices" },
      { href: "/internal/events", cn: "活动", en: "Events" },
    ],
  },
  {
    cn: "实验室",
    en: "Lab",
    links: [
      { href: "/internal/map", cn: "地球", en: "Map" },
      { href: "/internal/members", cn: "成员", en: "Members" },
      { href: "/internal/projects", cn: "项目", en: "Projects" },
      { href: "/internal/resources", cn: "资源", en: "Resources" },
      { href: "/internal/docs", cn: "资料", en: "Library" },
    ],
  },
  {
    cn: "我",
    en: "Me",
    links: [
      { href: "/internal/me", cn: "档案", en: "Profile" },
      { href: "/internal/notices", cn: "通知", en: "Inbox" },
    ],
  },
];

export default async function MembersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await currentMember();
  if (!member) redirect("/internal/signin");

  const name = member.profile.name || member.name;
  const unread = await unreadCount(member.id);
  const flat = groups.flatMap((group) => group.links);

  return (
    <div className="container-page py-10 md:py-14">
      <div className="grid gap-10 md:grid-cols-12 md:gap-8">
        <aside className="min-w-0 md:col-span-3">
          <div className="md:sticky md:top-[76px]">
            <div className="flex items-center gap-2.5">
              <Mark size={7} />
              <p className="label">实验室 · Inside</p>
            </div>
            <p className="display-cn mt-4 text-[24px] leading-tight text-ink max-md:mt-2 max-md:text-[19px]">
              内部空间
            </p>

            <form action="/internal/search" className="mt-5">
              <label htmlFor="side-q" className="sr-only">
                搜索
              </label>
              <input
                id="side-q"
                name="q"
                placeholder="搜索动态、成员、项目…"
                className="w-full border-0 border-b border-rule bg-transparent py-1.5 text-[13px] text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none"
              />
            </form>

            {/* Mobile: one flat wrapping row keeps the page short. */}
            <nav aria-label="成员区导航" className="mt-6 md:hidden">
              <div className="flex flex-wrap gap-x-4 border-t border-rule pt-1">
                {flat.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-baseline gap-1.5 py-2 text-[13px] text-ink"
                  >
                    {link.cn}
                    {link.href === "/internal/notices" && unread > 0 ? (
                      <span className="font-mono text-[9.5px] text-red">{unread}</span>
                    ) : null}
                  </Link>
                ))}
                {member.role === "admin" ? (
                  <Link
                    href="/internal/invites"
                    className="inline-flex items-baseline gap-1.5 py-2 text-[13px] text-red"
                  >
                    邀请
                  </Link>
                ) : null}
              </div>
            </nav>

            <nav aria-label="成员区导航" className="mt-7 hidden md:block">
              {groups.map((group) => (
                <div key={group.cn} className="mb-5 last:mb-0">
                  <p className="label mb-1.5">
                    {group.cn}
                    <span className="ml-1.5 font-mono text-[9px]">{group.en}</span>
                  </p>
                  {group.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-baseline justify-between border-b border-rule py-2.5 text-[13.5px] text-ink transition-colors hover:text-red"
                    >
                      <span className="inline-flex items-baseline gap-2">
                        {link.cn}
                        {link.href === "/internal/notices" && unread > 0 ? (
                          <span className="font-mono text-[9.5px] text-red">
                            {unread}
                          </span>
                        ) : null}
                      </span>
                      <span className="label">{link.en}</span>
                    </Link>
                  ))}
                </div>
              ))}

              {member.role === "admin" ? (
                <div className="mb-5">
                  <p className="label mb-1.5">
                    管理<span className="ml-1.5 font-mono text-[9px]">Admin</span>
                  </p>
                  <Link
                    href="/internal/invites"
                    className="flex items-baseline justify-between border-b border-rule py-2.5 text-[13.5px] text-red transition-colors hover:text-red-deep"
                  >
                    邀请
                    <span className="label">Invites</span>
                  </Link>
                </div>
              ) : null}
            </nav>

            <div className="mt-8 hidden md:block">
              <p className="truncate text-[13px] font-medium text-ink">{name}</p>
              <p className="label mt-1">
                {member.role === "admin" ? "管理员" : "成员"}
                {member.profile.city ? ` · ${member.profile.city}` : ""}
              </p>
              <div className="mt-4 flex items-baseline gap-4">
                <Link
                  href="/internal/me"
                  className="label transition-colors hover:text-red"
                >
                  编辑档案
                </Link>
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="label transition-colors hover:text-red"
                  >
                    退出
                  </button>
                </form>
              </div>
              <a href={`mailto:${site.email}`} className="label mt-3 block">
                {site.email}
              </a>
            </div>

            <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2 border-t border-rule pt-4 md:hidden">
              <Link href="/internal/me" className="label transition-colors hover:text-red">
                编辑档案
              </Link>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="label transition-colors hover:text-red"
                >
                  退出
                </button>
              </form>
              <a href={`mailto:${site.email}`} className="label">
                {site.email}
              </a>
            </div>
          </div>
        </aside>

        <div className="min-w-0 md:col-span-9">{children}</div>
      </div>
    </div>
  );
}
