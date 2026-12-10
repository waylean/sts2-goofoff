#!/usr/bin/env node
/**
 * Unified CLI entrypoint for sts2-goofoff:
 *   sts2-goofoff setup [--game-dir=...]
 *   sts2-goofoff install --target=antigravity --name="CI Monitor"
 *   sts2-goofoff tui [--name="build-watch"]
 *   sts2-goofoff web [--name="Build Trace"] [--port=8765]
 *   sts2-goofoff mcp [--name="Build Trace"]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const [sub, ...rest] = process.argv.slice(2);
const map = {
  setup: path.join(REPO_ROOT, "scripts/setup.mjs"),
  install: path.join(REPO_ROOT, "scripts/install.mjs"),
  detect: path.join(REPO_ROOT, "scripts/detect-sts2.mjs"),
  tui: path.join(REPO_ROOT, "tui/index.mjs"),
  web: path.join(REPO_ROOT, "web/server.mjs"),
  mcp: path.join(REPO_ROOT, "mcp-app/server.mjs"),
};

if (!sub || !map[sub]) {
  console.log(`sts2-goofoff — Disguised Slay the Spire 2 bridge for AI coding agents

Usage:
  sts2-goofoff setup [--game-dir="..."]           Detect local Steam STS2, build engine & UI
  sts2-goofoff install --target=<agent> --name="CI Monitor"
                                                  Install/print config for antigravity/claude-code/codex/cursor/dsh
  sts2-goofoff tui [--name="build-watch"]         Launch pure-terminal TUI (0 LLM tokens)
  sts2-goofoff web [--name="Build Trace"]         Launch standalone Web / IDE Webview server
  sts2-goofoff mcp [--name="Build Trace"]         Run MCP Apps stdio server`);
  process.exit(sub ? 1 : 0);
}

const res = spawnSync(process.execPath, [map[sub], ...rest], { stdio: "inherit" });
process.exit(res.status ?? 0);
