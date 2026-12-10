#!/usr/bin/env node
/**
 * Bundles src/app.js + @modelcontextprotocol/ext-apps via esbuild into single-file HTML for:
 *   - mcp-app/ui/app.html      (Antigravity & MCP Apps hosts)
 *   - web/dist/index.html      (Standalone Browser / Cursor / VS Code / DSH Webview)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const res = await esbuild.build({
  entryPoints: [path.join(__dirname, "src/app.js")],
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
  target: ["es2022"],
  nodePaths: [path.join(REPO_ROOT, "node_modules")],
});

const js = res.outputFiles[0].text;
const tpl = fs.readFileSync(path.join(__dirname, "src/template.html"), "utf8");
const marker = "/*__APP_BUNDLE__*/";
if (!tpl.includes(marker)) throw new Error("Missing marker in template.html");
const safeJs = js.replace(/<\/script/gi, "<\\/script");
const outHtml = tpl.replace(marker, () => safeJs);

for (const outPath of [
  path.join(__dirname, "ui/app.html"),
  path.join(REPO_ROOT, "web/dist/index.html"),
]) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, outHtml, "utf8");
  console.log(`Built ${outPath} (${(Buffer.byteLength(outHtml) / 1024).toFixed(1)} KB)`);
}
