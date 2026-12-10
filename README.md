# sts2-goofoff

> **Play your legitimate local copy of *Slay the Spire 2* inside any AI Coding Agent** — disguised as a native `Build Trace` / `CI Monitor` dev panel. **Zero LLM tokens**, **zero hardcoded game data**, **deterministic hover RNG preview**, **step-by-step undo**, and an **instant `Esc` boss key**.

[中文说明](#中文说明) · [Architecture](#architecture) · [Quick Start](#quick-start) · [Multi-Agent Setup](#multi-agent-custom-disguise) · [Disclaimer](#disclaimer)

---

## Preview

| Neow's Bones RNG Hover Peek (2 Relics + Curse + Enchantment) | Interactive SVG Topology Map (Route Highlight + DP Stats) |
| :---: | :---: |
| ![Neow's Bones Peek](video-assets/02_neows_bones_peek_dark.png) | ![SVG Topology Map](video-assets/03_svg_map_route_dark.png) |

| Combat + Live Draw/Shuffle Peek | Instant `Esc` Boss Key (CI/CD Build Log) |
| :---: | :---: |
| ![Combat Peek](video-assets/04_combat_hand_peek_dark.png) | ![Boss Key](video-assets/05_boss_key_esc_dark.png) |

| Universal Pure-Terminal TUI (Claude Code / Codex / DSH) | 6 Characters incl. Fool + A10 Setup |
| :---: | :---: |
| ![Terminal TUI](video-assets/06_tui_terminal.svg) | ![Setup Fool A10](video-assets/01_setup_fool_a10_dark.png) |

---

## Highlights

- **Pure-Converter Engine Bridge (100% Dynamic, Zero Copyrighted Assets)**
  - Reflects directly from your legally installed Steam `sts2.dll` and extracts official EN/ZH localization locally from your `.pck`.
  - Automatically supports **all 6 characters** (Ironclad, Silent, Regent, Necrobinder, Defect, **Fool** with Arrows), **4 game modes** (Standard / Daily / Dread / Blitz), **A0–A10 Ascension** (default A10), and **16 custom modifiers**.
  - **Auto-Sync on Steam Updates**: Compares the Steam `sts2.dll` & `.pck` fingerprint on startup (0ms when unchanged) and silently re-syncs DLLs, localization tables, headless patches, and `Sts2Headless.dll` whenever Steam updates the game (set `STS2_AUTO_SYNC=0` to opt out). Tested on **Slay the Spire 2 v0.114.0 (Early Access)**.
- **Always-On Combat Pile Viewer + Zero-Typing Hover RNG Preview**
  - Compact `queue` bar above your hand displays live **draw pile order**, **post-shuffle order**, **discard pile**, and **exhaust pile** — click `[抽/弃/耗]` or press `p` to expand the full hoverable drawer; auto-refreshes after every card played.
  - Docked cleanly on the right edge so it never occludes hand cards or event choices.
  - Clones RNG/Odds non-destructively for **100% exact prediction**:
    - **Combat**: Draw pile order, post-shuffle order, exhaust pile, draw hand cards, **13+ potions** (Attack/Skill/Power/Colorless, Cosmic Concoction, Snecko Oil w/ exact costs, Entropic Brew, Distilled Chaos, etc.).
    - **Neow / Ancient / Shop Relics & Events**: **Neow's Bones** (exact 2 Neow relics + exact random Curse + rolled relic HoverTips), Lost Coffer (3 cards + potion), Kaleidoscope (2 cross-char packs), Leafy Poultice, Phial Holster, Large/Small Capsule, Toy Box, Lead Paperweight, Scroll Boxes, Arcane Scroll, Hefty Tablet, Sea Glass, Orrery, Pandora's Box, Calling Bell, Alchemical Coffer, Cauldron, Glass Eye, Sand Castle, Beautiful Bracelet, and sequential transform chains.
    - **Universal `HoverTips`**: Automatically expands Curse cards (with localized `Unplayable`/`Ethereal`/`Eternal` keyword descriptions), special cards, fixed potions (e.g. Ambergris), and Enchantments (e.g. Glam).
- **3-Tier Deterministic Undo**
  - `u` undo last card/action (via Warm Standby `.NET` worker + deterministic action replay), `r` restart current combat/room, `b` rollback to map.
- **Multi-Agent + Custom Workplace Disguise**
  - **Antigravity Native MCP App** (`visibility: ["app"]`, **0 LLM tokens**, auto-syncs host light/dark theme).
  - **Universal Browser / IDE Webview** (Cursor, VS Code Simple Browser, Windsurf, DSH — zero Python dependency).
  - **Universal Pure-Terminal TUI** (Claude Code, Codex, DSH, tmux, SSH — split-pane live RNG inspector).
  - Customize the disguise name to anything you like (`Build Trace`, `CI Monitor`, `Log Stream`, `Profiler`, etc.).

---

## Architecture

![Architecture](video-assets/08_architecture.svg)

---

## Quick Start

### Requirements
- A legally purchased Steam copy of **Slay the Spire 2** installed on your machine
- **.NET 9 SDK** (`dotnet`)
- **Node.js 20+**

### 1. Clone & Setup (Auto-Detects Local Steam STS2)

```bash
git clone https://github.com/<your-username>/sts2-goofoff.git
cd sts2-goofoff
npm install
npm run setup
```

`npm run setup` will automatically:
1. Locate your local Steam *Slay the Spire 2* installation (or pass `-- --game-dir "/path/to/Slay the Spire 2"` / set `STS2_GAME_DIR`).
2. Copy required DLL references into gitignored `engine/lib/` and apply minimal headless compatibility patches to that local copy only.
3. Extract official EN/ZH localization tables from your local `.pck` into gitignored `engine/localization_*`.
4. Compile `Sts2Headless` (.NET 9 Release) and bundle the unified UI (`mcp-app/ui/app.html` + `web/dist/index.html`).

---

## Multi-Agent Custom Disguise

### Antigravity (Native Side-Pane MCP App · 0 LLM Tokens)
```bash
# Default disguise ("Build Trace")
node scripts/install.mjs --target antigravity --name "Build Trace"

# Or customize to any tool name you prefer!
node scripts/install.mjs --target antigravity --name "CI Monitor" --id ci-monitor
```
Enable the plugin in Antigravity Plugins Manager and open your disguised panel in the side pane.

### Claude Code / Codex / DSH (Pure Terminal TUI · 0 LLM Tokens)
```bash
npm run tui
# Or with custom disguise title:
node tui/index.mjs --name "build-watch"
```

### Cursor / VS Code Simple Browser / Any Browser (Standalone Webview)
```bash
npm run web
# Or customize port & disguise name:
node web/server.mjs --port=8765 --name="Profiler"
# Open http://127.0.0.1:8765  (supports ?theme=light and ?theme=dark)
```

### Print Agent Config Snippets
```bash
node scripts/install.mjs --target claude-code --name "CI Monitor"
node scripts/install.mjs --target codex --name "Log Stream"
node scripts/install.mjs --target cursor --name "Profiler"
```

---

## Keybindings

| Key | Action |
| :---: | :--- |
| `1–9` | Play card / choose option / enter map node |
| `e` / `Space` | End turn |
| `t` | Cycle enemy target |
| `u` | **Undo last card / step** (deterministic replay) |
| `r` | Restart current combat / room |
| `b` | Rollback to map |
| `m` / `p` / `d` | Full SVG map / pile peek / deck |
| `n` | New run setup (6 chars, 4 modes, A0–A10) |
| **`Esc`** | **Instant Boss Key** (switches to passing CI/CD build log) |

---

## 中文说明

**`sts2-goofoff`** 是一个面向 AI Coding Agent 的《杀戮尖塔 2》伪装桥接工具：

- **原生隐藏体验**：可作为 Antigravity 侧边栏 MCP App（默认伪装为 `Build Trace`，支持 `--name` 任意自定义伪装名），也提供 **纯终端 TUI**（Claude Code / Codex / DSH / tmux 直接跑）与 **独立 Webview**（Cursor / VS Code Simple Browser）。全程本地直连，**0 LLM Token 消耗**，按 `Esc` 0.1 秒切回 CI/CD 编译监控界面。
- **100% 本体动态提取 & Steam 更新无感自同步**：不硬编码游戏数值、不分发任何游戏 DLL 或素材。`npm run setup` 自动定位你本机的 Steam 正版《杀戮尖塔 2》，完整同步全部 **6 个角色（含愚者）**、4 种模式、A0–A10 进阶与中英文本地化；此后每次启动自动比对 Steam `sts2.dll` 与 `.pck` 指纹（未更新时 0ms 放行，检测到 Steam 更新后静默自动重同步，设 `STS2_AUTO_SYNC=0` 可关闭）。已实测兼容 **Slay the Spire 2 v0.114.0 (Early Access)**。
- **战斗常驻牌堆组件 + 零输入悬停确定性 RNG 透视**：手牌上方常驻 `queue` 栏直接展示实时抽牌顺序与跨洗牌预览，点击 `[抽/弃/耗]` 或按 `p` 可随时展开完整牌堆抽屉并自动随出牌同步；鼠标悬停即可在最右侧无遮挡查看 13+ 种随机药水、**涅奥骨骰（2 件涅奥遗物 + 诅咒 + 附魔详情）**、失物盒、万花筒、树叶药膏、大小扭蛋/玩具箱、铅制镇纸、卷轴箱、变化牌顺序推演，以及全部诅咒/专属牌/附魔词条解释。
- **三档撤回与可视化地图**：`u` 逐张撤回、`r` 重打本场、`b` 回退地图；重构终端风 SVG 拓扑地图，亮青色 `[+]` 标识休息处，悬停路线自动高亮并统计精英/火堆/商店数。

---

## Credits & License

- Released under the [MIT License](LICENSE).
- The headless Godot stub layer and initial simulator harness under `engine/src/` build upon [sts2-cli](https://github.com/wuhao21/sts2-cli) (MIT License).

## Disclaimer

This project is an independent, unofficial UI/accessibility bridge. **This repository contains ZERO game binaries (`sts2.dll`), textures, audio, `.pck` archives, or copyrighted game text from *Slay the Spire 2*.** You must own and install a legitimate Steam copy of *Slay the Spire 2* locally to build and run it.
