<div align="center">

<img src="video-assets/00_banner.svg" alt="sts2-goofoff banner" width="920" />

<br />

<h3>Play your legitimate Steam copy of <em>Slay the Spire 2</em> inside any AI Coding Agent — disguised as a native <code>Build Trace</code> / <code>CI Monitor</code> dev panel</h3>

<p>
  <a href="README.md">简体中文</a> &nbsp;|&nbsp;
  <a href="README.en.md"><strong>English</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Slay%20the%20Spire%202-v0.114.0%20EA-f97316?style=flat-square" alt="STS2 Version" />
  <img src="https://img.shields.io/badge/LLM%20Tokens-0%20Zero-22c55e?style=flat-square" alt="0 LLM Tokens" />
  <img src="https://img.shields.io/badge/Assets-0%20Copyrighted%20Files-38bdf8?style=flat-square" alt="Pure Converter" />
  <img src="https://img.shields.io/badge/Agents-Antigravity%20%7C%20Claude%20Code%20%7C%20Codex%20%7C%20Cursor%20%7C%20DSH-a855f7?style=flat-square" alt="Multi-Agent" />
  <img src="https://img.shields.io/badge/License-MIT-eab308?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#-preview">Preview</a> ·
  <a href="#-highlights">Highlights</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-multi-agent-support">Multi-Agent</a> ·
  <a href="#-keybindings">Keybindings</a> ·
  <a href="#-credits--disclaimer">Disclaimer</a>
</p>

</div>

---

> **TL;DR**: While your AI coding agent runs tests or waits on CI, open **`Build Trace`** in your side pane — it looks like a native pipeline DAG & stage logger, while running **100% real *Slay the Spire 2* directly against your local Steam `sts2.dll`**. Hit **`Esc`** to snap instantly to a green CI/CD build log. **Zero LLM tokens.**

---

## 👀 Preview

<table>
  <tr>
    <td width="50%" align="center">
      <b>Combat + Always-On Pile Order & Lethal HP Indicators</b><br />
      <img src="video-assets/04_combat_hand_peek_dark.png" alt="Combat Peek" />
    </td>
    <td width="50%" align="center">
      <b>Press <code>Esc</code> · Instant Passing CI/CD Boss Key</b><br />
      <img src="video-assets/05_boss_key_esc_dark.png" alt="Boss Key" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <b>Zero-Typing Hover RNG Peek (Neow's Bones: 2 Relics + Curse + Enchant)</b><br />
      <img src="video-assets/02_neows_bones_peek_dark.png" alt="Neow's Bones Peek" />
    </td>
    <td width="50%" align="center">
      <b>Terminal SVG Topology Map (Hover Route Highlight + DP Stats)</b><br />
      <img src="video-assets/03_svg_map_route_dark.png" alt="SVG Topology Map" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <b>Pure-Terminal TUI (Claude Code / Codex / DSH / tmux)</b><br />
      <img src="video-assets/06_tui_terminal.svg" alt="Terminal TUI" />
    </td>
    <td width="50%" align="center">
      <b>All 6 Characters (incl. Fool) · 4 Modes · Default A10 Setup</b><br />
      <img src="video-assets/01_setup_fool_a10_dark.png" alt="Setup Fool A10" />
    </td>
  </tr>
</table>

---

## ✨ Highlights

### 1. Pure-Converter Engine Bridge + Seamless Steam Auto-Sync
- **Zero Hardcoded Data, Zero Copyrighted Assets**: This repo ships zero game DLLs, textures, audio, or game text. `npm run setup` reads directly from your legitimate local Steam copy of *Slay the Spire 2* (`sts2.dll`) and extracts official EN/ZH localization locally from your `.pck`.
- **Full Gameplay Parity**: Dynamically reflects **all 6 characters** (Ironclad, Silent, Regent, Necrobinder, Defect, **Fool** with Arrows), **4 game modes** (Standard / Daily / Dread / Blitz), **A0–A10 Ascension** (default A10), **16 custom modifiers**, Act 2/3 Ancients, and the Act 3 `The Architect` epilogue.
- **Automatic Steam Update Sync**: Checks the local Steam `sts2.dll` & `.pck` fingerprint on startup (**0ms overhead** when unchanged) and silently re-syncs DLLs, localization tables, headless patches, and `Sts2Headless.dll` whenever Steam updates the game (set `STS2_AUTO_SYNC=0` to disable).

### 2. Always-On Combat Pile Viewer + Zero-Typing Hover RNG Preview
- **Live `queue` Bar Above Hand**: Displays your exact upcoming **draw pile order** (`▸` marks the next card, seamlessly continuing with `↻` **post-shuffle order** near the bottom of the deck). Click `[Draw / Discard / Exhaust]` or press `p` to toggle the hoverable drawer; auto-refreshes after every card played.
- **Combat Clarity**: Color-coded lethal HP bars (Poison / Doom / Full-Hand / Hover-Card lethal), incoming total attack vs. block summary, rarity colors, `+` upgrade badges, Enchantment & Replay tags.
- **Non-Occluding Right-Docked Hover RNG Preview**:

<details>
<summary><b>📋 Click to expand supported deterministic RNG hover previews</b></summary>

- **Combat**: Exact draw order, post-shuffle order, discard & exhaust piles, draw cards, **13+ random potions** (Attack/Skill/Power/Colorless, Cosmic Concoction, Snecko Oil with exact costs, Entropic Brew, Distilled Chaos, etc.).
- **Neow / Ancient / Shop Relics & Events**: **Neow's Bones** (exact 2 Neow relics + exact Curse + HoverTips), Lost Coffer, Kaleidoscope, Leafy Poultice, Phial Holster, Large/Small Capsule, Toy Box, Lead Paperweight, Scroll Boxes, Arcane Scroll, Hefty Tablet, Sea Glass, Orrery, Pandora's Box, Calling Bell, Alchemical Coffer, Cauldron, Glass Eye, Sand Castle, Beautiful Bracelet, and chained card transformations.
- **Universal `HoverTips`**: Automatically expands Curse cards (with localized `Unplayable` / `Ethereal` / `Eternal` keyword descriptions), generated cards, fixed potions, and Enchantments.

</details>

### 3. 3-Tier Deterministic Undo
| Key | Button | Action | How It Works |
| :---: | :---: | :--- | :--- |
| **`u`** | `undo` | **Undo last card / action** | Warm Standby `.NET` worker + deterministic action replay |
| **`r`** | `retry` | **Restart current combat / room** | Instant room-entry checkpoint reload |
| **`b`** | `map↩` | **Rollback to map** | Safe cross-room rollback |

---

## 🔌 Multi-Agent Support

| Mode | Supported Tools | LLM Tokens | Highlights | Command |
| :--- | :--- | :---: | :--- | :--- |
| **Native MCP App** | **Antigravity** | **0** | Side-pane native UI, host light/dark theme sync, custom disguise name | `node scripts/install.mjs --target antigravity --name "Build Trace"` |
| **Terminal TUI** | **Claude Code / Codex / DSH / tmux / SSH** | **0** | Split-pane live RNG inspector, pure ANSI, zero browser required | `npm run tui` |
| **Standalone Webview** | **Cursor / VS Code Simple Browser / Windsurf / Browser** | **0** | Same UI bundle as MCP App, supports `?theme=light` / `?theme=dark` | `npm run web` |

---

## 🚀 Quick Start

### Requirements
- A legally purchased Steam copy of **Slay the Spire 2** installed locally (tested on `v0.114.0 Early Access`)
- **.NET 9 SDK** (`dotnet`)
- **Node.js 20+**

### 1. Clone & Setup

```bash
git clone https://github.com/waylean/sts2-goofoff.git
cd sts2-goofoff
npm install
npm run setup
```

> Using a custom Steam library path? Pass `npm run setup -- --game-dir "/path/to/Slay the Spire 2"` or set `STS2_GAME_DIR`.

### 2. Launch with Your Disguise of Choice

```bash
# Antigravity Native MCP App (customizable disguise name)
node scripts/install.mjs --target antigravity --name "Build Trace"
node scripts/install.mjs --target antigravity --name "CI Monitor" --id ci-monitor

# Claude Code / Codex / DSH Pure Terminal TUI
npm run tui
node tui/index.mjs --name "build-watch"

# Cursor / VS Code / Browser Webview
npm run web
node web/server.mjs --port=8765 --name="Profiler"
```

---

## ⌨️ Keybindings

| Key | Action |
| :---: | :--- |
| `1` – `9` | Play card / choose option / enter map node / buy shop item |
| `e` / `Space` | End turn |
| `t` | Cycle enemy target |
| `p` | Toggle live pile drawer (draw order / post-shuffle / discard / exhaust) |
| `u` / `r` / `b` | Undo last step / restart combat / rollback to map |
| `m` / `d` / `n` | Full SVG map / deck view / new run setup (6 chars, 4 modes, A0–A10) |
| **`Esc`** | **Instant Boss Key** (switches to passing CI/CD build log) |

---

## 🏗️ Architecture

<details>
<summary><b>Click to view system architecture diagram</b></summary>

<br />

![Architecture](video-assets/08_architecture.svg)

</details>

---

## 📜 Credits & Disclaimer

- Released under the [MIT License](LICENSE).
- The headless Godot stub layer and initial simulator harness under `engine/src/` build upon [sts2-cli](https://github.com/wuhao21/sts2-cli) (MIT License).
- **Disclaimer**: This project is an independent, unofficial UI/accessibility bridge. **This repository contains ZERO game binaries (`sts2.dll`), textures, audio, `.pck` archives, or copyrighted game text from *Slay the Spire 2*.** You must own and install a legitimate Steam copy of *Slay the Spire 2* locally to build and run it.
