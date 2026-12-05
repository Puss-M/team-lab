import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/members/Avatar";
import AskForm from "@/components/members/AskForm";
import Globe from "@/components/members/Globe";
import { currentMember } from "@/lib/members/session";
import {
  findMemberById,
  listExperiences,
  publicProfile,
} from "@/lib/members/store";
import { homeBase, placeLabel } from "@/lib/members/places";

export const metadata: Metadata = { title: "成员档案" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
};

function TagBlock({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="border-b border-rule py-3.5">
      <p className="wb-eyebrow">{label}</p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li key={item} className="wb-tag wb-tag-quiet">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function MemberProfilePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { new: justCreated } = await searchParams;
  const viewer = await currentMember();
  const member = await findMemberById(id);

  const isSelf = viewer?.id === member?.id;
  if (!member) notFound();
  if (!member.profile.visible && !isSelf) notFound();

  const profile = publicProfile(member);
  const quiet = (member.profile.contact ?? "open") === "quiet";
  const canAsk = !isSelf && !quiet;

  const experiences = (await listExperiences()).filter(
    (item) => item.author.id === profile.id
  );

  const hasPlace =
    typeof profile.lat === "number" && typeof profile.lng === "number";
  const points = hasPlace
    ? [
        {
          id: "home",
          name: "SWUFE",
          city: homeBase.city,
          country: homeBase.country,
          lat: homeBase.lat,
          lng: homeBase.lng,
          home: true,
        },
        {
          id: profile.id,
          name: profile.name,
          city: profile.city,
          country: profile.country,
          lat: profile.lat as number,
          lng: profile.lng as number,
        },
      ]
    : [];

  return (
    <article>
      {justCreated ? (
        <p className="mb-4 border-l-2 border-red pl-3 text-[12.5px] leading-relaxed text-ink-2">
          这就是你的个人主页，只有实验室成员能看到。别人可以从这里向你求助。
        </p>
      ) : null}

      <nav aria-label="面包屑" className="wb-eyebrow flex items-center gap-1.5">
        <Link href="/internal/members" className="hover:text-red">
          找人
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{profile.name}</span>
      </nav>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4 border-b border-ink pb-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <Avatar name={profile.name} src={profile.avatar} size={56} />
          <div className="min-w-0">
            <h1 className="wb-title mt-0">{profile.name}</h1>
            {profile.headline ? (
              <p className="mt-1 max-w-[46ch] text-[13px] leading-relaxed text-ink-2">
                {profile.headline}
              </p>
            ) : null}
            <p className="wb-row-meta mt-1.5">
              {[
                profile.now,
                profile.city ? placeLabel(profile) : undefined,
                profile.cohort && `${profile.cohort} 届`,
                profile.program,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        {isSelf ? (
          <Link href="/internal/me" className="wb-btn wb-btn-quiet wb-btn-sm shrink-0">
            编辑档案
          </Link>
        ) : null}
      </header>

      {profile.links.length > 0 ? (
        <ul className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          {profile.links.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="link-red text-[12px]"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5 grid gap-7 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-7">
          {profile.bio ? (
            <section>
              <h2 className="wb-eyebrow">自我介绍</h2>
              <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-[1.85] text-ink-2">
                {profile.bio}
              </p>
            </section>
          ) : null}

          <div className="mt-5 border-t border-ink">
            <TagBlock label="能帮上什么" items={profile.helpWith} />
            <TagBlock label="正在找" items={profile.lookingFor} />
            <TagBlock label="研究方向" items={profile.interests} />
            <TagBlock label="技术栈" items={profile.skills} />
          </div>

          {profile.timeline.length > 0 ? (
            <section className="mt-6">
              <h2 className="wb-eyebrow">走过的路</h2>
              <ol className="mt-2 border-t border-rule">
                {profile.timeline.map((entry) => (
                  <li
                    key={`${entry.year}-${entry.title}`}
                    className="flex gap-3 border-b border-rule py-2.5"
                  >
                    <span className="w-11 shrink-0 font-mono text-[10.5px] text-red">
                      {entry.year}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] leading-snug text-ink">
                        {entry.title}
                        {entry.org ? (
                          <span className="text-ink-3"> · {entry.org}</span>
                        ) : null}
                      </p>
                      {entry.note ? (
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-3">
                          {entry.note}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {profile.education.length > 0 ? (
            <section className="mt-6">
              <h2 className="wb-eyebrow">教育经历</h2>
              <ul className="mt-2 border-t border-rule">
                {profile.education.map((edu) => (
                  <li
                    key={`${edu.school}-${edu.to ?? ""}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-rule py-2.5"
                  >
                    <span className="text-[13.5px] text-ink">{edu.school}</span>
                    <span className="text-[11.5px] text-ink-3">
                      {[edu.degree, edu.field].filter(Boolean).join(" · ")}
                      {edu.from || edu.to
                        ? ` · ${edu.from ?? ""}—${edu.to ?? ""}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {experiences.length > 0 ? (
            <section className="mt-6">
              <h2 className="wb-eyebrow">写过的经验</h2>
              <ul className="mt-2 border-t border-rule">
                {experiences.map((item) => (
                  <li key={item.id} className="border-b border-rule">
                    <Link
                      href={`/internal/experiences/${item.id}`}
                      className="flex items-baseline justify-between gap-3 py-2.5 hover:text-red"
                    >
                      <span className="text-[13px] text-ink">{item.title}</span>
                      <span className="shrink-0 font-mono text-[9.5px] text-ink-3">
                        {item.kind} · {item.year}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="lg:col-span-5">
          {hasPlace ? (
            <div>
              <Globe points={points} focus={[profile.lng as number, profile.lat as number]} />
              <p className="mt-2 text-[11px] leading-relaxed text-ink-3">
                {placeLabel(profile)}。按城市中心标出，不是精确住址。
              </p>
            </div>
          ) : null}

          {isSelf ? (
            <p className="mt-5 border-t border-rule pt-3 text-[11.5px] leading-relaxed text-ink-3">
              这是你自己的主页。别人看到的是上面这些内容，页底有向你求助的入口。
            </p>
          ) : canAsk ? (
            <div className="mt-5">
              <details className="wb-disclosure" open={profile.helpWith.length > 0}>
                <summary>向 {profile.name} 请教</summary>
                <div className="wb-disclosure-body">
                  <AskForm
                    toId={profile.id}
                    name={profile.name}
                    helpWith={profile.helpWith}
                  />
                </div>
              </details>
            </div>
          ) : quiet ? (
            <p className="mt-5 border-t border-rule pt-3 text-[11.5px] leading-relaxed text-ink-3">
              这位成员把联系意愿设成了「暂不接受求助」。可以在动态里留言。
            </p>
          ) : null}
        </aside>
      </div>

      <footer className="mt-10 flex flex-wrap items-baseline justify-between gap-3 border-t border-rule pt-3">
        <span className="wb-quiet">仅实验室成员可见</span>
        <Link href="/internal/members" className="wb-quiet hover:text-red">
          返回找人
        </Link>
      </footer>
    </article>
  );
}
