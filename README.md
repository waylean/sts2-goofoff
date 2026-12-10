<div align="center">

<img src="video-assets/00_banner.svg" alt="sts2-goofoff banner" width="920" />

<br />

<h3>在你的 AI 编程工具里「优雅摸鱼」——伪装成 Build Trace / CI 监控面板的《杀戮尖塔 2》本体直连桥接器</h3>

<p>
  <a href="README.md"><strong>简体中文</strong></a> &nbsp;|&nbsp;
  <a href="README.en.md">English</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Slay%20the%20Spire%202-v0.114.0%20EA-f97316?style=flat-square" alt="STS2 Version" />
  <img src="https://img.shields.io/badge/LLM%20Tokens-0%20Zero-22c55e?style=flat-square" alt="0 LLM Tokens" />
  <img src="https://img.shields.io/badge/Assets-0%20Copyrighted%20Files-38bdf8?style=flat-square" alt="Pure Converter" />
  <img src="https://img.shields.io/badge/Agents-Antigravity%20%7C%20Claude%20Code%20%7C%20Codex%20%7C%20Cursor%20%7C%20DSH-a855f7?style=flat-square" alt="Multi-Agent" />
  <img src="https://img.shields.io/badge/License-MIT-eab308?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#-效果一览">效果一览</a> ·
  <a href="#-助你快乐摸鱼">助你快乐摸鱼</a> ·
  <a href="#-三步极速上手">快速上手</a> ·
  <a href="#-全平台-agent-自定义伪装">多 Agent 适配</a> ·
  <a href="#-键位速查">键位速查</a> ·
  <a href="#-免责声明与致谢">免责声明</a>
</p>

</div>

---

> **一句话说清楚它是什么**：
> 当 AI Agent 在跑测试、写代码或者等 CI 构建的时候，打开侧边栏的 **`Build Trace`** —— 表面上它在滚动 `stage/compile` 与任务 DAG，实际上你正在玩 **100% 运行在本地 Steam 正版 `sts2.dll` 上的《杀戮尖塔 2》**。
> 有人路过？按一下 **`Esc`**，0.1 秒切回全绿通过的 CI/CD 编译日志。**全程本地直连，不消耗任何 LLM Token。**

---

## 👀 效果一览

<div align="center">
  <b>实机动态演示：战斗出牌 → 按 <code>Esc</code> 0.1 秒切回全绿编译日志 → 无缝续打</b><br /><br />
  <img src="video-assets/demo_bosskey.gif" alt="Esc 0.1秒老板键实机演示" width="880" />
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <b>战斗实景 · 实时牌堆顺序 & 斩杀血条</b><br />
      <img src="video-assets/04_combat_hand_peek_dark.png" alt="战斗与牌堆预测" />
    </td>
    <td width="50%" align="center">
      <b>按下 <code>Esc</code> · 0.1 秒切回 CI/CD 编译日志</b><br />
      <img src="video-assets/05_boss_key_esc_dark.png" alt="Esc 老板键" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <b>终端风 SVG 拓扑地图 · 悬停路线高亮</b><br />
      <img src="video-assets/03_svg_map_route_dark.png" alt="SVG 拓扑地图" />
    </td>
    <td width="50%" align="center">
      <b>纯终端 TUI（Claude Code / Codex / DSH）</b><br />
      <img src="video-assets/06_tui_terminal.svg" alt="纯终端 TUI" />
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <b>全 6 角色（含愚者）· 4 模式 · 默认 A10 开局</b><br />
      <img src="video-assets/01_setup_fool_a10_dark.png" alt="6 角色与 A10 开局" width="68%" />
    </td>
  </tr>
</table>

---

## ✨ 助你快乐摸鱼

### 1. 纯转换器架构，100% 跟随正版本体 & Steam 无感自同步
- **零硬编码、零侵权素材**：本仓库不包含任何游戏二进制、图片、音频或文本；`npm run setup` 直接从你本机的 Steam 正版《杀戮尖塔 2》读取 `sts2.dll` 并在本地解包 `.pck` 官方中英文翻译表。
- **全内容完整对齐本体**：动态枚举 **全部 6 位角色**（铁甲战士 / 静默猎手 / 储君 / 亡灵契约师 / 故障机器人 / **愚者**）、**4 种游戏模式**（标准 / 每日 / 恐惧 / 闪电战）、**A0–A10 进阶**（默认 A10）、**16 个自定义修饰符**，以及 1→2→3 幕先古之民与终局「建筑师」全流程。
- **Steam 更新无感自适应**：每次启动自动比对 Steam `sts2.dll` 与 `.pck` 指纹（未更新时 **0ms 放行**）；检测到 Steam 刚更新游戏时，后台静默重新同步 DLL、翻译表与本地补丁并重编引擎（如需关闭可设 `STS2_AUTO_SYNC=0`）。

### 2. 战斗常驻牌堆组件 + 零输入悬停确定性 RNG 透视
文字/终端界面不方便反复 SL？我们通过**无副作用克隆游戏 RNG / 概率表**，把所有确定性随机结果直接做成零遮挡右侧悬停与常驻预览：
- **手牌上方常驻 `queue` 牌堆条**：不用点任何按钮、不用敲命令，直接一眼看清抽牌堆接下来的**精确抽牌顺序**（`▸` 标明下一张，不足 5 张时自动接上 `↻` **洗牌后顺序**）；点击 `[抽/弃/耗]` 或按 `p` 展开完整抽屉，随时翻看抽牌堆、弃牌堆、消耗堆并随出牌实时自动同步。
- **实时战斗辅助**：毒杀 / 灾厄 / 满手牌斩杀 / 悬停单卡斩杀血条自动变色与徽标提示；回合来袭总伤害与格挡穿防实时汇总；按珍稀度着色（白 / 蓝 / 金 / 紫诅咒）、升级 `+` 标记、附魔与重放特效清晰可见。
- **全场景右侧悬停透视（绝不遮挡手牌与选项）**：

<details>
<summary><b>📋 点击展开已支持的完整确定性 RNG 悬停预测清单（药水 / 遗物 / 事件 / 变化牌）</b></summary>

- **战斗内**：抽牌堆精确顺序、跨洗牌后顺序、弃牌堆 / 消耗堆、抽牌类手牌、**13+ 种随机药水**（攻击/技能/能力/无色药水、宇宙合剂、蛇眼油含精确费用、熵酿、蒸馏混沌等）。
- **涅奥 / 先古之民 / 商店遗物与事件**：
  - **涅奥骨骰 (`Neow's Bones`)**：精确展开 2 件涅奥遗物 + 对应随机诅咒 + 遗物附带牌/附魔词条
  - **遗物与礼包**：失物盒（3 选 1 + 药水）、万花筒（2 组跨职业卡包）、树叶药膏、药瓶套、大小扭蛋、玩具箱、铅制镇纸、卷轴箱、奥术卷轴、沉重石板、海玻璃、星象仪、潘多拉魔盒、召唤铃、炼金箱、大锅、玻璃眼、沙堡、华美发束等
  - **变化牌顺序推演**：多选变化牌时实时按已选顺序链式推演下一张牌的变化结果
- **通用 `HoverTips` 自动展开**：所有诅咒牌（含「不可打出 / 虚无 / 永恒」本地化说明）、特殊生成牌、固定药水（如龙涎香）、附魔词条（如华丽）。

</details>

### 3. 三档确定性撤回（告别误触）
| 快捷键 | 按钮 | 行为 | 实现原理 |
| :---: | :---: | :--- | :--- |
| **`u`** | `undo` | **撤回上一步 / 上一张牌** | 热备 `.NET` Worker + 确定性动作流回放 |
| **`r`** | `retry` | **重打当前战斗 / 房间** | 房间入口存档点一键重置 |
| **`b`** | `map↩` | **回退到上一张地图节点** | 跨房安全回滚 |

### 4. 像写代码一样丝滑的拓扑地图与工作伪装
- **SVG 拓扑 DAG 地图**：一眼看清所有楼层连线；亮青色 `[+]` 清晰区分休息处与普通战斗；悬停任意节点高亮整条可达路线并自动 DP 统计沿途精英 / 火堆 / 商店数量。
- **任意自定义伪装名**：支持 `Build Trace`、`CI Monitor`、`Log Stream`、`Profiler` 等任意名称；Antigravity 插件自动跟随宿主浅色 / 深色主题；按 `Esc` 立即切到全绿通过的 CI 构建日志。

---

## 🔌 全平台 Agent 支持对比

| 形态 | 适用工具 | LLM Token 消耗 | 特点 | 启动 / 安装方式 |
| :--- | :--- | :---: | :--- | :--- |
| **原生 MCP App** | **Antigravity** | **0** | 侧边栏原生面板、自动同步明暗主题、点选+快捷键全支持 | `node scripts/install.mjs --target antigravity --name "Build Trace"` |
| **纯终端 TUI** | **Claude Code / Codex / DSH / tmux / SSH** | **0** | 左右分栏实时 RNG 预览、纯 ANSI 渲染、零浏览器依赖 | `npm run tui` |
| **独立 Webview** | **Cursor / VS Code Simple Browser / Windsurf / 浏览器** | **0** | 与 MCP App 共用同一套 UI，支持 `?theme=light/dark` | `npm run web` |

---

## 🚀 三步极速上手

### 环境要求
- 本机已通过 Steam 安装正版 **《杀戮尖塔 2》（Slay the Spire 2）**（实测兼容 `v0.114.0 Early Access`）
- **.NET 9 SDK**（`dotnet`）
- **Node.js 20+**

### 1. 克隆并一键初始化（自动识别本机 Steam 目录）

```bash
git clone https://github.com/waylean/sts2-goofoff.git
cd sts2-goofoff
npm install
npm run setup
```

> 如果你的游戏装在自定义路径，可显式指定：`npm run setup -- --game-dir "/你的/Slay the Spire 2/路径"` 或设置环境变量 `STS2_GAME_DIR`。

### 2. 选择你的 Agent 形态启动

**① Antigravity（推荐 · 原生侧边栏 MCP App）：**
```bash
# 默认伪装名 "Build Trace"
node scripts/install.mjs --target antigravity --name "Build Trace"

# 或自定义成任意你喜欢的伪装名
node scripts/install.mjs --target antigravity --name "CI Monitor" --id ci-monitor
```
在 Antigravity 插件管理器中启用后，侧边栏直接打开即可开玩。

**② Claude Code / Codex / DSH（纯终端 TUI）：**
```bash
npm run tui
# 自定义终端伪装标题：
node tui/index.mjs --name "build-watch"
```

**③ Cursor / VS Code / 浏览器（独立 Webview）：**
```bash
npm run web
# 自定义端口与伪装名：
node web/server.mjs --port=8765 --name="Profiler"
# 打开 http://127.0.0.1:8765 （支持 ?theme=light / ?theme=dark）
```

<details>
<summary><b>🛠️ 查看各 Agent 一键配置片段打印命令</b></summary>

```bash
node scripts/install.mjs --target claude-code --name "CI Monitor"
node scripts/install.mjs --target codex --name "Log Stream"
node scripts/install.mjs --target cursor --name "Profiler"
```

</details>

---

## ⌨️ 键位速查

| 按键 | 功能 |
| :---: | :--- |
| `1` – `9` | 出牌 / 选择事件分支 / 选择地图节点 / 购买商品 |
| `e` / `Space` | 结束回合 |
| `t` | 切换敌人目标 |
| `p` | 展开 / 收起实时牌堆抽屉（抽牌顺序 / 洗牌后 / 弃牌堆 / 消耗堆） |
| `u` / `r` / `b` | 撤回上一步 / 重打本场战斗 / 回退到地图 |
| `m` / `d` / `n` | 查看全图 / 查看完整牌组 / 新开一局（选角 / 模式 / A0–A10） |
| **`Esc`** | **一键老板键（0.1 秒切回 CI/CD 编译监控日志）** |

---

## 🏗️ 系统架构

<details>
<summary><b>点击展开架构图与数据流说明（0 LLM Token + 本地纯转换器）</b></summary>

<br />

![Architecture](video-assets/08_architecture.svg)

- **Engine 层（`engine/`）**：基于 .NET 9 的 `Sts2Headless` 直接加载用户本地的 `sts2.dll` 副本（由 `DllPatcher` 在本地注入极简无头视效兼容补丁），提供 JSONL 协议通信。
- **Session 层（`shared/engine-session.mjs`）**：三大形态共用，负责 Steam 指纹自动检测与无感重同步、热备 `.NET` Worker 池以及三档确定性撤回。
- **UI 层（`mcp-app/`、`web/`、`tui/`）**：通过 MCP App `visibility: ["app"]` 通道或本地 HTTP/TTY 直连 Session，不经过大模型上下文，**0 Token 消耗**。

</details>

---

## 📜 免责声明与致谢

- **开源协议**：本项目以 [MIT License](LICENSE) 开源。
- **上游致谢**：`engine/src/` 下的无头 Godot 桩与模拟器框架基于 [sts2-cli](https://github.com/wuhao21/sts2-cli)（MIT License）演进而来，特此致谢。
- **版权与正版声明**：本项目为独立非官方 UI / 无障碍伪装桥接工具。**本仓库不包含任何《杀戮尖塔 2》的游戏二进制文件（`sts2.dll`）、贴图、音频、`.pck` 资源包或受版权保护的游戏文本。** 你必须拥有并在本地安装 Steam 正版《杀戮尖塔 2》方可构建和运行本项目。
