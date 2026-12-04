import type { ReactNode } from "react";

export default function Section({
  id,
  cn,
  en,
  note,
  children,
}: {
  id: string;
  cn: string;
  en: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="border-t border-rule">
      <div className="container-page grid gap-y-8 py-14 md:grid-cols-12 md:gap-x-8 md:py-24">
        <header className="md:col-span-3">
          <div className="md:sticky md:top-[76px]">
            <div className="flex items-baseline gap-3">
              <h2 className="display-cn text-[26px] leading-none text-ink">
                {cn}
              </h2>
              <span className="label">{en}</span>
            </div>
            {note ? (
              <p className="mt-4 max-w-[220px] text-[13px] leading-[1.85] text-ink-3">
                {note}
              </p>
            ) : null}
          </div>
        </header>
        <div className="md:col-span-9">{children}</div>
      </div>
    </section>
  );
}
