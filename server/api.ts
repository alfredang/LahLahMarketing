// The local API. JSON in, JSON out. It answers this computer only and never returns a key or a token.
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { version } from "../package.json";
import type { AppState, Settings } from "../shared/types";
import { redact } from "./env";
import { films, HIGGSFIELD, KLING, rateName } from "./film/index";
import * as Flow from "./flow";
import { saveKey } from "./keys";
import { videoStatus } from "./lahlahVideo";
import { finishSignIn, signIn, signOut } from "./mcp";
import { openPage } from "./open";
import * as Post from "./post";
import { readSettings, saveSettings } from "./settings";
import * as Store from "./store";
import { models, startSignIn, writerKey, writers } from "./writers";

const REMOTES = [Post.LAHLAH_POST, HIGGSFIELD, KLING];
type Q = Record<string, unknown>;

async function bytes(req: IncomingMessage, limit: number, words: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > limit) throw new Error(words);
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks);
}
async function body(req: IncomingMessage): Promise<Q> {
  const b = await bytes(req, 2_000_000, "That is too much text.");
  return b.length ? (JSON.parse(b.toString("utf8")) as Q) : {};
}
/** A video the person added. Its own first bytes say what it is, never its name. */
async function clip(req: IncomingMessage): Promise<{ ext: string; data: Buffer }> {
  const data = await bytes(req, 1_000_000_000, "That video is larger than 1 GB.");
  if (data.subarray(4, 8).toString("latin1") === "ftyp") return { ext: data.subarray(8, 10).toString("latin1") === "qt" ? "mov" : "mp4", data };
  if (data.subarray(0, 4).toString("hex") === "1a45dfa3") return { ext: "webm", data };
  throw new Error("That file is not an MP4, MOV or WebM video.");
}
const TYPES: Record<string, string> = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm" };

/** A clip, in the pieces a video player asks for. */
function play(req: IncomingMessage, res: ServerResponse, file: string, save: boolean) {
  const size = fs.statSync(file).size;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  const head: Record<string, string | number> = { "content-type": TYPES[path.extname(file)], "accept-ranges": "bytes", ...(save && { "content-disposition": `attachment; filename="${path.basename(file)}"` }) };
  if (m && (m[1] || m[2])) {
    const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const to = Math.min(size - 1, m[1] && m[2] ? Number(m[2]) : size - 1);
    if (from > to) return void res.writeHead(416, { "content-range": `bytes */${size}` }).end();
    res.writeHead(206, { ...head, "content-range": `bytes ${from}-${to}/${size}`, "content-length": to - from + 1 });
    return void fs.createReadStream(file, { start: from, end: to }).pipe(res);
  }
  res.writeHead(200, { ...head, "content-length": size });
  fs.createReadStream(file).pipe(res);
}
const escape = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (title: string, words: string) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>LahLah Marketing</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3f1eb;color:#1c1b19;font:16px/1.5 -apple-system,"Segoe UI",sans-serif}main{background:#fff;border-radius:16px;padding:40px 48px;max-width:420px;text-align:center}h1{font-size:22px;margin:0 0 8px}p{margin:0;color:#6b6961}img{width:72px}</style><main><img src="/icon.png" alt=""><h1>${escape(title)}</h1><p>${escape(words)}</p></main></html>`;

async function state(fresh: boolean): Promise<AppState> {
  const [w, video, post] = await Promise.all([writers(fresh), videoStatus(), Post.postStatus(fresh)]);
  return { app: "LahLah Marketing", version, folder: Store.home(), settings: readSettings(), campaigns: Store.list(), writers: w, films: films(), video, post };
}

async function route(method: string, parts: string[], url: URL, req: IncomingMessage, port: number): Promise<unknown> {
  const [what, id, act, sub] = parts;
  const is = (m: string, ...p: (string | undefined)[]) => method === m && p.length === parts.length && p.every((x, i) => x === undefined || x === parts[i]);

  if (is("GET", "state")) return state(url.searchParams.has("fresh"));
  if (is("POST", "settings")) return saveSettings((await body(req)) as Partial<Settings>);
  if (is("POST", "open")) return openPage(String((await body(req)).url)), {};
  if (is("POST", "keys")) {
    const q = await body(req);
    saveKey(q.rateOf ? rateName(String(q.rateOf)) : q.writer ? (writerKey(String(q.writer)) ?? "") : String(q.name), String(q.value ?? ""));
    Post.forgetPostStatus();
    return {};
  }
  if (is("GET", "writers", undefined, "models")) return { models: await models(id) };
  if (is("POST", "writers", undefined, "signin")) return startSignIn(id), {};
  if (is("POST", "connect", undefined)) {
    const r = REMOTES.find((x) => x.id === id);
    if (!r) throw new Error("There is no such connection.");
    Post.forgetPostStatus();
    return { url: await signIn(r, port) };
  }
  if (is("POST", "disconnect", undefined)) {
    signOut(id);
    if (id === "lahlahpost") saveKey("LAHLAHPOST_API_KEY", "");
    Post.forgetPostStatus();
    return {};
  }
  if (is("GET", "posts")) return { posts: await Post.allPosts() };
  if (is("POST", "campaigns")) return Flow.create(await body(req));

  if (what !== "campaigns" || !id) return undefined;
  if (is("GET", "campaigns", undefined)) return Store.load(id);
  if (is("PATCH", "campaigns", undefined)) return Flow.editBrief(id, await body(req));
  if (is("DELETE", "campaigns", undefined)) return Store.remove(id), {};
  if (is("PUT", "campaigns", undefined, "scenes", undefined)) {
    const c = await clip(req);
    return Flow.addClip(id, sub, c.data, c.ext, url.searchParams.get("from") || "Your own file");
  }
  if (is("DELETE", "campaigns", undefined, "scenes", undefined)) return Flow.dropClip(id, sub);
  if (is("PUT", "campaigns", undefined, "final")) {
    const c = await clip(req);
    return Flow.addFinal(id, c.data, c.ext);
  }
  if (method !== "POST" || parts.length !== 3) return undefined;
  const q = await body(req);
  switch (act) {
    case "run": return Flow.rerun(id, String(q.step) as never);
    case "retry": return Flow.go(id), Store.load(id);
    case "approve": return Flow.approve(id, String(q.idea), q);
    case "format": return Flow.changeFormat(id, String(q.format));
    case "reject": return Flow.reject(id, String(q.feedback ?? ""));
    case "script": return Flow.editScript(id, q);
    case "price": return Flow.priceOf(id, String(q.film), q.scenes);
    case "film": return Flow.film(id, String(q.film), q.scenes, q.agreed);
    case "to-video": return Flow.toVideo(id, q.replace === true);
    case "from-video": return Flow.fromVideo(id);
    case "use-clip": return Flow.useClip(id, String(q.scene));
    case "post": return Flow.post(id, q);
    case "post-check": return Flow.refreshPost(id);
    case "post-move": return Flow.reschedule(id, String(q.when));
    case "post-cancel": return Flow.cancel(id);
    case "folder": {
      const dir = Store.folder(id);
      spawn(process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open", [dir], { detached: true, stdio: "ignore" }).on("error", () => undefined).unref();
      return {};
    }
  }
  return undefined;
}

export async function handle(req: IncomingMessage, res: ServerResponse, url: URL, port: number): Promise<boolean> {
  if (url.pathname === "/oauth/callback" && req.method === "GET") {
    const html = await finishSignIn(url.searchParams).then(
      (name) => (Post.forgetPostStatus(), page(`${name} is connected`, "You can close this page and go back to LahLah Marketing.")),
      (e: Error) => page("Not connected", redact(e.message)),
    );
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" }).end(html);
    return true;
  }
  if (!url.pathname.startsWith("/api/")) return false;
  const parts = url.pathname.slice(5).split("/").filter(Boolean).map(decodeURIComponent);
  const send = (status: number, v: unknown) => void res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(v));
  try {
    if (req.method === "GET" && parts[0] === "campaigns" && parts[2] === "file" && parts.length === 4) {
      const file = path.join(Store.folder(parts[1]), path.basename(parts[3]));
      if (!TYPES[path.extname(file)] || !fs.existsSync(file)) return send(404, { error: "There is no such clip." }), true;
      return play(req, res, file, url.searchParams.has("save")), true;
    }
    const out = await route(req.method ?? "GET", parts, url, req, port);
    if (out === undefined) send(404, { error: "There is nothing here." });
    else send(200, out);
  } catch (e) {
    send(400, { error: redact(e instanceof Error ? e.message : "Something went wrong.") });
  }
  return true;
}
