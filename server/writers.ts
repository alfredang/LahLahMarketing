// Who does the thinking: the person's own ChatGPT or Claude subscription (through the program each company
// gives its subscribers), a MiniMax plan, or an API key. One function, write(), whatever is chosen.
//
// What was really run while building is marked `tested`. The others were written from each company's public
// API pages and say so on screen.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import type { WriterInfo } from "../shared/types";
import { childEnv, hasKey, redact } from "./env";
import { run, toolVersion } from "./run";
import { readSettings } from "./settings";

export interface Ask {
  system: string;
  prompt: string;
  /** Look things up on the web. Only the two subscription programs can. */
  web?: boolean;
}
interface KeyWriter {
  id: string;
  name: string;
  kind: "subscription" | "key";
  about: string;
  env: string;
  keyPage: string;
  base: string;
  /** Used when the person has not picked one: the newest match in the site's own list. */
  prefer: RegExp;
  fixed?: string;
}
// Addresses read from each company's API pages on 1 Jan 2027.
const KEYED: KeyWriter[] = [
  { id: "minimax", name: "MiniMax subscription", kind: "subscription", about: "Your MiniMax plan, with the plan's own key", env: "MINIMAX_PLAN_KEY", keyPage: "https://platform.minimax.io/console/plan", base: "https://api.minimax.io/v1", prefer: /^MiniMax-M/i, fixed: "MiniMax-M4" },
  { id: "gemini", name: "Gemini", kind: "key", about: "Google AI Studio key", env: "GEMINI_API_KEY", keyPage: "https://aistudio.google.com/apikey", base: "https://generativelanguage.googleapis.com/v1beta/openai", prefer: /^(models\/)?gemini-[\d.]+-(pro|flash)$/ },
  { id: "deepseek", name: "DeepSeek", kind: "key", about: "DeepSeek platform key", env: "DEEPSEEK_API_KEY", keyPage: "https://platform.deepseek.com/api_keys", base: "https://api.deepseek.com/v1", prefer: /^deepseek-/ },
  { id: "kimi", name: "Kimi", kind: "key", about: "Moonshot AI key", env: "KIMI_API_KEY", keyPage: "https://platform.moonshot.ai/console/api-keys", base: "https://api.moonshot.ai/v1", prefer: /^kimi-/ },
  { id: "glm", name: "GLM", kind: "key", about: "Z.ai key", env: "GLM_API_KEY", keyPage: "https://z.ai/manage-apikey/apikey-list", base: "https://api.z.ai/api/paas/v4", prefer: /^glm-/ },
  { id: "openrouter", name: "OpenRouter", kind: "key", about: "Hundreds of models with one key", env: "OPENROUTER_API_KEY", keyPage: "https://openrouter.ai/settings/keys", base: "https://openrouter.ai/api/v1", prefer: /^openrouter\/auto$/, fixed: "openrouter/auto" },
  { id: "openai", name: "OpenAI API", kind: "key", about: "Pay as you go", env: "OPENAI_API_KEY", keyPage: "https://platform.openai.com/api-keys", base: "https://api.openai.com/v1", prefer: /^gpt-[\d.]+$/ },
  { id: "anthropic", name: "Claude API", kind: "key", about: "Pay as you go", env: "ANTHROPIC_API_KEY", keyPage: "https://platform.claude.com/settings/keys", base: "https://api.anthropic.com/v1", prefer: /^claude-opus-/, fixed: "claude-opus-5-6" },
];

// ---- the two sign-ins -------------------------------------------------------
type SignIn = { installed: boolean; ready: boolean };
const seen = new Map<string, { at: number; state: Promise<SignIn> }>();
async function askSignIn(cmd: "codex" | "claude"): Promise<SignIn> {
  if (!(await toolVersion(cmd))) return { installed: false, ready: false };
  const r = await run(cmd, cmd === "codex" ? ["login", "status"] : ["auth", "status"], { cwd: os.tmpdir(), timeoutMs: 15_000 });
  const words = r.stdout + r.stderr;
  return { installed: true, ready: r.code === 0 && !/"loggedIn":\s*false|not logged in/i.test(words) };
}
function signInState(cmd: "codex" | "claude", fresh = false): Promise<SignIn> {
  const s = seen.get(cmd);
  if (!fresh && s && Date.now() - s.at < 30_000) return s.state;
  const state = askSignIn(cmd);
  seen.set(cmd, { at: Date.now(), state });
  return state;
}
/** Opens the company's own sign-in page in the browser. The program it belongs to keeps the sign-in; this app never sees it. */
export function startSignIn(id: string) {
  const [cmd, args] = id === "codex" ? ["codex", ["login"]] : id === "claude" ? ["claude", ["auth", "login"]] : [];
  if (!cmd) throw new Error("This one has no sign-in.");
  const child = spawn(cmd as string, args as string[], { cwd: os.tmpdir(), env: childEnv(), stdio: "ignore", shell: process.platform === "win32", windowsHide: true });
  const over = setTimeout(() => child.kill(), 10 * 60_000);
  child.on("error", () => clearTimeout(over));
  child.on("close", () => {
    clearTimeout(over);
    seen.delete(id);
  });
}

// ---- keyed writers ----------------------------------------------------------
const keyOf = (w: KeyWriter) => process.env[w.env]?.trim() ?? "";
const headers = (w: KeyWriter): Record<string, string> => (w.id === "anthropic" ? { "x-api-key": keyOf(w), "anthropic-version": "2023-06-01" } : { authorization: `Bearer ${keyOf(w)}` });
const explain = (w: KeyWriter, status: number, body: string) =>
  status === 401 || status === 403 ? `${w.name} did not accept the key. Check it under Connections.`
  : status === 402 ? `${w.name} says the account has no credit left.`
  : status === 429 ? `${w.name} says you have reached a limit. Wait a minute, or choose another writer.`
  : `${w.name} answered ${status}: ${redact(body).slice(0, 200)}`;

/** The models this key may use, newest names first. */
export async function models(id: string): Promise<string[]> {
  if (id === "claude") return ["opus", "sonnet", "haiku"];
  const w = KEYED.find((k) => k.id === id);
  if (!w) return [];
  const r = await fetch(`${w.base}/models${w.id === "anthropic" ? "?limit=100" : ""}`, { headers: headers(w), signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r) throw new Error(`${w.name} could not be reached. Check your internet connection.`);
  const body = await r.text();
  if (r.status === 404) return w.fixed ? [w.fixed] : []; // this site has no list
  if (!r.ok) throw new Error(explain(w, r.status, body));
  const list = (JSON.parse(body) as { data?: { id: string }[] }).data ?? [];
  return list.map((m) => m.id.replace(/^models\//, "")).sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
}
async function modelFor(w: KeyWriter): Promise<string> {
  const picked = readSettings().models[w.id];
  if (picked || w.fixed) return picked || w.fixed!;
  const all = await models(w.id);
  const best = all.find((m) => w.prefer.test(m)) ?? all[0];
  if (!best) throw new Error(`${w.name} gave no list of models. Type a model name under Connections.`);
  return best;
}
async function askKeyed(w: KeyWriter, q: Ask): Promise<string> {
  const model = await modelFor(w);
  const claude = w.id === "anthropic";
  const body = claude
    ? { model, max_tokens: 16000, system: q.system, messages: [{ role: "user", content: q.prompt }] }
    : { model, messages: [{ role: "system", content: q.system }, { role: "user", content: q.prompt }] };
  const r = await fetch(`${w.base}/${claude ? "messages" : "chat/completions"}`, { method: "POST", headers: { ...headers(w), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(600_000) }).catch((e: Error) => {
    throw new Error(e.name === "TimeoutError" ? `${w.name} took longer than 10 minutes.` : `${w.name} could not be reached. Check your internet connection.`);
  });
  const raw = await r.text();
  if (!r.ok) throw new Error(explain(w, r.status, raw));
  const j = JSON.parse(raw) as { choices?: { message?: { content?: string } }[]; content?: { type: string; text?: string }[] };
  const text = claude ? (j.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("") : (j.choices?.[0]?.message?.content ?? "");
  if (!text.trim()) throw new Error(`${w.name} sent back an empty answer.`);
  return text.replace(/<think>[\s\S]*?<\/think>/g, ""); // some models put their thinking in the answer
}

// ---- the two programs -------------------------------------------------------
// Flags checked against `codex exec --help` (codex-cli 0.180.0) and `claude --help` (2.1.358), 1 Jan 2027.
async function askCodex(q: Ask): Promise<string> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lahlah-marketing-"));
  const out = path.join(dir, "answer.txt");
  try {
    const args = ["exec", "--skip-git-repo-check", "--ephemeral", "--sandbox", "read-only", "--color", "never", "-o", out];
    if (q.web) args.push("--web-search", "live");
    const model = readSettings().models.codex;
    if (model) args.push("-m", model);
    const r = await run("codex", [...args, "-"], { input: `${q.system}\n\n${q.prompt}`, cwd: dir, timeoutMs: 900_000 });
    if (r.missing) throw new Error("ChatGPT needs the Codex program on this computer. See Connections.");
    const text = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
    if (r.code !== 0 || !text.trim()) throw new Error(/log ?in|401|unauthori/i.test(r.stderr) ? "Your ChatGPT sign-in has ended. Sign in again under Connections." : `ChatGPT stopped: ${(r.stderr || r.stdout || "no reason was given").trim().slice(-300)}`);
    return text;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
async function askClaude(q: Ask): Promise<string> {
  const tools = q.web ? "WebSearch,WebFetch" : "";
  const args = ["-p", "--output-format", "json", "--tools", tools, ...(q.web ? ["--allowedTools", tools] : []), "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--system-prompt", q.system];
  const model = readSettings().models.claude;
  if (model) args.push("--model", model);
  const r = await run("claude", args, { input: q.prompt, cwd: os.tmpdir(), timeoutMs: 900_000 });
  if (r.missing) throw new Error("Claude needs the Claude Code program on this computer. See Connections.");
  let j: { result?: string; is_error?: boolean } = {};
  try {
    j = JSON.parse(r.stdout) as typeof j;
  } catch {
    /* it stopped before it answered */
  }
  if (r.code !== 0 || j.is_error || !j.result) {
    const why = String(j.result ?? (r.stderr || r.stdout));
    throw new Error(/log ?in|401|auth/i.test(why) ? "Your Claude sign-in has ended. Sign in again under Connections." : `Claude stopped: ${redact(why).trim().slice(0, 300) || "no reason was given"}`);
  }
  return j.result;
}

// ---- what the rest of the app uses -------------------------------------------
export async function writers(fresh = false): Promise<WriterInfo[]> {
  const chosen = readSettings().models;
  const [codex, claude] = await Promise.all([signInState("codex", fresh), signInState("claude", fresh)]);
  return [
    { id: "codex", name: "ChatGPT subscription", kind: "signin", about: "Sign in with your OpenAI account", ...codex, install: "https://developers.openai.com/codex/cli", model: chosen.codex ?? "", web: true, tested: true },
    { id: "claude", name: "Claude subscription", kind: "signin", about: "Sign in with your Claude account", ...claude, install: "https://code.claude.com/docs/en/setup", model: chosen.claude ?? "", web: true, tested: true },
    ...KEYED.map((w): WriterInfo => ({ id: w.id, name: w.name, kind: w.kind, about: w.about, ready: hasKey(w.env), keyPage: w.keyPage, model: chosen[w.id] ?? w.fixed ?? "", web: false, tested: false })),
  ];
}
export const writerKey = (id: string) => KEYED.find((w) => w.id === id)?.env;

/** The writer in use: the one picked under Connections, or else the first that is ready. */
export async function currentWriter(): Promise<WriterInfo> {
  const all = await writers();
  const want = readSettings().writer;
  const w = (want && all.find((x) => x.id === want)) || all.find((x) => x.ready);
  if (!w) throw new Error("No writer is connected yet. Open Connections and sign in with ChatGPT or Claude, or add a key.");
  if (!w.ready) throw new Error(`${w.name} is not connected. Open Connections, or choose another writer.`);
  return w;
}

let fake: ((q: Ask) => Promise<string>) | null = null;
/** For tests: no test ever asks a real model. */
export const testWith = (f: typeof fake) => (fake = f);

export async function write(q: Ask): Promise<string> {
  if (fake) return fake(q);
  const w = await currentWriter();
  if (w.id === "codex") return askCodex(q);
  if (w.id === "claude") return askClaude(q);
  return askKeyed(KEYED.find((k) => k.id === w.id)!, q);
}

/** The first whole JSON object in an answer, whatever words or fences stand around it. */
export function jsonIn(text: string): unknown {
  for (let from = text.indexOf("{"); from >= 0; from = text.indexOf("{", from + 1)) {
    let depth = 0;
    let quoted = false;
    for (let i = from; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === "\\") i++;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        try {
          return JSON.parse(text.slice(from, i + 1));
        } catch {
          break;
        }
      }
    }
  }
  throw new Error("The answer was not in the form this app asked for.");
}

/** Asks for JSON and checks it. A wrong answer is sent back once, with the reason. */
export async function writeJson<T>(q: Ask, check: (v: unknown) => T): Promise<T> {
  const first = await write(q);
  try {
    return check(jsonIn(first));
  } catch (e) {
    const why = e instanceof Error ? e.message : "It was not valid.";
    return check(jsonIn(await write({ system: q.system, prompt: `${q.prompt}\n\nYour last answer could not be used: ${why}\nYour last answer was:\n${first.slice(0, 12_000)}\n\nSend the whole answer again as one JSON object and nothing else.` })));
  }
}
