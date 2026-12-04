import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findMemberById, publicProfile } from "@/lib/members/store";

export const metadata: Metadata = { title: "成员档案" };

type Props = { params: Promise<{ id: string }> };

export default async function MemberProfilePage({ params }: Props) {
  const { id } = await params;
  const member = await findMemberById(id);

  // Private profiles stay invisible to everyone but their owner (who edits at /internal/me).
  if (!member || !member.profile.visible) notFound();

  const profile = publicProfile(member);

  return (
    <article className="max-w-[720px]">
      <nav aria-label="面包屑" className="label flex items-center gap-2">
        <Link href="/internal/members" className="link-quiet">
          成员
        </Link>
        <span aria-hidden="true">/</span>
        <span>{profile.name}</span>
      </nav>

      <header className="mt-6 border-b border-ink pb-6">
        <h1 className="display-cn text-[clamp(2rem,4vw,3rem)] leading-[1.3] text-ink">
          {profile.name}
        </h1>
        <p className="mt-3 text-[14px] leading-[1.9] text-ink-2">
          {[profile.program, profile.cohort && `${profile.cohort} 届`]
            .filter(Boolean)
            .join(" · ") || "—"}
        </p>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
          {profile.city ? (
            <span className="label">
              {profile.city}
              {profile.country ? ` · ${profile.country}` : ""}
            </span>
          ) : null}
          {profile.now ? <span className="label">{profile.now}</span> : null}
          {member.role === "admin" ? <span className="label">管理员</span> : null}
        </div>
      </header>

      {profile.bio ? (
        <p className="mt-8 whitespace-pre-line text-[15px] leading-[1.95] text-ink-2">
          {profile.bio}
        </p>
      ) : (
        <p className="mt-8 text-[14px] text-ink-3">这位成员还没有填写自我介绍。</p>
      )}

      {profile.links.length > 0 ? (
        <section className="mt-10 border-t border-rule pt-5">
          <h2 className="label">链接</h2>
          <ul className="mt-3 space-y-2">
            {profile.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-quiet text-[14px]"
                >
                  {link.label}
                  <span className="ml-2 font-mono text-[10px] text-ink-3">
                    {link.href.replace(/^https?:\/\//, "")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="mt-12 flex flex-wrap items-baseline justify-between gap-3 border-t border-rule pt-5">
        <span className="label">仅实验室成员可见</span>
        <Link href="/internal/members" className="link-quiet text-[13px]">
          返回成员列表
        </Link>
      </footer>
    </article>
  );
}
