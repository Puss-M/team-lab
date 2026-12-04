import Link from "next/link";
import { archiveDocs } from "@/lib/site";
import Section from "./Section";

function LockGlyph() {
  return (
    <svg
      aria-hidden="true"
      width="9"
      height="11"
      viewBox="0 0 9 11"
      fill="none"
      className="shrink-0"
    >
      <rect x="0.5" y="4.5" width="8" height="6" stroke="currentColor" />
      <path d="M2.5 4.5V3a2 2 0 0 1 4 0v1.5" stroke="currentColor" />
    </svg>
  );
}

export default function Archive() {
  return (
    <Section
      id="library"
      cn="资料"
      en="Library"
      note="成员的内部知识库：入职、规范、排期，以及不断长大的研究笔记。需邀请登录。"
    >
      <div className="border-t border-ink">
        <div className="hidden grid-cols-12 gap-3 border-b border-rule py-2.5 sm:grid">
          <span className="label col-span-6">文档</span>
          <span className="label col-span-3">类别</span>
          <span className="label col-span-2">更新</span>
          <span className="label col-span-1 text-right">权限</span>
        </div>

        {archiveDocs.map((doc) => (
          <div
            key={doc.title}
            className="grid grid-cols-12 items-baseline gap-x-3 gap-y-1.5 border-b border-rule py-4"
          >
            <span className="col-span-12 font-display text-[18px] leading-snug text-ink sm:col-span-6">
              {doc.title}
            </span>
            <span className="col-span-6 text-[12px] text-ink-3 sm:col-span-3">
              {doc.type}
            </span>
            <span className="col-span-3 font-mono text-[10.5px] text-ink-3 sm:col-span-2">
              {doc.date}
            </span>
            <span className="col-span-3 flex items-center justify-end gap-1.5 font-mono text-[10px] text-red sm:col-span-1">
              <LockGlyph />
              成员
            </span>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[430px] text-[13px] leading-[1.8] text-ink-3">
          内部文档只对受邀成员开放；登录后可见全文。
        </p>
        <Link href="/join" className="btn btn-line btn-sm">
          索取邀请
        </Link>
      </div>
    </Section>
  );
}
