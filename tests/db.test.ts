import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * The durability rules are the reason this site can outlive its maintainers, so
 * they get tests that run against a real temporary directory rather than mocks.
 *
 * `db.ts` reads DATA_DIR at import time, so each test sets it before importing.
 */
async function withStore<T>(
  run: (store: typeof import("../src/lib/members/db.ts")) => Promise<T>
): Promise<T> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "swift-db-"));
  process.env.DATA_DIR = dir;
  try {
    const mod = await import(`../src/lib/members/db.ts?dir=${dir}`);
    return await run(mod);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
    delete process.env.DATA_DIR;
  }
}

type Row = { members: { id: string }[] };
const schema = {
  name: "test.json",
  empty: (): Row => ({ members: [] }),
  normalise: (raw: unknown): Row => {
    const source = raw as { members?: unknown };
    if (!source || !Array.isArray(source.members)) {
      throw new Error("not a database");
    }
    return { members: source.members as { id: string }[] };
  },
};

test("a corrupt file is quarantined and further writes are refused", async () => {
  await withStore(async (db) => {
    const store = db.jsonStore<Row>(schema);
    await fs.writeFile(store.file, "{ this is not json", "utf8");

    await assert.rejects(
      () => store.mutate((draft) => ({ data: draft, result: null })),
      (error: Error) => error.name === "StoreCorruptError"
    );

    // The original bytes must still exist somewhere for a human to inspect.
    const dir = path.dirname(store.file);
    const entries = await fs.readdir(dir);
    assert.ok(
      entries.some((entry) => entry.includes(".corrupt-")),
      "expected a quarantined copy, got: " + entries.join(", ")
    );
  });
});

test("an empty file counts as corrupt, not as an empty database", async () => {
  await withStore(async (db) => {
    const store = db.jsonStore<Row>(schema);
    await fs.writeFile(store.file, "", "utf8");
    await assert.rejects(
      () => store.mutate((draft) => ({ data: draft, result: null })),
      (error: Error) => error.name === "StoreCorruptError"
    );
  });
});

test("a rejected update leaves the previous data intact", async () => {
  await withStore(async (db) => {
    const store = db.jsonStore<Row>(schema);
    await store.mutate(() => ({ data: { members: [{ id: "a" }] }, result: null }));

    await assert.rejects(() =>
      store.mutate(() => ({ error: "拒绝" }))
    );

    const after = await store.read();
    assert.deepEqual(after.members, [{ id: "a" }]);
  });
});

test("each write drops a snapshot that can be read back", async () => {
  await withStore(async (db) => {
    const store = db.jsonStore<Row>({ ...schema, snapshots: 5 });
    await store.mutate(() => ({ data: { members: [{ id: "a" }] }, result: null }));
    await store.mutate(() => ({ data: { members: [{ id: "b" }] }, result: null }));

    const snapshots = await db.listSnapshots("test.json");
    assert.ok(snapshots.length >= 1, "expected at least one snapshot");

    const restored = await db.readSnapshot(snapshots.at(-1)!.file);
    const parsed = JSON.parse(restored) as Row;
    // The oldest kept snapshot is the state before the second write.
    assert.equal(parsed.members[0].id, "a");
  });
});

test("readSnapshot rejects path traversal", async () => {
  await withStore(async (db) => {
    await assert.rejects(() => db.readSnapshot("../../etc/passwd"));
  });
});

test("replace works even after a file was quarantined", async () => {
  await withStore(async (db) => {
    const store = db.jsonStore<Row>(schema);
    await fs.writeFile(store.file, "garbage", "utf8");
    await assert.rejects(() => store.read());

    // Restoring from a backup must not be blocked by the refusal lock.
    await store.replace({ members: [{ id: "restored" }] }, "restore");
    const after = await store.read();
    assert.deepEqual(after.members, [{ id: "restored" }]);
  });
});

test("concurrent writes serialise instead of losing one", async () => {
  await withStore(async (db) => {
    const store = db.jsonStore<Row>(schema);
    await store.mutate(() => ({ data: { members: [] }, result: null }));

    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        store.mutate((draft) => {
          draft.members.push({ id: String(i) });
          return { data: draft, result: null };
        })
      )
    );

    const after = await store.read();
    assert.equal(after.members.length, 10);
  });
});
