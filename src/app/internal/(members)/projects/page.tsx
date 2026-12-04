import type { Metadata } from "next";
import { currentMember } from "@/lib/members/session";
import { listProjects } from "@/lib/members/store";
import ProjectForm from "@/components/members/ProjectForm";
import ProjectList from "@/components/members/ProjectList";

export const metadata: Metadata = { title: "项目" };

export default async function ProjectsPage() {
  const member = await currentMember();
  if (!member) return null;

  const projects = await listProjects(member.id);
  const active = projects.filter((p) => p.status === "building" || p.status === "idea");
  const rest = projects.filter((p) => p.status === "paused" || p.status === "shipped");

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Projects</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          在做什么
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          实验室进行中的项目。想帮忙就直接加入，发起人会收到通知。
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8">
        <section className="lg:col-span-8">
          <h2 className="border-b border-rule pb-2.5 font-mono text-[10.5px] tracking-[0.02em] text-red">
            进行中 · {active.length}
          </h2>
          <ProjectList items={active} viewerId={member.id} empty="暂时没有进行中的项目。开一个新的？" />

          {rest.length > 0 ? (
            <>
              <h2 className="mt-10 border-b border-rule pb-2.5 font-mono text-[10.5px] tracking-[0.02em] text-ink-3">
                暂停与已上线 · {rest.length}
              </h2>
              <ProjectList items={rest} viewerId={member.id} />
            </>
          ) : null}
        </section>

        <section className="lg:col-span-4">
          <ProjectForm />
        </section>
      </div>
    </div>
  );
}
