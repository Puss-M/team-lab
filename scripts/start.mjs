#!/usr/bin/env node
/**
 * Starts the standalone server with static assets in place.
 *
 * `output: "standalone"` deliberately omits `.next/static` and `public` from the
 * emitted bundle: in production the deploy script copies them in. Running
 * `node .next/standalone/server.js` directly from a fresh build therefore serves
 * unstyled HTML — which looks exactly like a broken site and wastes hours.
 *
 * This wrapper copies the missing assets into the bundle, then starts the server.
 */
import { cp, access, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { constants } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(root, ".next", "standalone");

async function exists(target) {
  try {
    await access(target, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(path.join(standalone, "server.js")))) {
  // Next may nest the bundle under the repo folder name.
  const nested = path.join(standalone, path.basename(root), "server.js");
  if (!(await exists(nested))) {
    console.error(
      "找不到 .next/standalone/server.js。先运行 npm run build，并确认 next.config 里仍是 output: \"standalone\"。"
    );
    process.exit(1);
  }
}

const bundle = (await exists(path.join(standalone, "server.js")))
  ? standalone
  : path.join(standalone, path.basename(root));

// Copy the assets the standalone bundle leaves out.
const copies = [
  [path.join(root, ".next", "static"), path.join(bundle, ".next", "static")],
  [path.join(root, "public"), path.join(bundle, "public")],
  [path.join(root, "content"), path.join(bundle, "content")],
  [path.join(root, "data"), path.join(bundle, "data")],
];
for (const [from, to] of copies) {
  if (!(await exists(from))) continue;
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to, { recursive: true, force: true });
}

const child = spawn(process.execPath, [path.join(bundle, "server.js")], {
  stdio: "inherit",
  env: process.env,
});
child.on("exit", (code) => process.exit(code ?? 0));
