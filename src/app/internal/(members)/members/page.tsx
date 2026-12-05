import type { Metadata } from "next";
import Link from "next/link";
import { listMembers, publicProfile } from "@/lib/members/store";
import DirectoryList from "@/components/members/DirectoryList";

export const metadata: Metadata = { title: "找人" };

export default async function MembersDirectoryPage() {
  const members = await listMembers();
  const rows = members
    .filter((member) => member.profile.visible)
    .map((member) => publicProfile(member));

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · People</p>
        <h1 className="wb-title">找人</h1>
        <p className="wb-lede">
          想知道谁走过你正要走的那条路、谁愿意帮你看材料，从这里筛。
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="wb-empty">
          还没有人公开档案。
          <Link href="/internal/setup" className="link-red mx-1">
            先填你自己的
          </Link>
          。
        </p>
      ) : (
        <DirectoryList rows={rows} />
      )}
    </div>
  );
}
