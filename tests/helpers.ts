// Stand-ins for everything outside this app, so a test never signs in, never spends and never posts.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "lahlah-marketing-test-"));
process.env.LAHLAH_MARKETING_HOME = path.join(root, "home");
process.env.LAHLAH_MARKETING_CONFIG = path.join(root, "config");
process.env.LAHLAH_VIDEO_CONTROL = path.join(root, "control.json");
process.env.LAHLAH_NO_BROWSER = "1";
delete process.env.LAHLAHPOST_API_KEY;
export const ROOT = root;

export const until = async (ok: () => boolean, what: string) => {
  for (let i = 0; i < 1400; i++) {
    if (ok()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`Waited too long for: ${what}`);
};
export const read = async (req: http.IncomingMessage) => {
  const parts: Buffer[] = [];
  for await (const p of req) parts.push(p as Buffer);
  return Buffer.concat(parts);
};
export async function serve(f: (req: http.IncomingMessage, res: http.ServerResponse, url: URL) => Promise<void> | void) {
  const s = http.createServer((req, res) => void Promise.resolve(f(req, res, new URL(req.url ?? "/", "http://127.0.0.1"))).catch((e) => res.writeHead(500).end(String(e))));
  await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok));
  return { base: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, close: () => s.close() };
}
export const send = (res: http.ServerResponse, status: number, v: unknown, head: Record<string, string> = {}) => void res.writeHead(status, { "content-type": "application/json", ...head }).end(JSON.stringify(v));

/** The smallest file that says it is an MP4 and how long it runs. */
export function mp4(seconds: number): Buffer {
  const box = (type: string, body: Buffer) => {
    const h = Buffer.alloc(8);
    h.writeUInt32BE(body.length + 8, 0);
    h.write(type, 4, "latin1");
    return Buffer.concat([h, body]);
  };
  const mvhd = Buffer.alloc(100);
  mvhd.writeUInt32BE(1000, 12);
  mvhd.writeUInt32BE(seconds * 1000, 16);
  return Buffer.concat([box("ftyp", Buffer.from("isom0000", "latin1")), box("moov", box("mvhd", mvhd))]);
}

/** LahLah Post as an MCP server: registration, PKCE, tokens that end, sessions, uploads and posts. */
export async function fakePost() {
  const seen = { tokens: 0, refreshes: 0, uploads: [] as number[], made: [] as Record<string, unknown>[], calls: [] as string[] };
  const codes = new Map<string, { challenge: string; redirect: string }>();
  const posts = new Map<string, Record<string, unknown>>();
  const once = new Map<string, string>();
  let live = "";
  let fail = "";
  const s = await serve(async (req, res, url) => {
    const base = `http://${req.headers.host}`;
    if (url.pathname === "/.well-known/oauth-protected-resource/api/mcp") return send(res, 200, { resource: `${base}/api/mcp`, authorization_servers: [base], scopes_supported: ["post"] });
    if (url.pathname === "/.well-known/oauth-authorization-server") return send(res, 200, { authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, registration_endpoint: `${base}/register` });
    if (url.pathname === "/register") return send(res, 201, { client_id: "client-1" });
    if (url.pathname === "/token") {
      const q = new URLSearchParams((await read(req)).toString());
      if (q.get("grant_type") === "refresh_token") {
        if (q.get("refresh_token") !== `refresh-${seen.tokens}`) return send(res, 400, { error: "invalid_grant" });
        seen.refreshes++;
      } else {
        const c = codes.get(q.get("code") ?? "");
        codes.delete(q.get("code") ?? "");
        const proof = crypto.createHash("sha256").update(q.get("code_verifier") ?? "").digest("base64url");
        if (!c || c.challenge !== proof || c.redirect !== q.get("redirect_uri")) return send(res, 400, { error: "invalid_grant" });
      }
      live = `secret-access-${++seen.tokens}`;
      return send(res, 200, { access_token: live, refresh_token: `refresh-${seen.tokens}`, expires_in: 3600 });
    }
    if (url.pathname.startsWith("/upload/")) {
      seen.uploads.push((await read(req)).length);
      return send(res, 200, {});
    }
    if (url.pathname !== "/api/mcp") return send(res, 404, {});
    if (!live || req.headers.authorization !== `Bearer ${live}`) return send(res, 401, {}, { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/api/mcp"` });
    const m = JSON.parse((await read(req)).toString()) as { id?: number; method: string; params?: { name: string; arguments: Record<string, unknown> } };
    if (m.method === "initialize") return send(res, 200, { jsonrpc: "2.0", id: m.id, result: { protocolVersion: "2025-06-18", capabilities: {} } }, { "mcp-session-id": "s1" });
    if (m.id === undefined) return void res.writeHead(202).end();
    const name = m.params?.name ?? "";
    const a = m.params?.arguments ?? {};
    seen.calls.push(name);
    const answer = (v: unknown) => void res.writeHead(200, { "content-type": "text/event-stream" }).end(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: JSON.stringify(v) }], structuredContent: v } })}\n\n`);
    if (fail === name) return send(res, 200, { jsonrpc: "2.0", id: m.id, result: { isError: true, content: [{ type: "text", text: "The channel is not connected." }] } });
    if (name === "list_accounts") return answer({ profiles: [{ profile: "me", accounts: [{ platform: "youtube", handle: "Kampong Kopi", status: "connected" }] }] });
    if (name === "create_upload") return answer({ upload_id: "up-1", upload_url: `${base}/upload/up-1` });
    if (name === "upload_video") {
      const key = String(a.idempotency_key);
      if (!once.has(key)) {
        const id = `post-${posts.size + 1}`;
        once.set(key, id);
        seen.made.push(a);
        posts.set(id, { request_id: id, status: a.scheduled_date || a.use_next_slot ? "scheduled" : "publishing", title: a.title, scheduled_date: a.scheduled_date ?? null, created_at: new Date().toISOString(), results: {} });
      }
      return answer(posts.get(once.get(key)!));
    }
    const p = posts.get(String(a.request_id));
    if (name === "get_post_status") return answer(p);
    if (name === "reschedule_post") return answer(Object.assign(p!, { scheduled_date: a.scheduled_date }));
    if (name === "cancel_scheduled_post") return posts.delete(String(a.request_id)), answer({ ok: true });
    if (name === "list_posts") return answer({ posts: [...posts.values()] });
    send(res, 200, { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "no such tool" } });
  });
  return {
    ...s, seen, posts,
    endTokens: () => (live = "ended"),
    failOn: (tool: string) => (fail = tool),
    /** What the browser does: open the sign-in page, agree, and come back with a code. */
    agree(link: string) {
      const q = new URL(link).searchParams;
      codes.set("code-1", { challenge: q.get("code_challenge")!, redirect: q.get("redirect_uri")! });
      return new URLSearchParams({ state: q.get("state")!, code: "code-1" });
    },
  };
}

/** LahLah Video's local door, as docs/API.md in its repository describes it. */
export async function fakeVideo() {
  const at = { project: { name: "", path: null as string | null, clips: 0, unsavedChanges: false }, handoffs: [] as string[], exportsAsked: [] as Record<string, unknown>[], polls: 0 };
  const key = "local-video-key";
  const s = await serve(async (req, res, url) => {
    if (req.headers.authorization !== `Bearer ${key}`) return send(res, 401, { error: "key" });
    if (url.pathname === "/v1/status") return send(res, 200, { project: at.project });
    const q = req.method === "POST" ? (JSON.parse((await read(req)).toString()) as Record<string, unknown>) : {};
    if (url.pathname === "/v1/handoff") {
      const edit = JSON.parse(fs.readFileSync(String(q.path), "utf8")) as { title: string; clips: unknown[] };
      at.handoffs.push(String(q.path));
      at.project = { name: edit.title, path: null, clips: edit.clips.length, unsavedChanges: true };
      return send(res, 200, { ok: true });
    }
    if (url.pathname === "/v1/exports") return at.exportsAsked.push(q), send(res, 200, { job: { id: "exp_1", state: "running", progress: 0 } });
    if (url.pathname === "/v1/exports/exp_1") {
      const file = String(at.exportsAsked.at(-1)!.path);
      fs.writeFileSync(file, mp4(25));
      return send(res, 200, { job: { id: "exp_1", state: "done", progress: 1, output: file } });
    }
    send(res, 404, { error: "no route" });
  });
  fs.writeFileSync(process.env.LAHLAH_VIDEO_CONTROL!, JSON.stringify({ baseUrl: s.base, apiKey: key }));
  return { ...s, at };
}
