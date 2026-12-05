import { redirect } from "next/navigation";
import Shell from "@/components/members/Shell";
import { currentMember } from "@/lib/members/session";
import { avatarUrl, setupProgress, unreadCount } from "@/lib/members/store";

/**
 * Chrome for everything under /internal.
 *
 * The public site keeps the editorial layout; this is the tool. The bottom-tab
 * shell is a client component only because it owns the mobile sheet state.
 */
export default async function MembersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await currentMember();
  if (!member) redirect("/internal/signin");

  const unread = await unreadCount(member.id);
  const progress = setupProgress(member.profile);

  return (
    <Shell
      member={{
        id: member.id,
        name: member.profile.name || member.name,
        role: member.role,
        // Must carry ?v=: the avatar route caches immutably, so a bare path
        // would pin the old photo in the top bar for a year.
        avatar: avatarUrl(member),
        setupDone: progress.done,
        setupTotal: progress.total,
      }}
      unread={unread}
    >
      {children}
    </Shell>
  );
}
