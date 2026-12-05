import { joinProjectAction, projectStatusAction } from "@/lib/members/actions";
import type { ProjectView } from "@/lib/members/store";

const statuses = [
  { slug: "idea", cn: "想法" },
  { slug: "building", cn: "在做" },
  { slug: "paused", cn: "暂停" },
  { slug: "shipped", cn: "已上线" },
] as const;

function statusLabel(slug: string) {
  return statuses.find((s) => s.slug === slug)?.cn ?? slug;
}

export default function ProjectList({
  items,
  viewerId,
  empty,
}: {
  items: ProjectView[];
  viewerId: string;
  empty?: string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-6 text-[13.5px] leading-relaxed text-ink-3">
        {empty ?? "没有项目。"}
      </p>
    );
  }

  return (
    <ul>
      {items.map((project) => {
        const isOwner = project.ownerId === viewerId;
        const joined = project.helpers.includes(viewerId);
        return (
          <li key={project.id} className="border-b border-rule py-5">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h3 className="font-display text-[20px] leading-snug text-ink">
                {project.title}
              </h3>
              <span
                className={`font-mono text-[10px] ${
                  project.status === "building" ? "text-red" : "text-ink-3"
                }`}
              >
                {statusLabel(project.status)}
              </span>
              <span className="wb-eyebrow">发起 {project.owner}</span>
            </div>

            {project.summary ? (
              <p className="mt-2 text-[14px] leading-[1.9] text-ink-2">
                {project.summary}
              </p>
            ) : null}

            {project.helperNames.length > 0 ? (
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-3">
                一起做：{project.helperNames.join("、")}
              </p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-baseline gap-4">
              {isOwner ? (
                <form action={projectStatusAction} className="flex items-baseline gap-2">
                  <input type="hidden" name="id" value={project.id} />
                  <label htmlFor={`status-${project.id}`} className="sr-only">
                    状态
                  </label>
                  <select
                    id={`status-${project.id}`}
                    name="status"
                    defaultValue={project.status}
                    className="border-0 border-b border-rule bg-transparent py-0.5 font-mono text-[11px] text-ink-3"
                  >
                    {statuses.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.cn}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="font-mono text-[10.5px] text-ink-3 transition-colors hover:text-red"
                  >
                    更新
                  </button>
                </form>
              ) : (
                <form action={joinProjectAction}>
                  <input type="hidden" name="id" value={project.id} />
                  <input type="hidden" name="intent" value={joined ? "leave" : "join"} />
                  <button
                    type="submit"
                    className={`text-[12.5px] transition-colors ${
                      joined ? "text-red hover:text-red-deep" : "text-ink-3 hover:text-red"
                    }`}
                  >
                    {joined ? "已加入 · 退出" : "加入"}
                  </button>
                </form>
              )}
              <span className="wb-eyebrow">
                {project.helpers.length} 人一起做
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
