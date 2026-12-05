"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { finishSetupAction, updateProfileAction, type FormState } from "@/lib/members/actions";
import type { Profile } from "@/lib/members/store";
import { setupSteps } from "@/lib/members/setup";
import type { Place } from "@/lib/members/places";

const initial: FormState = {};

type StepKey = (typeof setupSteps)[number]["key"];

const hints: Record<StepKey, { cn: string; hint: string }> = {
  identity: {
    cn: "基本信息",
    hint: "显示名和届别会出现在成员目录里，方便别人认出你。",
  },
  where: {
    cn: "现在在哪",
    hint: "填了城市，你就会出现在成员地图上；「现在在做什么」帮助学弟学妹判断该不该找你。",
  },
  work: {
    cn: "研究与技能",
    hint: "研究方向和技术栈，用逗号分隔。这些会用于成员目录的筛选。",
  },
  offer: {
    cn: "能帮什么",
    hint: "这是最有用的一栏：后辈来查人时，往往是按「谁能帮我看申请材料」来找的。",
  },
  story: {
    cn: "自我介绍",
    hint: "三到五句：在实验室做过什么、现在在研究什么、愿意提供什么帮助。",
  },
};

function TagInput({
  id,
  name,
  label,
  placeholder,
  defaultValue,
}: {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  defaultValue?: string[];
}) {
  return (
    <div className="wb-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        defaultValue={(defaultValue ?? []).join("，")}
        placeholder={placeholder}
        autoComplete="off"
      />
      <p className="mt-1 text-[11.5px] leading-relaxed text-ink-3">
        用逗号分隔，例如：{placeholder}
      </p>
    </div>
  );
}

export default function SetupWizard({
  member,
  places,
  initialProgress,
}: {
  member: { id: string; email: string; profile: Profile };
  places: Place[];
  initialProgress: { done: number; total: number };
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);
  const [step, setStep] = useState(0);
  // Live values so the final step can show what was entered earlier.
  const [draft, setDraft] = useState<Record<string, string>>({
    name: member.profile.name ?? "",
    cohort: member.profile.cohort ?? "",
    headline: member.profile.headline ?? "",
    program: member.profile.program ?? "",
    now: member.profile.now ?? "",
    interests: (member.profile.interests ?? []).join("，"),
    skills: (member.profile.skills ?? []).join("，"),
    helpWith: (member.profile.helpWith ?? []).join("，"),
    lookingFor: (member.profile.lookingFor ?? []).join("，"),
    bio: member.profile.bio ?? "",
  });

  // Any change bubbles up so the summary stays truthful without a second store.
  const track = (event: React.FormEvent<HTMLFormElement>) => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (!target.name || !(target.name in draft)) return;
    setDraft((prev) => ({ ...prev, [target.name]: target.value }));
  };
  const [city, setCity] = useState(member.profile.city ?? "");
  const [lat, setLat] = useState(
    member.profile.lat !== undefined ? String(member.profile.lat) : ""
  );
  const [lng, setLng] = useState(
    member.profile.lng !== undefined ? String(member.profile.lng) : ""
  );

  const profile = member.profile;
  const key = setupSteps[step].key;
  const isLast = step === setupSteps.length - 1;

  function chooseCity(value: string) {
    setCity(value);
    const place = places.find((item) => item.city === value);
    if (place) {
      setLat(String(place.lat));
      setLng(String(place.lng));
    }
  }

  const pickedCity = places.some((p) => p.city === city) ? city : "";

  return (
    <div className="mt-8">
      {/* Step rail */}
      <ol className="flex flex-wrap gap-x-6 gap-y-2 border-b border-rule pb-3">
        {setupSteps.map((item, index) => {
          const active = index === step;
          const done = index < step;
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => setStep(index)}
                aria-current={active ? "step" : undefined}
                className={`flex items-baseline gap-2 text-[13px] transition-colors ${
                  active ? "text-red" : done ? "text-ink" : "text-ink-3"
                }`}
              >
                <span className="font-mono text-[10px]">0{index + 1}</span>
                {item.cn}
              </button>
            </li>
          );
        })}
      </ol>

      <form
        action={formAction}
        autoComplete="off"
        className="mt-7"
        key={member.id}
        onChange={track}
      >
        {/* Every step is in the DOM so one submit saves the whole profile;
            only the active one is visible. */}
        <input type="hidden" name="completeSetup" value="1" />

        <fieldset className={key === "identity" ? "space-y-6" : "hidden"}>
          <p className="text-[13px] leading-relaxed text-ink-3">{hints.identity.hint}</p>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="wb-field">
              <label htmlFor="name">显示名</label>
              <input id="name" name="name" defaultValue={profile.name} required />
            </div>
            <div className="wb-field">
              <label htmlFor="cohort">届别</label>
              <input
                id="cohort"
                name="cohort"
                defaultValue={profile.cohort ?? ""}
                placeholder="2022"
                inputMode="numeric"
              />
            </div>
          </div>

          <div className="wb-field">
            <label htmlFor="headline">一句话介绍自己</label>
            <input
              id="headline"
              name="headline"
              defaultValue={profile.headline ?? ""}
              maxLength={80}
              placeholder="做因子挖掘的，也在维护社团的回测系统"
            />
          </div>

          <div className="wb-field">
            <label htmlFor="program">专业 / 项目</label>
            <input
              id="program"
              name="program"
              defaultValue={profile.program ?? ""}
              placeholder="金融工程 · 硕士"
            />
          </div>

          <fieldset className="wb-card space-y-3">
            <legend className="label mb-2">教育经历（可选）</legend>
            <div className="space-y-4">
              {[0, 1].map((index) => {
                const edu = profile.education?.[index];
                return (
                  <div key={index} className="grid gap-3 sm:grid-cols-4">
                    <div className="wb-field sm:col-span-2">
                      <label htmlFor={`edu-school-${index}`} className="sr-only">
                        学校
                      </label>
                      <input
                        id={`edu-school-${index}`}
                        name="edu_school"
                        defaultValue={edu?.school ?? ""}
                        placeholder={index === 0 ? "西南财经大学" : "其他学校"}
                      />
                    </div>
                    <div className="wb-field">
                      <label htmlFor={`edu-degree-${index}`} className="sr-only">
                        学位
                      </label>
                      <input
                        id={`edu-degree-${index}`}
                        name="edu_degree"
                        defaultValue={edu?.degree ?? ""}
                        placeholder="硕士"
                      />
                    </div>
                    <div className="wb-field">
                      <label htmlFor={`edu-field-${index}`} className="sr-only">
                        专业
                      </label>
                      <input
                        id={`edu-field-${index}`}
                        name="edu_field"
                        defaultValue={edu?.field ?? ""}
                        placeholder="金融工程"
                      />
                    </div>
                    <input type="hidden" name="edu_from" value={edu?.from ?? ""} />
                    <input type="hidden" name="edu_to" value={edu?.to ?? ""} />
                  </div>
                );
              })}
            </div>
          </fieldset>
        </fieldset>

        <fieldset className={key === "where" ? "space-y-6" : "hidden"}>
          <p className="text-[13px] leading-relaxed text-ink-3">{hints.where.hint}</p>

          <div className="wb-field">
            <label htmlFor="now">现在在做什么</label>
            <input
              id="now"
              name="now"
              defaultValue={profile.now ?? ""}
              placeholder="量化研究员 @ 某基金 / 在读 @ University of Maryland"
            />
          </div>

          <div className="wb-field">
            <label htmlFor="city-pick">所在地</label>
            <select
              id="city-pick"
              value={pickedCity}
              onChange={(event) => chooseCity(event.target.value)}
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
            <div className="wb-field">
              <label htmlFor="city">城市</label>
              <input
                id="city"
                name="city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="上海"
              />
            </div>
            <div className="wb-field">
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
            <div className="wb-field">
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
        </fieldset>

        <fieldset className={key === "work" ? "space-y-6" : "hidden"}>
          <p className="text-[13px] leading-relaxed text-ink-3">{hints.work.hint}</p>

          <TagInput
            id="interests"
            name="interests"
            label="研究方向"
            placeholder="因子挖掘，订单簿，风险模型"
            defaultValue={profile.interests}
          />
          <TagInput
            id="skills"
            name="skills"
            label="技术栈"
            placeholder="Python，Rust，ClickHouse"
            defaultValue={profile.skills}
          />
        </fieldset>

        <fieldset className={key === "offer" ? "space-y-6" : "hidden"}>
          <p className="text-[13px] leading-relaxed text-ink-3">{hints.offer.hint}</p>

          <TagInput
            id="helpWith"
            name="helpWith"
            label="我能帮上什么"
            placeholder="看美研申请材料，量化面试准备，Rust 入门"
            defaultValue={profile.helpWith}
          />
          <TagInput
            id="lookingFor"
            name="lookingFor"
            label="我正在找什么"
            placeholder="一起做订单簿特征的人，实习内推"
            defaultValue={profile.lookingFor}
          />
        </fieldset>

        <fieldset className={key === "story" ? "space-y-6" : "hidden"}>
          <p className="text-[13px] leading-relaxed text-ink-3">{hints.story.hint}</p>

          <div className="wb-field">
            <label htmlFor="bio">自我介绍</label>
            <textarea
              id="bio"
              name="bio"
              rows={7}
              defaultValue={profile.bio ?? ""}
              placeholder="在实验室做过什么，现在在研究什么，愿意帮学弟学妹解答什么。"
            />
          </div>

          <div className="wb-field">
            <label htmlFor="link-1">GitHub</label>
            <input
              id="link-1"
              name="links"
              defaultValue={profile.links?.[0]?.href ?? ""}
              placeholder="github.com/username"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="wb-field">
            <label htmlFor="link-2">LinkedIn / 主页</label>
            <input
              id="link-2"
              name="links"
              defaultValue={profile.links?.[1]?.href ?? ""}
              placeholder="linkedin.com/in/username"
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          <div className="border-t border-rule pt-5">
            <p className="wb-eyebrow">提交前的预览</p>
            <dl className="mt-3 space-y-2">
              {[
                ["显示名", draft.name],
                ["届别", draft.cohort],
                ["一句话", draft.headline],
                ["现在", draft.now],
                ["研究方向", draft.interests],
                ["技术栈", draft.skills],
                ["能帮上什么", draft.helpWith],
                ["正在找", draft.lookingFor],
              ]
                .filter(([, value]) => value)
                .map(([key, value]) => (
                  <div key={key} className="flex gap-4">
                    <dt className="w-20 shrink-0 font-mono text-[9.5px] text-ink-3">{key}</dt>
                    <dd className="min-w-0 text-[12.5px] leading-relaxed text-ink-2">{value}</dd>
                  </div>
                ))}
            </dl>
            <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">
              没填的项不会显示。提交后可以随时回到「档案」修改。
            </p>
          </div>

          <label className="flex items-start gap-3 text-[13.5px] leading-relaxed text-ink-2">
            <input
              type="checkbox"
              name="visible"
              defaultChecked={profile.visible}
              className="mt-1 h-4 w-4 accent-[var(--red)]"
            />
            <span>
              在成员目录和地图上公开我的档案
              <span className="mt-1 block text-[12px] text-ink-3">
                取消勾选后，只有你自己能看到。
              </span>
            </span>
          </label>
        </fieldset>

        {/* Hidden fields required by the shared action but not edited here. */}
        <input type="hidden" name="lat2" value="" />

        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-rule pt-5">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((value) => value - 1)}
              className="wb-btn wb-btn-quiet wb-btn-sm"
            >
              上一步
            </button>
          ) : null}

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStep((value) => value + 1)}
              className="wb-btn wb-btn-solid wb-btn-sm"
            >
              下一步
            </button>
          ) : (
            <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm">
              {pending ? "保存中…" : "完成，生成我的主页"}
            </button>
          )}

          {!isLast ? (
            <button type="submit" disabled={pending} className="text-[12.5px] text-ink-3 transition-colors hover:text-red">
              保存并退出
            </button>
          ) : null}

          {initialProgress.done > 0 ? (
            <Link href="/internal/feed" className="ml-auto text-[12.5px] text-ink-3 hover:text-red">
              稍后再说
            </Link>
          ) : null}

          {state.error ? (
            <span role="alert" className="text-[12.5px] text-red">
              {state.error}
            </span>
          ) : null}
        </div>
      </form>

      <form action={finishSetupAction} className="mt-3">
        <button
          type="submit"
          className="text-[12px] text-ink-3 transition-colors hover:text-red"
        >
          跳过全部，先逛逛
        </button>
      </form>
    </div>
  );
}
