// API keys, in one file only this user can read. A key is written here and never returned: the page only
// learns whether one is set. The computer's own environment wins over this file.
import fs from "node:fs";
import path from "node:path";
import { PLATFORMS, rateEnv } from "../shared/platforms";
import { loadDotEnv } from "./env";
import { configDir, writePrivate } from "./settings";

const keysFile = () => path.join(configDir(), "keys.env");
export const loadKeys = (): string[] => loadDotEnv(keysFile());

function readFile(): Map<string, string> {
  const out = new Map<string, string>();
  if (!fs.existsSync(keysFile())) return out;
  for (const line of fs.readFileSync(keysFile(), "utf8").split(/\r?\n/)) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim());
    if (m) out.set(m[1], m[2]);
  }
  return out;
}

/** The only names this app will store. */
export const WRITER_KEYS = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "MINIMAX_PLAN_KEY", "DEEPSEEK_API_KEY", "KIMI_API_KEY", "GEMINI_API_KEY", "GLM_API_KEY", "OPENROUTER_API_KEY"];
const allowed = new Set([...WRITER_KEYS, "LAHLAHPOST_API_KEY", ...PLATFORMS.flatMap((p) => p.keys.map((k) => k.env))]);
const rates = new Set(PLATFORMS.map((p) => rateEnv(p.id)));

/** Saves one key; an empty value forgets it. */
export function saveKey(name: string, value: string) {
  const v = value.trim();
  if (rates.has(name)) {
    const n = Number(v || 0);
    if (!Number.isFinite(n) || n < 0 || n > 10000) throw new Error("The cost of one second must be a number, 0 or more.");
  } else if (!allowed.has(name)) throw new Error("This app does not use a key of that name.");
  else if (v && (v.length < 8 || v.length > 600 || /\s/.test(v))) throw new Error("That does not look like a key. Copy it again, without spaces.");
  const map = readFile();
  if (v) {
    map.set(name, v);
    process.env[name] = v;
  } else {
    map.delete(name);
    delete process.env[name];
  }
  writePrivate(keysFile(), `# LahLah Marketing: your keys. Keep this file private.\n${[...map].map(([k, x]) => `${k}=${x}`).join("\n")}\n`);
}
