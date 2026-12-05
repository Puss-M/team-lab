import { parseInline, parseMarkdown, type Inline } from "@/lib/members/markdown";

/**
 * Renders member-authored Markdown as React elements.
 *
 * No `dangerouslySetInnerHTML` anywhere: the parser returns plain strings and
 * this component decides the tags. That is the whole safety story for letting
 * members write long form into the site.
 */

function Runs({ runs }: { runs: Inline[] }) {
  return (
    <>
      {runs.map((run, index) => {
        if (run.kind === "bold") {
          return (
            <strong key={index} className="font-semibold text-ink">
              {run.text}
            </strong>
          );
        }
        if (run.kind === "italic") {
          return (
            <em key={index} className="italic">
              {run.text}
            </em>
          );
        }
        if (run.kind === "code") {
          return (
            <code
              key={index}
              className="border border-rule bg-paper-2 px-1 font-mono text-[0.88em]"
            >
              {run.text}
            </code>
          );
        }
        if (run.kind === "link") {
          return (
            <a
              key={index}
              href={run.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="link-red"
            >
              {run.text}
            </a>
          );
        }
        return <span key={index}>{run.text}</span>;
      })}
    </>
  );
}

export default function Prose({ source }: { source: string }) {
  const blocks = parseMarkdown(source);
  return (
    <div className="text-[13.8px] leading-[1.92] text-ink-2">
      {blocks.map((block, index) => {
        if (block.kind === "heading") {
          const Tag = block.level === 2 ? "h2" : "h3";
          return (
            <Tag
              key={index}
              className={
                block.level === 2
                  ? "mt-6 border-t border-rule pt-4 font-display text-[18px] font-semibold leading-snug text-ink first:mt-0 first:border-0 first:pt-0"
                  : "mt-5 font-display text-[15.5px] font-semibold leading-snug text-ink"
              }
            >
              <Runs runs={parseInline(block.text)} />
            </Tag>
          );
        }
        if (block.kind === "bullets") {
          return (
            <ul key={index} className="my-2.5 space-y-1">
              {block.items.map((item, position) => (
                <li key={position} className="flex gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-[0.72em] h-[4px] w-[4px] shrink-0 bg-red"
                  />
                  <span>
                    <Runs runs={parseInline(item)} />
                  </span>
                </li>
              ))}
            </ul>
          );
        }
        if (block.kind === "numbers") {
          return (
            <ol key={index} className="my-2.5 space-y-1">
              {block.items.map((item, position) => (
                <li key={position} className="flex gap-2">
                  <span className="shrink-0 font-mono text-[10.5px] text-red">
                    {position + 1}.
                  </span>
                  <span>
                    <Runs runs={parseInline(item)} />
                  </span>
                </li>
              ))}
            </ol>
          );
        }
        if (block.kind === "quote") {
          return (
            <blockquote
              key={index}
              className="my-3 border-l-2 border-red pl-3 text-ink-2"
            >
              <Runs runs={parseInline(block.text)} />
            </blockquote>
          );
        }
        if (block.kind === "code") {
          return (
            <pre
              key={index}
              className="my-3 overflow-x-auto border border-ink bg-ink px-3 py-2.5 font-mono text-[11.5px] leading-[1.7] text-[#ecece4]"
            >
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.kind === "rule") {
          return <hr key={index} className="my-5 border-0 border-t border-rule" />;
        }
        return (
          <p key={index} className="my-2.5 whitespace-pre-line first:mt-0">
            <Runs runs={parseInline(block.text)} />
          </p>
        );
      })}
    </div>
  );
}
