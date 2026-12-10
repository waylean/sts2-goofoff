# sts2-goofoff 宣传视频制作包（给 DeepSeek / 剪辑脚本直接调用）

本目录包含可直接用于视频合成的 **实机高清截图 + 终端图 + 架构图 + 75 秒分镜 JSON + 中文字幕 `.srt`**。

## 一、素材清单

| 编号 | 文件名 | 分辨率/类型 | 用途 |
| :--- | :--- | :--- | :--- |
| 01 | `01_setup_fool_a10_dark.png` | 1280×720 实机截图 | 开局界面：展示 6 角色含「愚者 (Fool)」、4 模式、A10 进阶 |
| 02 | `02_neows_bones_peek_dark.png` | 1280×720 实机截图 | 悬停「涅奥骨骰」：右侧无遮挡精确预测 2 件涅奥遗物 + 紫色诅咒「笨拙」+「附魔·华彩」 |
| 03 | `03_svg_map_route_dark.png` | 1280×720 实机截图 | SVG 拓扑爬塔地图：亮青色 `[+]` 休息处，悬停高亮直通 Boss 的整条路线与统计 |
| 04 | `04_combat_hand_peek_dark.png` | 1280×720 实机截图 | 战斗实机：白/蓝/金/紫珍稀度着色 + 右侧抽牌堆顺序透视（不遮挡手牌） |
| 05 | `05_boss_key_esc_dark.png` | 1280×720 实机截图 | `Esc` 一键老板键：0.1 秒切回 `stage/compile done · 42 passed` CI/CD 日志 |
| 06 | `06_tui_terminal.svg` | 1280×720 矢量图 | 纯终端 TUI（适配 Claude Code / Codex / DSH / tmux，支持自定义伪装名） |
| 07 | `08_architecture.svg` | 1280×720 矢量图 | 纯转换器三端架构图：Steam 正版本体 → 无头引擎 → Antigravity / Webview / TUI |
| 08 | `storyboard.json` | 结构化 JSON | 机器可读的 7 幕分镜、时间轴、文案与转场参数 |
| 09 | `subtitles_zh.srt` | 标准 SRT 字幕 | 与 75 秒节奏精准对齐的中文字幕轨 |

---

## 二、直接喂给 DeepSeek 生成视频的 Prompt

```text
请基于 video-assets/storyboard.json 和同目录下的实机截图（01~06 与 08_architecture.svg）以及 subtitles_zh.srt，生成一个 75 秒、16:9（1920x1080 或 1280x720）、30fps 的开源项目宣传视频（可使用 Python MoviePy / FFmpeg 或 Remotion 合成）。

风格要求：
1. 极客黑客风 + 职场反差幽默感：前 6 秒慢推镜头营造“认真看编译日志”氛围，随后轻快电子鼓点切入，节奏紧凑不拖沓。
2. 对每一张实机截图加入轻微 Ken Burns 缩放（1.00 -> 1.06）与高亮标注框（重点框出「愚者 A10」、「右侧涅奥骨骰预测框」、「SVG 亮青色路线」、「Esc 秒变 42 passed」）。
3. 在 Scene 5 -> Scene 6（第 50 秒）做一个“老板路过急停 + 0.1 秒硬切到 05_boss_key_esc_dark.png”的反差转场，视觉冲击力拉满。
4. 底部烧录 subtitles_zh.srt 字幕（清晰无衬线白字 + 半透明深色底条），结尾展示 GitHub 仓库名 `sts2-goofoff` 与核心标签：0 Token · 纯转换器 · 全 Agent 适配 · 自定义伪装名。
```

---

## 三、多平台发布标题建议

- **B站 / 抖音**：
  1. 《我在 AI 编程侧边栏里，藏了一个正版〈杀戮尖塔 2〉……还自带 RNG 透视和撤回！》
  2. 《老板以为我在盯 Build Trace 编译日志，其实我在打杀戮尖塔 2 进阶 10》
  3. 《开源 sts2-goofoff：0 Token 消耗，全 Agent 通用，按 Esc 0.1 秒切回 CI 日志》
- **GitHub / X / YouTube**：
  - *sts2-goofoff: Run real Slay the Spire 2 inside Antigravity / Claude Code / Codex / Cursor — disguised as a Build Trace profiler. 0 LLM tokens, hover RNG peek, undo, & Esc boss key.*
