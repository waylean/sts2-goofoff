#!/usr/bin/env node
/**
 * Standalone Browser & IDE Webview server for sts2-goofoff.
 * Works with Cursor / VS Code Simple Browser / DSH / any browser — zero Python needed.
 *
 * Usage:
 *   node web/server.mjs [--port=8765] [--name="Build Trace"] [--theme=dark]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HeadlessEngine } from "../shared/engine-session.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const out = {};
  for (const a of argv.slice(2)) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const CLI = parseArgs(process.argv);
const PORT = Number(CLI.port || process.env.PORT || 8765);
const HOST = CLI.host || "127.0.0.1";
const NAME = CLI.name || process.env.STS2_DISGUISE_NAME || "Build Trace";
const PANIC_PIPELINE = CLI.panic_pipeline || "api-service@main";
const HTML_PATH = path.join(REPO_ROOT, "web/dist/index.html");

const engine = new HeadlessEngine({
  dataDir: CLI.data_dir,
  engineDir: CLI.engine_dir,
  lang: CLI.lang,
  disguise: { name: NAME, panicPipeline: PANIC_PIPELINE },
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    if (!fs.existsSync(HTML_PATH)) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Web UI bundle not built yet. Run: npm run setup");
      return;
    }
    let html = fs.readFileSync(HTML_PATH, "utf8");
    const theme = url.searchParams.get("theme") || CLI.theme || "";
    const inject = `<script>window.__GOOFOFF_CONFIG__=${JSON.stringify({
      name: NAME,
      transport: "http",
      theme,
      panicPipeline: PANIC_PIPELINE,
    })};</script>`;
    html = html.replace("</head>", `${inject}</head>`);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(html);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/cmd") {
    let body = "";
    for await (const chunk of req) body += chunk;
    try {
      const payload = JSON.parse(body || "{}");
      const out = await engine.handleCommand(payload);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(out || {}));
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ type: "error", message: err.message }));
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, name: NAME }));
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

function shutdown() {
  engine.shutdown();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

server.listen(PORT, HOST, () => {
  console.log(`[${NAME}] Webview server listening at http://${HOST}:${PORT}`);
  console.log(`  • Tip: open in browser or IDE Simple Browser (append ?theme=light or ?theme=dark)`);
});
