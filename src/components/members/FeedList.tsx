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
import Avatar from "./Avatar";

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

/**
 * Reply box that stays folded until someone wants it.
 *
 * v0 rendered one reply input under every post and every reply, so a 20-post
 * thread carried 30 empty inputs down the page. A single "回复" affordance per
 * post is enough, and it makes the reading surface the default.
 */
function ReplyForm({ parentId }: { parentId: string }) {
  const [state, formAction, pending] = useActionState(postAction, initial);
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1.5 font-mono text-[10.5px] text-ink-3 transition-colors hover:text-red"
      >
        回复
      </button>
    );
  }

  return (
    <form action={formAction} className="mt-2">
      <input type="hidden" name="parentId" value={parentId} />
      <div className="flex items-end gap-2">
        <textarea
          name="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={2000}
          rows={2}
          autoFocus
          placeholder="回复…"
          aria-label="回复内容"
          className="wb-textarea flex-1"
        />
        <div className="flex shrink-0 flex-col gap-1">
          <button
            type="submit"
            disabled={pending || body.trim().length === 0}
            className="wb-btn wb-btn-solid wb-btn-sm"
          >
            {pending ? "…" : "发送"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="wb-quiet text-center hover:text-red"
          >
            取消
          </button>
        </div>
      </div>
      {state.error ? (
        <p className="wb-error" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

function PostBody({ item, isReply }: { item: FeedItem; isReply?: boolean }) {
  const topic = topicLabel(item.topic);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span
          className={
            isReply
              ? "text-[12.5px] font-medium text-ink"
              : "text-[13.5px] font-medium text-ink"
          }
        >
          {item.author.name}
        </span>
        {item.author.role === "admin" ? (
          <span className="font-mono text-[9px] text-ink-3">管理员</span>
        ) : null}
        {item.author.city ? (
          <span className="font-mono text-[9px] text-ink-3">{item.author.city}</span>
        ) : null}
        <span className="wb-quiet">{ago(item.createdAt)}</span>
        {topic ? (
          <span className="font-mono text-[9px] text-red">#{topic.cn}</span>
        ) : null}
      </div>

      <p
        className={`mt-1 whitespace-pre-line leading-[1.8] text-ink-2 ${
          isReply ? "text-[12.5px]" : "text-[13.5px]"
        }`}
      >
        {item.body}
      </p>
    </div>
  );
}

function PostActions({ item }: { item: FeedItem }) {
  return (
    <div className="mt-1 flex items-baseline gap-3.5">
      <form action={likeAction}>
        <input type="hidden" name="id" value={item.id} />
        <button
          type="submit"
          className={`font-mono text-[10.5px] transition-colors ${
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
            className="font-mono text-[10.5px] text-ink-3 transition-colors hover:text-red"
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
      <p className="wb-empty">
        还没有这方面的动态。写下第一条——读过的一篇论文、正在调的一个 bug、或者想找人一起做的事。
      </p>
    );
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id} id={item.id} className="border-b border-rule py-3.5">
          <div className="flex items-start gap-2.5">
            <Avatar
              name={item.author.name}
              src={item.author.avatar}
              size={28}
              className="mt-0.5"
            />
            <PostBody item={item} />
          </div>
          <div className="pl-[38px]">
            <PostActions item={item} />

            {item.replies.length > 0 ? (
              <ul className="mt-2 border-l border-rule pl-3">
                {item.replies.map((reply) => (
                  <li key={reply.id} id={reply.id} className="border-b border-rule py-2 last:border-b-0">
                    <div className="flex items-start gap-2">
                      <Avatar
                        name={reply.author.name}
                        src={reply.author.avatar}
                        size={22}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <PostBody item={reply} isReply />
                        <PostActions item={reply} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}

            <ReplyForm parentId={item.id} />
          </div>
        </li>
      ))}
    </ul>
  );
}
