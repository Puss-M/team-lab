import { test } from "node:test";
import assert from "node:assert/strict";

import { parseMarkdown, parseInline, readingMinutes } from "../src/lib/members/markdown.ts";
import { hit, reset } from "../src/lib/members/rate.ts";

test("markdown separates headings, lists, quotes and code", () => {
  const blocks = parseMarkdown(
    [
      "## 背景",
      "第一段。",
      "",
      "- 一",
      "- 二",
      "",
      "1. 甲",
      "2. 乙",
      "",
      "> 引用",
      "",
      "```python",
      "print(1)",
      "```",
    ].join("\n")
  );

  assert.deepEqual(
    blocks.map((block) => block.kind),
    ["heading", "paragraph", "bullets", "numbers", "quote", "code"]
  );
  const code = blocks.at(-1);
  assert.ok(code?.kind === "code");
  assert.equal(code.text, "print(1)");
  assert.equal(code.lang, "python");
});

test("unclosed code fence does not swallow the rest silently", () => {
  const blocks = parseMarkdown("```\nline one\nline two");
  assert.equal(blocks.length, 1);
  assert.ok(blocks[0].kind === "code");
  assert.match(blocks[0].text, /line two/);
});

test("inline keeps only http(s) links", () => {
  const runs = parseInline("看 [文档](https://example.com) 和 [坏的](javascript:alert(1))");
  const links = runs.filter((run) => run.kind === "link");
  assert.equal(links.length, 1);
  assert.equal(links[0].kind === "link" && links[0].href, "https://example.com");
  assert.ok(
    runs.some((run) => run.kind === "text" && run.text.includes("javascript")),
    "the unsafe link should survive as plain text"
  );
});

test("inline handles bold, italic and code", () => {
  const runs = parseInline("**粗** *斜* `code`");
  assert.deepEqual(
    runs.map((run) => run.kind),
    ["bold", "text", "italic", "text", "code"]
  );
});

test("reading time grows with length and never returns zero", () => {
  assert.equal(readingMinutes(""), 1);
  assert.ok(readingMinutes("字".repeat(2000)) >= 4);
});

test("rate limiter blocks after the limit and recovers after reset", () => {
  const key = "signin:test@example.com";
  const policy = { limit: 3, windowMs: 60_000 };

  assert.equal(hit(key, policy).ok, true);
  assert.equal(hit(key, policy).ok, true);
  assert.equal(hit(key, policy).ok, true);

  const blocked = hit(key, policy);
  assert.equal(blocked.ok, false);
  assert.ok(!blocked.ok && blocked.retryAfterMs > 0);

  reset(key);
  assert.equal(hit(key, policy).ok, true);
});

test("rate limiter keys are independent", () => {
  const policy = { limit: 1, windowMs: 60_000 };
  assert.equal(hit("a@" + Math.random(), policy).ok, true);
  assert.equal(hit("b@" + Math.random(), policy).ok, true);
});
