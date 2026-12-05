import { test } from "node:test";
import assert from "node:assert/strict";

import { tokenise } from "../src/lib/members/search-tokens.ts";
import { safeProfileLink, safeHttpUrl } from "../src/lib/members/urls.ts";
import { canonicalSchool } from "../src/lib/members/schools.ts";

test("tokenise splits on whitespace and CJK punctuation", () => {
  assert.deepEqual(tokenise("量化 面试"), ["量化", "面试"]);
  assert.deepEqual(tokenise("Maryland，金工"), ["maryland", "金工"]);
  assert.deepEqual(tokenise("   "), []);
  assert.deepEqual(tokenise("量化、面试,实习"), ["量化", "面试", "实习"]);
});

test("tokenise lowercases and caps the term count", () => {
  assert.deepEqual(tokenise("UMD"), ["umd"]);
  const many = Array.from({ length: 20 }, (_, i) => `t${i}`).join(" ");
  assert.equal(tokenise(many).length, 8);
});

test("every term must match, in any order", () => {
  const haystack = "university of maryland 金融数学 博士";
  const terms = tokenise("maryland 金融");
  assert.ok(terms.every((term) => haystack.toLowerCase().includes(term)));
  const miss = tokenise("maryland 会计");
  assert.ok(!miss.every((term) => haystack.toLowerCase().includes(term)));
});

test("safeProfileLink accepts a personal blog on an arbitrary domain", () => {
  const link = safeProfileLink("https://someone.dev/posts");
  assert.ok(link);
  assert.equal(link.href, "https://someone.dev/posts");
  assert.equal(link.label, "someone.dev");
});

test("safeProfileLink rejects shorteners, IPs, localhost and bad schemes", () => {
  assert.equal(safeProfileLink("https://bit.ly/abc"), null);
  assert.equal(safeProfileLink("http://192.168.1.10/profile"), null);
  assert.equal(safeProfileLink("http://localhost:3000"), null);
  assert.equal(safeProfileLink("javascript:alert(1)"), null);
  assert.equal(safeProfileLink("https://nodots"), null);
});

test("safeHttpUrl still allows any http(s) host", () => {
  assert.ok(safeHttpUrl("https://anything.example.org/x"));
});

test("canonicalSchool merges the ways people write the same school", () => {
  assert.equal(canonicalSchool("UMD"), "University of Maryland");
  assert.equal(canonicalSchool("马里兰大学"), "University of Maryland");
  assert.equal(
    canonicalSchool("University of Maryland College Park"),
    "University of Maryland"
  );
  assert.equal(canonicalSchool("CMU"), "Carnegie Mellon University");
  assert.equal(canonicalSchool("西财"), "西南财经大学");
});

test("canonicalSchool leaves unknown and empty names alone", () => {
  assert.equal(canonicalSchool("Some Polytechnic"), "Some Polytechnic");
  assert.equal(canonicalSchool(""), undefined);
  assert.equal(canonicalSchool(undefined), undefined);
});
