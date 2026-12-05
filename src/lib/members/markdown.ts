/**
 * Minimal, safe Markdown for member-written long form.
 *
 * Deliberately not MDX: experience posts are user input, and compiling them as
 * MDX would execute component references out of a textarea. This parser returns
 * plain blocks which the page renders as React elements — no HTML string ever
 * reaches the DOM, so there is nothing to sanitise and nothing to escape wrong.
 *
 * Supported: `##`/`###` headings, `-`/`*` bullets, `1.` numbered lists,
 * `> ` quotes, ``` fenced code, and inline **bold** / *italic* / `code` / [text](url).
 */

export type Block =
  | { kind: "heading"; level: 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "bullets"; items: string[] }
  | { kind: "numbers"; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "code"; text: string; lang?: string }
  | { kind: "rule" };

const fence = /^```(.*)$/;

export function parseMarkdown(source: string): Block[] {
  const lines = String(source ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];

  let buffer: string[] = [];
  let list: { kind: "bullets" | "numbers"; items: string[] } | null = null;
  let code: { lines: string[]; lang?: string } | null = null;

  const flushParagraph = () => {
    const text = buffer.join("\n").trim();
    if (text) blocks.push({ kind: "paragraph", text });
    buffer = [];
  };
  const flushList = () => {
    if (list && list.items.length > 0) {
      blocks.push({ kind: list.kind, items: list.items.slice() });
    }
    list = null;
  };

  for (const raw of lines) {
    if (code) {
      const closing = raw.match(fence);
      if (closing) {
        blocks.push({ kind: "code", text: code.lines.join("\n"), lang: code.lang });
        code = null;
      } else {
        code.lines.push(raw);
      }
      continue;
    }

    const opening = raw.match(fence);
    if (opening) {
      flushParagraph();
      flushList();
      code = { lines: [], lang: opening[1].trim() || undefined };
      continue;
    }

    const trimmed = raw.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "rule" });
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length === 1 ? 2 : heading[1].length === 2 ? 2 : 3;
      blocks.push({ kind: "heading", level, text: heading[2].trim() });
      continue;
    }

    const bullet = trimmed.match(/^[-*+]\s+(.*)$/);
    if (bullet) {
      flushParagraph();
      if (!list || list.kind !== "bullets") {
        flushList();
        list = { kind: "bullets", items: [] };
      }
      list.items.push(bullet[1].trim());
      continue;
    }

    const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
    if (numbered) {
      flushParagraph();
      if (!list || list.kind !== "numbers") {
        flushList();
        list = { kind: "numbers", items: [] };
      }
      list.items.push(numbered[1].trim());
      continue;
    }

    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "quote", text: quote[1].trim() });
      continue;
    }

    flushList();
    buffer.push(raw);
  }

  if (code) {
    blocks.push({ kind: "code", text: code.lines.join("\n"), lang: code.lang });
  }
  flushParagraph();
  flushList();
  return blocks;
}

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "code"; text: string }
  | { kind: "link"; text: string; href: string };

const inlinePattern =
  /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

/**
 * Splits one line into inline runs. Only http(s) links survive; anything else
 * is rendered as literal text so a crafted URL cannot smuggle a `javascript:`.
 */
export function parseInline(source: string): Inline[] {
  const runs: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(inlinePattern)) {
    const index = match.index ?? 0;
    if (index > last) runs.push({ kind: "text", text: source.slice(last, index) });
    const token = match[0];

    if (token.startsWith("**") || token.startsWith("__")) {
      runs.push({ kind: "bold", text: token.slice(2, -2) });
    } else if (token.startsWith("`")) {
      runs.push({ kind: "code", text: token.slice(1, -1) });
    } else if (token.startsWith("[")) {
      const link = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (link && /^https?:\/\//i.test(link[2])) {
        runs.push({ kind: "link", text: link[1], href: link[2] });
      } else {
        runs.push({ kind: "text", text: token });
      }
    } else {
      runs.push({ kind: "italic", text: token.slice(1, -1) });
    }
    last = index + token.length;
  }
  if (last < source.length) {
    runs.push({ kind: "text", text: source.slice(last) });
  }
  return runs;
}

/** Word count for the reading-time line. CJK counts per character. */
export function readingMinutes(source: string): number {
  const text = String(source ?? "");
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  const words = (text.match(/[A-Za-z0-9]+/g) ?? []).length;
  return Math.max(1, Math.round((cjk + words * 1.6) / 380));
}
