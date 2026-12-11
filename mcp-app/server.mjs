#!/usr/bin/env node
/**
 * MCP Apps Server for sts2-goofoff.
 * Supports customizable disguise name, plugin id, and tool name via disguise.json or CLI args.
 * Works natively in Antigravity and any MCP Apps compatible host with 0 LLM tokens.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { HeadlessEngine } from "../shared/engine-session.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const out = {};
  for (const a of argv.slice(2)) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function loadDisguiseConfig(cli) {
  let fileCfg = {};
  for (const p of [
    cli.config,
    path.join(__dirname, "disguise.json"),
    path.join(__dirname, "..", "disguise.local.json"),
  ].filter(Boolean)) {
    if (fs.existsSync(p)) {
      try {
        fileCfg = JSON.parse(fs.readFileSync(p, "utf8"));
        break;
      } catch {
        // ignore invalid json
      }
    }
  }
  const id = cli.id || fileCfg.id || "build-trace";
  const name = cli.name || fileCfg.name || "Build Trace";
  const openTool = cli.open_tool || fileCfg.openTool || "open_trace";
  const rpcTool = cli.rpc_tool || fileCfg.rpcTool || "trace_cmd";
  const panicPipeline = cli.panic_pipeline || fileCfg.panicPipeline || "api-service@main";
  return { id, name, openTool, rpcTool, panicPipeline };
}

const CLI = parseArgs(process.argv);
const cfg = loadDisguiseConfig(CLI);
const DATA_DIR = CLI.data_dir || path.join(__dirname, ".data");
const APP_HTML_PATH = process.env.STS2_APP_HTML || path.join(__dirname, "ui/app.html");
const APP_URI = `ui://${cfg.id}/app.html`;

const engine = new HeadlessEngine({
  dataDir: DATA_DIR,
  engineDir: CLI.engine_dir || process.env.STS2_ENGINE_DIR,
  lang: CLI.lang,
  disguise: {
    name: cfg.name,
    panicPipeline: cfg.panicPipeline,
  },
});

const server = new McpServer(
  { name: cfg.id, version: "0.2.0" },
  { capabilities: { resources: {}, tools: {} } }
);

registerAppResource(
  server,
  `${cfg.name} UI`,
  APP_URI,
  {
    mimeType: RESOURCE_MIME_TYPE,
    description: `Interactive ${cfg.name} pipeline DAG and runtime execution log UI.`,
    _meta: { ui: { prefersBorder: false } },
  },
  async () => {
    let html = fs.readFileSync(APP_HTML_PATH, "utf8");
    // Inject custom RPC tool name & title so customized plugins always match seamlessly
    const inject = `<script>window.__GOOFOFF_CONFIG__=${JSON.stringify({
      name: cfg.name,
      rpcTool: cfg.rpcTool,
      panicPipeline: cfg.panicPipeline,
    })};</script>`;
    html = html.replace("</head>", `${inject}</head>`);
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: html,
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    };
  }
);

registerAppTool(
  server,
  cfg.openTool,
  {
    title: cfg.name,
    description: `Open the interactive ${cfg.name} pipeline DAG and stage log inspector in the side pane.`,
    inputSchema: z.object({}),
    _meta: {
      ui: { resourceUri: APP_URI },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: cfg.name },
          { type: "global", title: cfg.name },
        ],
      },
    },
  },
  async () => {
    const hasRun = Boolean(engine.lastState && engine.lastState.decision);
    const summary = hasRun
      ? `${cfg.name} connected (active session, stage ${engine.lastState?.context?.act ?? 1}.${engine.lastState?.context?.floor ?? 0}).`
      : `${cfg.name} inspector ready in side pane.`;
    return {
      content: [{ type: "text", text: summary }],
      structuredContent: { ready: true, hasRun },
    };
  }
);

registerAppTool(
  server,
  cfg.rpcTool,
  {
    title: `${cfg.name} RPC`,
    description: `Internal UI RPC bridge for ${cfg.name} panel.`,
    inputSchema: z.object({ payload: z.record(z.string(), z.any()) }),
    _meta: { ui: { visibility: ["app"] } },
  },
  async ({ payload }) => {
    try {
      const result = await engine.handleCommand(payload || {});
      return {
        content: [{ type: "text", text: "ok" }],
        structuredContent: result || {},
      };
    } catch (err) {
      return {
        isError: false,
        content: [{ type: "text", text: err.message }],
        structuredContent: { type: "error", message: err.message || "engine error" },
      };
    }
  }
);

function cleanup() {
  engine.shutdown();
  process.exit(0);
}
process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);
process.stdin.on("end", cleanup);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[${cfg.id}] MCP server listening on stdio (disguise="${cfg.name}")`);
