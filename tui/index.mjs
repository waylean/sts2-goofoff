#!/usr/bin/env node
/**
 * Universal Pure-Terminal TUI for sts2-goofoff.
 * Works inside Claude Code, Codex, DSH, Cursor Terminal, VS Code Terminal, tmux, or any TTY.
 * Zero external UI deps · Zero LLM tokens · Live split-pane RNG Peek · Instant Esc Boss Key.
 *
 * Usage:
 *   node tui/index.mjs [--name="build-watch"] [--seed=S028] [--character=Fool] [--ascension=10]
 *   node tui/index.mjs --snapshot --seed=S028   (prints one ANSI frame and exits, great for demos)
 */
import readline from "node:readline";
import { HeadlessEngine } from "../shared/engine-session.mjs";

function parseArgs(argv) {
  const out = {};
  for (const a of argv.slice(2)) {
    if (a.startsWith("--")) {
      const m = a.match(/^--([^=]+)=(.*)$/);
      if (m) out[m[1]] = m[2];
      else out[a.slice(2)] = true;
    }
  }
  return out;
}

const CLI = parseArgs(process.argv);
const DISGUISE = CLI.name || process.env.STS2_DISGUISE_NAME || "build-watch";

/* ---------- ANSI helpers ---------- */
const A = {
  rst: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  brightWhite: "\x1b[97m",
  brightCyan: "\x1b[96m",
  brightGreen: "\x1b[92m",
  brightYellow: "\x1b[93m",
  brightMagenta: "\x1b[95m",
  brightRed: "\x1b[91m",
  inv: "\x1b[7m",
  cls: "\x1b[2J\x1b[H",
};

const stripAnsi = (s) => String(s || "").replace(/\x1b\[[0-9;]*m/g, "");
const stripRich = (s) =>
  String(s == null ? "" : s)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\[\/?[a-zA-Z0-9_=#]+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function splitTopPipe(str) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "{") depth++;
    else if (ch === "}") depth = Math.max(0, depth - 1);
    else if (ch === "|" && depth === 0) { parts.push(str.slice(start, i)); start = i + 1; }
  }
  parts.push(str.slice(start));
  return parts;
}

function fillVars(text, vars, ctx) {
  const clean = stripRich(text);
  const lower = {};
  if (vars) for (const [k, v] of Object.entries(vars)) lower[k.toLowerCase()] = v;
  const getVal = (k) => {
    if (!k) return undefined;
    if (vars && vars[k] != null) return vars[k];
    const lk = k.toLowerCase();
    if (lower[lk] != null) return lower[lk];
    const dot = k.indexOf(".");
    if (dot > 0) {
      const base = k.slice(0, dot);
      if (vars && vars[base] != null) return vars[base];
      const lb = base.toLowerCase();
      if (lower[lb] != null) return lower[lb];
    }
    return undefined;
  };
  const fmtPlain = (v) => (typeof v === "number" ? String(Math.trunc(v)) : String(v));
  const isTruthy = (v) => {
    if (v === undefined || v === null || v === false || v === "" || v === 0) return false;
    if (typeof v === "string" && (v === "0" || v.toLowerCase() === "false")) return false;
    return true;
  };
  const evalTpl = (s, depth = 0, scopeVal = undefined) => {
    if (depth > 8 || !s || !s.includes("{")) return s;
    let out = "", i = 0;
    while (i < s.length) {
      const open = s.indexOf("{", i);
      if (open < 0) { out += s.slice(i); break; }
      out += s.slice(i, open);
      let d = 1, j = open + 1;
      while (j < s.length && d > 0) { if (s[j] === "{") d++; else if (s[j] === "}") d--; j++; }
      if (d !== 0) { out += s.slice(open); break; }
      const inner = s.slice(open + 1, j - 1);
      const colon = inner.indexOf(":");
      const key = colon < 0 ? inner : inner.slice(0, colon);
      const fmt = colon < 0 ? "" : inner.slice(colon + 1);
      let val = key === "" ? scopeVal : getVal(key);
      if (key === "IfUpgraded") {
        const br = splitTopPipe(fmt.startsWith("show:") ? fmt.slice(5) : fmt);
        out += evalTpl(ctx?.upgraded ? (br[0] || "") : (br[1] || ""), depth + 1, Boolean(ctx?.upgraded));
      } else if (key === "InCombat") {
        const br = splitTopPipe(fmt.startsWith("show:") ? fmt.slice(5) : fmt);
        out += evalTpl(ctx?.inCombat ? (br[0] || "") : (br[1] || ""), depth + 1, Boolean(ctx?.inCombat));
      } else if (fmt.startsWith("show:")) {
        const br = splitTopPipe(fmt.slice(5));
        out += evalTpl(isTruthy(val) ? (br[0] || "") : (br[1] || ""), depth + 1, val);
      } else if (fmt.startsWith("plural:")) {
        const br = splitTopPipe(fmt.slice(7));
        const pick = Number(val) === 1 ? (br[0] || "") : (br[1] ?? br[0] ?? "");
        out += evalTpl(pick, depth + 1, val);
      } else if (fmt.startsWith("choose(")) {
        const m = fmt.match(/^choose\(([^)]*)\):(.*)$/s);
        if (m) {
          const keys = m[1].split("|");
          const br = splitTopPipe(m[2]);
          const vStr = val != null ? (typeof val === "number" ? String(Math.trunc(val)) : String(val)) : "";
          const idx = val != null ? keys.findIndex((k) => vStr.toLowerCase() === k.toLowerCase()) : -1;
          const pick = idx >= 0 ? (br[idx] || "") : (br[keys.length] ?? br[br.length - 1] ?? "");
          out += evalTpl(pick, depth + 1, val);
        } else out += val != null ? fmtPlain(val) : s.slice(open, j);
      } else if (fmt.startsWith("cond:")) {
        const br = splitTopPipe(fmt.slice(5));
        out += evalTpl(isTruthy(val) ? (br[0] || "") : (br[1] || ""), depth + 1, val);
      } else if (fmt.startsWith("energyIcons")) {
        const em = fmt.match(/energyIcons\((\d+)\)/);
        const cnt = val != null ? Math.trunc(Number(val)) : (em ? em[1] : null);
        out += IS_EN ? (cnt != null ? `${cnt} Energy` : "Energy") : (cnt != null ? `${cnt}点能量` : "能量");
      } else if (fmt.startsWith("starIcons")) {
        const sm = fmt.match(/starIcons\((\d+)\)/);
        const cnt = val != null ? Math.trunc(Number(val)) : (sm ? sm[1] : null);
        out += cnt != null ? `${cnt}★` : "★";
      } else if (fmt.startsWith("percentLess")) {
        out += val != null ? String(Math.round((1 - Number(val)) * 100)) : s.slice(open, j);
      } else if (fmt.startsWith("percentMore")) {
        out += val != null ? String(Math.round((Number(val) - 1) * 100)) : s.slice(open, j);
      } else if (fmt.startsWith("abs")) {
        out += val != null ? String(Math.abs(Math.trunc(Number(val)))) : s.slice(open, j);
      } else if (fmt.startsWith("diff") || fmt.startsWith("inverseDiff")) {
        out += val != null ? fmtPlain(val) : s.slice(open, j);
      } else if (fmt && splitTopPipe(fmt).length > 1) {
        if (val === undefined) {
          if (key === "IsMultiplayer") val = false;
          else if (key === "OnPlayer") val = true;
          else if (key === "IsTargeting") val = Boolean(ctx?.inCombat);
        }
        const br = splitTopPipe(fmt);
        out += evalTpl(isTruthy(val) ? (br[0] || "") : (br[1] || ""), depth + 1, val);
      } else if (val != null) {
        out += fmtPlain(val);
      } else {
        out += s.slice(open, j);
      }
      i = j;
    }
    return out;
  };
  return evalTpl(clean).replace(/\s{2,}/g, " ").trim();
}

function charWidth(ch) {
  const cp = ch.codePointAt(0);
  if (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0xa4cf) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe6f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6)
  ) {
    return 2;
  }
  return 1;
}

function displayWidth(str) {
  let w = 0;
  for (const ch of stripAnsi(str)) w += charWidth(ch);
  return w;
}

function padRight(str, width) {
  const cur = displayWidth(str);
  if (cur >= width) return str;
  return str + " ".repeat(width - cur);
}

function wrapText(text, maxW) {
  const clean = String(text || "");
  if (maxW < 8) return [clean];
  const lines = [];
  for (const para of clean.split("\n")) {
    let cur = "";
    let w = 0;
    for (const ch of para) {
      const cw = charWidth(ch);
      if (w + cw > maxW) {
        lines.push(cur);
        cur = ch;
        w = cw;
      } else {
        cur += ch;
        w += cw;
      }
    }
    lines.push(cur);
  }
  return lines;
}

function rarityColor(rar, type) {
  if (type === "Curse" || rar === "Curse") return A.brightMagenta;
  if (rar === "Rare") return A.brightYellow;
  if (rar === "Uncommon") return A.cyan;
  if (rar === "Ancient" || rar === "Event") return A.brightGreen;
  return A.brightWhite;
}

const KW_CN = {
  Unplayable: "不可用",
  Ethereal: "虚无",
  Eternal: "永恒",
  Exhaust: "消耗",
  Innate: "固有",
  Retain: "保留",
  Sly: "奇巧",
};
const KW_DESC_ZH = {
  Unplayable: "不能被打出。",
  Ethereal: "回合结束时若在手牌中，则被消耗。",
  Eternal: "不能从牌组中移除或变化。",
};
const KW_DESC_EN = {
  Unplayable: "Cannot be played.",
  Ethereal: "Exhausts at the end of turn if in hand.",
  Eternal: "Cannot be removed or transformed from your deck.",
};

function cardCost(c) {
  if (c?.costs_x) return IS_EN ? "X" : "X费";
  if ((c?.keywords || []).includes("Unplayable") || (c?.cost != null && c.cost < 0)) return IS_EN ? "Unplayable" : "不可用";
  return c?.cost != null ? (IS_EN ? `${c.cost}E` : `${c.cost}费`) : "";
}

function upgStr(c) {
  if (!c) return "";
  if (c.upgrade_level > 1) return `${A.brightGreen}+${c.upgrade_level}${A.rst}`;
  if (c.upgraded || c.upgrade_level === 1) return `${A.brightGreen}+${A.rst}`;
  return "";
}

function fmtCard(c, tgtIdx = 0) {
  const rc = rarityColor(c.rarity, c.type);
  let dmg = "";
  if (Array.isArray(c.damage_by_target) && c.damage_by_target.length) {
    const row = c.damage_by_target.find((r) => r.target_index === tgtIdx) || c.damage_by_target[0];
    if (row && row.damage != null) {
      const unit = IS_EN ? " dmg" : "伤";
      dmg = row.repeat > 1 ? ` ${A.brightRed}${row.damage}×${row.repeat}${unit}${A.rst}` : ` ${A.brightRed}${row.damage}${unit}${A.rst}`;
    }
  }
  const tags = [];
  if (c.can_play === false) tags.push(`${A.red}[${L("不可打", "Cannot play")}]${A.rst}`);
  if (c.replay_count > 0) tags.push(`${A.brightCyan}[${IS_EN ? "Replay" : "重放"}×${c.replay_count + 1}]${A.rst}`);
  if (c.enchantment) tags.push(`${A.yellow}[${c.enchantment}]${A.rst}`);
  if (c.affliction) tags.push(`${A.red}[${c.affliction}]${A.rst}`);
  return `${rc}${c.name}${A.rst}${upgStr(c)} ${A.dim}(${cardCost(c)})${A.rst}${dmg}${tags.length ? " " + tags.join("") : ""}`;
}

function shopItems(st = T.st) {
  if (!st || st.decision !== "shop") return [];
  const items = [];
  for (const [kind, entries] of [["card", st.cards], ["relic", st.relics], ["potion", st.potions], ["blitz", st.blitz_entries]]) {
    (entries || []).forEach((item, index) => {
      if (item.is_stocked !== false) items.push({ kind, item: { ...item, index: item.index ?? index } });
    });
  }
  if (st.card_removal_cost != null && st.card_removal_available !== false) {
    items.push({ kind: "remove", item: { name: L("移除卡牌", "Remove a card"), cost: st.card_removal_cost, description: L("从牌组中选择一张牌永久移除。", "Choose a card to permanently remove from your deck.") } });
  }
  if (st.can_throw_foul_potion) {
    items.push({ kind: "foul", item: { name: L("投掷臭药水", "Throw Foul Potion"), cost: 0, description: st.is_fake_merchant ? L("向假商人投掷臭药水并开战。", "Throw Foul Potion at the Fake Merchant and start combat.") : L("向商人投掷臭药水，获得 100 金币。", "Throw Foul Potion at the Merchant to gain 100 gold.") } });
  }
  return items;
}

/* ---------- TUI State ---------- */
const engine = new HeadlessEngine({
  dataDir: CLI.data_dir,
  engineDir: CLI.engine_dir,
  lang: CLI.lang,
  disguise: { name: DISGUISE },
});
const IS_EN = engine.lang === "en";
const L = (zh, en) => (IS_EN ? en : zh);

const T = {
  catalog: null,
  st: null,
  phase: "setup",
  cursor: 0,
  selectedCards: new Set(),
  targetIdx: 0,
  panic: false,
  statusMsg: "",
  peekTitle: "RNG Inspector",
  peekLines: [],
  cfg: {
    character: CLI.character || "Ironclad",
    gameMode: "Standard",
    ascension: CLI.ascension != null ? Number(CLI.ascension) : 10,
  },
  charIdx: 0,
};

function formatPeekSections(sections, maxW) {
  const out = [];
  for (const sec of sections || []) {
    const prefix = sec.source === "info" ? L("附带详情", "Details") : L("RNG 预测", "RNG Peek");
    out.push(`${A.brightCyan}▸ ${prefix} · ${sec.label || ""}${A.rst}`);
    if (sec.kind === "relics" && sec.relics) {
      sec.relics.forEach((r, i) => {
        out.push(`  ${A.brightYellow}${i + 1}. ${r.name}${A.rst} ${A.dim}[${r.rarity || ""}]${A.rst}`);
        for (const l of wrapText(fillVars(r.description, r.vars), maxW - 4)) {
          out.push(`     ${A.dim}${l}${A.rst}`);
        }
      });
    } else if (sec.kind === "cards" && sec.cards) {
      const kwDesc = IS_EN ? KW_DESC_EN : KW_DESC_ZH;
      for (const c of sec.cards) {
        const kws = (c.keywords || []).map((k) => (IS_EN ? k : KW_CN[k] || k)).join("·");
        out.push(`  ${fmtCard(c)}${kws ? ` ${A.dim}[${kws}]${A.rst}` : ""}`);
        let desc = c.description ? fillVars(c.description, c.stats, { upgraded: c.upgraded }) : "";
        if (!desc && c.keywords?.length) {
          desc = c.keywords.map((k) => (kwDesc[k] ? `${IS_EN ? k : KW_CN[k] || k}${IS_EN ? ": " : "："}${kwDesc[k]}` : (IS_EN ? k : KW_CN[k] || k))).join(" ");
        }
        if (desc) {
          for (const l of wrapText(desc, maxW - 4)) out.push(`     ${A.dim}${l}${A.rst}`);
        }
      }
    } else if (sec.kind === "transforms" && sec.pairs) {
      for (const p of sec.pairs) {
        out.push(`  ${fmtCard(p.src)} ${A.dim}⇒${A.rst} ${fmtCard(p.dst)}`);
      }
    } else if (sec.kind === "potions" && sec.potions) {
      for (const p of sec.potions) {
        out.push(`  ${A.brightMagenta}${p.name}${A.rst}`);
        if (p.description) {
          for (const l of wrapText(fillVars(p.description, p.vars), maxW - 4)) {
            out.push(`     ${A.dim}${l}${A.rst}`);
          }
        }
      }
    } else if (sec.kind === "tips" && sec.tips) {
      for (const t of sec.tips) {
        out.push(`  ${A.brightYellow}${t.title}${A.rst}`);
        for (const l of wrapText(fillVars(t.description, t.vars), maxW - 4)) {
          out.push(`     ${A.dim}${l}${A.rst}`);
        }
      }
    }
    out.push("");
  }
  return out;
}

async function refreshRightPeek(rightW) {
  const st = T.st;
  if (!st || T.phase === "setup") {
    T.peekTitle = L("Catalog · 本体实时同步", "Catalog · Live sts2.dll Sync");
    T.peekLines = [
      `${A.dim}${L("角色/模式/词条 100% 反射自本机 sts2.dll", "Characters/Modes/Modifiers reflected from local sts2.dll")}${A.rst}`,
      `${A.dim}${L("↑/↓ 选择角色 · -/+ 调进阶 · Enter 开局", "↑/↓ Character · -/+ Ascension · Enter Start")}${A.rst}`,
      `${A.dim}${L("Esc 随时秒切工作编译界面", "Esc toggles passing CI build log in 0.1s")}${A.rst}`,
    ];
    return;
  }
  const dec = st.decision;
  if (dec === "event_choice") {
    const opts = st.options || [];
    const idx = Math.max(0, Math.min(T.cursor, opts.length - 1));
    const opt = opts[idx];
    const r = await engine.handleCommand({ cmd: "peek_event_option", option_index: idx });
    T.peekTitle = `${L("选项", "Option")} #${idx + 1} · ${fillVars(opt?.title || opt?.label || "", opt?.vars)}`;
    if (r?.supported && r.sections?.length) {
      T.peekLines = formatPeekSections(r.sections, rightW);
    } else {
      T.peekLines = wrapText(fillVars(opt?.description || L("该选项无随机分支", "Deterministic option (no RNG branch)"), opt?.vars), rightW).map((l) => `${A.dim}${l}${A.rst}`);
    }
  } else if (dec === "combat_play") {
    const hand = st.hand || [];
    const idx = Math.max(0, Math.min(T.cursor, hand.length - 1));
    const card = hand[idx];
    T.peekTitle = card ? `${L("手牌", "Card")} #${idx + 1} · ${card.name}` : L("战斗透视", "Combat Inspector");
    const lines = [];
    if (card) {
      lines.push(fmtCard(card, T.targetIdx));
      for (const l of wrapText(fillVars(card.description, card.stats, { upgraded: card.upgraded, inCombat: true }), rightW)) {
        lines.push(`${A.dim}${l}${A.rst}`);
      }
      lines.push("");
      if (card.has_draw_peek) {
        const r = await engine.handleCommand({ cmd: "peek_hand_card", card_index: idx });
        if (r?.supported && r.sections?.length) lines.push(...formatPeekSections(r.sections, rightW));
      }
    }
    const piles = await engine.handleCommand({ cmd: "peek" });
    if (piles?.type === "peek") {
      lines.push(`${A.brightCyan}▸ ${L("抽牌堆顺序", "Draw Pile Order")} (${piles.draw_count})${A.rst}`);
      const names = (piles.draw || []).slice(0, 8).map((c, i) => `${i === 0 ? A.brightYellow + "▸" + A.rst : ""}${rarityColor(c.rarity, c.type)}${c.name}${A.rst}`);
      lines.push("  " + names.join(" · "));
      if (piles.next_shuffle?.length) {
        lines.push(`${A.dim}▸ ${L("洗牌后前 6 张:", "Next Shuffle Top 6:")}${A.rst}`);
        lines.push("  " + piles.next_shuffle.slice(0, 6).map((c) => `${A.dim}${c.name}${A.rst}`).join(" · "));
      }
    }
    T.peekLines = lines;
  } else if (dec === "card_select") {
    const cards = st.cards || [];
    const idx = Math.max(0, Math.min(T.cursor, cards.length - 1));
    const card = cards[idx];
    const title = L("选择卡牌", "Card Selection");
    T.peekTitle = card ? `${title} #${idx + 1} · ${card.name}` : title;
    T.peekLines = card
      ? formatPeekSections([{ source: "info", kind: "cards", label: L("卡牌效果", "Card Effects"), cards: [card] }], rightW)
      : [`${A.dim}${L("当前没有可选的卡牌", "No cards available")}${A.rst}`];
  } else if (dec === "shop") {
    const items = shopItems(st);
    const idx = Math.max(0, Math.min(T.cursor, items.length - 1));
    const selected = items[idx];
    const item = selected?.item;
    T.peekTitle = selected
      ? `${L("商店", "Shop")} #${idx + 1} · ${item.name || item.title || "?"}`
      : L("商店", "Shop");
    if (!selected) {
      T.peekLines = [`${A.dim}${L("没有可购买的商品。按 0 离开商店。", "No items available. Press 0 to leave the shop.")}${A.rst}`];
    } else if (selected.kind === "card") {
      const desc = fillVars(item.description || "", item.stats, { upgraded: item.upgraded });
      T.peekLines = [fmtCard({ ...item, cost: item.card_cost }), `${A.dim}${L("价格", "Price")}: ${item.cost ?? "?"}g${A.rst}`];
      if (desc) T.peekLines.push(...wrapText(desc, rightW).map((line) => `${A.dim}${line}${A.rst}`));
      else if (item.keywords?.length) T.peekLines.push(...formatPeekSections([{ source: "info", kind: "cards", cards: [{ ...item, cost: item.card_cost, description: "" }] }], rightW));
    } else if (selected.kind === "relic") {
      const r = await engine.handleCommand({ cmd: "peek_shop_relic", relic_index: item.index });
      T.peekLines = [
        `${A.brightYellow}${item.name}${A.rst}`,
        `${A.dim}${L("价格", "Price")}: ${item.cost ?? "?"}g${A.rst}`,
        ...wrapText(fillVars(item.description || "", item.vars), rightW).map((line) => `${A.dim}${line}${A.rst}`),
        ...(r?.supported ? ["", ...formatPeekSections(r.sections, rightW)] : []),
      ];
    } else {
      const title = item.name || item.title || L("商品", "Item");
      const desc = fillVars(item.description || "", item.vars);
      T.peekLines = [
        `${selected.kind === "potion" ? A.brightMagenta : A.brightCyan}${title}${A.rst}`,
        `${A.dim}${L("价格", "Price")}: ${item.cost ?? 0}g${A.rst}`,
        ...wrapText(desc || L("无额外说明", "No additional description"), rightW).map((line) => `${A.dim}${line}${A.rst}`),
      ];
    }
  } else {
    T.peekTitle = L("实时状态", "Live Inspector");
    T.peekLines = [
      `${A.dim}${L("u 逐张撤回 · r 重打本场 · b 退回地图", "u Undo card · r Restart room · b Back to map")}${A.rst}`,
      `${A.dim}${L("p 查看抽牌/洗牌堆 · Esc 老板键", "p Pile order · Esc Boss key")}${A.rst}`,
    ];
  }
}

function renderBossKey() {
  return [
    `${A.cls}${A.bold}${A.brightYellow}✻${A.rst} ${A.bold}${DISGUISE}${A.rst} ${A.dim}· api-service@main · watching 184 files${A.rst}`,
    `${A.dim}${"─".repeat(78)}${A.rst}`,
    `  ${A.brightGreen}✓${A.rst} stage/typecheck   ${A.green}done${A.rst}   ${A.dim}0.94s · tsc --noEmit · 0 errors${A.rst}`,
    `  ${A.brightGreen}✓${A.rst} stage/bundle      ${A.green}done${A.rst}   ${A.dim}0.38s · dist/server.mjs 184.2 kB${A.rst}`,
    `  ${A.brightGreen}✓${A.rst} stage/unit-test   ${A.green}done${A.rst}   ${A.dim}1.82s · 48 passed · 0 skipped · 92.1% cov${A.rst}`,
    `  ${A.brightGreen}✓${A.rst} stage/lint        ${A.green}done${A.rst}   ${A.dim}0.31s · eslint 0 warnings${A.rst}`,
    "",
    `  ${A.dim}Waiting for file changes... (press Esc to toggle)${A.rst}`,
  ].join("\n");
}

function buildLeftLines(leftW) {
  const out = [];
  if (T.phase === "setup" || !T.st) {
    const chars = T.catalog?.characters || [
      { id: "Ironclad", title: "铁甲战士" },
      { id: "Silent", title: "静默猎手" },
      { id: "Regent", title: "储君" },
      { id: "Necrobinder", title: "亡灵契约师" },
      { id: "Defect", title: "故障机器人" },
      { id: "Fool", title: "愚者" },
    ];
    out.push(`${A.bold}${L(`选择角色 (本体动态提取 · ${chars.length} 位)`, `Select Character (${chars.length} live from sts2.dll)`)}${A.rst}`);
    out.push("");
    chars.forEach((c, i) => {
      const sel = i === T.charIdx;
      const mark = sel ? `${A.brightYellow}▸${A.rst}` : " ";
      out.push(`${mark} ${A.dim}[${i + 1}]${A.rst} ${sel ? A.bold + A.brightWhite : ""}${c.title || c.id}${A.rst} ${A.dim}(${c.id} · HP ${c.starting_hp ?? "?"})${A.rst}`);
    });
    out.push("");
    out.push(`${L("模式", "Mode")}: ${A.brightCyan}${T.cfg.gameMode}${A.rst}   ${L("进阶", "Ascension")}: ${A.brightYellow}A${T.cfg.ascension}${A.rst} ${A.dim}(${L("按 -/+ 调节", "-/+ to adjust")})${A.rst}`);
    out.push(`${A.brightGreen}${L(`按 Enter 或 1-${chars.length} 立即开局`, `Press Enter or 1-${chars.length} to launch`)}${A.rst}`);
    return out;
  }

  const st = T.st;
  const p = st.player || {};
  const ctx = st.context || {};
  out.push(
    `${A.bold}${p.character || T.cfg.character}${A.rst} ${A.dim}Act${ctx.act ?? 1}·F${ctx.floor ?? 0}·A${ctx.ascension ?? T.cfg.ascension}${A.rst}  ` +
      `${A.brightRed}HP ${p.hp ?? "?"}/${p.max_hp ?? "?"}${A.rst}  ${A.brightYellow}$${p.gold ?? 0}${A.rst}` +
      (p.block ? `  ${A.brightCyan}${L("挡", "Blk ")}${p.block}${A.rst}` : "") +
      (p.energy != null ? `  ${A.brightGreen}${L("能 ", "E ")}${p.energy}/${p.max_energy}${A.rst}` : "")
  );
  if (p.relics?.length) {
    out.push(
      `${A.dim}${L("遗物:", "Relics:")}${A.rst} ` +
        p.relics.map((r) => `${A.yellow}${r.name}${r.show_counter ? `[${r.counter}]` : ""}${A.rst}`).join(" · ")
    );
  }
  if (p.potions?.length) {
    out.push(
      `${A.dim}${L("药水:", "Potions:")}${A.rst} ` +
        p.potions.map((pt, i) => `${A.brightMagenta}[P${i + 1}]${pt.name}${A.rst}`).join(" · ")
    );
  }
  out.push(`${A.dim}${"─".repeat(Math.max(20, leftW - 2))}${A.rst}`);
  if (Array.isArray(st.upgraded_cards) && st.upgraded_cards.length) {
    const names = st.upgraded_cards.map((c) => `${c.name}${c.upgrade_level > 1 ? "+" + c.upgrade_level : "+"}`).join(" · ");
    out.push(`${A.brightGreen}↑ ${L("卡牌升级", "Upgraded")} (${st.upgraded_cards.length}): ${names}${A.rst}`);
  }

  const dec = st.decision;
  if (dec === "event_choice") {
    out.push(`${A.bold}${A.brightYellow}${st.event_name || L("事件", "Event")}${A.rst}`);
    const evDesc = st.description || st.event_description;
    if (evDesc) {
      for (const l of wrapText(fillVars(evDesc, st.event_vars || st.options?.[0]?.vars), leftW - 2).slice(0, 3)) {
        out.push(`${A.dim}${l}${A.rst}`);
      }
    }
    out.push("");
    (st.options || []).forEach((o, i) => {
      const sel = i === T.cursor;
      const mark = sel ? `${A.brightYellow}▸${A.rst}` : " ";
      const ot = fillVars(o.title || o.label || "", o.vars);
      out.push(`${mark} ${A.bold}[${i + 1}]${A.rst} ${sel ? A.brightWhite + A.bold : ""}${ot}${A.rst}`);
      const d = fillVars(o.description || "", o.vars);
      if (d) {
        for (const l of wrapText(d, leftW - 6).slice(0, 2)) out.push(`      ${A.dim}${l}${A.rst}`);
      }
    });
  } else if (dec === "map_select") {
    out.push(`${A.bold}${L("地图路线选择", "Map Route")}${A.rst} ${A.dim}(${L("亮青色[+]为休息处", "cyan [+] = Rest Site")})${A.rst}`);
    out.push("");
    const NODE_LBL = IS_EN
      ? { Monster: "Monster", Elite: "Elite", RestSite: "Rest [+]", Shop: "Shop", Treasure: "Treasure", Event: "Event", Boss: "Boss" }
      : { Monster: "战斗", Elite: "精英", RestSite: "休息[+]", Shop: "商店", Treasure: "宝箱", Event: "事件", Boss: "Boss" };
    const mapChoices = st.choices || st.next_nodes || [];
    mapChoices.forEach((n, i) => {
      const sel = i === T.cursor;
      const mark = sel ? `${A.brightYellow}▸${A.rst}` : " ";
      const nc = n.type === "RestSite" ? A.brightCyan : n.type === "Elite" || n.type === "Boss" ? A.brightRed : n.type === "Shop" ? A.brightGreen : A.white;
      const flyTag = n.is_free_travel ? ` ${A.brightCyan}[${L("飞靴", "Fly")}]${A.rst}` : "";
      out.push(`${mark} ${A.bold}[${i + 1}]${A.rst} ${nc}${NODE_LBL[n.type] || n.type}${A.rst}${flyTag} ${A.dim}(F${n.row}, col ${n.col})${A.rst}`);
    });
  } else if (dec === "combat_play") {
    out.push(`${A.bold}${L("敌人", "Enemies")}${A.rst} ${A.dim}(${L("按 t 切换目标", "t to cycle target")})${A.rst}`);
    (st.enemies || []).forEach((e, i) => {
      if (e.hp <= 0) return;
      const tgt = i === T.targetIdx ? `${A.brightRed}◎${A.rst}` : " ";
      const intent = (e.intents || []).map((it) => (it.damage != null ? `${L("攻", "ATK ")}${it.damage}${it.hits > 1 ? "×" + it.hits : ""}` : it.type)).join("+");
      let hpCol = A.brightRed;
      let killTag = "";
      if (e.poison_lethal) { hpCol = A.brightGreen; killTag = ` ${A.brightGreen}[${L("毒杀", "POISON LETHAL")}]${A.rst}`; }
      else if (e.doom_lethal) { hpCol = A.brightMagenta; killTag = ` ${A.brightMagenta}[${L("灾厄杀", "DOOM LETHAL")}]${A.rst}`; }
      else {
        const maxD = (st.hand || []).reduce((acc, c) => {
          if (c.can_play === false) return acc;
          const row = (c.damage_by_target || []).find((r) => r.target_index === i);
          if (!row || row.damage == null) return acc;
          const d = (row.total_damage != null ? row.total_damage : row.damage * (row.repeat || 1)) * ((c.replay_count || 0) + 1);
          return acc + d;
        }, 0);
        if (maxD >= e.hp + (e.block || 0)) { hpCol = A.brightYellow; killTag = ` ${A.brightYellow}[${L("可斩杀", "LETHAL")}]${A.rst}`; }
      }
      out.push(` ${tgt} ${A.brightWhite}${e.name}${A.rst} ${hpCol}${e.hp}/${e.max_hp}${A.rst}${e.block ? ` ${A.cyan}${L("挡", "Blk ")}${e.block}${A.rst}` : ""}${killTag} ${A.yellow}[${intent}]${A.rst}`);
    });
    out.push("");
    out.push(`${A.bold}${L("手牌", "Hand")}${A.rst} ${A.dim}(${L("1-9 出牌 · e 结束回合 · u 撤回 · r 重打 · b 回图", "1-9 Play · e End Turn · u Undo · r Retry · b Map")})${A.rst}`);
    (st.hand || []).forEach((c, i) => {
      const sel = i === T.cursor;
      const mark = sel ? `${A.brightYellow}▸${A.rst}` : " ";
      out.push(`${mark} ${A.bold}[${i + 1}]${A.rst} ${fmtCard(c, T.targetIdx)}`);
    });
  } else if (dec === "card_reward") {
    if (Array.isArray(st.rewards_collected) && st.rewards_collected.length) {
      const loot = st.rewards_collected.map((rw) => {
        if (rw.kind === "gold") return `+${rw.amount}g`;
        if (rw.kind === "relic") return L(`遗物「${rw.name}」`, `Relic: ${rw.name}`);
        if (rw.kind === "potion") return L(`药水「${rw.name}」`, `Potion: ${rw.name}`);
        if (rw.kind === "special_card") return L(`${rw.returned ? "取回被偷走的牌" : "特殊牌"}「${rw.name}」`, `${rw.returned ? "Returned" : "Special"}: ${rw.name}`);
        return "";
      }).filter(Boolean).join(" · ");
      if (loot) out.push(`${A.brightGreen}${L("战利品", "Loot")}: ${loot}${A.rst}`);
    }
    out.push(`${A.bold}${L("卡牌奖励 (1-3 选牌 · 0 跳过)", "Card Reward (1-3 Pick · 0 Skip)")}${A.rst}`);
    (st.cards || []).forEach((c, i) => {
      const sel = i === T.cursor;
      out.push(`${sel ? A.brightYellow + "▸" + A.rst : " "} [${i + 1}] ${fmtCard(c)}`);
    });
  } else if (dec === "shop") {
    out.push(`${A.bold}${st.shop_title || L("商店", "Shop")}${A.rst}`);
    out.push(`${A.dim}${L("↑/↓ 预览 · Enter 购买 · 1-9 快购 · 0 离店", "↑/↓ Preview · Enter Buy · 1-9 Buy · 0 Leave")}${A.rst}`);
    const items = shopItems(st);
    for (const [index, { kind, item }] of items.entries()) {
      const isSelected = index === T.cursor;
      const mark = isSelected ? `${A.brightYellow}▸${A.rst}` : " ";
      let name = item.name || item.title || L("商品", "Item");
      if (kind === "card") name = fmtCard({ ...item, cost: item.card_cost });
      else if (kind === "relic") name = `${A.brightYellow}${name}${A.rst}`;
      else if (kind === "potion") name = `${A.brightMagenta}${name}${A.rst}`;
      else if (kind === "blitz") name = `${A.brightCyan}${item.title || name}${A.rst}`;
      const priceColor = (item.cost ?? 0) > (p.gold ?? 0) ? A.brightRed : A.brightYellow;
      const sale = item.on_sale ? ` ${A.brightGreen}${L("[特价]", "[Sale]")}${A.rst}` : "";
      out.push(`${mark} [${index + 1}] ${name} ${priceColor}${item.cost ?? 0}g${A.rst}${sale}`);
    }
    if (!items.length) out.push(`${A.dim}${L("没有可购买的商品", "No items available")}${A.rst}`);
  } else if (dec === "card_select") {
    out.push(`${A.bold}${fillVars(st.prompt || L("选择卡牌", "Select cards"))}${A.rst}`);
    out.push(`${A.dim}${L("↑/↓ 预览 · 1-9/Enter 选择", "↑/↓ Preview · 1-9/Enter Select")}${(st.max_select ?? 1) > 1 ? L(" · 空格确认", " · Space Confirm") : ""}${st.can_skip ? L(" · 0 跳过", " · 0 Skip") : ""}${A.rst}`);
    (st.cards || []).forEach((card, index) => {
      out.push(`${index === T.cursor ? A.brightYellow + "▸" + A.rst : " "} [${index + 1}] ${T.selectedCards.has(index) ? "✓ " : ""}${fmtCard(card)}`);
    });
  } else if (dec === "crystal_sphere") {
    out.push(`${A.bold}${A.brightCyan}${L("水晶球占卜", "Crystal Sphere")}${A.rst} ${L("剩余", "Left")} ${st.divination_count ?? 0} · ${L("工具", "Tool")}: ${st.tool === "small" ? "1×1" : "3×3"}`);
    const G = { hidden: "■", empty: "·", relic: "R", potion: "P", card: "C", gold: "$", curse: "!", item: "?" };
    (st.rows || []).forEach((row, y) => {
      out.push(` ${String(y).padStart(2, " ")} ` + row.map((c) => G[c.kind] || "·").join(" "));
    });
  } else {
    out.push(`${A.bold}${L("当前阶段", "Stage")}: ${dec}${A.rst}`);
    const list = st.options || st.cards || [];
    list.forEach((x, i) => {
      out.push(`  [${i + 1}] ${x.title || x.name || x.label || JSON.stringify(x).slice(0, 40)}`);
    });
  }
  return out;
}

function getTermCols() {
  return process.stdout.columns || Number(process.env.COLUMNS) || 112;
}

function renderScreen() {
  if (T.panic) return renderBossKey();
  const cols = getTermCols();
  const split = cols >= 88;
  const leftW = split ? Math.floor(cols * 0.54) : cols - 2;
  const rightW = split ? cols - leftW - 3 : cols - 2;

  const left = buildLeftLines(leftW);
  const right = [`${A.bold}${A.brightCyan}${T.peekTitle}${A.rst}`, `${A.dim}${"─".repeat(Math.max(12, rightW - 1))}${A.rst}`, ...T.peekLines];

  const hdr =
    `${A.bold}${A.brightYellow}✻${A.rst} ${A.bold}${DISGUISE}${A.rst} ${A.dim}· universal terminal · 0 LLM tokens${A.rst}` +
    (T.statusMsg ? `  ${A.brightGreen}${T.statusMsg}${A.rst}` : "");

  const rows = [];
  if (split) {
    const h = Math.max(left.length, right.length, 16);
    for (let i = 0; i < h; i++) {
      rows.push(`${padRight(left[i] || "", leftW)} ${A.dim}│${A.rst} ${right[i] || ""}`);
    }
  } else {
    rows.push(...left, `${A.dim}${"─".repeat(leftW)}${A.rst}`, ...right);
  }

  const footer =
    `${A.dim}${"─".repeat(Math.min(cols - 1, 118))}${A.rst}\n` +
    `${A.dim}${L(
      "[↑/↓] 悬停透视  [1-9/Enter] 执行  [e] 结束回合  [t] 目标  [u] 撤回  [r] 重打  [b] 回图  [n] 新局  [Esc] 老板键  [q] 退出",
      "[↑/↓] Peek  [1-9/Enter] Play  [e] End Turn  [t] Target  [u] Undo  [r] Retry  [b] Map  [n] New  [Esc] Boss Key  [q] Quit"
    )}${A.rst}`;

  return `${A.cls}${hdr}\n${A.dim}${"─".repeat(Math.min(cols - 1, 118))}${A.rst}\n${rows.join("\n")}\n${footer}\n`;
}

async function draw() {
  const cols = getTermCols();
  const rightW = cols >= 88 ? cols - Math.floor(cols * 0.54) - 3 : cols - 2;
  if (!T.panic) await refreshRightPeek(rightW);
  process.stdout.write(renderScreen());
}

async function updateState(payload) {
  try {
    const result = await engine.handleCommand(payload);
    if (result?.type === "error" || !result?.decision) {
      T.statusMsg = result?.message || L("操作失败，已保留当前状态", "Action failed; current state preserved");
      return false;
    }
    T.st = result;
    T.selectedCards.clear();
    T.statusMsg = "";
    return true;
  } catch (err) {
    T.statusMsg = err?.message || L("操作失败，已保留当前状态", "Action failed; current state preserved");
    return false;
  }
}

async function doNumber(idx) {
  if (T.phase === "setup") {
    const chars = T.catalog?.characters || [];
    const c = chars[idx];
    if (!c) return;
    T.cfg.character = c.id;
    T.statusMsg = `starting ${c.id} A${T.cfg.ascension}...`;
    process.stdout.write(renderScreen());
    const started = await updateState({
      cmd: "start_run",
      character: T.cfg.character,
      ascension: T.cfg.ascension,
      seed: CLI.seed || undefined,
      lang: CLI.lang || engine.lang,
    });
    if (!started) return;
    T.phase = "play";
    T.cursor = 0;
    T.statusMsg = "";
    return;
  }
  const dec = T.st?.decision;
  if (dec === "event_choice") {
    await updateState({ cmd: "action", action: "choose_option", args: { index: idx, option_index: idx } });
    T.cursor = 0;
  } else if (dec === "map_select") {
    const n = (T.st.choices || T.st.next_nodes || [])[idx];
    if (n) {
      await updateState({ cmd: "action", action: "select_map_node", args: { col: n.col, row: n.row } });
      T.cursor = 0;
    }
  } else if (dec === "combat_play") {
    await updateState({ cmd: "action", action: "play_card", args: { card_index: idx, target_index: T.targetIdx } });
    T.cursor = Math.min(T.cursor, Math.max(0, (T.st.hand?.length || 1) - 1));
  } else if (dec === "card_reward") {
    await updateState({ cmd: "action", action: "select_card_reward", args: { index: idx, card_index: idx } });
    T.cursor = 0;
  } else if (dec === "shop") {
    const selected = shopItems()[idx];
    if (!selected) return;
    const { kind, item } = selected;
    const actions = {
      card: ["buy_card", { card_index: item.index }],
      relic: ["buy_relic", { relic_index: item.index }],
      potion: ["buy_potion", { potion_index: item.index }],
      blitz: ["buy_blitz_entry", { index: item.index }],
      remove: ["remove_card", {}],
      foul: ["throw_foul_potion", {}],
    };
    const [action, args] = actions[kind];
    await updateState({ cmd: "action", action, args });
    T.cursor = Math.min(T.cursor, Math.max(0, shopItems().length - 1));
  } else if (dec === "card_select") {
    const card = T.st.cards?.[idx];
    if (!card) return;
    if ((T.st.max_select ?? 1) > 1) {
      if (T.selectedCards.has(idx)) T.selectedCards.delete(idx);
      else if (T.selectedCards.size < T.st.max_select) T.selectedCards.add(idx);
      else T.statusMsg = L(`最多选择 ${T.st.max_select} 张牌`, `Select at most ${T.st.max_select} cards`);
    } else {
      if (await updateState({ cmd: "action", action: "select_cards", args: { indices: String(card.index ?? idx) } })) T.cursor = 0;
    }
  }
}

async function confirmCardSelection() {
  const st = T.st;
  if (st?.decision !== "card_select") return;
  if (T.selectedCards.size < (st.min_select ?? 1)) {
    T.statusMsg = L(`至少选择 ${st.min_select ?? 1} 张牌`, `Select at least ${st.min_select ?? 1} cards`);
    return;
  }
  const indices = [...T.selectedCards].map((index) => st.cards[index].index ?? index).join(",");
  if (await updateState({ cmd: "action", action: "select_cards", args: { indices } })) T.cursor = 0;
}

async function main() {
  const init = await engine.handleCommand({ cmd: "get_init" });
  if (init?.type === "error") {
    console.error(`[${DISGUISE}] Engine init error: ${init.message}`);
    engine.shutdown();
    process.exit(1);
  }
  T.catalog = init.catalog;
  if (init.sync_notice?.text) T.statusMsg = init.sync_notice.text;
  if (init.prefs && !CLI.character) T.cfg.character = init.prefs.character || "Ironclad";
  if (init.prefs && CLI.ascension == null) T.cfg.ascension = init.prefs.ascension ?? 10;

  // Non-interactive snapshot mode (for testing & video asset capture)
  if (CLI.snapshot) {
    T.st = await engine.handleCommand({
      cmd: "start_run",
      character: T.cfg.character,
      ascension: T.cfg.ascension,
      seed: CLI.seed || "S028",
      lang: CLI.lang || engine.lang,
    });
    T.phase = "play";
    T.cursor = CLI.cursor != null ? Number(CLI.cursor) : 2;
    await draw();
    engine.shutdown();
    process.exit(0);
  }

  if (init.state && init.state.decision) {
    T.st = init.state;
    T.phase = "play";
    T.cursor = 0;
  }

  await draw();

  if (!process.stdin.isTTY) {
    engine.shutdown();
    return;
  }

  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);

  let inputBusy = false;
  process.stdin.on("keypress", async (str, key) => {
    if (key?.ctrl && key.name === "c") {
      engine.shutdown();
      process.stdout.write(`${A.rst}\n`);
      process.exit(0);
    }
    if (key?.name === "escape") {
      T.panic = !T.panic;
      await draw();
      return;
    }
    if (T.panic) return;

    if (str === "q") {
      engine.shutdown();
      process.stdout.write(`${A.rst}\n`);
      process.exit(0);
    }
    if (inputBusy) return;
    inputBusy = true;
    try {
      if (key?.name === "up" || str === "k") {
        if (T.phase === "setup") T.charIdx = Math.max(0, T.charIdx - 1);
        else T.cursor = Math.max(0, T.cursor - 1);
      } else if (key?.name === "down" || str === "j") {
        if (T.phase === "setup") {
          const max = (T.catalog?.characters?.length || 6) - 1;
          T.charIdx = Math.min(max, T.charIdx + 1);
        } else {
          const len = T.st?.decision === "shop"
            ? shopItems().length
            : (T.st?.options || T.st?.hand || T.st?.next_nodes || T.st?.cards || []).length;
          T.cursor = Math.min(Math.max(0, len - 1), T.cursor + 1);
        }
      } else if (key?.name === "return") {
        await doNumber(T.phase === "setup" ? T.charIdx : T.cursor);
      } else if (/^[1-9]$/.test(str || "")) {
        await doNumber(Number(str) - 1);
      } else if (str === "0" && T.st?.decision === "shop") {
        await updateState({ cmd: "action", action: "leave_room" });
        T.cursor = 0;
      } else if (str === "0" && T.st?.decision === "card_select" && T.st.can_skip) {
        if (await updateState({ cmd: "action", action: "skip_select" })) T.cursor = 0;
      } else if (str === " " && T.st?.decision === "card_select") {
        await confirmCardSelection();
      } else if (T.phase === "setup" && (str === "-" || str === "_")) {
        T.cfg.ascension = Math.max(0, T.cfg.ascension - 1);
      } else if (T.phase === "setup" && (str === "+" || str === "=")) {
        T.cfg.ascension = Math.min(T.catalog?.max_ascension ?? 10, T.cfg.ascension + 1);
      } else if (str === "e" || str === " ") {
        if (T.st?.decision === "combat_play") {
          await updateState({ cmd: "action", action: "end_turn" });
          T.cursor = 0;
        }
      } else if (str === "t" && T.st?.decision === "combat_play") {
        const enemies = T.st.enemies || [];
        if (enemies.length > 1) {
          for (let s = 1; s <= enemies.length; s++) {
            const cand = (T.targetIdx + s) % enemies.length;
            if (enemies[cand]?.hp > 0) { T.targetIdx = cand; break; }
          }
        }
      } else if (str === "u") {
        const r = await engine.handleCommand({ cmd: "undo" });
        if (r?.type !== "error") { T.st = r; T.statusMsg = "已撤回上一步"; } else T.statusMsg = r.message;
      } else if (str === "r") {
        const r = await engine.handleCommand({ cmd: "restart_combat" });
        if (r?.type !== "error") { T.st = r; T.statusMsg = "已重打本场"; } else T.statusMsg = r.message;
      } else if (str === "R") {
        T.statusMsg = "正在热重启引擎...";
        await draw();
        const r = await engine.handleCommand({ cmd: "reload" });
        if (r?.type === "reload_ok") {
          if (r.catalog) T.catalog = r.catalog;
          if (r.resumed && r.state) { T.st = r.state; T.phase = "play"; T.statusMsg = "已热重启引擎并续档"; }
          else T.statusMsg = "已热重启引擎";
        } else T.statusMsg = r?.message || "热重启失败";
      } else if (str === "b") {
        const r = await engine.handleCommand({ cmd: "rollback" });
        if (r?.type !== "error") { T.st = r; T.statusMsg = "已退回地图"; } else T.statusMsg = r.message;
      } else if (str === "n") {
        T.phase = "setup";
        T.statusMsg = "";
      }
      await draw();
    } catch (err) {
      T.statusMsg = err?.message || L("操作失败", "Action failed");
      process.stdout.write(renderScreen());
    } finally {
      inputBusy = false;
    }
  });
}

main().catch((err) => {
  console.error(err);
  engine.shutdown();
  process.exit(1);
});
