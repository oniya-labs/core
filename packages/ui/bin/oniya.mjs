#!/usr/bin/env node
// Thin zero-dependency launcher for the prebuilt Oniya Go binary.
// Supports Linux (x64, arm64, armv7), Android/Termux (arm64), macOS (x64, arm64), and Windows (x64).

import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
const VERSION = pkg.version;
const REPO = "oniya-labs/core";

function resolveAsset() {
  const { platform, arch } = process;
  if (platform === "linux" && arch === "x64") return "oniya-linux-amd64";
  if (platform === "linux" && arch === "arm64") return "oniya-linux-arm64";
  if (platform === "linux" && arch === "arm") return "oniya-linux-armv7";
  if (platform === "android" && arch === "arm64") return "oniya-android-arm64";
  if (platform === "darwin" && arch === "arm64") return "oniya-darwin-arm64";
  if (platform === "darwin" && arch === "x64") return "oniya-darwin-amd64";
  if (platform === "win32" && arch === "x64") return "oniya-windows-amd64.exe";
  throw new Error(`Unsupported platform: ${platform}/${arch}`);
}

function cacheDir() {
  if (process.platform === "win32") {
    return path.join(process.env.LOCALAPPDATA || os.homedir(), "oniya", VERSION);
  }
  const base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
  return path.join(base, "oniya", VERSION);
}

function fetchBuffer(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "oniya-npm-launcher" } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
          res.resume();
          resolve(fetchBuffer(res.headers.location, redirects - 1));
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
          return;
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      })
      .on("error", reject);
  });
}

async function ensureBinary() {
  if (process.env.ONIYA_BIN) return process.env.ONIYA_BIN;

  const asset = resolveAsset();
  const dir = cacheDir();
  const binPath = path.join(dir, asset);
  if (fs.existsSync(binPath)) return binPath;

  const baseUrl = `https://github.com/${REPO}/releases/download/v${VERSION}`;
  process.stderr.write(`oniya: downloading ${asset} (v${VERSION})...\n`);

  const [binBuf, sumsBuf] = await Promise.all([
    fetchBuffer(`${baseUrl}/${asset}`),
    fetchBuffer(`${baseUrl}/checksums.txt`),
  ]);

  const expectedLine = sumsBuf
    .toString("utf8")
    .split(/\r?\n/)
    .find((line) => line.trim().endsWith(`  ${asset}`) || line.trim().endsWith(` ${asset}`));

  if (!expectedLine) {
    throw new Error(`Checksum entry missing for ${asset} in checksums.txt`);
  }
  const expectedHash = expectedLine.trim().split(/\s+/)[0].toLowerCase();
  const actualHash = crypto.createHash("sha256").update(binBuf).digest("hex");
  if (actualHash !== expectedHash) {
    throw new Error(`SHA-256 mismatch for ${asset} (expected ${expectedHash}, got ${actualHash})`);
  }

  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${binPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, binBuf, { mode: 0o755 });
  fs.renameSync(tmpPath, binPath);
  return binPath;
}

async function main() {
  const binPath = await ensureBinary();
  const result = spawnSync(binPath, process.argv.slice(2), { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 0);
}

main().catch((err) => {
  process.stderr.write(`oniya: ${err.message}\n`);
  process.exit(1);
});
