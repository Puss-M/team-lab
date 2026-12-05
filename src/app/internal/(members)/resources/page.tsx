import type { Metadata } from "next";
import { currentMember } from "@/lib/members/session";
import { listResources, resourceKindLabel, resourceKinds } from "@/lib/members/store";
import ResourceForm from "@/components/members/ResourceForm";
import { archiveResourceAction } from "@/lib/members/actions";

export const metadata: Metadata = { title: "资源" };

export default async function ResourcesPage() {
  const member = await currentMember();
  if (!member) return null;

  const items = await listResources();

  const grouped = new Map<string, typeof items>();
  for (const item of items) {
    const bucket = grouped.get(item.kind);
    if (bucket) bucket.push(item);
    else grouped.set(item.kind, [item]);
  }

  // Known kinds first in their declared order, then anything unexpected that
  // slipped in from an older record, so no resource can silently disappear.
  const ordered = resourceKinds
    .map((kind) => [kind.slug, grouped.get(kind.slug) ?? []] as const)
    .filter(([, list]) => list.length > 0);
  const orphans = [...grouped.entries()].filter(
    ([kind]) => !resourceKinds.some((item) => item.slug === kind)
  );

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Resources</p>
        <h1 className="wb-title">资源</h1>
        <p className="wb-lede">
          服务器、仓库、网盘、数据集。新人不用挨个问人要地址。
        </p>
      </header>

      <details className="wb-disclosure mt-4">
        <summary>加一条</summary>
        <div className="wb-disclosure-body">
          <ResourceForm />
        </div>
      </details>

      <section className="wb-section">
        {ordered.length === 0 && orphans.length === 0 ? (
          <p className="wb-empty">
            还没有收录资源。把常用的服务器和仓库加进来，省得每次翻聊天记录。
          </p>
        ) : (
          [...ordered, ...orphans].map(([kind, list]) => (
            <div key={kind} className="mb-6 last:mb-0">
              <div className="wb-section-head">
                <h2 className="wb-section-title">{resourceKindLabel(kind)}</h2>
                <span className="wb-quiet">{list.length}</span>
              </div>
              <ul>
                {list.map((item) => (
                  <li key={item.id} id={item.id} className="border-b border-rule py-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[13.5px] text-ink hover:text-red"
                      >
                        {item.title}
                      </a>
                      <span className="font-mono text-[9.5px] text-ink-3">
                        {item.url.replace(/^https?:\/\//, "").slice(0, 40)}
                      </span>
                    </div>
                    {item.note ? (
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-3">
                        {item.note}
                      </p>
                    ) : null}
                    {member.role === "admin" ? (
                      <form action={archiveResourceAction} className="mt-1">
                        <input type="hidden" name="id" value={item.id} />
                        <button
                          type="submit"
                          className="font-mono text-[9.5px] text-ink-3 transition-colors hover:text-red"
                        >
                          移除
                        </button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
