import { test } from "node:test";
import assert from "node:assert/strict";

import {
  parseEventTime,
  parseEventWindow,
  toLocalInput,
  formatEventTime,
  daysUntil,
} from "../src/lib/members/datetime.ts";
import { safeHttpUrl } from "../src/lib/members/urls.ts";

test("a bare datetime-local value is read as the club's wall clock", () => {
  // On a UTC server the old `new Date(...)` made this 19:30Z = 03:30 next day.
  const parsed = parseEventTime("2026-12-06T19:30");
  assert.ok(parsed);
  assert.equal(parsed.toISOString(), "2026-12-06T11:30:00.000Z");
});

test("seconds in the input do not change the meaning", () => {
  const parsed = parseEventTime("2026-12-06T19:30:00");
  assert.ok(parsed);
  assert.equal(parsed.toISOString(), "2026-12-06T11:30:00.000Z");
});

test("an explicit offset or Z is respected as given", () => {
  assert.equal(
    parseEventTime("2026-12-06T19:30:00Z")?.toISOString(),
    "2026-12-06T19:30:00.000Z"
  );
  assert.equal(
    parseEventTime("2026-12-06T19:30:00+08:00")?.toISOString(),
    "2026-12-06T11:30:00.000Z"
  );
});

test("garbage and empty input return null instead of an Invalid Date", () => {
  assert.equal(parseEventTime(""), null);
  assert.equal(parseEventTime("下周三"), null);
  assert.equal(parseEventTime("2026-13-45T99:99"), null);
});

test("toLocalInput round-trips through the club timezone", () => {
  const iso = "2026-12-06T11:30:00.000Z";
  const local = toLocalInput(new Date(iso));
  assert.equal(local, "2026-12-06T19:30");
  assert.equal(parseEventTime(local)?.toISOString(), iso);
});

test("midnight does not render as hour 24", () => {
  // 2026-12-06T16:00Z is 00:00 on the 7th in Shanghai.
  const local = toLocalInput(new Date("2026-12-06T16:00:00.000Z"));
  assert.equal(local, "2026-12-07T00:00");
});

test("formatEventTime keeps date and weekday on the same day", () => {
  // 00:30 Beijing on the 7th. The old code took the date from the server's
  // timezone (the 6th) and the clock from Shanghai — showing the wrong day.
  const text = formatEventTime("2026-12-06T16:30:00.000Z");
  assert.match(text, /12/);
  assert.match(text, /7/);
  assert.ok(!text.includes("6 日"), `expected the 7th, got ${text}`);
});

test("daysUntil is positive for the future and negative for the past", () => {
  const now = Date.parse("2026-12-06T00:00:00.000Z");
  assert.equal(daysUntil("2026-12-07T00:00:00.000Z", now), 1);
  assert.equal(daysUntil("2026-12-05T00:00:00.000Z", now), -1);
});

test("safeHttpUrl rejects javascript: and data: links", () => {
  assert.equal(safeHttpUrl("javascript:alert(1)"), undefined);
  assert.equal(safeHttpUrl("JavaScript:alert(1)"), undefined);
  assert.equal(safeHttpUrl("data:text/html,<script>alert(1)</script>"), undefined);
  assert.equal(safeHttpUrl("vbscript:msgbox(1)"), undefined);
});

test("safeHttpUrl accepts normal links and adds a scheme when missing", () => {
  assert.equal(safeHttpUrl("https://example.com/a"), "https://example.com/a");
  assert.equal(safeHttpUrl("example.com/b"), "https://example.com/b");
  assert.equal(safeHttpUrl(""), undefined);
  assert.equal(safeHttpUrl(undefined), undefined);
});

test("invalid calendar dates and clock rollover never silently reschedule an event", () => {
  for (const value of ["2026-02-31T19:30", "1900-02-29T08:00Z", "2024-04-31T19:00+08:00",
    "2026-01-01T24:00", "12/06/2026 19:30"]) {
    assert.equal(parseEventTime(value), null, value);
  }
  assert.equal(parseEventTime("2000-02-29T19:30:10.123")?.toISOString(), "2000-02-29T11:30:10.123Z");
});

test("event windows compare instants, not clock strings", () => {
  assert.throws(() => parseEventWindow("2026-12-06T20:00", "2026-12-06T12:00Z"), /晚于/);
  assert.throws(() => parseEventWindow("2026-12-06T20:00", "2026-12-06T11:59Z"), /晚于/);
  assert.ok(parseEventWindow("2026-12-06T20:00", "2026-12-06T12:01Z").endsAt);
  assert.equal(parseEventWindow("2026-12-06T20:00").endsAt, null);
});
