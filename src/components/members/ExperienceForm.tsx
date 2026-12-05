"use client";

import { useActionState, useState } from "react";
import { experienceAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

const kinds = ["申请", "求职", "课程", "论文", "项目", "其他"] as const;

/** Starting points per kind, so nobody faces an empty box. */
const templates: Record<string, string> = {
  申请: `## 背景
本科专业 / 届别 / GPA / 语言成绩：

## 结果
录了哪些、拒了哪些、最后去哪：

## 时间线
几月定校、几月交材料、几月面试：

## 我做的事
（具体到项目和数字）

## 如果重来一次
最后悔没早点做的三件事：

## 给学弟学妹的清单
- `,
  求职: `## 背景
方向 / 之前几段实习：

## 结果
投了多少家、面到第几轮、最后去哪：

## 面试都问了什么
（把记得的题写下来，后面的人最需要这个）

## 简历上最有用的一条
为什么有用：

## 如果重来一次
`,
  课程: `## 这门课值不值得选
给分 / 工作量 / 老师要求：

## 怎么拿高分
作业、考试、项目的权重和踩坑：

## 先修
需要什么基础：

## 资料
`,
  论文: `## 这篇论文解决什么
一句话：

## 方法
关键假设和做法：

## 实验
数据、基线、结果：

## 我的评价
哪里可靠、哪里可以再挖：

## 相关代码 / 复现
`,
  项目: `## 做了什么
背景和目标：

## 怎么做的
技术选型与关键决策：

## 结果
跑通了吗、指标怎样：

## 下一步
`,
};

/**
 * Compose page for the experience library.
 *
 * Templates exist because the failure mode of an experience library is that
 * nobody writes: "写点东西" produces nothing, a filled-in skeleton produces
 * something a junior can use.
 */
export default function ExperienceForm({
  draftTitle,
  draftBody,
}: {
  draftTitle?: string;
  draftBody?: string;
} = {}) {
  const [state, formAction, pending] = useActionState(experienceAction, initial);
  // The skeleton follows the chosen type, and "填入模板" seeds the editor with
  // it. A placeholder disappears on the first keystroke, so it taught nobody
  // anything; a real starting document is what makes writing happen.
  const [kind, setKind] = useState<string>("申请");
  const [body, setBody] = useState(draftBody ?? "");

  return (
    <form action={formAction} className="mt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="wb-field">
          <span>类型</span>
          <select
            name="kind"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
            className="wb-select"
          >
            {kinds.map((kind) => (
              <option key={kind} value={kind}>
                {kind}
              </option>
            ))}
          </select>
        </label>
        <label className="wb-field">
          <span>年份</span>
          <input
            name="year"
            defaultValue={String(new Date().getFullYear())}
            className="wb-input"
            inputMode="numeric"
          />
        </label>
      </div>

      <label className="wb-field">
        <span>标题</span>
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={draftTitle ?? ""}
          className="wb-input"
          placeholder="27 fall 金工申请：从 3 月定校到 11 月拿 offer"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="wb-field">
          <span>学校（申请/课程类填）</span>
          <input
            name="school"
            className="wb-input"
            placeholder="University of Maryland"
          />
        </label>
        <label className="wb-field">
          <span>公司（求职类填）</span>
          <input name="company" className="wb-input" placeholder="Citadel" />
        </label>
      </div>

      <label className="wb-field">
        <span>结果</span>
        <input
          name="result"
          className="wb-input"
          placeholder="录了 3 所 / 拿到 return offer"
        />
      </label>

      <div className="wb-field">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
          <span>正文</span>
          <button
            type="button"
            onClick={() => setBody(templates[kind] ?? "")}
            className="wb-quiet hover:text-red"
          >
            用「{kind}」模板填一下
          </button>
        </div>
        <textarea
          name="body"
          required
          minLength={40}
          rows={14}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="wb-textarea font-sans"
          placeholder="点右上角插入模板，或者直接写。"
        />
        <p className="wb-hint">
          用 Markdown：`##` 是段落标题，`-` 是列表。至少写 40 字，越具体越有用。
        </p>
      </div>

      <label className="wb-field">
        <span>标签（逗号分隔）</span>
        <input
          name="tags"
          className="wb-input"
          placeholder="金工, 美研, 转专业"
        />
      </label>

      {state.error ? (
        <p className="wb-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className="wb-btn wb-btn-solid mt-2">
        {pending ? "保存中…" : "发布"}
      </button>
    </form>
  );
}
