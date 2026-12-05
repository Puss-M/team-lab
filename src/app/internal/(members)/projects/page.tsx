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
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Projects</p>
        <h1 className="wb-title">在做什么</h1>
        <p className="wb-lede">
          实验室进行中的项目。想帮忙就直接加入，发起人会收到通知。
        </p>
      </header>

      <details className="wb-disclosure mt-4">
        <summary>开一个项目</summary>
        <div className="wb-disclosure-body">
          <ProjectForm />
        </div>
      </details>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">进行中</h2>
          <span className="wb-quiet">{active.length}</span>
        </div>
        <ProjectList items={active} viewerId={member.id} empty="暂时没有进行中的项目。开一个新的？" />
      </section>

      {rest.length > 0 ? (
        <section className="wb-section">
          <div className="wb-section-head">
            <h2 className="wb-section-title" style={{ color: "var(--ink-3)" }}>
              暂停与已上线
            </h2>
            <span className="wb-quiet">{rest.length}</span>
          </div>
          <ProjectList items={rest} viewerId={member.id} />
        </section>
      ) : null}
    </div>
  );
}
