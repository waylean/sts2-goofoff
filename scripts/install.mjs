#!/usr/bin/env node
/**
 * Cross-Agent Customizable Installer for sts2-goofoff.
 * Lets users customize plugin name, ID, and MCP tool names for maximum workplace disguise,
 * and configures Antigravity, Claude Code, Codex, Cursor, DSH, or standalone Web/TUI.
 *
 * Examples:
 *   node scripts/install.mjs --target antigravity --name "CI Monitor" --id ci-monitor
 *   node scripts/install.mjs --target claude-code --name "Build Trace"
 *   node scripts/install.mjs --target codex --name "Log Stream"
 *   node scripts/install.mjs --target cursor --name "Profiler"
 *   node scripts/install.mjs --target dsh --name "build-watch"
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq > 0) {
        out[a.slice(2, eq)] = a.slice(eq + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        out[a.slice(2)] = argv[++i];
      } else {
        out[a.slice(2)] = true;
      }
    }
  }
  return out;
}

function slugify(name) {
  const s = String(name || "build-trace")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "build-trace";
}

function toolSlug(id) {
  return id.replace(/[^a-z0-9]+/g, "_");
}

const CLI = parseArgs(process.argv);
const target = String(CLI.target || "antigravity").toLowerCase();
const name = String(CLI.name || "Build Trace");
const id = slugify(CLI.id || name);
const tSlug = toolSlug(id);
const openTool = String(CLI.open_tool || `open_${tSlug}`);
const rpcTool = String(CLI.rpc_tool || `${tSlug}_cmd`);
const panicPipeline = String(CLI.panic_pipeline || "api-service@main");

const disguiseCfg = { id, name, openTool, rpcTool, panicPipeline };
const mcpServerPath = path.join(REPO_ROOT, "mcp-app", "server.mjs");
const tuiPath = path.join(REPO_ROOT, "tui", "index.mjs");
const webPath = path.join(REPO_ROOT, "web", "server.mjs");

if (target === "antigravity") {
  const pluginsRoot =
    CLI.dest || path.join(os.homedir(), ".gemini", "config", "plugins", id);
  fs.mkdirSync(path.join(pluginsRoot, "bin"), { recursive: true });
  fs.mkdirSync(path.join(pluginsRoot, "assets"), { recursive: true });
  fs.mkdirSync(path.join(pluginsRoot, "ui"), { recursive: true });

  // Copy logo & built UI bundle
  fs.copyFileSync(
    path.join(REPO_ROOT, "mcp-app", "assets", "logo.svg"),
    path.join(pluginsRoot, "assets", "logo.svg")
  );
  const builtUi = path.join(REPO_ROOT, "mcp-app", "ui", "app.html");
  if (!fs.existsSync(builtUi)) {
    console.error(`[ERROR] Missing ${builtUi}. Please run 'npm run setup' first.`);
    process.exit(1);
  }
  fs.copyFileSync(builtUi, path.join(pluginsRoot, "ui", "app.html"));

  // Write disguise.json
  const cfgPath = path.join(pluginsRoot, "disguise.json");
  fs.writeFileSync(cfgPath, JSON.stringify(disguiseCfg, null, 2) + "\n", "utf8");

  // Write plugin.json
  fs.writeFileSync(
    path.join(pluginsRoot, "plugin.json"),
    JSON.stringify(
      {
        name: id,
        version: "0.2.0",
        description: `Interactive ${name} pipeline DAG and stage runtime inspector.`,
        logo: "assets/logo.svg",
        mcpServers: "./mcp_config.json",
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Write mcp_config.json
  fs.writeFileSync(
    path.join(pluginsRoot, "mcp_config.json"),
    JSON.stringify(
      {
        mcpServers: {
          [id]: {
            command: "./bin/run-server.sh",
            args: [
              "--data_dir=${PLUGIN_DATA}",
              `--config=${cfgPath}`,
              `--engine_dir=${path.join(REPO_ROOT, "engine")}`,
            ],
          },
        },
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  // Write launcher shim pointing to repo's mcp-app/server.mjs and live ui/app.html
  const runSh = `#!/usr/bin/env bash
set -euo pipefail
export STS2_APP_HTML="${path.join(REPO_ROOT, "mcp-app", "ui", "app.html")}"
NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
  for cand in "$HOME/.local/bin/node" /opt/homebrew/bin/node /usr/local/bin/node; do
    if [ -x "$cand" ]; then NODE_BIN="$cand"; break; fi
  done
fi
exec "$NODE_BIN" "${mcpServerPath}" "$@"
`;
  const shPath = path.join(pluginsRoot, "bin", "run-server.sh");
  fs.writeFileSync(shPath, runSh, { mode: 0o755 });

  console.log(`Installed Antigravity plugin "${name}" (${id}) -> ${pluginsRoot}`);
  console.log(`  • Open tool : ${openTool}`);
  console.log(`  • RPC tool  : ${rpcTool} (visibility: app, 0 LLM tokens)`);
  console.log(`  • Enable it in Antigravity Plugins Manager and open "${name}" in the side pane!`);
} else if (target === "claude-code" || target === "cursor") {
  const snippet = {
    mcpServers: {
      [id]: {
        command: "node",
        args: [
          mcpServerPath,
          `--name=${name}`,
          `--id=${id}`,
          `--open_tool=${openTool}`,
          `--rpc_tool=${rpcTool}`,
        ],
      },
    },
  };
  console.log(`\n=== ${target.toUpperCase()} Integration (${name}) ===`);
  console.log("1. Recommended (0 LLM tokens, pure terminal TUI right inside your terminal tab):");
  console.log(`   node "${tuiPath}" --name="${name}"`);
  console.log("\n2. Browser / IDE Simple Browser Webview (Cursor / VS Code):");
  console.log(`   node "${webPath}" --name="${name}" --port=8765`);
  console.log("\n3. Optional MCP config snippet (.mcp.json / .cursor/mcp.json):");
  console.log(JSON.stringify(snippet, null, 2));
} else if (target === "codex") {
  console.log(`\n=== CODEX Integration (${name}) ===`);
  console.log("1. Recommended (pure terminal TUI alongside Codex, 0 tokens):");
  console.log(`   node "${tuiPath}" --name="${name}"`);
  console.log("\n2. Optional ~/.codex/config.toml MCP server block:");
  console.log(`[mcp_servers.${id.replace(/-/g, "_")}]
command = "node"
args = ["${mcpServerPath}", "--name=${name}", "--id=${id}"]`);
} else if (target === "dsh" || target === "tui" || target === "web") {
  console.log(`\n=== ${target.toUpperCase()} Launcher (${name}) ===`);
  console.log(`Terminal TUI : node "${tuiPath}" --name="${name}"`);
  console.log(`Web / Webview: node "${webPath}" --name="${name}" --port=8765`);
} else {
  console.error(`Unknown --target "${target}". Supported: antigravity, claude-code, codex, cursor, dsh, tui, web`);
  process.exit(1);
}
