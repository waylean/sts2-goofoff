#!/usr/bin/env node
/**
 * Exhaustive live sts2.dll parity sweep:
 * Dynamically enumerates ALL Events & ALL Encounters from your local sts2.dll
 * via `get_audit_ids`, then exercises every unlocked event option and every
 * combat encounter (enemy turns + full kill) to catch any headless NRE,
 * MissingMethodException, or combat timeout after Steam updates.
 *
 * Usage: npm run audit [-- --workers=6]
 */
import { spawn } from "node:child_process";
import readline from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findDotnet } from "./detect-sts2.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..");
const DLL = path.join(REPO, "engine/src/Sts2Headless/bin/Release/net9.0/Sts2Headless.dll");
const DOTNET = findDotnet();
const DOTNET_ROOT = path.dirname(DOTNET);

const workersArg = process.argv.find((a) => a.startsWith("--workers="));
const CONCURRENCY = Math.max(1, Math.min(12, Number(workersArg?.split("=")[1] || 6)));

function startEngine() {
  const proc = spawn(DOTNET, [DLL], {
    env: { ...process.env, DOTNET_ROOT },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stderr = "";
  proc.stderr.on("data", (d) => { stderr += d.toString(); });
  const rl = readline.createInterface({ input: proc.stdout });
  const queue = [];
  const waiters = [];
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const obj = JSON.parse(trimmed);
      if (waiters.length) waiters.shift()(obj);
      else queue.push(obj);
    } catch {}
  });
  const nextLine = () => new Promise((resolve, reject) => {
    if (queue.length) return resolve(queue.shift());
    const timer = setTimeout(() => reject(new Error("TIMEOUT (15s)")), 15000);
    waiters.push((v) => { clearTimeout(timer); resolve(v); });
  });
  const send = async (cmd) => {
    proc.stdin.write(JSON.stringify(cmd) + "\n");
    return nextLine();
  };
  const close = () => { try { proc.stdin.end(); proc.kill(); } catch {} };
  return { ready: nextLine(), send, close, getStderr: () => stderr, clearStderr: () => { stderr = ""; } };
}

async function prepAtMap(eng, seed, playerOpts) {
  let st = await eng.send({ cmd: "start_run", character: "Ironclad", ascension: 0, seed, lang: "zh" });
  for (let i = 0; i < 6 && st.decision !== "map_select"; i++) {
    if (st.decision === "event_choice") st = await eng.send({ cmd: "action", action: "choose_option", args: { option_index: 0 } });
    else if (st.decision === "card_reward") st = await eng.send({ cmd: "action", action: "skip_card_reward" });
    else if (st.decision === "card_select") st = await eng.send({ cmd: "action", action: "select_cards", args: { indices: "0" } });
    else if (st.decision === "bundle_select") st = await eng.send({ cmd: "action", action: "select_bundle", args: { bundle_index: 0 } });
    else break;
  }
  await eng.send({ cmd: "set_player", ...playerOpts });
}

// 1. Dynamically query all Event & Encounter IDs from local sts2.dll
const probe = startEngine();
await probe.ready;
const auditIds = await probe.send({ cmd: "get_audit_ids" });
probe.close();
if (auditIds.type !== "audit_ids") {
  console.error("Failed to fetch get_audit_ids:", auditIds);
  process.exit(1);
}
const events = auditIds.events || [];
const encounters = auditIds.encounters || [];
console.log(`[audit] Loaded ${events.length} events + ${encounters.length} encounters from local sts2.dll (${CONCURRENCY} workers)`);

const eventFailures = [];
let eventPassed = 0;

async function testEvent(ev) {
  const playerOpts = {
    hp: 60,
    max_hp: 120,
    gold: 500,
    relics: ["BURNING_BLOOD", "VAJRA", "LANTERN", "ANCHOR"],
    potions: ["FIRE_POTION", "FOUL_POTION"],
    deck: ["STRIKE_IRONCLAD", "DEFEND_IRONCLAD", "BASH", "BLUDGEON", "BLUDGEON", "CARNAGE", "SHRUG_IT_OFF", "POMMEL_STRIKE", "INFLAME", "CLUMSY"],
  };
  let eng = startEngine();
  try {
    await eng.ready;
    await prepAtMap(eng, "EVSWP1", playerOpts);
    eng.clearStderr();
    const st = await eng.send({ cmd: "enter_room", type: "event", event: ev.id });
    if (st.type === "error") {
      eventFailures.push({ event: ev.cls, id: ev.id, stage: "enter", error: st.message });
      return;
    }
    const enterStderr = eng.getStderr();
    if (/Unhandled|NullReferenceException|MissingMethodException|faulted:/i.test(enterStderr)) {
      const m = enterStderr.match(/.*(?:Unhandled|NullReferenceException|MissingMethodException|faulted:).*/gi);
      eventFailures.push({ event: ev.cls, id: ev.id, stage: "stderr_enter", error: (m || []).slice(0, 3).join(" | ") });
      return;
    }
    if (st.decision === "shop") {
      eventPassed++;
      return;
    }
    const optCount = (st.options || []).length;
    eng.close();

    let failed = false;
    for (let optIdx = 0; optIdx < optCount; optIdx++) {
      eng = startEngine();
      try {
        await eng.ready;
        await prepAtMap(eng, "EVSWP2", playerOpts);
        let cur = await eng.send({ cmd: "enter_room", type: "event", event: ev.id });
        const opt = (cur.options || [])[optIdx];
        if (!opt || opt.is_locked) continue;
        eng.clearStderr();
        cur = await eng.send({ cmd: "action", action: "choose_option", args: { option_index: optIdx } });
        for (let step = 0; step < 8; step++) {
          if (cur.type === "error") {
            eventFailures.push({ event: ev.cls, id: ev.id, optIdx, optTitle: opt.title, stage: `step_${step}`, error: cur.message });
            failed = true;
            break;
          }
          const stderrNow = eng.getStderr();
          if (/Unhandled|NullReferenceException|MissingMethodException|faulted:/i.test(stderrNow)) {
            const m = stderrNow.match(/.*(?:Unhandled|NullReferenceException|MissingMethodException|faulted:).*/gi);
            eventFailures.push({ event: ev.cls, id: ev.id, optIdx, optTitle: opt.title, stage: `stderr_${step}`, error: (m || []).slice(0, 3).join(" | ") });
            failed = true;
            break;
          }
          if (cur.decision === "map_select" || cur.decision === "combat_play" || cur.decision === "game_over" || cur.decision === "shop") {
            break;
          } else if (cur.decision === "event_choice") {
            const opts2 = cur.options || [];
            const pick = step >= 3 ? opts2.length - 1 : opts2.findIndex((o) => !o.is_locked);
            if (pick < 0) break;
            cur = await eng.send({ cmd: "action", action: "choose_option", args: { option_index: pick } });
          } else if (cur.decision === "card_select") {
            const minS = cur.min_select ?? 1;
            const idxs = [];
            for (let k = 0; k < Math.max(1, minS) && k < (cur.cards || []).length; k++) idxs.push(k);
            cur = await eng.send({ cmd: "action", action: "select_cards", args: { indices: idxs.join(",") } });
          } else if (cur.decision === "card_reward") {
            cur = await eng.send({ cmd: "action", action: "skip_card_reward" });
          } else if (cur.decision === "bundle_select") {
            cur = await eng.send({ cmd: "action", action: "select_bundle", args: { bundle_index: 0 } });
          } else if (cur.decision === "crystal_sphere") {
            cur = await eng.send({ cmd: "action", action: "crystal_sphere_click", args: { x: 5, y: 5 } });
          } else {
            break;
          }
        }
      } catch (err) {
        eventFailures.push({ event: ev.cls, id: ev.id, optIdx, stage: "exception", error: err.message });
        failed = true;
      } finally {
        eng.close();
      }
    }
    if (!failed) eventPassed++;
  } catch (err) {
    eventFailures.push({ event: ev.cls, id: ev.id, stage: "probe_exception", error: err.message });
  } finally {
    eng.close();
  }
}

const encFailures = [];
let encPassed = 0;

async function testEncounter(enc) {
  const eng = startEngine();
  try {
    await eng.ready;
    await prepAtMap(eng, "ENCSWP", {
      hp: 9999,
      max_hp: 9999,
      relics: ["BURNING_BLOOD", "VAJRA", "AKABEKO", "PEN_NIB", "LANTERN", "BAG_OF_MARBLES", "BRIMSTONE"],
      deck: ["WHIRLWIND", "BLUDGEON", "BLUDGEON", "BLUDGEON", "BLUDGEON", "LIMIT_BREAK", "OFFERING", "OFFERING"],
    });
    eng.clearStderr();
    let st = await eng.send({ cmd: "enter_room", type: "combat", encounter: enc.id });
    if (st.type === "error") {
      encFailures.push({ enc: enc.cls, id: enc.id, stage: "enter", error: st.message });
      return;
    }
    const enterErr = eng.getStderr();
    if (/Unhandled|NullReferenceException|MissingMethodException|combat_turn_timeout/i.test(enterErr)) {
      const lines = enterErr.split("\n").filter((l) => /Unhandled|NullReferenceException|MissingMethodException|timeout|Exception/i.test(l));
      encFailures.push({ enc: enc.cls, id: enc.id, stage: "stderr_enter", error: lines.slice(0, 4).join(" | ") });
      return;
    }
    if (st.decision !== "combat_play" && st.decision !== "card_select") {
      encFailures.push({ enc: enc.cls, id: enc.id, stage: "enter_decision", error: `Expected combat_play on entry, got '${st.decision}'` });
      return;
    }
    for (let turn = 0; turn < 16 && st.decision === "combat_play"; turn++) {
      if (turn < 2) {
        st = await eng.send({ cmd: "action", action: "end_turn" });
      } else {
        for (let p = 0; p < 15 && st.decision === "combat_play"; p++) {
          const hand = st.hand || [];
          const idx = hand.findIndex((c) => c.can_play !== false && (c.type === "Attack" || /OFFERING|LIMIT_BREAK/i.test(c.id || "")));
          if (idx < 0) break;
          const alive = (st.enemies || []).findIndex((e) => e.hp > 0);
          st = await eng.send({ cmd: "action", action: "play_card", args: { card_index: idx, target_index: Math.max(0, alive) } });
          if (st.decision === "card_select") {
            st = await eng.send({ cmd: "action", action: "select_cards", args: { indices: "0" } });
          }
        }
        if (st.decision === "combat_play") {
          st = await eng.send({ cmd: "action", action: "end_turn" });
        }
      }
      if (st.decision === "card_select") {
        st = await eng.send({ cmd: "action", action: "select_cards", args: { indices: "0" } });
      }
      if (st.type === "error") {
        encFailures.push({ enc: enc.cls, id: enc.id, stage: `turn_${turn}`, error: st.message });
        return;
      }
      const errOut = eng.getStderr();
      if (/Unhandled|NullReferenceException|MissingMethodException|combat_turn_timeout/i.test(errOut)) {
        const lines = errOut.split("\n").filter((l) => /Unhandled|NullReferenceException|MissingMethodException|timeout|Exception/i.test(l));
        encFailures.push({ enc: enc.cls, id: enc.id, stage: `stderr_turn_${turn}`, error: lines.slice(0, 4).join(" | ") });
        return;
      }
    }
    const finalErr = eng.getStderr();
    if (/Unhandled|NullReferenceException|MissingMethodException|combat_turn_timeout/i.test(finalErr)) {
      const lines = finalErr.split("\n").filter((l) => /Unhandled|NullReferenceException|MissingMethodException|timeout|Exception/i.test(l));
      encFailures.push({ enc: enc.cls, id: enc.id, stage: "stderr_final", error: lines.slice(0, 4).join(" | ") });
      return;
    }
    encPassed++;
  } catch (err) {
    encFailures.push({ enc: enc.cls, id: enc.id, stage: "exception", error: err.message });
  } finally {
    eng.close();
  }
}

async function runPool(items, fn, label) {
  let cursor = 0;
  let done = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      await fn(item);
      done++;
      if (done % 20 === 0 || done === items.length) {
        console.log(`[audit:${label}] ${done}/${items.length}`);
      }
    }
  }));
}

await runPool(events, testEvent, "events");
await runPool(encounters, testEncounter, "encounters");

console.log(`\n=== PARITY AUDIT SUMMARY ===`);
console.log(`Events:     ${eventPassed}/${events.length} passed (${eventFailures.length} failed)`);
console.log(`Encounters: ${encPassed}/${encounters.length} passed (${encFailures.length} failed)`);
if (eventFailures.length) console.error("EVENT FAILURES:", JSON.stringify(eventFailures, null, 2));
if (encFailures.length) console.error("ENCOUNTER FAILURES:", JSON.stringify(encFailures, null, 2));

process.exit(eventFailures.length || encFailures.length ? 1 : 0);
