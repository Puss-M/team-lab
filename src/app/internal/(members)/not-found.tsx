import Link from "next/link";

export default function MembersNotFound() {
  return (
    <div className="max-w-[520px]">
      <p className="wb-eyebrow">实验室 · 404</p>
      <h1 className="wb-title mt-1">没有这一页</h1>
      <p className="wb-lede mt-2">
        链接可能过期了，或者这位成员的档案已经不再公开。
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/internal" className="wb-btn wb-btn-solid wb-btn-sm">
          回到首页
        </Link>
        <Link href="/internal/members" className="wb-btn wb-btn-quiet wb-btn-sm">
          去找人
        </Link>
        <Link href="/internal/experiences" className="wb-btn wb-btn-quiet wb-btn-sm">
          看经验
        </Link>
      </div>
    </div>
  );
}
