import type { Metadata } from "next";
import MapView, { type MapPerson } from "@/components/members/MapView";
import { homeBase } from "@/lib/members/places";
import { listMembers, publicProfile } from "@/lib/members/store";

export const metadata: Metadata = { title: "人在哪里" };

export default async function MembersMapPage() {
  const members = await listMembers();
  const placed: MapPerson[] = members
    .filter((member) => {
      const profile = member.profile;
      return (
        profile.visible &&
        typeof profile.lat === "number" &&
        typeof profile.lng === "number"
      );
    })
    .map((member) => {
      const profile = publicProfile(member);
      return {
        id: profile.id,
        name: profile.name,
        city: profile.city,
        country: profile.country,
        lat: profile.lat as number,
        lng: profile.lng as number,
        cohort: profile.cohort,
        now: profile.now,
        program: profile.program,
        avatar: profile.avatar,
        helpWith: profile.helpWith,
      };
    });

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Map</p>
        <h1 className="wb-title">人在哪里</h1>
        <p className="wb-lede">
          红点是大家现在所在的城市。点一下可以展开这个人，也可以按届别筛。
        </p>
      </header>

      <MapView people={placed} home={homeBase} total={members.length} />
    </div>
  );
}
