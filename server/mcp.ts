// A small MCP client for remote servers (Streamable HTTP), with the standard sign-in: OAuth 2.1, PKCE and a
// client registered on the spot. LahLah Post, Higgsfield and Kling all speak it, so one client serves the three.
//
// A sign-in opens in the person's own browser and comes back to this app at 127.0.0.1. The tokens are kept in
// connections.json, readable by this user only. They go to the server they came from and are never logged,
// returned to the page, or put in an error.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { redact } from "./env";
import { openPage } from "./open";
import { configDir, writePrivate } from "./settings";

export interface Remote {
  id: string;
  name: string;
  url: string;
  /** An API key that works instead of a sign-in, when there is one. */
  keyEnv?: string;
}
interface Saved {
  url: string;
  clientId: string;
  clientSecret?: string;
  tokenEndpoint: string;
  resource: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}
interface Pending {
  remote: Remote;
  verifier: string;
  redirect: string;
  clientId: string;
  clientSecret?: string;
  tokenEndpoint: string;
  resource: string;
  at: number;
}
export interface Tool {
  name: string;
  description?: string;
  inputSchema?: { properties?: Record<string, { type?: string | string[]; enum?: unknown[]; minimum?: number; maximum?: number }>; required?: string[] };
}
export class NotSignedIn extends Error {}

const file = () => path.join(configDir(), "connections.json");
const readAll = (): Record<string, Saved> => {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf8")) as Record<string, Saved>;
  } catch {
    return {};
  }
};
function save(id: string, s: Saved | null) {
  const all = readAll();
  if (s) all[id] = s;
  else delete all[id];
  writePrivate(file(), JSON.stringify(all, null, 2));
}

/** https only; plain http is allowed for a server on this computer (used in tests). */
function safe(address: string): string {
  const u = new URL(address);
  if (u.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(u.hostname)) throw new Error("The sign-in address is not secure.");
  return u.href;
}
async function json(url: string, init: RequestInit = {}): Promise<Record<string, unknown> | null> {
  const r = await fetch(safe(url), { ...init, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r?.ok) return null;
  return (await r.json().catch(() => null)) as Record<string, unknown> | null;
}

const pending = new Map<string, Pending>();

/** Where this server signs people in: its own 401 says so, then the two standard documents. */
async function discover(remote: Remote) {
  const probe = await fetch(safe(remote.url), { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "ping" }), signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!probe) throw new Error(`${remote.name} could not be reached. Check your internet connection.`);
  const u = new URL(remote.url);
  const named = /resource_metadata="([^"]+)"/.exec(probe.headers.get("www-authenticate") ?? "")?.[1];
  const about = (named && (await json(named))) || (await json(`${u.origin}/.well-known/oauth-protected-resource${u.pathname}`)) || (await json(`${u.origin}/.well-known/oauth-protected-resource`));
  const issuer = new URL((about?.authorization_servers as string[] | undefined)?.[0] ?? u.origin);
  const tail = issuer.pathname.replace(/\/$/, "");
  const meta =
    (await json(`${issuer.origin}/.well-known/oauth-authorization-server${tail}`)) ||
    (await json(`${issuer.origin}${tail}/.well-known/oauth-authorization-server`)) ||
    (await json(`${issuer.origin}${tail}/.well-known/openid-configuration`)) ||
    (await json(`${issuer.origin}/.well-known/openid-configuration${tail}`));
  if (!meta?.authorization_endpoint || !meta.token_endpoint || !meta.registration_endpoint) throw new Error(`${remote.name} does not offer a sign-in this app can use.`);
  const scopes = (about?.scopes_supported ?? meta.scopes_supported) as string[] | undefined;
  return {
    authorize: safe(String(meta.authorization_endpoint)),
    token: safe(String(meta.token_endpoint)),
    register: safe(String(meta.registration_endpoint)),
    resource: String(about?.resource ?? remote.url),
    scope: scopes?.join(" ") ?? "",
  };
}

/** Opens the sign-in page. The browser comes back to /oauth/callback on this app's own port. */
export async function signIn(remote: Remote, port: number): Promise<string> {
  const d = await discover(remote);
  const redirect = `http://127.0.0.1:${port}/oauth/callback`;
  const client = await json(d.register, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "LahLah Marketing", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none", ...(d.scope && { scope: d.scope }) }),
  });
  if (typeof client?.client_id !== "string") throw new Error(`${remote.name} did not accept this app. Try again in a minute.`);
  const verifier = crypto.randomBytes(48).toString("base64url");
  const state = crypto.randomBytes(24).toString("base64url");
  for (const [k, p] of pending) if (Date.now() - p.at > 15 * 60_000 || p.remote.id === remote.id) pending.delete(k);
  pending.set(state, { remote, verifier, redirect, clientId: client.client_id, clientSecret: typeof client.client_secret === "string" ? client.client_secret : undefined, tokenEndpoint: d.token, resource: d.resource, at: Date.now() });
  const url = new URL(d.authorize);
  const q = { response_type: "code", client_id: client.client_id, redirect_uri: redirect, code_challenge: crypto.createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state, resource: d.resource, ...(d.scope && { scope: d.scope }) };
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, v);
  openPage(url.href);
  return url.href;
}

async function token(endpoint: string, form: Record<string, string>) {
  const r = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: new URLSearchParams(form), signal: AbortSignal.timeout(20_000) });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number };
  return r.ok && j.access_token ? { access: j.access_token, refresh: j.refresh_token, expiresAt: j.expires_in ? Date.now() + j.expires_in * 1000 : undefined } : null;
}

/** The browser is back. Returns the name of what is now connected. */
export async function finishSignIn(query: URLSearchParams): Promise<string> {
  const p = pending.get(query.get("state") ?? "");
  if (!p) throw new Error("This sign-in is too old. Start it again in LahLah Marketing.");
  pending.delete(query.get("state")!);
  const code = query.get("code");
  if (!code) throw new Error(`${p.remote.name} was not connected: the sign-in was cancelled.`);
  const t = await token(p.tokenEndpoint, { grant_type: "authorization_code", code, redirect_uri: p.redirect, client_id: p.clientId, code_verifier: p.verifier, resource: p.resource, ...(p.clientSecret && { client_secret: p.clientSecret }) });
  if (!t) throw new Error(`${p.remote.name} did not finish the sign-in. Try again.`);
  save(p.remote.id, { url: p.remote.url, clientId: p.clientId, clientSecret: p.clientSecret, tokenEndpoint: p.tokenEndpoint, resource: p.resource, accessToken: t.access, refreshToken: t.refresh, expiresAt: t.expiresAt });
  sessions.delete(p.remote.id);
  return p.remote.name;
}
export function signOut(id: string) {
  save(id, null);
  sessions.delete(id);
}
const keyOf = (r: Remote) => (r.keyEnv ? process.env[r.keyEnv]?.trim() || "" : "");
export const signedIn = (r: Remote) => !!keyOf(r) || readAll()[r.id]?.url === r.url;

const renewing = new Map<string, Promise<string>>();
/** `refused` = the token the server just turned down. Another call may have renewed it in the meantime. */
async function bearer(r: Remote, refused = ""): Promise<string> {
  if (keyOf(r)) return keyOf(r);
  const s = readAll()[r.id];
  if (!s || s.url !== r.url) throw new NotSignedIn(`${r.name} is not connected. Sign in under Connections.`);
  if (refused !== s.accessToken && (!s.expiresAt || s.expiresAt - Date.now() > 60_000)) return s.accessToken;
  // A refresh token works once, so two calls at the same moment share one renewal.
  if (!renewing.has(r.id))
    renewing.set(
      r.id,
      (async () => {
        const t = s.refreshToken ? await token(s.tokenEndpoint, { grant_type: "refresh_token", refresh_token: s.refreshToken, client_id: s.clientId, resource: s.resource, ...(s.clientSecret && { client_secret: s.clientSecret }) }) : null;
        if (!t) throw new NotSignedIn(`The ${r.name} sign-in has ended. Sign in again under Connections.`);
        save(r.id, { ...s, accessToken: t.access, refreshToken: t.refresh ?? s.refreshToken, expiresAt: t.expiresAt });
        return t.access;
      })().finally(() => renewing.delete(r.id)),
    );
  return renewing.get(r.id)!;
}

const PROTOCOL = "2025-06-18";
const sessions = new Map<string, { id: string | null; version: string }>();
let counter = 0;

async function post(r: Remote, message: object, timeoutMs: number, refused = ""): Promise<{ status: number; reply: Record<string, unknown> | null; session: string | null }> {
  const s = sessions.get(r.id);
  const auth = await bearer(r, refused);
  const res = await fetch(safe(r.url), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${auth}`, ...(s && { "mcp-protocol-version": s.version }), ...(s?.id && { "mcp-session-id": s.id }) },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 401) {
    if (!refused && !keyOf(r)) return post(r, message, timeoutMs, auth);
    throw new NotSignedIn(`${r.name} did not accept the sign-in. Connect it again under Connections.`);
  }
  const session = res.headers.get("mcp-session-id");
  const raw = await res.text();
  const id = (message as { id?: number }).id;
  let reply: Record<string, unknown> | null = null;
  // A server may answer with plain JSON or with an event stream that holds the same messages.
  const parts = (res.headers.get("content-type") ?? "").includes("text/event-stream") ? raw.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("\n")) : [raw];
  for (const p of parts) {
    try {
      const j = JSON.parse(p) as Record<string, unknown>;
      if (j.id === id) reply = j;
    } catch {
      /* not a message */
    }
  }
  return { status: res.status, reply, session };
}

async function request(r: Remote, method: string, params: object, timeoutMs = 60_000, again = true): Promise<Record<string, unknown>> {
  if (!sessions.has(r.id)) {
    const hello = await post(r, { jsonrpc: "2.0", id: ++counter, method: "initialize", params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: "LahLah Marketing", version: "1.0.0" } } }, 30_000);
    const version = (hello.reply?.result as { protocolVersion?: string } | undefined)?.protocolVersion;
    if (!version) throw new Error(`${r.name} did not answer (${hello.status}). Try again in a minute.`);
    sessions.set(r.id, { id: hello.session, version });
    await post(r, { jsonrpc: "2.0", method: "notifications/initialized" }, 30_000).catch(() => undefined);
  }
  const a = await post(r, { jsonrpc: "2.0", id: ++counter, method, params }, timeoutMs);
  if (a.status === 404 && again) {
    sessions.delete(r.id); // the server forgot this session
    return request(r, method, params, timeoutMs, false);
  }
  const error = a.reply?.error as { message?: string } | undefined;
  if (error) throw new Error(`${r.name}: ${redact(error.message ?? "the request was refused")}`);
  if (!a.reply?.result) throw new Error(`${r.name} did not answer (${a.status}). Try again in a minute.`);
  return a.reply.result as Record<string, unknown>;
}

export const listTools = async (r: Remote): Promise<Tool[]> => ((await request(r, "tools/list", {})).tools as Tool[]) ?? [];

/** Calls a tool. Returns its structured answer, or the JSON or text it wrote. */
export async function callTool<T = unknown>(r: Remote, name: string, args: object, timeoutMs = 120_000): Promise<T> {
  const out = (await request(r, "tools/call", { name, arguments: args }, timeoutMs)) as { isError?: boolean; structuredContent?: unknown; content?: { type: string; text?: string }[] };
  const words = (out.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
  if (out.isError) throw new Error(`${r.name}: ${redact(words).slice(0, 400) || "the request was refused"}`);
  if (out.structuredContent !== undefined) return out.structuredContent as T;
  try {
    return JSON.parse(words) as T;
  } catch {
    return words as T;
  }
}
