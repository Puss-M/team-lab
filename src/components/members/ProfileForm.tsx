"use client";

import { useActionState, useState } from "react";
import { updateProfileAction, type FormState } from "@/lib/members/actions";
import type { Profile } from "@/lib/members/store";
import type { Place } from "@/lib/members/places";

const initial: FormState = {};

export default function ProfileForm({
  member,
  places,
}: {
  member: { email: string; profile: Profile };
  places: Place[];
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);
  const [city, setCity] = useState(member.profile.city ?? "");
  const [lat, setLat] = useState(
    member.profile.lat !== undefined ? String(member.profile.lat) : ""
  );
  const [lng, setLng] = useState(
    member.profile.lng !== undefined ? String(member.profile.lng) : ""
  );

  function choosePlace(value: string) {
    setCity(value);
    const place = places.find((item) => item.city === value);
    if (place) {
      setLat(String(place.lat));
      setLng(String(place.lng));
    }
  }

  // The picker mirrors the free-text city field: typing "上海" selects it,
  // and clearing the city clears the picker too.
  const pickedCity = places.some((place) => place.city === city) ? city : "";

  const links = member.profile.links ?? [];

  return (
    <form action={formAction} className="mt-8 space-y-10">
      <fieldset className="space-y-6">
        <legend className="label">基本信息</legend>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="name">显示名</label>
            <input
              id="name"
              name="name"
              defaultValue={member.profile.name}
              required
              autoComplete="name"
            />
          </div>
          <div className="field">
            <label htmlFor="cohort">届别</label>
            <input
              id="cohort"
              name="cohort"
              defaultValue={member.profile.cohort ?? ""}
              placeholder="2021"
              inputMode="numeric"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="program">专业 / 项目</label>
          <input
            id="program"
            name="program"
            defaultValue={member.profile.program ?? ""}
            placeholder="金融工程 · 硕士"
          />
        </div>

        <div className="field">
          <label htmlFor="now">现在在做什么</label>
          <input
            id="now"
            name="now"
            defaultValue={member.profile.now ?? ""}
            placeholder="量化研究员 @ 某基金 / 在读 @ University of Maryland"
          />
        </div>

        <div className="field">
          <label htmlFor="bio">自我介绍</label>
          <textarea
            id="bio"
            name="bio"
            rows={5}
            defaultValue={member.profile.bio ?? ""}
            placeholder="你在实验室做过什么，现在在研究什么，愿意帮学弟学妹解答什么。"
          />
        </div>
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="label">所在地</legend>

        <div className="field">
          <label htmlFor="city-pick">从列表选择城市</label>
          <select
            id="city-pick"
            value={pickedCity}
            onChange={(event) => choosePlace(event.target.value)}
          >
            <option value="">— 不显示在地图上 —</option>
            {places.map((place) => (
              <option key={`${place.city}-${place.country}`} value={place.city}>
                {place.city} · {place.country}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="field">
            <label htmlFor="city">城市</label>
            <input
              id="city"
              name="city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="上海"
            />
          </div>
          <div className="field">
            <label htmlFor="lat">纬度</label>
            <input
              id="lat"
              name="lat"
              value={lat}
              onChange={(event) => setLat(event.target.value)}
              inputMode="decimal"
              placeholder="31.2304"
            />
          </div>
          <div className="field">
            <label htmlFor="lng">经度</label>
            <input
              id="lng"
              name="lng"
              value={lng}
              onChange={(event) => setLng(event.target.value)}
              inputMode="decimal"
              placeholder="121.4737"
            />
          </div>
        </div>
        <p className="text-[12px] leading-relaxed text-ink-3">
          选列表里的城市会自动填好经纬度；不在列表里就自己填，可以在地图上查。
        </p>
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="label">链接（最多 4 个）</legend>
        <p className="-mt-2 text-[12px] leading-relaxed text-ink-3">
          支持 GitHub、LinkedIn、X、Google Scholar、知乎、ORCID。
        </p>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="field">
            <label htmlFor={`link-${index}`}>
              链接 {index + 1}
              {index === 0 ? "" : "（可选）"}
            </label>
            <input
              id={`link-${index}`}
              name="links"
              defaultValue={links[index]?.href ?? ""}
              placeholder="github.com/username"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        ))}
      </fieldset>

      <fieldset className="border-t border-rule pt-6">
        <label className="flex items-start gap-3 text-[13.5px] leading-relaxed text-ink-2">
          <input
            type="checkbox"
            name="visible"
            defaultChecked={member.profile.visible}
            className="mt-1 h-4 w-4 accent-[var(--red)]"
          />
          <span>
            在成员目录和地图上公开我的档案
            <span className="mt-1 block text-[12px] text-ink-3">
              取消勾选后，只有你自己能看到这份资料。
            </span>
          </span>
        </label>
      </fieldset>

      <div className="flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-center">
        <button type="submit" disabled={pending} className="btn btn-solid">
          {pending ? "保存中…" : "保存档案"}
        </button>
        <span className="text-[12px] text-ink-3">{member.email}</span>
        {state.error ? (
          <span role="alert" className="text-[12.5px] text-red">
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span role="status" className="text-[12.5px] text-green">
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
