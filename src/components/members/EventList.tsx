import { attendAction, cancelEventAction } from "@/lib/members/actions";
import type { EventView } from "@/lib/members/store";
import { formatEventTime } from "@/lib/members/datetime";

export default function EventList({
  items,
  viewerId,
  past = false,
  empty,
  canManage = false,
}: {
  items: EventView[];
  viewerId: string;
  past?: boolean;
  empty?: string;
  /** Admins can cancel anyone's event, not just their own. */
  canManage?: boolean;
}) {
  if (items.length === 0) {
    return (
      <p className="wb-empty">{empty ?? "没有活动。"}</p>
    );
  }

  return (
    <ul>
      {items.map((event) => {
        const host = event.createdBy === viewerId || canManage;
        const full = !!event.capacity && event.attendees.length >= event.capacity;
        return (
          <li
            key={event.id}
            id={event.id}
            className={`border-b border-rule py-3.5 ${past ? "opacity-65" : ""}`}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="text-[14.5px] font-medium leading-snug text-ink">
                {event.title}
              </h3>
              <time className="font-mono text-[11px] text-ink-2" dateTime={event.startsAt}>
                {formatEventTime(event.startsAt)}
              </time>
            </div>

            {event.body ? (
              <p className="mt-1.5 whitespace-pre-line text-[13px] leading-[1.8] text-ink-2">
                {event.body}
              </p>
            ) : null}

            <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {event.place ? <span className="wb-quiet">{event.place}</span> : null}
              {event.link ? (
                <a
                  href={event.link}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="link-red text-[11.5px]"
                >
                  线上链接
                </a>
              ) : null}
              <span className="wb-quiet">
                {event.attendees.length}
                {event.capacity ? `/${event.capacity}` : ""} 人参加
              </span>
              <span className="wb-quiet">发起 {event.host}</span>
            </p>

            {event.attendeeNames.length > 0 ? (
              <p className="mt-1 text-[11px] leading-relaxed text-ink-3">
                {event.attendeeNames.join("、")}
              </p>
            ) : null}

            {!past ? (
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <form action={attendAction}>
                  <input type="hidden" name="id" value={event.id} />
                  <button
                    type="submit"
                    disabled={!event.attending && full}
                    className={`text-[11.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      event.attending
                        ? "text-red hover:text-red-deep"
                        : "text-ink-3 hover:text-red"
                    }`}
                  >
                    {event.attending ? "已报名 · 取消" : full ? "名额已满" : "参加"}
                  </button>
                </form>
                {host ? (
                  <form action={cancelEventAction}>
                    <input type="hidden" name="id" value={event.id} />
                    <button
                      type="submit"
                      className="font-mono text-[10px] text-ink-3 transition-colors hover:text-red"
                    >
                      取消活动
                    </button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
