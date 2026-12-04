import type { Metadata } from "next";
import Link from "next/link";
import Globe, { type GlobePoint } from "@/components/members/Globe";
import MemberMapList from "@/components/members/MemberMapList";
import { homeBase } from "@/lib/members/places";
import { listMembers, publicProfile } from "@/lib/members/store";

export const metadata: Metadata = { title: "成员地图" };

export default async function MembersMapPage() {
  const members = await listMembers();
  const visible = members
    .filter((member) => {
      const profile = member.profile;
      return profile.visible && typeof profile.lat === "number" && typeof profile.lng === "number";
    })
    .map((member) => publicProfile(member));

  const points: GlobePoint[] = [
    {
      id: "home",
      name: "SWUFE",
      city: homeBase.city,
      country: homeBase.country,
      lat: homeBase.lat,
      lng: homeBase.lng,
      home: true,
    },
    ...visible.map((profile) => ({
      id: profile.id,
      name: profile.name,
      city: profile.city,
      country: profile.country,
      lat: profile.lat as number,
      lng: profile.lng as number,
    })),
  ];

  const placed = new Set(
    visible
      .filter((profile) => profile.city)
      .map((profile) => `${profile.city}|${profile.country ?? ""}`)
  );

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Map</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          人在哪里
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          实验室的成员分布在地球上不同的城市。红点是大家现在所在的位置，
          连线都回到成都。点击一个点，可以在下面看到这个人。
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <Globe points={points} />
        </div>
        <div className="lg:col-span-5">
          <MemberMapList
            members={visible}
            placedCount={placed.size}
            total={members.length}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-8 border-t border-rule pt-6 text-[14px] leading-[1.9] text-ink-2">
          还没有成员标注所在地。先去
          <Link href="/internal/me" className="link-red mx-1">
            完善档案
          </Link>
          选一个城市，地图上就会出现你。
        </p>
      ) : null}
    </div>
  );
}
