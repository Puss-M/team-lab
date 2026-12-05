"use client";

import { useActionState } from "react";
import { eventAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

export default function EventForm() {
  const [state, formAction, pending] = useActionState(eventAction, initial);

  return (
    <form action={formAction} className="border-t border-ink pt-5">
      <p className="wb-eyebrow">发起活动</p>

      <div className="wb-field mt-4">
        <label htmlFor="event-title">名称</label>
        <input
          id="event-title"
          name="title"
          required
          maxLength={120}
          placeholder="周三组会 · 订单簿专题"
        />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="startsAt">开始时间</label>
        <input id="startsAt" name="startsAt" type="datetime-local" required />
        <span className="wb-hint">
          按北京时间填写，即使你在国外也一样——实验室的时间统一用 Asia/Shanghai。
        </span>
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="place">地点</label>
        <input id="place" name="place" placeholder="实验室 / 线上" />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="link">线上链接</label>
        <input id="link" name="link" placeholder="腾讯会议 / Zoom（可选）" />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="capacity">人数上限</label>
        <input
          id="capacity"
          name="capacity"
          type="number"
          min={1}
          max={500}
          placeholder="留空不限"
        />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="event-body">说明</label>
        <textarea
          id="event-body"
          name="body"
          rows={3}
          maxLength={2000}
          placeholder="议程、需要提前准备的东西。"
          className="resize-none"
        />
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm">
          {pending ? "创建中…" : "创建活动"}
        </button>
        {state.error ? (
          <span role="alert" className="text-[12px] text-red">
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span role="status" className="text-[12px] text-green">
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
