import Link from "next/link";
import Mark from "@/components/brand/Mark";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[62vh] items-center py-16">
      <div className="max-w-[480px]">
        <div className="flex items-center gap-2.5">
          <Mark size={7} />
          <p className="label">404 · Not found</p>
        </div>
        <h1 className="display-cn mt-5 text-[clamp(2.4rem,5vw,3.5rem)] text-ink">
          这一页没有写。
        </h1>
        <p className="mt-4 text-[14px] leading-[1.95] text-ink-2">
          链接可能过期了，或者地址打错了。日志和项目都还在。
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-solid btn-sm">
            返回首页
          </Link>
          <Link href="/blog" className="btn btn-line btn-sm">
            阅读日志
          </Link>
        </div>
      </div>
    </div>
  );
}
