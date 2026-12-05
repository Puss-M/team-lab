"use client";

import { useActionState, useRef, useState } from "react";
import {
  updateProfileAction,
  uploadAvatarAction,
  type FormState,
} from "@/lib/members/actions";
import type { Profile } from "@/lib/members/store";
import { places, countries } from "@/lib/members/places";
import { whereabouts } from "@/lib/members/setup";
import Avatar from "./Avatar";

const initial: FormState = {};
const avatarInitial: FormState = {};

/**
 * Downscales a photo in the browser before upload.
 *
 * Members take avatars on a phone: a 4MB HEIC-turned-JPEG is normal, and the
 * server refuses anything over 400KB. Doing the resize here means the member
 * never sees a "file too large" error for a photo they cannot shrink.
 */
async function downscale(file: File): Promise<File> {
  if (file.size < 120 * 1024) return file;

  const bitmap = await createImageBitmap(file);
  const max = 360;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.86)
  );
  if (!blob) return file;
  return new File([blob], "avatar.jpg", { type: "image/jpeg" });
}

function AvatarField({ member }: { member: { id: string; name: string; avatar?: string } }) {
  const [state, formAction, pending] = useActionState(uploadAvatarAction, avatarInitial);
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form ref={formRef} action={formAction} className="flex items-center gap-3">
      <Avatar name={member.name} src={member.avatar} size={56} />
      <div className="min-w-0">
        <label className="wb-btn wb-btn-quiet wb-btn-sm cursor-pointer">
          {busy ? "处理中…" : pending ? "上传中…" : "换头像"}
          <input
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setBusy(true);
              try {
                const small = await downscale(file);
                const transfer = new DataTransfer();
                transfer.items.add(small);
                const input = formRef.current?.elements.namedItem("avatar");
                if (input instanceof HTMLInputElement) input.files = transfer.files;
                formRef.current?.requestSubmit();
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        <p className="wb-hint">
          会自动压缩到 400KB 以内。不上传的话，用名字首字代替。
        </p>
        {state.error ? (
          <p className="wb-error" role="alert">
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p className="wb-ok" role="status">
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

export default function ProfileEditor({
  member,
}: {
  member: {
    id: string;
    email: string;
    name: string;
    avatar?: string;
    profile: Profile;
  };
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);
  const [city, setCity] = useState(member.profile.city ?? "");
  const [country, setCountry] = useState(member.profile.country ?? "");
  const [lat, setLat] = useState(
    member.profile.lat !== undefined ? String(member.profile.lat) : ""
  );
  const [lng, setLng] = useState(
    member.profile.lng !== undefined ? String(member.profile.lng) : ""
  );

  function choosePlace(value: string) {
    setCity(value);
    if (!value) {
      // "Don't show on the map" has to actually remove the point; leaving the
      // old lat/lng behind made it impossible to opt out after opting in.
      setLat("");
      setLng("");
      setCountry("");
      return;
    }
    const place = places.find((item) => item.city === value);
    if (place) {
      setLat(String(place.lat));
      setLng(String(place.lng));
      setCountry(place.country);
    }
  }

  const timeline = member.profile.timeline ?? [];
  const education = member.profile.education ?? [];
  const links = member.profile.links ?? [];

  return (
    <div>
      <div className="mt-4 border-b border-rule pb-4">
        <AvatarField member={{ id: member.id, name: member.profile.name || member.name, avatar: member.avatar }} />
      </div>

      <form action={formAction} className="mt-4 space-y-6">
        <fieldset>
          <legend className="wb-eyebrow mb-2">基本信息</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="wb-field">
              <span>显示名</span>
              <input
                name="name"
                defaultValue={member.profile.name}
                required
                autoComplete="name"
                className="wb-input"
              />
            </label>
            <label className="wb-field">
              <span>届别</span>
              <input
                name="cohort"
                defaultValue={member.profile.cohort ?? ""}
                placeholder="2021"
                inputMode="numeric"
                className="wb-input"
              />
            </label>
          </div>

          <label className="wb-field">
            <span>专业 / 项目</span>
            <input
              name="program"
              defaultValue={member.profile.program ?? ""}
              placeholder="金融工程 · 硕士"
              className="wb-input"
            />
          </label>

          <label className="wb-field">
            <span>现在处于</span>
            <select
              name="whereabouts"
              defaultValue={member.profile.whereabouts ?? ""}
              className="wb-select"
            >
              <option value="">— 不填 —</option>
              {whereabouts.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <span className="wb-hint">
              毕业之后改成「校友」，答案里就还找得到你。
            </span>
          </label>

          <label className="wb-field">
            <span>一句话介绍</span>
            <input
              name="headline"
              defaultValue={member.profile.headline ?? ""}
              maxLength={80}
              placeholder="做因子挖掘的，也在维护社团的回测系统"
              className="wb-input"
            />
            <span className="wb-hint">显示在「找人」卡片上的那一行。</span>
          </label>

          <label className="wb-field">
            <span>自我介绍</span>
            <textarea
              name="bio"
              rows={5}
              defaultValue={member.profile.bio ?? ""}
              placeholder="你在实验室做过什么，现在在研究什么，愿意帮学弟学妹解答什么。"
              className="wb-textarea"
            />
          </label>
        </fieldset>

        <fieldset>
          <legend className="wb-eyebrow mb-2">现在在哪</legend>

          <label className="wb-field">
            <span>城市（从列表选择）</span>
            <select
              value={places.some((place) => place.city === city) ? city : ""}
              onChange={(event) => choosePlace(event.target.value)}
              className="wb-select"
            >
              <option value="">— 不显示在地图上 —</option>
              {places.map((place) => (
                <option key={`${place.city}-${place.country}`} value={place.city}>
                  {place.city} · {place.country}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="wb-field">
              <span>城市</span>
              <input
                name="city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="上海"
                className="wb-input"
                list="city-options"
              />
              <datalist id="city-options">
                {places.map((place) => (
                  <option key={place.city} value={place.city} />
                ))}
              </datalist>
            </label>
            <label className="wb-field">
              <span>国家 / 地区</span>
              <input
                name="country"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                placeholder="中国"
                className="wb-input"
                list="country-options"
              />
              <datalist id="country-options">
                {countries.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
            <label className="wb-field">
              <span>现在在做什么</span>
              <input
                name="now"
                defaultValue={member.profile.now ?? ""}
                placeholder="量化研究员 @ Citadel"
                className="wb-input"
              />
              <span className="wb-hint">
                写「身份 @ 机构」或「机构 · 身份」。「去向」页取 @ 后面那一段当机构。
              </span>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="wb-field">
              <span>纬度（可留空）</span>
              <input
                name="lat"
                value={lat}
                onChange={(event) => setLat(event.target.value)}
                inputMode="decimal"
                className="wb-input"
              />
            </label>
            <label className="wb-field">
              <span>经度（可留空）</span>
              <input
                name="lng"
                value={lng}
                onChange={(event) => setLng(event.target.value)}
                inputMode="decimal"
                className="wb-input"
              />
            </label>
          </div>
          <p className="wb-hint">
            选列表里的城市会自动填好国家和经纬度；不在列表里就自己填。
          </p>
        </fieldset>

        <fieldset>
          <legend className="wb-eyebrow mb-2">研究与能帮什么</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="wb-field">
              <span>研究方向（逗号分隔）</span>
              <input
                name="interests"
                defaultValue={(member.profile.interests ?? []).join("，")}
                placeholder="因子挖掘，订单簿"
                className="wb-input"
              />
            </label>
            <label className="wb-field">
              <span>技术栈</span>
              <input
                name="skills"
                defaultValue={(member.profile.skills ?? []).join("，")}
                placeholder="Python，Rust"
                className="wb-input"
              />
            </label>
          </div>

          <label className="wb-field">
            <span>我能帮上什么（最重要）</span>
            <input
              name="helpWith"
              defaultValue={(member.profile.helpWith ?? []).join("，")}
              placeholder="看美研申请材料，量化面试准备"
              className="wb-input"
            />
            <span className="wb-hint">
              写成学弟学妹会搜索的词，比如「看简历」「模拟面试」「选校」。这一栏决定你能不能被找到。
            </span>
          </label>

          <label className="wb-field">
            <span>我正在找什么</span>
            <input
              name="lookingFor"
              defaultValue={(member.profile.lookingFor ?? []).join("，")}
              placeholder="一起做订单簿特征的人"
              className="wb-input"
            />
          </label>
        </fieldset>

        <fieldset>
          <legend className="wb-eyebrow mb-2">走过的路（可选）</legend>
          <p className="wb-hint mb-2">
            从本科开始按时间填。学弟学妹最想看的就是「哪一年做了什么」。
          </p>
          {[0, 1, 2, 3].map((index) => {
            const entry = timeline[index];
            return (
              <div key={index} className="grid grid-cols-[64px_1fr] gap-2 sm:grid-cols-[72px_1fr_1fr]">
                <input
                  name="tl_year"
                  defaultValue={entry?.year ?? ""}
                  placeholder="2023"
                  inputMode="numeric"
                  className="wb-input"
                  aria-label={`第 ${index + 1} 行年份`}
                />
                <input
                  name="tl_title"
                  defaultValue={entry?.title ?? ""}
                  placeholder={index === 0 ? "读研 / 工作 / 实习" : ""}
                  className="wb-input"
                  aria-label={`第 ${index + 1} 行在做什么`}
                />
                <input
                  name="tl_org"
                  defaultValue={entry?.org ?? ""}
                  placeholder="在哪个学校 / 公司"
                  className="wb-input col-span-2 sm:col-span-1"
                  aria-label={`第 ${index + 1} 行机构`}
                />
              </div>
            );
          })}
        </fieldset>

        <fieldset>
          <legend className="wb-eyebrow mb-2">教育经历（可选）</legend>
          {[0, 1, 2].map((index) => {
            const entry = education[index];
            return (
              <div key={index} className="grid gap-2 sm:grid-cols-2">
                <input
                  name="edu_school"
                  defaultValue={entry?.school ?? ""}
                  placeholder={index === 0 ? "西南财经大学" : "其他学校"}
                  className="wb-input"
                  aria-label={`第 ${index + 1} 所学校`}
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    name="edu_degree"
                    defaultValue={entry?.degree ?? ""}
                    placeholder="硕士"
                    className="wb-input"
                    aria-label={`第 ${index + 1} 所学校学位`}
                  />
                  <input
                    name="edu_field"
                    defaultValue={entry?.field ?? ""}
                    placeholder="金融工程"
                    className="wb-input"
                    aria-label={`第 ${index + 1} 所学校专业`}
                  />
                  <input
                    name="edu_to"
                    defaultValue={entry?.to ?? ""}
                    placeholder="2024"
                    inputMode="numeric"
                    className="wb-input"
                    aria-label={`第 ${index + 1} 所学校毕业年份`}
                  />
                </div>
                <input type="hidden" name="edu_from" value={entry?.from ?? ""} />
              </div>
            );
          })}
        </fieldset>

        <fieldset>
          <legend className="wb-eyebrow mb-2">链接（最多 4 个）</legend>
          <p className="wb-hint mb-2">
            支持 GitHub、LinkedIn、X、Google Scholar、知乎、ORCID、个人博客。
          </p>
          {[0, 1, 2, 3].map((index) => (
            <input
              key={index}
              name="links"
              defaultValue={links[index]?.href ?? ""}
              placeholder="github.com/username"
              autoComplete="off"
              spellCheck={false}
              className="wb-input mb-2"
              aria-label={`链接 ${index + 1}`}
            />
          ))}
        </fieldset>

        <fieldset className="border-t border-rule pt-4">
          <legend className="wb-eyebrow mb-2">可见性与联系</legend>

          <label className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-ink-2">
            <input
              type="checkbox"
              name="visible"
              defaultChecked={member.profile.visible}
              className="mt-1 h-4 w-4 accent-[var(--red)]"
            />
            <span>
              在「找人」和地球上公开我的档案
              <span className="block text-[11px] text-ink-3">
                取消勾选后只有你自己能看到。
              </span>
            </span>
          </label>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
            <span className="font-mono text-[9.5px] text-ink-3">接受求助</span>
            {[
              { value: "open", cn: "随时可以" },
              { value: "selective", cn: "先说明理由" },
              { value: "quiet", cn: "暂不接受" },
            ].map((option) => (
              <label key={option.value} className="inline-flex items-baseline gap-1.5 text-[12px]">
                <input
                  type="radio"
                  name="contact"
                  value={option.value}
                  defaultChecked={(member.profile.contact ?? "open") === option.value}
                  className="accent-[var(--red)]"
                />
                {option.cn}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-4">
          <button type="submit" disabled={pending} className="wb-btn wb-btn-solid">
            {pending ? "保存中…" : "保存档案"}
          </button>
          <span className="wb-quiet">{member.email}</span>
          {state.error ? (
            <span className="wb-error" role="alert">
              {state.error}
            </span>
          ) : null}
          {state.ok ? (
            <span className="wb-ok" role="status">
              {state.message}
            </span>
          ) : null}
        </div>
      </form>
    </div>
  );
}
