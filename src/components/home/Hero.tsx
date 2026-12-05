import Link from "next/link";
import Mark from "@/components/brand/Mark";
import MaFigure from "./MaFigure";

export default function Hero() {
  return (
    <section className="pb-16 pt-12 md:pb-24 md:pt-20">
      <div className="container-page">
        <div className="grid gap-y-14 lg:grid-cols-12 lg:gap-x-8">
          <div className="lg:col-span-6">
            <div className="animate-rise flex items-center gap-2.5">
              <Mark size={7} />
              <p className="label">AI × Quant · 西南财经大学</p>
            </div>

            <h1
              className="display-cn animate-rise mt-6 text-[clamp(3rem,6.3vw,5.5rem)] text-ink"
              style={{ animationDelay: "60ms" }}
            >
              写代码，
              <br />
              也写研究<span className="text-red">。</span>
            </h1>

            {/* v0 stacked a three-line English abstract on top of a Chinese
                paragraph saying the same thing, which pushed the headline and
                the CTA apart. One short lockup line in English, then the
                substance in Chinese — the language most readers use here. */}
            <p
              className="animate-rise mt-7 max-w-[470px] text-[15px] leading-[1.95] text-ink-2"
              style={{ animationDelay: "140ms" }}
            >
              从因子挖掘到 LLM
              智能体，我们把课堂外的想法做成能运行的东西；再把踩过的坑、读过的论文，写成社团自己的研究通讯。
            </p>

            <p
              className="animate-rise mt-3 max-w-[450px] font-display text-[16px] italic leading-[1.6] text-ink-3 md:text-[17px]"
              style={{ animationDelay: "180ms" }}
            >
              The AI &amp; quant trading community at SWUFE.
            </p>

            <div
              className="animate-rise mt-9 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "240ms" }}
            >
              <Link href="/join" className="btn btn-solid">
                申请加入
              </Link>
              <Link href="/blog" className="btn btn-line">
                阅读日志
              </Link>
            </div>

            <p
              className="animate-rise label mt-6"
              style={{ animationDelay: "280ms" }}
            >
              实验室空间为邀请制 · 内部地图与资料仅对成员开放
            </p>
          </div>

          <figure
            className="animate-rise max-w-[640px] lg:col-span-6 lg:max-w-none lg:pl-6"
            style={{ animationDelay: "220ms" }}
          >
            <MaFigure />
            <figcaption className="mt-3 flex items-start justify-between gap-4">
              <span className="label">图 1 · 双均线策略示意 / schematic</span>
              <span className="label whitespace-nowrap">非实盘数据</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
