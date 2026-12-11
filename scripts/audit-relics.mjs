#!/usr/bin/env node
/**
 * Exhaustive Relic Parity Audit — dynamically reflects ALL relics from local sts2.dll
 * and exercises:
 *   Part 1: ALL solo relics (~314) through real RelicCmd.Obtain() + prompt resolution + Combat turn + RestSite hooks
 *   Part 2: 34 deep behavioral effect assertions proving actual gameplay mechanics (CallingBell, Cauldron, Orrery,
 *           NeowsBones, Astrolabe, PandorasBox, DollysMirror, EmptyCage, Kifuda, ScrollBoxes, SeaGlass,
 *           Whetstone/WarPaint/SandCastle + upgrade notices, Toolbox/GamblingChip/ToastyMittens/ChoicesParadox,
 *           Shovel/Girya/DreamCatcher/MiniatureTent, WingedBoots, TheCourier/MembershipCard/MealTicket).
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DLL = path.join(ROOT, "engine/src/Sts2Headless/bin/Release/net9.0/Sts2Headless.dll");
const DOTNET = fs.existsSync(path.join(process.env.HOME || "", ".dotnet/dotnet"))
  ? path.join(process.env.HOME, ".dotnet/dotnet")
  : "dotnet";
const WORKERS = Math.max(2, Math.min(6, Number(process.env.AUDIT_WORKERS || 6)));
const TIMEOUT_MS = 18000;

// Multiplayer-only relics (IsAllowedInternal requires Players.Count > 1)
const MULTIPLAYER_ONLY_RELICS = new Set(["MASSIVE_SCROLL"]);

const REST_RELICS = new Set([
  "SHOVEL", "GIRYA", "MEAT_CLEAVER", "WUPPY", "PUMPKIN_CANDLE",
  "BYRDPIP", "MINIATURE_TENT", "DREAM_CATCHER", "STONE_HUMIDIFIER", "REGAL_PILLOW",
]);

class Worker {
  constructor(id) {
    this.id = id;
    this.proc = null;
    this.buf = "";
    this.waiters = [];
    this.readyPromise = null;
    this.start();
  }
  start() {
    if (this.proc) {
      try { this.proc.kill("SIGKILL"); } catch {}
    }
    this.buf = "";
    this.waiters = [];
    this.proc = spawn(DOTNET, [DLL], {
      cwd: ROOT,
      env: { ...process.env, DOTNET_ROOT: path.join(process.env.HOME || "", ".dotnet") },
      stdio: ["pipe", "pipe", "pipe"],
    });
    this.readyPromise = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error("worker boot timeout")), 25000);
      this._readyResolve = () => { clearTimeout(t); res(); };
    });
    this.proc.stdout.on("data", (d) => {
      this.buf += d.toString();
      let idx;
      while ((idx = this.buf.indexOf("\n")) >= 0) {
        const line = this.buf.slice(0, idx).trim();
        this.buf = this.buf.slice(idx + 1);
        if (!line.startsWith("{")) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.type === "ready" && this._readyResolve) {
          const r = this._readyResolve;
          this._readyResolve = null;
          r();
          continue;
        }
        const w = this.waiters.shift();
        if (w) w.res(msg);
      }
    });
    this.proc.on("exit", (code) => {
      while (this.waiters.length) {
        this.waiters.shift().rej(new Error(`worker exited (${code})`));
      }
    });
  }
  async send(obj, ms = TIMEOUT_MS) {
    await this.readyPromise;
    return new Promise((res, rej) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) this.waiters.splice(idx, 1);
        this.start();
        rej(new Error(`timeout (${ms}ms) on ${obj.cmd}:${obj.action || obj.relic || obj.type || ""}`));
      }, ms);
      this.waiters.push({
        timer,
        res: (m) => { clearTimeout(timer); res(m); },
        rej: (e) => { clearTimeout(timer); rej(e); },
      });
      this.proc.stdin.write(JSON.stringify(obj) + "\n");
    });
  }
  kill() {
    try { this.proc?.kill("SIGKILL"); } catch {}
  }
}

async function resolvePrompts(w, st, maxSteps = 16, log = null) {
  let cur = st;
  for (let step = 0; step < maxSteps; step++) {
    if (!cur || cur.type === "error") return cur;
    const d = cur.decision;
    if (d === "card_select") {
      if (log) log.push(`card_select(${cur.cards?.length},min=${cur.min_select},max=${cur.max_select})`);
      const cards = cur.cards || [];
      const minS = Math.max(0, cur.min_select ?? 1);
      const maxS = Math.max(minS, cur.max_select ?? 1);
      const count = Math.min(cards.length, Math.max(minS, Math.min(maxS, 1)));
      if (count === 0 && cur.can_skip) {
        cur = await w.send({ cmd: "action", action: "skip_select" });
      } else {
        const indices = Array.from({ length: count }, (_, i) => i).join(",");
        cur = await w.send({ cmd: "action", action: "select_cards", args: { indices } });
      }
    } else if (d === "card_reward") {
      if (log) log.push(`card_reward(cards=${cur.cards?.length || 0},pots=${cur.pending_potions?.length || 0})`);
      if ((cur.cards || []).length > 0) {
        cur = await w.send({ cmd: "action", action: "select_card_reward", args: { card_index: 0 } });
      } else if ((cur.pending_potions || []).length > 0) {
        cur = await w.send({ cmd: "action", action: "skip_pending_potions" });
      } else {
        cur = await w.send({ cmd: "action", action: "skip_card_reward" });
      }
    } else if (d === "bundle_select") {
      if (log) log.push(`bundle_select(${cur.bundles?.length})`);
      cur = await w.send({ cmd: "action", action: "select_bundle", args: { bundle_index: 0 } });
    } else {
      break;
    }
  }
  return cur;
}

async function auditOneRelic(w, relic) {
  const failures = [];
  let st = await w.send({ cmd: "start_run", character: "IRONCLAD", seed: "rel_" + relic.id, ascension: 10, lang: "zh" });
  if (st.type === "error") return [{ relic: relic.id, stage: "start_run", error: st.message }];
  await w.send({ cmd: "set_player", hp: 50, max_hp: 80, gold: 300 });

  let ob = await w.send({ cmd: "obtain_relic", relic: relic.id });
  ob = await resolvePrompts(w, ob, 16);
  if (!ob || ob.type === "error") {
    return [{ relic: relic.id, cls: relic.cls, stage: "obtain", error: ob?.message || "null response" }];
  }

  let cbt = await w.send({ cmd: "enter_room", type: "monster", encounter: "NIBBITS_NORMAL" });
  cbt = await resolvePrompts(w, cbt, 6);
  if (!cbt || cbt.type === "error") {
    failures.push({ relic: relic.id, cls: relic.cls, stage: "enter_combat", error: cbt?.message || "null" });
    return failures;
  }
  if (cbt.decision === "combat_play") {
    for (let pi = 0; pi < 2; pi++) {
      if (cbt.decision !== "combat_play") break;
      const playableIdx = (cbt.hand || []).findIndex((c) => c.can_play !== false);
      if (playableIdx < 0) break;
      const aliveIdx = Math.max(0, (cbt.enemies || []).findIndex((e) => e.hp > 0));
      cbt = await w.send({ cmd: "action", action: "play_card", args: { card_index: playableIdx, target_index: aliveIdx } });
      cbt = await resolvePrompts(w, cbt, 6);
      if (!cbt || cbt.type === "error") {
        failures.push({ relic: relic.id, cls: relic.cls, stage: "play_card", error: cbt?.message || "null" });
        return failures;
      }
    }
    if (cbt.decision === "combat_play") {
      cbt = await w.send({ cmd: "action", action: "end_turn" });
      cbt = await resolvePrompts(w, cbt, 6);
      if (!cbt || cbt.type === "error") {
        failures.push({ relic: relic.id, cls: relic.cls, stage: "end_turn", error: cbt?.message || "null" });
        return failures;
      }
    }
  }

  if (REST_RELICS.has(relic.id)) {
    let rs = await w.send({ cmd: "enter_room", type: "rest" });
    if (rs.type === "error") {
      failures.push({ relic: relic.id, cls: relic.cls, stage: "enter_rest", error: rs.message });
    } else if (rs.decision === "rest_site") {
      const opts = rs.options || [];
      const custom = opts.find((o) => o.is_enabled && o.option_id !== "HEAL" && o.option_id !== "SMITH") || opts.find((o) => o.is_enabled);
      if (custom) {
        let res = await w.send({ cmd: "action", action: "choose_option", args: { option_index: custom.index } });
        res = await resolvePrompts(w, res, 8);
        if (!res || res.type === "error") {
          failures.push({ relic: relic.id, cls: relic.cls, stage: `rest_${custom.option_id}`, error: res?.message || "null" });
        }
      }
    }
  }

  return failures;
}

async function runDeepAssertions(w) {
  const failures = [];
  let passed = 0;
  const check = (name, ok, detail) => {
    if (ok) passed++;
    else failures.push({ relic: name, stage: "deep_assert", error: detail });
  };
  const fresh = async (seed) => {
    const st = await w.send({ cmd: "start_run", character: "IRONCLAD", seed, ascension: 10, lang: "zh" });
    await w.send({ cmd: "set_player", hp: 50, max_hp: 80, gold: 800 });
    return st;
  };

  // A. Obtain-effect behavioral assertions (22 relics)
  const obtainCases = [
    ["CALLING_BELL", (b, a) => (a.player.relics.length - b.player.relics.length) >= 4 && a.player.deck.some((c) => c.id.includes("CURSE_OF_THE_BELL"))],
    ["CAULDRON", (b, a) => a.player.potions.length > b.player.potions.length],
    ["ORRERY", (b, a, l) => l.filter((x) => x.startsWith("card_reward")).length >= 5 && (a.player.deck.length - b.player.deck.length) >= 5],
    ["LOST_COFFER", (b, a) => a.player.deck.length > b.player.deck.length && a.player.potions.length > b.player.potions.length],
    ["SMALL_CAPSULE", (b, a) => (a.player.relics.length - b.player.relics.length) >= 2],
    ["LARGE_CAPSULE", (b, a) => (a.player.relics.length - b.player.relics.length) >= 3 && (a.player.deck.length - b.player.deck.length) === 2],
    ["TOY_BOX", (b, a) => (a.player.relics.length - b.player.relics.length) >= 6],
    ["GLASS_EYE", (b, a, l) => l.filter((x) => x.startsWith("card_reward")).length >= 5],
    ["KALEIDOSCOPE", (b, a, l) => l.filter((x) => x.startsWith("card_reward")).length >= 2],
    ["NEOWS_BONES", (b, a) => (a.player.relics.length - b.player.relics.length) >= 3 && a.player.deck.some((c) => c.type === "Curse")],
    ["ASTROLABE", (b, a, l) => l.some((x) => x.startsWith("card_select")) && a.player.deck.filter((c) => c.upgraded).length >= 3],
    ["PANDORAS_BOX", (b, a) => a.player.deck.filter((c) => c.id.includes("STRIKE_IRONCLAD") || c.id.includes("DEFEND_IRONCLAD")).length === 0],
    ["DOLLYS_MIRROR", (b, a, l) => l.some((x) => x.startsWith("card_select")) && (a.player.deck.length - b.player.deck.length) === 1],
    ["EMPTY_CAGE", (b, a, l) => l.some((x) => x.startsWith("card_select")) && (b.player.deck.length - a.player.deck.length) === 2],
    ["KIFUDA", (b, a, l) => l.some((x) => x.startsWith("card_select")) && a.player.deck.some((c) => c.enchantment)],
    ["SCROLL_BOXES", (b, a, l) => l.some((x) => x.startsWith("bundle_select")) && a.player.deck.length > b.player.deck.length],
    ["SEA_GLASS", (b, a, l) => l.some((x) => x.startsWith("card_select")) && a.player.deck.length > b.player.deck.length],
    ["LEAD_PAPERWEIGHT", (b, a) => a.player.deck.length > b.player.deck.length],
    ["HEFTY_TABLET", (b, a) => a.player.deck.length > b.player.deck.length],
    ["WHETSTONE", (b, a) => a.player.deck.filter((c) => c.upgraded).length >= 2 && (a.upgraded_cards || []).length >= 2],
    ["WAR_PAINT", (b, a) => a.player.deck.filter((c) => c.upgraded).length >= 2 && (a.upgraded_cards || []).length >= 2],
    ["SAND_CASTLE", (b, a) => a.player.deck.filter((c) => c.upgraded).length >= 6 && (a.upgraded_cards || []).length >= 6],
  ];
  for (const [id, pred] of obtainCases) {
    const before = await fresh("deep_" + id);
    const log = [];
    const ob = await w.send({ cmd: "obtain_relic", relic: id });
    const after = await resolvePrompts(w, ob, 20, log);
    check(id, Boolean(after && after.type !== "error" && pred(before, after, log)), `err=${after?.message || "assertion failed"} log=${log}`);
  }

  // B. Combat prompt relics (4 relics)
  for (const id of ["TOOLBOX", "GAMBLING_CHIP", "TOASTY_MITTENS", "CHOICES_PARADOX"]) {
    await fresh("deep_cbt_" + id);
    await w.send({ cmd: "obtain_relic", relic: id });
    const log = [];
    let cbt = await w.send({ cmd: "enter_room", type: "monster", encounter: "NIBBITS_NORMAL" });
    cbt = await resolvePrompts(w, cbt, 10, log);
    check(id, log.length > 0 && cbt.decision === "combat_play", `log=${JSON.stringify(log)} final=${cbt.decision}`);
  }

  // C. Rest site relics: Shovel, Girya, DreamCatcher, MiniatureTent (4 relics)
  {
    await fresh("deep_SHOVEL");
    const s = await w.send({ cmd: "obtain_relic", relic: "SHOVEL" });
    const rs = await w.send({ cmd: "enter_room", type: "rest" });
    const dig = (rs.options || []).find((o) => o.option_id === "DIG");
    const after = dig ? await w.send({ cmd: "action", action: "choose_option", args: { option_index: dig.index } }) : null;
    check("SHOVEL", Boolean(dig && after && after.player.relics.length === s.player.relics.length + 1), `dig=${!!dig}`);
  }
  {
    await fresh("deep_GIRYA");
    await w.send({ cmd: "obtain_relic", relic: "GIRYA" });
    const rs = await w.send({ cmd: "enter_room", type: "rest" });
    const lift = (rs.options || []).find((o) => o.option_id === "LIFT");
    const after = lift ? await w.send({ cmd: "action", action: "choose_option", args: { option_index: lift.index } }) : null;
    const cnt = after?.player?.relics?.find((r) => r.id === "GIRYA")?.counter;
    check("GIRYA", Boolean(lift && cnt === 1), `counter=${cnt}`);
  }
  {
    await fresh("deep_DREAM_CATCHER");
    await w.send({ cmd: "obtain_relic", relic: "DREAM_CATCHER" });
    const rs = await w.send({ cmd: "enter_room", type: "rest" });
    const heal = (rs.options || []).find((o) => o.option_id === "HEAL");
    const after = heal ? await w.send({ cmd: "action", action: "choose_option", args: { option_index: heal.index } }) : null;
    check("DREAM_CATCHER", after?.decision === "card_reward" && (after.cards || []).length > 0, `decision=${after?.decision}`);
  }
  {
    await fresh("deep_MINIATURE_TENT");
    await w.send({ cmd: "obtain_relic", relic: "MINIATURE_TENT" });
    const rs1 = await w.send({ cmd: "enter_room", type: "rest" });
    const rs2 = await w.send({ cmd: "action", action: "choose_option", args: { option_index: 0 } });
    const smithIdx = (rs2.options || []).findIndex((o) => o.option_id === "SMITH");
    let ok = rs2.decision === "rest_site" && smithIdx >= 0;
    if (ok) {
      await w.send({ cmd: "action", action: "choose_option", args: { option_index: smithIdx } });
      const after = await w.send({ cmd: "action", action: "select_cards", args: { indices: "0" } });
      ok = after.decision === "map_select" && (after.upgraded_cards || []).length === 1;
    }
    check("MINIATURE_TENT", ok, `afterRest=${rs2.decision}`);
  }

  // D. Map travel (WingedBoots) + Shop relics (TheCourier, MembershipCard, MealTicket) (4 assertions)
  {
    let st = await w.send({ cmd: "start_run", character: "IRONCLAD", seed: "boots1", ascension: 10, lang: "zh" });
    for (let k = 0; k < 5 && st.decision !== "map_select"; k++) {
      if (st.decision === "event_choice") st = await w.send({ cmd: "action", action: "choose_option", args: { option_index: 0 } });
      st = await resolvePrompts(w, st, 10);
    }
    await w.send({ cmd: "set_player", relics: ["BURNING_BLOOD", "WINGED_BOOTS"] });
    const m0 = await w.send({ cmd: "get_map" });
    const allNodes0 = Object.values(m0.rows || {}).flat();
    const r1 = (st.choices || [])[0] || allNodes0.find((n) => n.row === 1);
    await w.send({ cmd: "action", action: "select_map_node", args: { col: r1.col, row: r1.row } });
    const m1 = await w.send({ cmd: "get_map" });
    const allNodes = Object.values(m1.rows || {}).flat();
    const r1Node = allNodes.find((n) => n.col === r1.col && n.row === r1.row);
    const r1ChildKeys = new Set((r1Node.children || []).map((c) => c.col + "," + c.row));
    const flyNode = allNodes.find((n) => n.row === r1.row + 1 && !r1ChildKeys.has(n.col + "," + n.row));
    const afterFly = await w.send({ cmd: "action", action: "select_map_node", args: { col: flyNode.col, row: flyNode.row } });
    const b1 = (afterFly.player?.relics || []).find((r) => r.id === "WINGED_BOOTS")?.counter;
    const afterNorm = await w.send({ cmd: "action", action: "select_map_node", args: { col: flyNode.children[0].col, row: flyNode.children[0].row } });
    const b2 = (afterNorm.player?.relics || []).find((r) => r.id === "WINGED_BOOTS")?.counter;
    check("WINGED_BOOTS", b1 === 2 && b2 === 2, `afterFly=${b1} afterNorm=${b2}`);
  }
  {
    await fresh("deep_THE_COURIER");
    await w.send({ cmd: "obtain_relic", relic: "THE_COURIER" });
    const sh1 = await w.send({ cmd: "enter_room", type: "shop" });
    const sh2 = await resolvePrompts(w, await w.send({ cmd: "action", action: "buy_card", args: { card_index: 0 } }), 8);
    const sh3 = await resolvePrompts(w, await w.send({ cmd: "action", action: "buy_relic", args: { relic_index: 0 } }), 12);
    check("THE_COURIER", sh2?.cards?.[0]?.is_stocked === true && sh2.cards[0].name !== sh1.cards?.[0]?.name && sh3?.relics?.[0]?.is_stocked === true, `cardRefill=${sh2?.cards?.[0]?.is_stocked} relicRefill=${sh3?.relics?.[0]?.is_stocked}`);
  }
  {
    await fresh("deep_MEMBERSHIP_CARD");
    const shBase = await w.send({ cmd: "enter_room", type: "shop" });
    const baseCost = shBase.card_removal_cost;
    await fresh("deep_MEMBERSHIP_CARD");
    await w.send({ cmd: "obtain_relic", relic: "MEMBERSHIP_CARD" });
    const shDisc = await w.send({ cmd: "enter_room", type: "shop" });
    check("MEMBERSHIP_CARD", shDisc.card_removal_cost < baseCost, `removal ${baseCost} -> ${shDisc.card_removal_cost}`);
  }
  {
    await fresh("deep_MEAL_TICKET");
    await w.send({ cmd: "set_player", hp: 40, max_hp: 80 });
    await w.send({ cmd: "obtain_relic", relic: "MEAL_TICKET" });
    const sh = await w.send({ cmd: "enter_room", type: "shop" });
    check("MEAL_TICKET", sh.player.hp === 55, `hp 40 -> ${sh.player.hp}`);
  }

  return { passed, total: passed + failures.length, failures };
}

async function main() {
  const probe = new Worker("probe");
  const ids = await probe.send({ cmd: "get_audit_ids" });
  const allRelics = ids.relics || [];
  const soloRelics = allRelics.filter((r) => !MULTIPLAYER_ONLY_RELICS.has(r.id));
  console.log(`[audit:relics] Loaded ${allRelics.length} relics (${soloRelics.length} solo, ${allRelics.length - soloRelics.length} multiplayer-only) (${WORKERS} workers)`);

  const workers = Array.from({ length: WORKERS }, (_, i) => new Worker(i));
  let cursor = 0, done = 0;
  const allFailures = [];

  async function runWorker(w) {
    while (true) {
      const idx = cursor++;
      if (idx >= soloRelics.length) break;
      const r = soloRelics[idx];
      try {
        const f = await auditOneRelic(w, r);
        if (f.length) allFailures.push(...f);
      } catch (err) {
        allFailures.push({ relic: r.id, cls: r.cls, stage: "exception", error: err.message });
      }
      done++;
      if (done % 60 === 0 || done === soloRelics.length) {
        console.log(`[audit:relics] ${done}/${soloRelics.length} (failures so far: ${allFailures.length})`);
      }
    }
  }

  const [_, deep] = await Promise.all([
    Promise.all(workers.map((w) => runWorker(w))),
    runDeepAssertions(probe),
  ]);
  probe.kill();
  workers.forEach((w) => w.kill());

  allFailures.push(...deep.failures);
  console.log(`\n=== RELIC PARITY AUDIT SUMMARY ===`);
  console.log(`Solo Relics (Obtain + Combat + Rest): ${soloRelics.length - (allFailures.length - deep.failures.length)}/${soloRelics.length} passed`);
  console.log(`Deep Behavioral Assertions:           ${deep.passed}/${deep.total} passed`);
  if (allFailures.length) {
    console.log("FAILURES:", JSON.stringify(allFailures, null, 2));
    process.exitCode = 1;
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
