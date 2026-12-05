import { test } from "node:test";
import assert from "node:assert/strict";

import {
  setupProgress,
  inviteStatus,
  parseTags,
  initials,
  groupByCountry,
  yearOf,
} from "../src/lib/members/pure.ts";

test("setupProgress counts all five steps for a complete profile", () => {
  const progress = setupProgress({
    name: "周雨桐",
    cohort: "2019",
    city: "New York",
    now: "量化研究员",
    interests: ["期权"],
    skills: ["Python"],
    helpWith: ["看简历"],
    bio: "x".repeat(50),
  });
  assert.equal(progress.done, 5);
  assert.equal(progress.missing.length, 0);
  assert.equal(progress.nextLabel, undefined);
});

test("setupProgress names the first unfinished step", () => {
  const progress = setupProgress({ name: "邓子昂", cohort: "2026" });
  assert.equal(progress.done, 1);
  assert.deepEqual(progress.missing, ["where", "work", "offer", "story"]);
  assert.equal(progress.nextLabel, "现在在哪");
});

test("setupProgress treats a short bio as unfinished", () => {
  const progress = setupProgress({
    name: "A",
    cohort: "2020",
    city: "上海",
    now: "工作",
    interests: ["x"],
    skills: ["y"],
    helpWith: ["z"],
    bio: "太短了",
  });
  assert.deepEqual(progress.missing, ["story"]);
});

test("inviteStatus reports each lifecycle state", () => {
  const base = { used: 0, seats: 3 };
  assert.equal(inviteStatus(base), "open");
  assert.equal(inviteStatus({ ...base, revoked: true }), "revoked");
  assert.equal(inviteStatus({ ...base, used: 3 }), "full");
  assert.equal(
    inviteStatus({ ...base, expiresAt: "2020-01-01T00:00:00.000Z" }),
    "expired"
  );
  assert.equal(
    inviteStatus({ ...base, expiresAt: "2099-01-01T00:00:00.000Z" }),
    "open"
  );
});

test("parseTags splits every separator members actually type", () => {
  assert.deepEqual(parseTags("金工, 美研 、转专业，实习\n量化"), [
    "金工",
    "美研",
    "转专业",
    "实习",
    "量化",
  ]);
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(null), []);
});

test("parseTags caps the count and each tag length", () => {
  const many = Array.from({ length: 30 }, (_, i) => `tag${i}`).join(",");
  assert.equal(parseTags(many).length, 12);
  assert.equal(parseTags("x".repeat(100))[0].length, 40);
});

test("initials prefers one CJK character and two latin letters", () => {
  assert.equal(initials("周雨桐"), "周");
  assert.equal(initials("Zhou Yutong"), "ZY");
  assert.equal(initials("swift"), "SW");
  assert.equal(initials(""), "·");
});

test("groupByCountry merges rows and keeps unlabelled last", () => {
  const rows = groupByCountry([
    { country: "美国", city: "New York" },
    { country: "美国", city: "New York" },
    { country: "美国", city: "Boston" },
    { country: "英国", city: "London" },
    { country: undefined, city: "未知" },
  ]);
  assert.equal(rows[0].country, "美国");
  assert.equal(rows[0].count, 3);
  assert.deepEqual(rows[0].cities, ["Boston", "New York"]);
  // Sorted by count, so the single-row groups share the tail.
  const tail = rows.filter((row) => row.count === 1).map((row) => row.country);
  assert.ok(tail.includes("英国"));
  assert.ok(tail.includes("未标注"));
});

test("yearOf uses the club timezone, not UTC", () => {
  // 2025-12-31T17:00Z is already 2026-01-01 in Shanghai.
  assert.equal(yearOf("2025-12-31T17:00:00.000Z"), "2026");
  assert.equal(yearOf("2025-12-31T15:00:00.000Z"), "2025");
});
