import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/members/Avatar";
import AskThread from "@/components/members/AskThread";
import { currentMember } from "@/lib/members/session";
import { listAsks } from "@/lib/members/store";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "我的求助" };

const statusLabel: Record<string, string> = {
  open: "待回应",
  accepted: "已接受",
  declined: "未安排",
  closed: "已关闭",
};

export default async function AsksPage() {
  const member = await currentMember();
  if (!member) return null;

  const { incoming, outgoing } = await listAsks(member.id);
  const pending = incoming.filter(
    (ask) => ask.status === "open" || ask.status === "accepted"
  );

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Asks</p>
        <h1 className="wb-title">我的求助</h1>
        <p className="wb-lede">
          别人向你请教，和你向别人请教的，都在这里。回复即视为接受。
        </p>
        <p className="wb-quiet mt-2">
          {incoming.length} 条收到 · {outgoing.length} 条发出
          {pending.length > 0 ? ` · ${pending.length} 条待回应` : ""}
        </p>
      </header>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">别人向你请教</h2>
          <span className="wb-quiet">{incoming.length}</span>
        </div>
        {incoming.length === 0 ? (
          <p className="wb-empty">
            还没有人向你求助。把档案里的「能帮上什么」写得具体一点，更容易被找到。
          </p>
        ) : (
          <ul className="mt-1">
            {incoming.map((ask) => (
              <li key={ask.id} className="border-b border-rule py-3">
                <div className="flex items-start gap-2.5">
                  <Avatar name={ask.from.name} src={ask.from.avatar} size={28} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] text-ink-3">
                      <Link
                        href={`/internal/members/${ask.from.id}`}
                        className="text-ink hover:text-red"
                      >
                        {ask.from.name}
                      </Link>
                      {ask.from.cohort ? ` · ${ask.from.cohort} 届` : ""} ·{" "}
                      {stamp(ask.createdAt)}
                      <span
                        className={`ml-2 font-mono text-[9.5px] ${
                          ask.status === "open" ? "text-red" : "text-ink-3"
                        }`}
                      >
                        {statusLabel[ask.status]}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13.5px] font-medium text-ink">
                      {ask.topic}
                    </p>
                    {ask.helpWith ? (
                      <p className="wb-quiet mt-0.5">对应：{ask.helpWith}</p>
                    ) : null}
                  </div>
                </div>

                <p className="mt-2 whitespace-pre-line border-l border-rule pl-3 text-[12.5px] leading-[1.75] text-ink-2">
                  {ask.message}
                </p>

                <AskThread ask={ask} viewerId={member.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">我发出的</h2>
          <span className="wb-quiet">{outgoing.length}</span>
        </div>
        {outgoing.length === 0 ? (
          <p className="wb-empty">
            还没有发出过求助。在
            <Link href="/internal/members" className="link-red mx-1">
              找人
            </Link>
            里打开一位前辈的档案，就可以直接请教。
          </p>
        ) : (
          <ul className="mt-1">
            {outgoing.map((ask) => (
              <li key={ask.id} className="border-b border-rule py-3">
                <div className="flex items-start gap-2.5">
                  <Avatar name={ask.to.name} src={ask.to.avatar} size={28} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] text-ink-3">
                      向{" "}
                      <Link
                        href={`/internal/members/${ask.to.id}`}
                        className="text-ink hover:text-red"
                      >
                        {ask.to.name}
                      </Link>{" "}
                      · {stamp(ask.createdAt)}
                      <span
                        className={`ml-2 font-mono text-[9.5px] ${
                          ask.status === "open" ? "text-ink-3" : "text-red"
                        }`}
                      >
                        {statusLabel[ask.status]}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13.5px] font-medium text-ink">
                      {ask.topic}
                    </p>
                  </div>
                </div>
                {ask.replies.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {ask.replies.map((reply) => (
                      <li
                        key={reply.id}
                        className="border-l border-rule pl-3 text-[12.5px] leading-[1.75] text-ink-2"
                      >
                        <span className="wb-quiet mr-1.5">
                          {reply.authorId === ask.to.id ? ask.to.name : "我"}
                        </span>
                        {reply.body}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {ask.status === "accepted" || ask.status === "open" ? (
                  <AskThread ask={ask} viewerId={member.id} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
