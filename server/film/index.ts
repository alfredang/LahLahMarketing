// Where the scenes are filmed. Three kinds:
//   by hand  Meta Muse (the default), the Gemini app, or anything else: copy the prompt, bring the clip back
//   sign-in  Higgsfield and Kling, through their own MCP servers with the person's account
//   key      eleven sites reached over their API (restSites.ts)
//
// MONEY: every connected site charges the person's own account. quote() says what a batch costs, or that the
// site names no price, and film() refuses to start unless the person agreed to exactly that quote.
import fs from "node:fs";
import path from "node:path";
import { PLATFORMS, rateEnv } from "../../shared/platforms";
import type { Aspect, FilmInfo, Scene } from "../../shared/types";
import { hasKey, redact } from "../env";
import { callTool, listTools, signedIn, type Remote, type Tool } from "../mcp";
import { REST_VIDEO } from "./restSites";
import type { MediaJob, MediaProvider, MediaResult } from "./types";

export const HIGGSFIELD: Remote = { id: "higgsfield", name: "Higgsfield", url: "https://mcp.higgsfield.ai/mcp" };
export const KLING: Remote = { id: "kling-mcp", name: "Kling AI", url: "https://kling.ai/mcp" };

const BY_HAND: FilmInfo[] = [
  { id: "muse", name: "Meta Muse", kind: "hand", about: "Paste each prompt, then bring the clips back here", url: "https://muse.ai", ready: true, tested: true },
  { id: "gemini-app", name: "Gemini app", kind: "hand", about: "Paste each prompt, then bring the clips back here", url: "https://gemini.google.com/app", ready: true, tested: true },
  { id: "other", name: "Another tool, or your own camera", kind: "hand", about: "Any MP4, MOV or WebM file works", ready: true, tested: true },
];

/** Every link to a video file in an answer, however deep it sits. */
export function videoLinks(v: unknown): string[] {
  const out = new Set<string>();
  const walk = (x: unknown) => {
    if (typeof x === "string") for (const m of x.matchAll(/https:\/\/[^\s"'<>)\]]+?\.(?:mp4|mov|webm)(?:\?[^\s"'<>)\]]*)?/gi)) out.add(m[0]);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") Object.values(x).forEach(walk);
  };
  walk(v);
  return [...out];
}
/** The first value kept under one of these names, however deep it sits. */
export function valueOf(v: unknown, names: string[]): string | undefined {
  if (Array.isArray(v)) {
    for (const x of v) {
      const f = valueOf(x, names);
      if (f) return f;
    }
  } else if (v && typeof v === "object") {
    for (const n of names) {
      const x = (v as Record<string, unknown>)[n];
      if (typeof x === "string" && x) return x;
      if (typeof x === "number") return String(x);
      if (Array.isArray(x) && typeof x[0] === "string") return x[0];
    }
    for (const x of Object.values(v)) {
      const f = valueOf(x, names);
      if (f) return f;
    }
  }
  return undefined;
}
async function download(link: string, outBase: string): Promise<string> {
  const r = await fetch(link, { signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`The clip is ready but could not be downloaded (${r.status}). Save it from the site and add it here.`);
  const file = `${outBase}.${/\.(mp4|mov|webm)(\?|$)/i.exec(link)?.[1]?.toLowerCase() ?? "mp4"}`;
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const LIMIT = 20 * 60_000;

/** Fills in a tool's own fields, by the names it uses for them. Values outside its limits are brought inside. */
export function argsFor(tool: Tool, want: { prompt: string; seconds: number; aspect: string }): Record<string, unknown> {
  const fields = tool.inputSchema?.properties ?? {};
  const out: Record<string, unknown> = {};
  for (const [name, f] of Object.entries(fields)) {
    const type = Array.isArray(f.type) ? f.type[0] : f.type;
    if (/^prompt$/i.test(name)) out[name] = want.prompt;
    else if (/^(aspect_?ratio|ratio)$/i.test(name)) {
      if (!f.enum || f.enum.includes(want.aspect)) out[name] = want.aspect;
    } else if (/^(duration|seconds|duration_seconds)$/i.test(name)) {
      let s: number = Math.min(f.maximum ?? 60, Math.max(f.minimum ?? 1, Math.round(want.seconds)));
      if (f.enum) {
        const allowed = f.enum.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
        s = allowed.find((x) => x >= s) ?? allowed[allowed.length - 1] ?? s;
      }
      out[name] = type === "string" ? String(s) : s;
    }
  }
  return out;
}

const higgsfield: MediaProvider = {
  id: "higgsfield", label: "Higgsfield", kinds: ["video"], paid: true, status: "unverified",
  note: "Your Higgsfield account. The price is asked before anything is made.",
  available: async () => signedIn(HIGGSFIELD),
  async estimate(job) {
    const r = await callTool(HIGGSFIELD, "estimate_video_cost", { params: hfParams(job), context: "Price of one scene before the person agrees" });
    const n = Number((r as { cost?: { credits?: number } })?.cost?.credits);
    return Number.isFinite(n) ? n : null;
  },
  async generate(job) {
    const made = await callTool(HIGGSFIELD, "generate_video", { params: hfParams(job), context: "One scene of a marketing video" }, 180_000);
    const id = valueOf(made, ["job_id", "job_ids", "id"]);
    let link = videoLinks(made)[0];
    if (!link && !id) throw new Error(`Higgsfield took the scene but gave no job number: ${redact(JSON.stringify(made)).slice(0, 200)}`);
    for (const end = Date.now() + LIMIT; !link && Date.now() < end; await pause(2000)) {
      const r = await callTool(HIGGSFIELD, "jobs_wait", { jobs: [{ index: 0, job_id: id }], timeout_seconds: 15 }, 60_000);
      link = videoLinks(r)[0];
      const state = valueOf(r, ["status", "state"]) ?? "";
      if (!link && /fail|error|cancel|nsfw|reject/i.test(state)) throw new Error(`Higgsfield could not make this scene: ${state}.`);
    }
    if (!link) throw new Error("Higgsfield did not finish in 20 minutes. Look for the clip at higgsfield.ai before you film it again.");
    return { file: await download(link, job.outBase), tool: "Higgsfield", note: "" };
  },
};
const hfParams = (job: MediaJob) => ({ model: "auto", prompt: job.prompt, aspect_ratio: job.aspect, duration: Math.max(4, Math.round(job.seconds)), count: 1 });

const kling: MediaProvider = {
  id: "kling-mcp", label: "Kling AI", kinds: ["video"], paid: true, status: "unverified",
  note: "Your Kling account. Kling names no price before it films, and a clip cannot be cancelled.",
  available: async () => signedIn(KLING),
  estimate: async () => null,
  async generate(job) {
    await callTool(KLING, "who_am_i", {}).catch(() => undefined); // Kling asks for this first
    const tool = (await listTools(KLING)).find((t) => t.name === "text_to_video");
    if (!tool) throw new Error("Kling does not offer text to video on this account.");
    const made = await callTool(KLING, tool.name, argsFor(tool, job), 180_000);
    const id = valueOf(made, ["generation_id", "generation_ids", "task_id", "id"]);
    let link = videoLinks(made)[0];
    if (!link && !id) throw new Error(`Kling took the scene but gave no job number: ${redact(JSON.stringify(made)).slice(0, 200)}`);
    const query = (await listTools(KLING)).find((t) => t.name === "query_tasks");
    const field = Object.entries(query?.inputSchema?.properties ?? {}).find(([n]) => /generation_id|task_id/.test(n));
    const ask = { [field?.[0] ?? "generation_id"]: (Array.isArray(field?.[1].type) ? field?.[1].type[0] : field?.[1].type) === "array" ? [id] : id };
    for (const end = Date.now() + LIMIT; !link && Date.now() < end; await pause(8000)) {
      const r = await callTool(KLING, "query_tasks", ask, 60_000);
      link = videoLinks(r)[0];
      const state = valueOf(r, ["status", "task_status", "state"]) ?? "";
      if (!link && /fail|error|reject/i.test(state)) throw new Error(`Kling could not make this scene: ${state}.`);
    }
    if (!link) throw new Error("Kling did not finish in 20 minutes. Look for the clip at kling.ai before you film it again.");
    return { file: await download(link, job.outBase), tool: "Kling AI", note: "" };
  },
};

const PROVIDERS: MediaProvider[] = [higgsfield, kling, ...REST_VIDEO];
const providerOf = (id: string) => PROVIDERS.find((p) => p.id === id);
let fake: MediaProvider | null = null;
export const testWith = (p: MediaProvider | null) => (fake = p);

export function films(): FilmInfo[] {
  return [
    ...BY_HAND,
    { id: "higgsfield", name: "Higgsfield", kind: "signin", about: "Sign in, see the price, then film", url: "https://higgsfield.ai", ready: signedIn(HIGGSFIELD), tested: false, unit: "credits" },
    { id: "kling-mcp", name: "Kling AI", kind: "signin", about: "Sign in, then film with your Kling credits", url: "https://kling.ai", ready: signedIn(KLING), tested: false, unit: "credits" },
    ...PLATFORMS.map((p): FilmInfo => ({
      id: p.provider, name: `${p.name}${p.id === "kling" ? " API" : ""}`, kind: "key", about: p.best, ready: p.keys.every((k) => hasKey(k.env)), tested: false,
      keys: p.keys.map((k) => ({ env: k.env, label: k.label, has: hasKey(k.env) })), keyPage: p.keys_page, rate: Number(process.env[rateEnv(p.id)]) || 0, unit: p.unit,
    })),
  ];
}
export const rateName = (providerId: string) => {
  const p = PLATFORMS.find((x) => x.provider === providerId);
  return p ? rateEnv(p.id) : "";
};
export const filmById = (id: string) => films().find((f) => f.id === id) ?? BY_HAND[0];

export interface Quote {
  film: string;
  name: string;
  unit: string;
  scenes: { id: string; cost: number | null }[];
  /** null = the site names no price before it films. */
  total: number | null;
}
const jobFor = (s: Scene, aspect: Aspect, dir: string): MediaJob => ({ kind: "video", label: `Scene ${s.id}`, prompt: s.prompt, references: [], seconds: s.seconds, aspect, outBase: path.join(dir, `scene-${s.id}-${Date.now()}`) });

export async function quote(id: string, scenes: Scene[], aspect: Aspect): Promise<Quote> {
  const p = fake ?? providerOf(id);
  const info = filmById(id);
  if (!p) throw new Error(`${info.name} is used by hand: copy the prompt and bring the clip back.`);
  if (!(await p.available())) throw new Error(`${info.name} is not connected. Open Connections first.`);
  const lines = [];
  for (const s of scenes) lines.push({ id: s.id, cost: await p.estimate(jobFor(s, aspect, "")) });
  const total = lines.some((l) => l.cost === null) ? null : Math.round(lines.reduce((t, l) => t + (l.cost ?? 0), 0) * 100) / 100;
  return { film: id, name: info.name, unit: info.unit ?? "credits", scenes: lines, total };
}
export async function filmOne(id: string, scene: Scene, aspect: Aspect, dir: string): Promise<MediaResult> {
  const p = fake ?? providerOf(id);
  if (!p) throw new Error("This one is filmed by hand.");
  fs.mkdirSync(dir, { recursive: true });
  return p.generate(jobFor(scene, aspect, dir));
}

/** How long an MP4 or MOV runs, read from its own header. undefined = not known. */
export function videoSeconds(file: string): number | undefined {
  const fd = fs.openSync(file, "r");
  try {
    const end = fs.fstatSync(fd).size;
    const head = Buffer.alloc(16);
    const box = (at: number) => {
      if (at + 8 > end || fs.readSync(fd, head, 0, 16, at) < 8) return null;
      let size = head.readUInt32BE(0);
      const type = head.toString("latin1", 4, 8);
      let skip = 8;
      if (size === 1) {
        size = Number(head.readBigUInt64BE(8));
        skip = 16;
      } else if (size === 0) size = end - at;
      return size < 8 ? null : { type, size, skip };
    };
    let at = 0;
    for (let b = box(at); b; b = box(at)) {
      if (b.type === "moov") {
        let inner = at + b.skip;
        for (let c = box(inner); c && inner < at + b.size; c = box(inner)) {
          if (c.type === "mvhd") {
            const h = Buffer.alloc(40);
            fs.readSync(fd, h, 0, 40, inner + c.skip);
            const wide = h[0] === 1;
            const scale = h.readUInt32BE(wide ? 20 : 12);
            const length = wide ? Number(h.readBigUInt64BE(24)) : h.readUInt32BE(16);
            return scale && length ? Math.round((length / scale) * 100) / 100 : undefined;
          }
          inner += c.size;
        }
      }
      at += b.size;
    }
    return undefined;
  } catch {
    return undefined;
  } finally {
    fs.closeSync(fd);
  }
}
