// LahLah Post over MCP: the connected channels, the upload, the schedule, and the links once a post is live.
// Nothing here runs by itself: a post is made only when the person presses Schedule or Post now.
import fs from "node:fs";
import path from "node:path";
import type { AppState, PostState } from "../shared/types";
import { callTool, NotSignedIn, signedIn, type Remote } from "./mcp";

export const POST_SITE = (process.env.LAHLAH_POST_URL || "https://lahlahpost.tertiaryinfotech.com").replace(/\/$/, "");
export const LAHLAH_POST: Remote = { id: "lahlahpost", name: "LahLah Post", url: `${POST_SITE}/api/mcp`, keyEnv: "LAHLAHPOST_API_KEY" };

type Accounts = { profiles: { profile: string; accounts: { platform: string; handle: string; status: string }[] }[] };
let seen: { at: number; state: Promise<AppState["post"]> } | null = null;

export const postReady = () => signedIn(LAHLAH_POST);
export function postStatus(fresh = false): Promise<AppState["post"]> {
  if (!postReady()) return Promise.resolve({ connected: false, site: POST_SITE, accounts: [] });
  if (!fresh && seen && Date.now() - seen.at < 60_000) return seen.state;
  const state = callTool<Accounts>(LAHLAH_POST, "list_accounts", {}, 20_000)
    .then((a) => ({ connected: true, site: POST_SITE, accounts: a.profiles.flatMap((p) => p.accounts.map((x) => ({ network: x.platform, handle: x.handle, status: x.status }))) }))
    .catch((e: Error) => ({ connected: !(e instanceof NotSignedIn), site: POST_SITE, accounts: [], error: e.message }));
  seen = { at: Date.now(), state };
  return state;
}
export const forgetPostStatus = () => (seen = null);

interface Described {
  request_id: string;
  status: string;
  title: string;
  scheduled_date: string | null;
  created_at: string;
  results: PostState["results"];
}
const toState = (d: Described): PostState => ({ requestId: d.request_id, status: d.status, title: d.title, scheduledAt: d.scheduled_date, results: d.results ?? {}, checkedAt: new Date().toISOString() });

export interface NewPost {
  file: string;
  title: string;
  caption: string;
  captions: Record<string, string>;
  networks: string[];
  /** ISO time with an offset. Empty = now. */
  when?: string;
  /** LahLah Post's own next free time. */
  nextSlot?: boolean;
  privacy?: "public" | "unlisted" | "private";
  /** The same key never makes two posts, however often it is sent. */
  once: string;
}
export async function sendPost(p: NewPost): Promise<PostState> {
  const up = await callTool<{ upload_id: string; upload_url: string }>(LAHLAH_POST, "create_upload", { filename: path.basename(p.file) });
  const to = new URL(up.upload_url);
  if (to.origin !== new URL(POST_SITE).origin) throw new Error("LahLah Post gave an upload address on another site. Nothing was sent.");
  const put = await fetch(to, { method: "PUT", body: fs.createReadStream(p.file) as never, duplex: "half", headers: { "content-type": "video/mp4", "content-length": String(fs.statSync(p.file).size) }, signal: AbortSignal.timeout(30 * 60_000) } as RequestInit);
  if (!put.ok) throw new Error(`LahLah Post did not take the video (${put.status}): ${((await put.json().catch(() => ({}))) as { error?: string }).error ?? "try again"}`);
  const made = await callTool<Described>(LAHLAH_POST, "upload_video", {
    platforms: p.networks,
    upload_id: up.upload_id,
    title: p.title,
    caption: p.caption,
    platform_captions: p.captions,
    ...(p.when && { scheduled_date: p.when }),
    ...(p.nextSlot && { use_next_slot: true }),
    ...(p.networks.includes("youtube") && p.privacy && { youtube_privacy: p.privacy }),
    idempotency_key: p.once,
  });
  return toState(made);
}
export const checkPost = async (id: string) => toState(await callTool<Described>(LAHLAH_POST, "get_post_status", { request_id: id }, 30_000));
export const movePost = async (id: string, when: string) => toState(await callTool<Described>(LAHLAH_POST, "reschedule_post", { request_id: id, scheduled_date: when }, 30_000));
export const cancelPost = (id: string) => callTool(LAHLAH_POST, "cancel_scheduled_post", { request_id: id }, 30_000);
export const allPosts = async (): Promise<PostState[]> => (await callTool<{ posts: Described[] }>(LAHLAH_POST, "list_posts", { limit: 50 }, 30_000)).posts.map(toState);

interface Found {
  title: string;
  channel?: string;
  views?: number;
  url: string;
}
/** Real YouTube results with real view counts, through the YouTube account connected in LahLah Post. Empty when that is not there. */
export async function youtubeSearch(query: string): Promise<Found[]> {
  if (!postReady()) return [];
  const r = await callTool<{ videos?: Record<string, unknown>[] }>(LAHLAH_POST, "youtube_search", { query, limit: 10 }, 30_000).catch(() => null);
  return (r?.videos ?? []).flatMap((v) => (typeof v.url === "string" && typeof v.title === "string" ? [{ url: v.url, title: v.title, channel: typeof v.channel === "string" ? v.channel : undefined, views: typeof v.views === "number" ? v.views : undefined }] : []));
}
