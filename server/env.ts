// Keys come from the environment or from a git-ignored .env beside package.json. They are read into
// memory only: never written to a campaign folder, never returned by the API, and scrubbed from logs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The desktop app runs a compiled copy of the server and says where its files are with LAHLAH_ROOT.
export const ROOT = process.env.LAHLAH_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SECRET_NAMES = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "HIGGSFIELD_API_KEY", "HF_API_KEY", "HF_API_SECRET", "ARK_API_KEY"];
const SECRET_RE = /(_KEY|_TOKEN|_SECRET|PASSWORD)$/i;

export function loadDotEnv(file = path.join(ROOT, ".env")): string[] {
  if (!fs.existsSync(file)) return [];
  const set: string[] = [];
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined && v !== "") {
      process.env[m[1]] = v; // the real environment wins over .env
      set.push(m[1]);
    }
  }
  return set; // names only
}

export const hasKey = (name: string) => !!process.env[name]?.trim();

function secretValues(): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(process.env)) if (v && v.length >= 8 && (SECRET_NAMES.includes(k) || SECRET_RE.test(k))) out.push(v);
  return out;
}

/** Remove every known secret value, and anything shaped like a key, from text bound for a log, a file or the browser. */
export function redact(text: string): string {
  let t = text;
  for (const v of secretValues()) t = t.split(v).join("[hidden]");
  return t.replace(/\b(sk-[A-Za-z0-9_-]{12,}|Bearer\s+[A-Za-z0-9._-]{12,})/g, "[hidden]");
}

export function log(...parts: unknown[]) {
  console.log(redact(parts.map((p) => (typeof p === "string" ? p : JSON.stringify(p))).join(" ")));
}

/**
 * The ChatGPT and Claude desktop apps carry the two sign-in programs inside them. Looking there means a
 * person installs an ordinary app and signs in: nobody has to open a terminal.
 */
export function desktopAppPrograms(home: string, platform: string = process.platform, apps = "/Applications", appData = process.env.APPDATA): string[] {
  const out: string[] = [];
  if (platform === "darwin") for (const at of [apps, path.join(home, "Applications")]) out.push(path.join(at, "ChatGPT.app", "Contents", "Resources", "codex-cli", "bin"));
  // Claude keeps its program in a folder per version: claude-code/2.1.358/<build>/claude.app/Contents/MacOS/claude
  const base = platform === "darwin" ? path.join(home, "Library", "Application Support", "Claude", "claude-code") : platform === "win32" && appData ? path.join(appData, "Claude", "claude-code") : "";
  const program = platform === "win32" ? "claude.exe" : "claude";
  const find = (dir: string, deep: number): string | null => {
    let here: fs.Dirent[];
    try { here = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
    if (here.some((e) => e.isFile() && e.name === program)) return dir;
    if (deep > 0) for (const e of here) if (e.isDirectory()) { const hit = find(path.join(dir, e.name), deep - 1); if (hit) return hit; }
    return null;
  };
  if (base && fs.existsSync(base)) {
    const newest = fs.readdirSync(base).filter((v) => /^\d/.test(v)).sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
    for (const v of newest) { const dir = find(path.join(base, v), 4); if (dir) { out.push(dir); break; } }
  }
  return out.filter((d) => fs.existsSync(d));
}

/**
 * Environment for a child process: the user's own, without any API key. `claude` and `codex` are used with
 * the person's subscription, and both would quietly bill a key instead if they found one.
 */
export function childEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const home = process.env.HOME || process.env.USERPROFILE || "";
  const more = [path.join(home, ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"].filter((p) => p && fs.existsSync(p)).concat(desktopAppPrograms(home)); // the person's own copy comes first
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !SECRET_NAMES.includes(k) && !SECRET_RE.test(k)));
  return { ...clean, PATH: [process.env.PATH, ...more].filter(Boolean).join(path.delimiter), ...extra };
}
