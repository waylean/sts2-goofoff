#!/usr/bin/env node
/**
 * Cross-platform Steam Slay the Spire 2 detector + Godot PCK localization extractor.
 * Extracts runtime references locally from the user's legitimate Steam installation.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export const REQUIRED_DLLS = [
  "sts2.dll",
  "SmartFormat.dll",
  "SmartFormat.ZString.dll",
  "Sentry.dll",
  "Sentry.Godot.dll",
  "Steamworks.NET.dll",
  "MonoMod.Backports.dll",
  "MonoMod.ILHelpers.dll",
  "0Harmony.dll",
  "System.IO.Hashing.dll",
];

function parseSteamLibraries(vdfPath) {
  const dirs = [];
  try {
    const text = fs.readFileSync(vdfPath, "utf8");
    const re = /"path"\s+"([^"]+)"/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      dirs.push(m[1].replace(/\\\\/g, path.sep));
    }
  } catch {
    // ignore missing vdf
  }
  return dirs;
}

function candidateSteamRoots() {
  const home = os.homedir();
  const roots = new Set();
  if (process.platform === "darwin") {
    roots.add(path.join(home, "Library/Application Support/Steam"));
  } else if (process.platform === "win32") {
    roots.add("C:\\Program Files (x86)\\Steam");
    roots.add("C:\\Program Files\\Steam");
    roots.add("D:\\Steam");
    roots.add("D:\\SteamLibrary");
    roots.add("E:\\SteamLibrary");
  } else {
    roots.add(path.join(home, ".steam/steam"));
    roots.add(path.join(home, ".local/share/Steam"));
    roots.add(path.join(home, ".var/app/com.valvesoftware.Steam/.local/share/Steam"));
  }
  for (const r of Array.from(roots)) {
    const vdf = path.join(r, "steamapps", "libraryfolders.vdf");
    for (const lib of parseSteamLibraries(vdf)) roots.add(lib);
  }
  return Array.from(roots);
}

function findPckInDirs(dirs) {
  for (const d of dirs) {
    if (!d || !fs.existsSync(d)) continue;
    try {
      const files = fs.readdirSync(d);
      const pck = files.find((f) => /\.pck$/i.test(f));
      if (pck) return path.join(d, pck);
    } catch {
      // ignore
    }
  }
  return null;
}

function inspectDirForSts2(rootDir) {
  if (!rootDir || !fs.existsSync(rootDir)) return null;

  // Direct data_sts2_* folder
  if (fs.existsSync(path.join(rootDir, "sts2.dll"))) {
    const parent = path.dirname(rootDir);
    const pck = findPckInDirs([parent, rootDir, path.dirname(parent)]);
    return { dllDir: rootDir, pckPath: pck, gameRoot: parent };
  }

  // macOS app bundle or game root
  const bases = [
    rootDir,
    path.join(rootDir, "SlayTheSpire2.app", "Contents", "Resources"),
    path.join(rootDir, "Contents", "Resources"),
  ];
  for (const base of bases) {
    if (!fs.existsSync(base)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(base, { withFileTypes: true });
    } catch {
      continue;
    }
    const dataDirs = entries
      .filter((e) => e.isDirectory() && /^data_sts2/i.test(e.name))
      .map((e) => path.join(base, e.name));
    for (const dd of dataDirs) {
      if (fs.existsSync(path.join(dd, "sts2.dll"))) {
        const pck = findPckInDirs([base, rootDir, dd]);
        return { dllDir: dd, pckPath: pck, gameRoot: rootDir };
      }
    }
  }
  return null;
}

export function detectSts2(explicitPath = null) {
  const probes = [];
  if (explicitPath) probes.push(explicitPath);
  if (process.env.STS2_GAME_DIR) probes.push(process.env.STS2_GAME_DIR);
  if (process.env.STS2_LIB) probes.push(process.env.STS2_LIB);

  for (const steamRoot of candidateSteamRoots()) {
    probes.push(path.join(steamRoot, "steamapps", "common", "Slay the Spire 2"));
    probes.push(path.join(steamRoot, "steamapps", "common", "SlayTheSpire2"));
  }

  for (const p of probes) {
    const found = inspectDirForSts2(p);
    if (found) return found;
  }
  return null;
}

export function syncGameDlls(dllDir, targetLibDir) {
  fs.mkdirSync(targetLibDir, { recursive: true });
  const copied = [];
  for (const name of REQUIRED_DLLS) {
    const src = path.join(dllDir, name);
    const dst = path.join(targetLibDir, name);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required game DLL: ${src}`);
    }
    fs.copyFileSync(src, dst);
    copied.push(name);
  }
  return copied;
}

/**
 * Pure Node.js Godot PCK (v2 / v3) extractor for localization/eng/*.json and localization/zhs/*.json.
 */
export function extractLocalizationFromPck(pckPath, engineRoot) {
  const fd = fs.openSync(pckPath, "r");
  let pos = 0;

  const readBytes = (len) => {
    const buf = Buffer.allocUnsafe(len);
    const n = fs.readSync(fd, buf, 0, len, pos);
    if (n !== len) throw new Error(`Unexpected EOF reading PCK at ${pos}`);
    pos += len;
    return buf;
  };
  const readU32 = () => readBytes(4).readUInt32LE(0);
  const readU64 = () => Number(readBytes(8).readBigUInt64LE(0));

  try {
    const magic = readU32();
    const version = readU32();
    readU32(); // major
    readU32(); // minor
    readU32(); // patch
    const flags = readU32();

    if (magic !== 0x43504447 || (version !== 2 && version !== 3) || (flags & 1)) {
      throw new Error(`Unsupported Godot PCK header (magic=0x${magic.toString(16)}, version=${version}, flags=${flags})`);
    }
    const baseOffset = readU64();
    if (version === 3) {
      const dirOffset = readU64();
      pos = dirOffset;
    } else {
      pos += 64;
    }

    const fileCount = readU32();
    const entries = [];
    for (let i = 0; i < fileCount; i++) {
      const nameLen = readU32();
      const rawName = readBytes(nameLen).toString("utf8").replace(/\0+$/, "");
      const relOffset = readU64();
      const size = readU64();
      const md5 = readBytes(16);
      const entryFlags = readU32();

      const clean = rawName.startsWith("res://") ? rawName.slice(6) : rawName;
      const parts = clean.split("/");
      if (
        parts.length === 3 &&
        parts[0] === "localization" &&
        (parts[1] === "eng" || parts[1] === "zhs") &&
        parts[2].endsWith(".json")
      ) {
        if (entryFlags !== 0) {
          throw new Error(`Unsupported PCK entry flags (${entryFlags}) on ${rawName}`);
        }
        entries.push({ lang: parts[1], file: parts[2], offset: baseOffset + relOffset, size, md5 });
      }
    }

    if (entries.length === 0) {
      throw new Error("No eng/zhs localization JSON tables found inside PCK");
    }

    const outputs = [];
    for (const ent of entries) {
      const data = Buffer.allocUnsafe(ent.size);
      fs.readSync(fd, data, 0, ent.size, ent.offset);
      const digest = crypto.createHash("md5").update(data).digest();
      if (!digest.equals(ent.md5)) {
        throw new Error(`PCK MD5 checksum mismatch for ${ent.lang}/${ent.file}`);
      }
      JSON.parse(data.toString("utf8"));
      outputs.push({
        outPath: path.join(engineRoot, `localization_${ent.lang}`, ent.file),
        data,
      });
    }

    for (const { outPath, data } of outputs) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, data);
    }
    return outputs.length;
  } finally {
    fs.closeSync(fd);
  }
}

export function findDotnet() {
  const candidates = [
    process.env.DOTNET_BIN,
    process.env.DOTNET_ROOT ? path.join(process.env.DOTNET_ROOT, process.platform === "win32" ? "dotnet.exe" : "dotnet") : null,
    path.join(os.homedir(), ".dotnet", process.platform === "win32" ? "dotnet.exe" : "dotnet"),
    "/usr/local/share/dotnet/dotnet",
    "/opt/homebrew/bin/dotnet",
    "dotnet",
  ].filter(Boolean);
  for (const c of candidates) {
    if (c === "dotnet" || fs.existsSync(c)) return c;
  }
  return "dotnet";
}

// Allow running directly as CLI diagnostic
if (import.meta.url === `file://${process.argv[1]}`) {
  const found = detectSts2(process.argv[2] || null);
  if (!found) {
    console.error("Could not auto-detect Slay the Spire 2. Set STS2_GAME_DIR=/path/to/Slay the Spire 2");
    process.exit(1);
  }
  console.log(JSON.stringify(found, null, 2));
}
