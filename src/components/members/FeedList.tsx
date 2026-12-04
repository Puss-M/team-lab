"use client";

import { useActionState, useState } from "react";
import {
  deletePostAction,
  likeAction,
  postAction,
  type FormState,
} from "@/lib/members/actions";
import type { FeedItem } from "@/lib/members/store";
import { topics } from "@/lib/members/topics";

const initial: FormState = {};

function ago(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} 天前`;
  const date = new Date(iso);
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
}

function topicLabel(slug?: string) {
  return topics.find((topic) => topic.slug === slug);
}

function ReplyForm({ parentId }: { parentId: string }) {
  const [state, formAction, pending] = useActionState(postAction, initial);
  const [body, setBody] = useState("");

  return (
    <form action={formAction} className="mt-3">
      <input type="hidden" name="parentId" value={parentId} />
      <div className="flex items-baseline gap-3">
        <input
          name="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={2000}
          placeholder="回复…"
          className="min-w-0 flex-1 border-0 border-b border-rule bg-transparent py-1.5 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none"
          aria-label="回复内容"
        />
        <button
          type="submit"
          disabled={pending || body.trim().length === 0}
          className="font-mono text-[11px] text-ink-3 transition-colors hover:text-red disabled:opacity-40"
        >
          {pending ? "…" : "回复"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className="mt-1.5 text-[11.5px] text-red">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

function PostBody({ item, isReply }: { item: FeedItem; isReply?: boolean }) {
  const topic = topicLabel(item.topic);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={isReply ? "text-[13.5px] font-medium text-ink" : "text-[14.5px] font-medium text-ink"}>
          {item.author.name}
        </span>
        {item.author.role === "admin" ? (
          <span className="font-mono text-[9px] text-ink-3">管理员</span>
        ) : null}
        {item.author.city ? (
          <span className="font-mono text-[9.5px] text-ink-3">
            {item.author.city}
          </span>
        ) : null}
        <time className="label" dateTime={item.createdAt}>
          {ago(item.createdAt)}
        </time>
        {topic ? (
          <span className="font-mono text-[9.5px] text-red">#{topic.cn}</span>
        ) : null}
      </div>

      <p
        className={`mt-1.5 whitespace-pre-line leading-[1.9] text-ink-2 ${
          isReply ? "text-[13.5px]" : "text-[15px]"
        }`}
      >
        {item.body}
      </p>
    </div>
  );
}

function PostActions({ item }: { item: FeedItem }) {
  return (
    <div className="mt-2.5 flex items-baseline gap-4">
      <form action={likeAction}>
        <input type="hidden" name="id" value={item.id} />
        <button
          type="submit"
          className={`font-mono text-[11px] transition-colors ${
            item.likedByMe ? "text-red" : "text-ink-3 hover:text-red"
          }`}
          aria-pressed={item.likedByMe}
        >
          ♡ {item.likes > 0 ? item.likes : ""}
        </button>
      </form>
      {item.mine ? (
        <form action={deletePostAction}>
          <input type="hidden" name="id" value={item.id} />
          <button
            type="submit"
            className="font-mono text-[11px] text-ink-3 transition-colors hover:text-red"
          >
            删除
          </button>
        </form>
      ) : null}
    </div>
  );
}

export default function FeedList({ items }: { items: FeedItem[] }) {
  if (items.length === 0) {
    return (
      <p className="border-t border-rule py-8 text-[14px] leading-[1.9] text-ink-2">
        还没有人发过动态。写下第一条——读过的一篇论文、正在调的一个 bug、或者想找人一起做的事。
      </p>
    );
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id} className="border-b border-rule py-6">
          <PostBody item={item} />
          <PostActions item={item} />

          {item.replies.length > 0 ? (
            <ul className="mt-3 border-l border-rule pl-4">
              {item.replies.map((reply) => (
                <li key={reply.id} className="border-b border-rule py-3 last:border-b-0">
                  <PostBody item={reply} isReply />
                  <PostActions item={reply} />
                </li>
              ))}
            </ul>
          ) : null}

          <ReplyForm parentId={item.id} />
        </li>
      ))}
    </ul>
  );
}
