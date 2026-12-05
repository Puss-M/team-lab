import type { Metadata } from "next";
import { currentMember } from "@/lib/members/session";
import { listEvents } from "@/lib/members/store";
import EventForm from "@/components/members/EventForm";
import EventList from "@/components/members/EventList";

export const metadata: Metadata = { title: "活动" };

export default async function EventsPage() {
  const member = await currentMember();
  if (!member) return null;

  const events = await listEvents(member.id);
  const upcoming = events.filter((event) => !event.past);
  const past = events.filter((event) => event.past);

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Events</p>
        <h1 className="wb-title">活动</h1>
        <p className="wb-lede">
          组会、分享会、工作坊。点「参加」报名，人数会同步给发起人。
        </p>
      </header>

      <details className="wb-disclosure mt-4">
        <summary>发起一个活动</summary>
        <div className="wb-disclosure-body">
          <EventForm />
        </div>
      </details>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">即将开始</h2>
          <span className="wb-quiet">{upcoming.length}</span>
        </div>
        <EventList
          items={upcoming}
          viewerId={member.id}
          empty="近期没有活动安排。"
          canManage={member.role === "admin"}
        />
      </section>

      {past.length > 0 ? (
        <section className="wb-section">
          <div className="wb-section-head">
            <h2 className="wb-section-title" style={{ color: "var(--ink-3)" }}>
              已经结束
            </h2>
            <span className="wb-quiet">{past.length}</span>
          </div>
          <EventList
            items={past}
            viewerId={member.id}
            past
            canManage={member.role === "admin"}
          />
        </section>
      ) : null}
    </div>
  );
}
