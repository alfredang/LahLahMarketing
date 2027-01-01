import type { AppState, Campaign, PostState, Settings } from "../shared/types";
import type { Quote } from "../server/film/index";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  const r = await fetch(`/api/${path}`, { method, headers: body === undefined || raw ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) }).catch(() => null);
  if (!r) throw new Error("LahLah Marketing stopped answering. Close it and open it again.");
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || "That did not work.");
  return j;
}
const c = (id: string, act = "") => `campaigns/${id}${act && `/${act}`}`;
export const api = {
  state: (fresh = false) => call<AppState>("GET", `state${fresh ? "?fresh" : ""}`),
  saveSettings: (s: Partial<Settings>) => call<Settings>("POST", "settings", s),
  open: (url: string) => call("POST", "open", { url }),
  saveKey: (q: { writer?: string; name?: string; rateOf?: string; value: string }) => call("POST", "keys", q),
  models: (id: string) => call<{ models: string[] }>("GET", `writers/${id}/models`),
  writerSignIn: (id: string) => call("POST", `writers/${id}/signin`, {}),
  connect: (id: string) => call<{ url: string }>("POST", `connect/${id}`, {}),
  disconnect: (id: string) => call("POST", `disconnect/${id}`, {}),
  posts: () => call<{ posts: PostState[] }>("GET", "posts"),
  campaign: (id: string) => call<Campaign>("GET", c(id)),
  create: (q: object) => call<Campaign>("POST", "campaigns", q),
  brief: (id: string, q: object) => call<Campaign>("PATCH", c(id), q),
  remove: (id: string) => call("DELETE", c(id)),
  act: (id: string, what: string, q: object = {}) => call<Campaign>("POST", c(id, what), q),
  price: (id: string, film: string, scenes: string[]) => call<Quote>("POST", c(id, "price"), { film, scenes }),
  toVideo: (id: string, replace: boolean) => call<{ campaign: Campaign; replaces?: string }>("POST", c(id, "to-video"), { replace }),
  addClip: (id: string, scene: string, file: File, from: string) => call<Campaign>("PUT", `${c(id, `scenes/${scene}`)}?from=${encodeURIComponent(from)}`, file),
  dropClip: (id: string, scene: string) => call<Campaign>("DELETE", c(id, `scenes/${scene}`)),
  addFinal: (id: string, file: File) => call<Campaign>("PUT", c(id, "final"), file),
  file: (id: string, name: string, save = false) => `/api/${c(id, `file/${encodeURIComponent(name)}`)}${save ? "?save" : ""}`,
};
