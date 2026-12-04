import type { Metadata } from "next";
import { currentMember } from "@/lib/members/session";
import { listResources } from "@/lib/members/store";
import ResourceForm from "@/components/members/ResourceForm";
import { archiveResourceAction } from "@/lib/members/actions";

export const metadata: Metadata = { title: "资源" };

const kinds = [
  { slug: "server", cn: "服务器" },
  { slug: "repo", cn: "代码仓库" },
  { slug: "drive", cn: "网盘" },
  { slug: "data", cn: "数据集" },
  { slug: "doc", cn: "文档" },
  { slug: "other", cn: "其他" },
] as const;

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

  const ordered = kinds
    .map((kind) => [kind, grouped.get(kind.slug) ?? []] as const)
    .filter(([, list]) => list.length > 0);

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Resources</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          资源
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          服务器、仓库、网盘、数据集。新人不用挨个问人要地址。
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8">
        <section className="lg:col-span-7">
          {ordered.length === 0 ? (
            <p className="border-t border-rule py-8 text-[14px] leading-[1.9] text-ink-2">
              还没有收录资源。把常用的服务器和仓库加进来，省得每次翻聊天记录。
            </p>
          ) : (
            ordered.map(([kind, list]) => (
              <div key={kind.slug} className="mb-8 last:mb-0">
                <h2 className="flex items-baseline justify-between border-b border-rule pb-2.5">
                  <span className="font-mono text-[10.5px] tracking-[0.02em] text-red">
                    {kind.cn}
                  </span>
                  <span className="label">{list.length}</span>
                </h2>
                <ul>
                  {list.map((item) => (
                    <li key={item.id} className="border-b border-rule py-3.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link-quiet text-[15px]"
                        >
                          {item.title}
                        </a>
                        <span className="font-mono text-[10px] text-ink-3">
                          {item.url.replace(/^https?:\/\//, "").slice(0, 42)}
                        </span>
                      </div>
                      {item.note ? (
                        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">
                          {item.note}
                        </p>
                      ) : null}
                      {member.role === "admin" ? (
                        <form action={archiveResourceAction} className="mt-1.5">
                          <input type="hidden" name="id" value={item.id} />
                          <button
                            type="submit"
                            className="font-mono text-[10px] text-ink-3 transition-colors hover:text-red"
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

        <section className="lg:col-span-4 lg:col-start-9">
          <ResourceForm />
        </section>
      </div>
    </div>
  );
}
