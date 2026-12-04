"use client";

import { useState, type FormEvent } from "react";
import { site } from "@/lib/site";

const directions = [
  "想要邀请码",
  "想做项目合作",
  "想分享一次技术分享",
  "先认识一下",
];

export default function JoinForm() {
  const [opened, setOpened] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const contact = String(form.get("contact") ?? "").trim();
    const github = String(form.get("github") ?? "").trim();
    const direction = String(form.get("direction") ?? "").trim();
    const message = String(form.get("message") ?? "").trim();

    const subject = `实验室来信 · ${name}`;
    const body = [
      `姓名：${name}`,
      `联系方式：${contact}`,
      github ? `GitHub：${github}` : null,
      `方向：${direction}`,
      "",
      message,
      "",
      "（由 team.gofintech.cn 加入页生成）",
    ]
      .filter((line) => line !== null)
      .join("\n");

    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-7 space-y-6">
      <div className="field">
        <label htmlFor="name">
          姓名 <span className="text-red">*</span>
        </label>
        <input
          id="name"
          name="name"
          required
          autoComplete="name"
          placeholder="怎么称呼你"
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="contact">
            邮箱或微信 <span className="text-red">*</span>
          </label>
          <input
            id="contact"
            name="contact"
            required
            autoComplete="email"
            placeholder="用来回复你"
          />
        </div>
        <div className="field">
          <label htmlFor="github">GitHub</label>
          <input
            id="github"
            name="github"
            autoComplete="off"
            spellCheck={false}
            placeholder="可选"
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="direction">你来找我们是为了</label>
        <select id="direction" name="direction" defaultValue="想要邀请码">
          {directions.map((direction) => (
            <option key={direction} value={direction}>
              {direction}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="message">
          你最近在做的东西，或想说的事 <span className="text-red">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          placeholder="几行字就够。做过的小项目、读过的书、想复现的论文，都算。"
        />
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button type="submit" className="btn btn-solid">
          发送
        </button>
        <p className="text-[12px] leading-relaxed text-ink-3">
          提交会打开你的邮件客户端，收件人是 {site.email}。
        </p>
      </div>

      {opened ? (
        <p
          role="status"
          className="border-l-2 border-red pl-3 text-[12.5px] leading-relaxed text-ink-2"
        >
          已尝试打开邮件客户端。如果邮件没有自动生成，请直接写信到{" "}
          <a href={`mailto:${site.email}`} className="link-red">
            {site.email}
          </a>
          。
        </p>
      ) : null}
    </form>
  );
}
