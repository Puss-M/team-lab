import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HandoverTools from "@/components/members/HandoverTools";
import { currentMember } from "@/lib/members/session";
import { exportDatabase, listAudit } from "@/lib/members/store";
import { listSnapshots } from "@/lib/members/db";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "数据与交接" };

/**
 * The handover page.
 *
 * Exists because "the site has to survive its maintainers" is a product feature,
 * not a deployment note. Everything a successor needs to know or do lives here:
 * what the data is, how to take it out, how to put it back, and what changed.
 */
export default async function HandoverPage() {
  const member = await currentMember();
  if (!member) return null;
  if (member.role !== "admin") notFound();

  const [db, snapshots, audit] = await Promise.all([
    exportDatabase(),
    listSnapshots("members.json"),
    listAudit(40),
  ]);

  const counts = [
    ["成员", db.members.length],
    ["动态", db.posts.filter((post) => !post.deletedAt).length],
    ["公告", db.announcements.filter((item) => !item.archivedAt).length],
    ["活动", db.events.filter((item) => !item.cancelledAt).length],
    ["资源", db.resources.filter((item) => !item.archivedAt).length],
    ["项目", db.projects.filter((item) => !item.archivedAt).length],
    ["经验帖", db.experiences.filter((item) => !item.archivedAt).length],
    ["邀请码", db.invites.length],
  ] as const;

  const lastWrite = snapshots[0]?.at;

  return (
    <div className="max-w-[760px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Handover</p>
        <h1 className="wb-title">数据与交接</h1>
        <p className="wb-lede">
          这个站的全部数据是一个 JSON 文件。这里是把它拿出来、放回去、以及看谁改过什么的地方。
        </p>
      </header>

      <div className="wb-stats">
        {counts.map(([label, value]) => (
          <div key={label} className="wb-stat">
            <p className="wb-stat-value">{value}</p>
            <p className="wb-stat-label">{label}</p>
          </div>
        ))}
      </div>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">导出与备份</h2>
          <span className="wb-quiet">
            最近写入 {lastWrite ? stamp(lastWrite) : "—"}
          </span>
        </div>
        <HandoverTools snapshots={snapshots} />
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">如果没人接手</h2>
        </div>
        <div className="mt-2 space-y-2 text-[12.5px] leading-relaxed text-ink-2">
          <p>
            这个站按「总有一天没人会维护」来设计。下面三件事保证它不会静默消失：
          </p>
          <ol className="space-y-1.5 pl-4">
            <li>
              <strong className="text-ink">数据是纯文本。</strong>{" "}
              <code className="border border-rule bg-paper-2 px-1 font-mono text-[11px]">
                var/members.json
              </code>{" "}
              用任何编辑器都能打开，不依赖数据库。
            </li>
            <li>
              <strong className="text-ink">备份是自动的。</strong>{" "}
              每次写入前都会在{" "}
              <code className="border border-rule bg-paper-2 px-1 font-mono text-[11px]">
                var/backups/
              </code>{" "}
              留一份，滚动保留 20 份。但服务器本身挂了就都没有了——所以请定期手动下载一次 JSON 放到别的地方。
            </li>
            <li>
              <strong className="text-ink">导出是可读的。</strong>{" "}
              TXT 版本按人、按动态逐条列出，即使将来代码跑不起来，内容也还能读。
            </li>
          </ol>
          <p>
            具体操作步骤写在仓库的{" "}
            <code className="border border-rule bg-paper-2 px-1 font-mono text-[11px]">
              docs/HANDOVER.md
            </code>
            ，包括服务器、域名、证书和系统服务的交接清单。
          </p>
        </div>
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">操作记录</h2>
          <span className="wb-quiet">最近 {audit.length} 条</span>
        </div>
        {audit.length === 0 ? (
          <p className="wb-hint">还没有记录。</p>
        ) : (
          <ul className="mt-1">
            {audit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-baseline gap-x-3 border-b border-rule py-1.5"
              >
                <span className="w-[92px] shrink-0 font-mono text-[9.5px] text-ink-3">
                  {stamp(entry.at)}
                </span>
                <span className="font-mono text-[10.5px] text-red">
                  {entry.action}
                </span>
                {entry.detail ? (
                  <span className="min-w-0 flex-1 truncate text-[11px] text-ink-3">
                    {entry.detail}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
