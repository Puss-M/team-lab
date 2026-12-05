/**
 * Low-level JSON file plumbing.
 *
 * No imports besides `node:fs` and `node:path`, and no `server-only` marker:
 * the marker would make this module untestable under plain `node --test`, and
 * nothing here is exported to a client bundle anyway.
 *
 * Every collection the app owns lives in one JSON document under DATA_DIR.
 * This module owns the failure behaviour, which matters more than the happy
 * path for a site that has to survive its maintainers:
 *
 *  - A file that cannot be parsed is NOT treated as an empty database. It is
 *    moved aside, and every write refuses until a human restores a backup.
 *    Silently returning `{}` would let the next write erase everyone's data.
 *  - Writes are serialised through one promise chain and land via an atomic
 *    temp-file rename, so two concurrent requests cannot interleave.
 *  - Every write first drops a rotating snapshot in `DATA_DIR/backups`, so a
 *    bad mutation is one file copy away from being undone.
 */

import fs from "node:fs/promises";
import path from "node:path";

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "var");

export const BACKUP_DIR = path.join(DATA_DIR, "backups");

export function dataPath(name: string): string {
  return path.join(DATA_DIR, name);
}

export class StoreCorruptError extends Error {
  readonly quarantined: string;
  constructor(quarantined: string, cause?: unknown) {
    super(
      `数据文件损坏，已另存为 ${quarantined}。在你从备份恢复之前，本站拒绝写入任何数据。`
    );
    this.name = "StoreCorruptError";
    this.quarantined = quarantined;
    this.cause = cause;
  }
}

export type JsonStore<T> = {
  file: string;
  read: () => Promise<T>;
  /**
   * Serialised read-modify-write. Returns the updater's result.
   * `lowRisk` skips the pre-write snapshot for churn that cannot lose data.
   */
  mutate: <R>(
    updater: (draft: T) => { data: T; result: R } | { error: string },
    options?: { lowRisk?: boolean }
  ) => Promise<R>;
  /** Replace the whole document (import / restore). Takes a safety backup. */
  replace: (next: T, reason?: string) => Promise<void>;
};

type Options<T> = {
  name: string;
  empty: () => T;
  /** Repairs a parsed document into the current schema. */
  normalise: (raw: unknown) => T;
  /** Keep this many rolling snapshots. 0 disables snapshot-on-write. */
  snapshots?: number;
};

/** How many per-day snapshots to keep beyond the newest few. */
const DAILY_SNAPSHOT_LIMIT = 60;

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

export function jsonStore<T>(options: Options<T>): JsonStore<T> {
  const file = dataPath(options.name);
  const snapshots = options.snapshots ?? 8;

  let cache: { mtimeMs: number; data: T } | null = null;
  let quarantined: string | null = null;
  let chain: Promise<unknown> = Promise.resolve();

  async function quarantine(reason: string, cause?: unknown): Promise<never> {
    const target = `${file}.corrupt-${stamp()}`;
    try {
      await fs.copyFile(file, target);
    } catch {
      // If the copy fails there is nothing safe left to do but refuse writes.
    }
    quarantined = target;
    console.error(`[store] ${options.name} ${reason}; moved to ${target}`, cause);
    throw new StoreCorruptError(target, cause);
  }

  async function read(): Promise<T> {
    let stat;
    try {
      stat = await fs.stat(file);
    } catch {
      return cache?.data ?? options.empty();
    }
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.data;

    let raw: string;
    try {
      raw = await fs.readFile(file, "utf8");
    } catch (error) {
      return quarantine("无法读取", error);
    }
    if (!raw.trim()) {
      // An empty file is a truncated write, not an empty database.
      return quarantine("是空文件");
    }

    try {
      const data = options.normalise(JSON.parse(raw));
      cache = { mtimeMs: stat.mtimeMs, data };
      return data;
    } catch (error) {
      return quarantine("无法解析", error);
    }
  }

  async function snapshot(reason: string) {
    void reason;
    if (snapshots <= 0) return;
    try {
      const stat = await fs.stat(file);
      if (stat.size === 0) return;
      await fs.mkdir(BACKUP_DIR, { recursive: true });
      const target = path.join(BACKUP_DIR, `${options.name}.${stamp()}.json`);
      await fs.copyFile(file, target);
      await prune(snapshots);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      console.error("[store] backup failed for", options.name, error);
    }
  }

  /**
   * Tiered retention.
   *
   * v0 kept a flat 20 snapshots and took one on every write, which a busy
   * evening of likes and "mark all read" could flush clean — the 20 newest
   * files were all from the last ten minutes, and the state from yesterday was
   * gone. Now the newest few are kept at full resolution and the rest are
   * thinned to one per day, so a full day can never be erased by churn.
   */
  async function prune(keepRecent: number) {
    try {
      const entries = (await fs.readdir(BACKUP_DIR))
        .filter((entry) => entry.startsWith(`${options.name}.`) && entry.endsWith(".json"))
        .sort();

      const newest = entries.slice(-keepRecent);
      const older = entries.slice(0, Math.max(0, entries.length - keepRecent));

      // One file per calendar day among the older ones, keeping the latest.
      const byDay = new Map<string, string>();
      for (const entry of older) {
        // members.json.2026-12-05T13-44-02-123Z.json → 2026-12-05
        const day = entry.slice(options.name.length + 1, options.name.length + 11);
        byDay.set(day, entry);
      }
      // Cap the daily tier so a multi-year deployment does not accumulate one
      // file per day forever.
      const dailyKeep = [...byDay.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, DAILY_SNAPSHOT_LIMIT)
        .map(([, entry]) => entry);
      const keep = new Set<string>([...newest, ...dailyKeep]);
      const excess = entries.filter((entry) => !keep.has(entry));

      await Promise.all(
        excess.map((entry) =>
          fs.rm(path.join(BACKUP_DIR, entry), { force: true })
        )
      );
    } catch {
      // Backups are best-effort; never fail a write because pruning failed.
    }
  }

  /**
   * Takes a snapshot, unless this write is marked low-risk.
   *
   * Likes and read-marks fire constantly and cannot lose meaningful data, so
   * snapshotting them would only churn the retention window. Structural writes
   * (profile, invites, asks, experiences, imports) always snapshot.
   */
  async function write(next: T, reason: string) {
    await fs.mkdir(DATA_DIR, { recursive: true });
    if (reason !== "low") await snapshot(reason);
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(next, null, 2), "utf8");
    await fs.rename(tmp, file);
    const stat = await fs.stat(file);
    cache = { mtimeMs: stat.mtimeMs, data: next };
  }

  function mutate<R>(
    updater: (draft: T) => { data: T; result: R } | { error: string },
    options2: { lowRisk?: boolean } = {}
  ): Promise<R> {
    const run = chain.then(async () => {
      if (quarantined && !(await fileIsHealthy())) {
        throw new StoreCorruptError(quarantined);
      }
      const current = await read();
      const draft: T = JSON.parse(JSON.stringify(current));
      const outcome = updater(draft);
      if ("error" in outcome) throw new Error(outcome.error);
      await write(outcome.data, options2.lowRisk ? "low" : "write");
      return outcome.result;
    });
    chain = run.catch(() => undefined);
    return run;
  }

  /** After a manual restore the file is healthy again; clear the lock. */
  async function fileIsHealthy(): Promise<boolean> {
    try {
      const raw = await fs.readFile(file, "utf8");
      options.normalise(JSON.parse(raw));
      quarantined = null;
      return true;
    } catch {
      return false;
    }
  }

  return {
    file,
    read,
    mutate,
    /**
     * Wholesale replacement (import / restore). Runs through the same write
     * chain so it cannot interleave with a concurrent mutate and produce a
     * file that is neither the import nor the edit.
     */
    replace(next, reason = "replace") {
      const run = chain.then(async () => {
        await fs.mkdir(DATA_DIR, { recursive: true });
        // Replacing is the one write that must never be blocked by a corrupt
        // file: the caller is restoring from a backup on purpose.
        quarantined = null;
        await snapshot(reason);
        const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(next, null, 2), "utf8");
        await fs.rename(tmp, file);
        const stat = await fs.stat(file);
        cache = { mtimeMs: stat.mtimeMs, data: next };
      });
      chain = run.catch(() => undefined);
      return run;
    },
  };
}

/** Files in the backup directory for one collection, newest first. */
export async function listSnapshots(name: string): Promise<
  { file: string; size: number; at: string }[]
> {
  try {
    const entries = await fs.readdir(BACKUP_DIR);
    const rows = await Promise.all(
      entries
        .filter((entry) => entry.startsWith(`${name}.`) && entry.endsWith(".json"))
        .map(async (entry) => {
          const full = path.join(BACKUP_DIR, entry);
          const stat = await fs.stat(full);
          return { file: entry, size: stat.size, at: stat.mtime.toISOString() };
        })
    );
    return rows.sort((a, b) => b.file.localeCompare(a.file));
  } catch {
    return [];
  }
}

export async function readSnapshot(entry: string): Promise<string> {
  if (entry.includes("/") || entry.includes("\\") || entry.includes("..")) {
    throw new Error("备份文件名不合法");
  }
  return fs.readFile(path.join(BACKUP_DIR, entry), "utf8");
}

export async function makeSnapshotNow(name: string): Promise<string | null> {
  const target = path.join(BACKUP_DIR, `${name}.${stamp()}.json`);
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
    await fs.copyFile(dataPath(name), target);
    return path.basename(target);
  } catch {
    return null;
  }
}
