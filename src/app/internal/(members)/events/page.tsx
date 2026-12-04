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
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Events</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          活动
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          组会、分享会、工作坊。点「参加」报名，人数会同步给发起人。
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8">
        <section className="lg:col-span-7">
          <h2 className="border-b border-rule pb-2.5 font-mono text-[10.5px] tracking-[0.02em] text-red">
            即将开始 · {upcoming.length}
          </h2>
          <EventList items={upcoming} viewerId={member.id} empty="近期没有活动安排。" />

          {past.length > 0 ? (
            <>
              <h2 className="mt-10 border-b border-rule pb-2.5 font-mono text-[10.5px] tracking-[0.02em] text-ink-3">
                已经结束 · {past.length}
              </h2>
              <EventList items={past} viewerId={member.id} past />
            </>
          ) : null}
        </section>

        <section className="lg:col-span-4 lg:col-start-9">
          <EventForm />
        </section>
      </div>
    </div>
  );
}
