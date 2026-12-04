import Link from "next/link";
import { projects } from "@/lib/site";
import Section from "./Section";

export default function Research() {
  return (
    <Section
      id="research"
      cn="研究"
      en="Research"
      note="我们正在做的系统与实验，每一个都从真实数据开始。"
    >
      <ul className="border-t border-rule">
        {projects.map((project) => (
          <li key={project.title} className="border-b border-rule">
            <div className="group grid gap-4 py-7 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="font-display text-[26px] leading-none text-ink transition-colors group-hover:text-red">
                    {project.title}
                  </h3>
                  <span className="text-[13px] text-ink-3">{project.cn}</span>
                </div>
                <p className="mt-3 max-w-[540px] text-[14.5px] leading-[1.85] text-ink-2">
                  {project.description}
                </p>
                <p className="mt-3 font-mono text-[10.5px] tracking-[0.01em] text-ink-3">
                  {project.stack.join("  ·  ")}
                </p>
              </div>

              <div className="flex items-baseline justify-between gap-3 sm:col-span-4 sm:flex-col sm:items-end sm:justify-start sm:gap-2 sm:pt-1">
                <span className="font-mono text-[11px] tracking-[0.01em] text-ink-3">
                  {project.kind.cn}{" "}
                  <span className="ml-1 text-[10px]">{project.kind.en}</span>
                </span>
                {project.note ? (
                  <Link
                    href={project.note.href}
                    aria-label={`${project.title} ${project.note.label}`}
                    className="link-red text-[12.5px]"
                  >
                    {project.note.label}
                  </Link>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
