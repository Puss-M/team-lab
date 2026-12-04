import { attendAction, cancelEventAction } from "@/lib/members/actions";
import type { EventView } from "@/lib/members/store";

/**
 * Renders in the viewer's timezone. Uses Intl so the server and client agree
 * and the padding can never collapse (no manual hour/minute concatenation).
 */
function when(iso: string) {
  const date = new Date(iso);
  const weekday = ["日", "一", "二", "三", "四", "五", "六"][date.getDay()];
  const time = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(date);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 周${weekday} ${time}`;
}

export default function EventList({
  items,
  viewerId,
  past = false,
  empty,
}: {
  items: EventView[];
  viewerId: string;
  past?: boolean;
  empty?: string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-6 text-[13.5px] leading-relaxed text-ink-3">
        {empty ?? "没有活动。"}
      </p>
    );
  }

  return (
    <ul>
      {items.map((event) => {
        const host = event.createdBy === viewerId;
        const full =
          !!event.capacity && event.attendees.length >= event.capacity;
        return (
          <li
            key={event.id}
            className={`border-b border-rule py-5 ${past ? "opacity-70" : ""}`}
          >
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h3 className="font-display text-[20px] leading-snug text-ink">
                {event.title}
              </h3>
              <time className="label" dateTime={event.startsAt}>
                {when(event.startsAt)}
              </time>
            </div>

            {event.body ? (
              <p className="mt-2 whitespace-pre-line text-[14px] leading-[1.9] text-ink-2">
                {event.body}
              </p>
            ) : null}

            <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              {event.place ? (
                <span className="label">{event.place}</span>
              ) : null}
              {event.link ? (
                <a
                  href={event.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-red text-[12px]"
                >
                  线上链接
                </a>
              ) : null}
              <span className="label">
                {event.attendees.length}
                {event.capacity ? `/${event.capacity}` : ""} 人参加
              </span>
              <span className="label">发起 {event.host}</span>
            </p>

            {event.attendeeNames.length > 0 ? (
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-3">
                {event.attendeeNames.join("、")}
              </p>
            ) : null}

            {!past ? (
              <div className="mt-3 flex flex-wrap items-baseline gap-4">
                <form action={attendAction}>
                  <input type="hidden" name="id" value={event.id} />
                  <button
                    type="submit"
                    disabled={!event.attending && full}
                    className={`text-[12.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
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
                      className="font-mono text-[11px] text-ink-3 transition-colors hover:text-red"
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
