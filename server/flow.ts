// The flow: Topic, Research, Content, Approval, Script, Video, LahLah Video, LahLah Post.
// The agents run one after the other by themselves and stop where a person has to decide: at the approval
// (unless it is automatic), before anything is filmed with paid credits, at the edit, and before a post.
import fs from "node:fs";
import path from "node:path";
import { blankSteps, currentStep, networkName, NETWORKS, STEPS, type Campaign, type Network, type Script, type StepId, type StepState } from "../shared/types";
import { FORMATS, formatOf } from "../shared/formats";
import { propose, research, writeScript } from "./agents";
import { redact } from "./env";
import { filmOne, quote, videoSeconds } from "./film/index";
import { exportState, openInVideo, openProject, startExport } from "./lahlahVideo";
import { cancelPost, checkPost, movePost, sendPost } from "./post";
import { readSettings } from "./settings";
import { folder, load, newId, now, save, say } from "./store";

const busy = new Set<string>();
const words = (e: unknown) => redact(e instanceof Error ? e.message : String(e)).slice(0, 500);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function mark(c: Campaign, step: StepId, state: StepState, note = "") {
  c.steps[step] = { state, note, at: now() };
}
/** Everything after this step has to be done again. What was made stays on disk. */
function resetAfter(c: Campaign, step: StepId) {
  for (const s of STEPS.slice(STEPS.indexOf(step) + 1)) c.steps[s] = { state: "waiting", note: "" };
}

export interface Brief {
  topic?: unknown; name?: unknown; goal?: unknown; brand?: unknown; audience?: unknown; language?: unknown;
  format?: unknown; aspect?: unknown; seconds?: unknown; networks?: unknown; links?: unknown; autoApprove?: unknown;
}
function applyBrief(c: Campaign, q: Brief) {
  if (q.topic !== undefined) c.topic = clean(q.topic, 400);
  if (q.goal !== undefined) c.goal = clean(q.goal, 400);
  if (q.brand !== undefined) c.brand = clean(q.brand, 1000);
  if (q.audience !== undefined) c.audience = clean(q.audience, 400);
  if (q.language !== undefined) c.language = clean(q.language, 40) || "English";
  if (FORMATS.some((f) => f.id === q.format)) c.format = q.format as string;
  if (["9:16", "16:9"].includes(q.aspect as string)) c.aspect = q.aspect as Campaign["aspect"];
  if (Number(q.seconds)) c.seconds = Math.max(5, Math.min(90, Math.round(Number(q.seconds))));
  if (Array.isArray(q.networks)) {
    const picked = NETWORKS.map((n) => n.id).filter((n) => (q.networks as unknown[]).includes(n));
    if (picked.length) c.networks = picked;
  }
  if (Array.isArray(q.links)) c.links = (q.links as unknown[]).map((l) => clean(l, 2000)).filter((l) => /^https?:\/\//.test(l)).slice(0, 10);
  if (typeof q.autoApprove === "boolean") c.autoApprove = q.autoApprove;
  if (q.name !== undefined) c.name = clean(q.name, 80) || c.name;
}

export function create(q: Brief): Campaign {
  const s = readSettings();
  const topic = clean(q.topic, 400);
  if (topic.length < 3) throw new Error("Type a topic first, for example: kaya toast breakfast sets.");
  const name = clean(q.name, 80) || (topic.length > 48 ? `${topic.slice(0, 47).replace(/\s+\S*$/, "")}…` : topic);
  const c: Campaign = {
    id: newId(name), name, topic, goal: "", brand: s.brand, audience: s.audience, language: s.language, format: "auto", aspect: "9:16", seconds: 24, networks: s.networks,
    links: [], autoApprove: s.autoApprove, createdAt: now(), updatedAt: now(), steps: blankSteps(), ideas: [], feedback: "", log: [],
  };
  applyBrief(c, q);
  say(c, "You", `Started with the topic "${c.topic}"${c.format === "auto" ? "" : ` as: ${formatOf(c.format).name}`}.`);
  save(c);
  go(c.id);
  return c;
}
export function editBrief(id: string, q: Brief): Campaign {
  const c = load(id);
  applyBrief(c, q);
  save(c);
  return c;
}

/** Runs the agents until a person has to decide. Returns at once; the page follows campaign.json. */
export function go(id: string) {
  if (busy.has(id)) return;
  busy.add(id);
  void (async () => {
    for (;;) {
      const c = load(id);
      const step = currentStep(c.steps);
      try {
        if (step === "research") {
          mark(c, step, "working", "Looking for videos that spread");
          save(c);
          c.research = await research(c);
          mark(c, step, "done", `${c.research.videos.length} videos, ${c.research.patterns.length} patterns`);
          say(c, "Research agent", `Studied ${c.research.videos.length} videos on this topic${c.research.dropped ? ` and threw out ${c.research.dropped} whose link does not exist` : ""}.`);
        } else if (step === "propose") {
          mark(c, step, "working", "Thinking of three videos");
          save(c);
          c.ideas = await propose(c);
          c.chosen = undefined;
          c.approvedBy = undefined;
          mark(c, step, "done", `${c.ideas.length} ideas`);
          say(c, "Content agent", `Proposed ${c.ideas.length} videos. Its favourite: ${c.ideas[0].title}.`);
        } else if (step === "approve") {
          if (c.autoApprove) {
            c.chosen = c.ideas[0].id;
            c.approvedBy = "auto";
            mark(c, step, "done", "Approved automatically");
            say(c, "Auto mode", `Approved "${c.ideas[0].title}".`);
          } else {
            mark(c, step, "you", "Choose the video to make");
            save(c);
            return;
          }
        } else if (step === "script") {
          mark(c, step, "working", "Writing the script and the scene prompts");
          save(c);
          c.script = await writeScript(c);
          c.sentToVideo = undefined;
          c.final = undefined;
          c.post = undefined;
          mark(c, step, "done", `${c.script.scenes.length} scenes`);
          say(c, "Script agent", `Wrote "${c.script.title}" in ${c.script.scenes.length} scenes.`);
        } else {
          settle(c);
          save(c);
          return;
        }
        save(c);
      } catch (e) {
        mark(c, step, "failed", words(e));
        say(c, "Problem", words(e));
        save(c);
        return;
      }
    }
  })().finally(() => busy.delete(id));
}

/** Puts the last three steps where the work on disk says they are. */
function settle(c: Campaign) {
  const scenes = c.script?.scenes ?? [];
  const missing = scenes.filter((s) => !s.file).length;
  const filming = scenes.some((s) => s.job?.state === "working");
  if (!scenes.length) return;
  if (c.final || (!missing && !filming)) mark(c, "video", "done", `${scenes.length - missing} clip${scenes.length - missing === 1 ? "" : "s"}`);
  else if (filming) mark(c, "video", "working", `${missing} still to come`);
  else mark(c, "video", "you", `${missing} scene${missing > 1 ? "s" : ""} to film`);
  if (c.steps.video.state !== "done") {
    mark(c, "edit", "waiting");
    mark(c, "post", "waiting");
    return;
  }
  if (c.final) mark(c, "edit", "done", c.final.from);
  else if (c.export?.state === "working") mark(c, "edit", "working", "Exporting from LahLah Video");
  else mark(c, "edit", "you", c.sentToVideo ? "Edit it, then bring it back" : "Open it in LahLah Video");
  if (c.steps.edit.state !== "done") {
    mark(c, "post", "waiting");
    return;
  }
  const p = c.post;
  if (!p) mark(c, "post", "you", "Check the words and choose a time");
  else if (p.status === "published") mark(c, "post", "done", "Live");
  else if (p.status === "scheduled") mark(c, "post", "working", "Scheduled");
  else if (p.status === "publishing" || p.status === "pending") mark(c, "post", "working", "Going out now");
  else if (p.status === "partial") mark(c, "post", "you", "Live on some channels");
  else mark(c, "post", p.status === "failed" ? "failed" : "you", p.status === "failed" ? "It did not go out" : "Waiting in LahLah Post");
}

/** Runs one agent again. Everything after it is done again too. */
export function rerun(id: string, step: StepId, change?: (c: Campaign) => void): Campaign {
  const c = load(id);
  if (busy.has(id)) throw new Error("An agent is still at work on this campaign. Wait until it has finished.");
  if (!["research", "propose", "script"].includes(step)) throw new Error("Only an agent can be run again.");
  if (c.script?.scenes.some((s) => s.job?.state === "working")) throw new Error("A scene is being filmed. Wait until it has finished.");
  change?.(c);
  mark(c, step, "waiting");
  resetAfter(c, step);
  save(c);
  go(id);
  return c;
}
export function approve(id: string, idea: string, edit: { title?: unknown; hook?: unknown; angle?: unknown } = {}): Campaign {
  const c = load(id);
  const pick = c.ideas.find((i) => i.id === idea);
  if (!pick || busy.has(id)) throw new Error("That idea is not ready to approve.");
  for (const k of ["title", "hook", "angle"] as const) if (clean(edit[k], 700)) pick[k] = clean(edit[k], 700);
  c.chosen = pick.id;
  c.approvedBy = "you";
  mark(c, "approve", "done", "Approved by you");
  resetAfter(c, "approve");
  say(c, "You", `Approved "${pick.title}".`);
  save(c);
  go(id);
  return c;
}
/** Another kind of video on the same research: the ideas and everything after them are made again. */
export function changeFormat(id: string, format: string): Campaign {
  const f = FORMATS.find((x) => x.id === format);
  if (!f) throw new Error("There is no such kind of video.");
  const c = load(id);
  if (formatOf(c.format).id === f.id) return c;
  if (Object.values(c.steps).some((s) => s.state === "working")) throw new Error("An agent is still at work on this campaign. Wait until it has finished.");
  if (c.steps.research.state !== "done") {
    c.format = f.id;
    save(c);
    return c;
  }
  rerun(id, "propose", (x) => {
    x.format = f.id;
    x.feedback = "";
    say(x, "You", `Changed the kind of video to: ${f.name}.`);
  });
  return load(id);
}
export function reject(id: string, feedback: string): Campaign {
  const c = load(id);
  c.feedback = clean(feedback, 800);
  say(c, "You", c.feedback ? `Asked for other ideas: ${c.feedback}` : "Asked for other ideas.");
  save(c);
  return rerun(id, "propose");
}

const sceneOf = (c: Campaign, sid: string) => {
  const s = c.script?.scenes.find((x) => x.id === sid);
  if (!s) throw new Error("There is no such scene.");
  return s;
};
export function editScript(id: string, q: Partial<Record<keyof Script, unknown>> & { scene?: string; prompt?: unknown; narration?: unknown; onScreen?: unknown }): Campaign {
  const c = load(id);
  if (!c.script) throw new Error("There is no script yet.");
  if (q.scene) {
    const s = sceneOf(c, q.scene);
    if (typeof q.prompt === "string" && q.prompt.trim()) s.prompt = clean(q.prompt, 4000);
    if (typeof q.narration === "string") s.narration = clean(q.narration, 600);
    if (typeof q.onScreen === "string") s.onScreen = clean(q.onScreen, 80);
  }
  if (clean(q.title, 100)) c.script.title = clean(q.title, 100);
  if (clean(q.caption, 2200)) c.script.caption = clean(q.caption, 2200);
  if (q.captions && typeof q.captions === "object") for (const n of NETWORKS) {
    const t = (q.captions as Record<string, unknown>)[n.id];
    if (typeof t === "string") c.script.captions[n.id] = clean(t, 2200);
  }
  save(c);
  return c;
}

// ---- video ------------------------------------------------------------------------
export function addClip(id: string, sid: string, data: Buffer, ext: string, from: string): Campaign {
  const c = load(id);
  const s = sceneOf(c, sid);
  const name = `scene-${s.id}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(folder(id), name), data);
  keepClip(c, sid, name, from);
  save(c);
  return c;
}
function keepClip(c: Campaign, sid: string, name: string, from: string) {
  const s = sceneOf(c, sid);
  s.file = name;
  s.fileSeconds = videoSeconds(path.join(folder(c.id), name));
  s.madeWith = from;
  s.job = undefined;
  c.final = undefined; // the finished video no longer has every clip
  c.sentToVideo = undefined;
  settle(c);
}
export function dropClip(id: string, sid: string): Campaign {
  const c = load(id);
  const s = sceneOf(c, sid);
  s.file = undefined;
  s.fileSeconds = undefined;
  s.madeWith = undefined;
  c.final = undefined;
  settle(c);
  save(c);
  return c;
}
const wanted = (c: Campaign, ids: unknown) => (c.script?.scenes ?? []).filter((s) => (Array.isArray(ids) && ids.length ? ids.includes(s.id) : !s.file));
export const priceOf = (id: string, film: string, ids: unknown) => {
  const c = load(id);
  const scenes = wanted(c, ids);
  if (!scenes.length) throw new Error("Every scene already has a clip.");
  return quote(film, scenes, c.aspect);
};
/** Films scenes through a connected site. `agreed` is the total the person said yes to: the price is asked again, and a different one stops everything. */
export async function film(id: string, filmId: string, ids: unknown, agreed: unknown): Promise<Campaign> {
  const c = load(id);
  const scenes = wanted(c, ids);
  if (scenes.some((s) => s.job?.state === "working")) throw new Error("That scene is already being filmed.");
  const q = await priceOf(id, filmId, ids);
  if (agreed === undefined || agreed !== (q.total === null ? "unknown" : q.total)) throw new Error("The price has changed, or you have not agreed to it yet. Nothing was filmed.");
  for (const s of scenes) s.job = { state: "working", note: `Filming with ${q.name}` };
  settle(c);
  say(c, "You", `Agreed to film ${scenes.length} scene${scenes.length > 1 ? "s" : ""} with ${q.name}${q.total === null ? "" : ` for ${q.total} ${q.unit}`}.`);
  save(c);
  void (async () => {
    for (const s of scenes) {
      try {
        const r = await filmOne(filmId, s, c.aspect, folder(id));
        keepClip(c, s.id, path.basename(r.file), r.tool);
        say(c, q.name, `Filmed scene ${Number(s.id)}.`);
      } catch (e) {
        s.job = { state: "failed", note: words(e) };
        say(c, "Problem", `Scene ${Number(s.id)}: ${words(e)}`);
      }
      settle(c);
      save(c);
    }
  })();
  return c;
}

// ---- LahLah Video --------------------------------------------------------------------
/** Writes lahlah-edit.json and opens it in LahLah Video, through the same local door its MCP server uses. */
export async function toVideo(id: string, replace: boolean): Promise<{ campaign: Campaign; replaces?: string }> {
  const c = load(id);
  const scenes = (c.script?.scenes ?? []).filter((s) => s.file);
  if (!c.script || !scenes.length) throw new Error("There are no clips to edit yet.");
  const file = path.join(folder(id), "lahlah-edit.json");
  const clips = scenes.map((s) => ({ id: `Scene ${Number(s.id)}`, scene: Number(s.id), shot: 1, src: s.file, ...(s.fileSeconds && { duration: s.fileSeconds }), transition_in: "cut", ...(s.onScreen && { caption: s.onScreen }), ...(s.narration && { voiceover: s.narration }) }));
  fs.writeFileSync(file, JSON.stringify({ schema: "lahlah-edit/1", title: c.script.title, platform: c.aspect === "16:9" ? "youtube" : "tiktok", aspect: c.aspect, fps: 30, clips }, null, 2));
  const r = await openInVideo(file, c.script.title, replace);
  if (!r.opened) return { campaign: c, replaces: r.replaces };
  c.sentToVideo = now();
  settle(c);
  say(c, "You", `Opened ${scenes.length} clip${scenes.length > 1 ? "s" : ""} in LahLah Video.`);
  save(c);
  return { campaign: c };
}
/** Exports the edit from LahLah Video straight into this campaign. */
export async function fromVideo(id: string): Promise<Campaign> {
  const c = load(id);
  if (!c.script) throw new Error("There is no script yet.");
  if (c.export?.state === "working") return c;
  const open = await openProject();
  if (!open) throw new Error("LahLah Video is not running. Open it, or choose an MP4 you exported.");
  if (open !== c.script.title) throw new Error(`LahLah Video has "${open}" open, not "${c.script.title}". Open this campaign there first, or choose an MP4 you exported.`);
  const name = `final-${Date.now()}.mp4`;
  let job = await startExport(c.aspect === "16:9" ? "youtube" : "tiktok", path.join(folder(id), name));
  c.export = { state: "working", progress: 0, note: "" };
  settle(c);
  save(c);
  void (async () => {
    try {
      for (const end = Date.now() + 60 * 60_000; job.state === "running"; ) {
        if (Date.now() > end) throw new Error("LahLah Video did not finish in an hour.");
        await new Promise((ok) => setTimeout(ok, 1500));
        job = await exportState(job.id);
        c.export = { state: "working", progress: job.progress, note: "" };
        save(c);
      }
      if (job.state !== "done") throw new Error(job.error || "LahLah Video could not export it.");
      c.export = undefined;
      keepFinal(c, name, "Edited in LahLah Video");
    } catch (e) {
      c.export = { state: "failed", progress: 0, note: words(e) };
      settle(c);
    }
    save(c);
  })();
  return c;
}
function keepFinal(c: Campaign, name: string, from: string) {
  if (c.post?.status === "published") {
    c.post = undefined; // a new cut of a video that is out already is a new post; the old one stays under Posts
    c.postsEnded = (c.postsEnded ?? 0) + 1;
  }
  c.final = { file: name, seconds: videoSeconds(path.join(folder(c.id), name)), from };
  settle(c);
  say(c, "You", `The finished video is ready. ${from}.`);
}
export function addFinal(id: string, data: Buffer, ext: string): Campaign {
  const c = load(id);
  if (!c.script) throw new Error("There is no script yet.");
  const name = `final-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(folder(id), name), data);
  c.export = undefined;
  keepFinal(c, name, "Your own file");
  save(c);
  return c;
}
/** One clip can go out as it is. */
export function useClip(id: string, sid: string): Campaign {
  const c = load(id);
  const s = sceneOf(c, sid);
  if (!s.file) throw new Error("That scene has no clip yet.");
  keepFinal(c, s.file, `Scene ${Number(s.id)}, not edited`);
  save(c);
  return c;
}

// ---- LahLah Post ---------------------------------------------------------------------
export interface PostRequest {
  networks?: unknown;
  title?: unknown;
  when?: unknown;
  nextSlot?: unknown;
  privacy?: unknown;
}
const posting = new Set<string>();
export async function post(id: string, q: PostRequest): Promise<Campaign> {
  const c = load(id);
  if (!c.script || !c.final) throw new Error("There is no finished video yet.");
  if (c.post && !["failed", "cancelled"].includes(c.post.status)) throw new Error("This video is already in LahLah Post.");
  const networks = (Array.isArray(q.networks) ? q.networks : c.networks).filter((n): n is Network => NETWORKS.some((x) => x.id === n));
  if (!networks.length) throw new Error("Choose at least one channel.");
  const when = typeof q.when === "string" ? q.when : "";
  if (when && !(Date.parse(when) > Date.now())) throw new Error("Choose a time in the future.");
  if (posting.has(id)) throw new Error("It is already on its way.");
  posting.add(id);
  try {
    if (c.post) c.postsEnded = (c.postsEnded ?? 0) + 1;
    c.post = undefined;
    mark(c, "post", "working", "Sending the video to LahLah Post");
    save(c);
    c.post = await sendPost({
      file: path.join(folder(id), c.final.file), title: clean(q.title, 100) || c.script.title, caption: c.script.caption,
      captions: Object.fromEntries(networks.map((n) => [n, c.script!.captions[n] || c.script!.caption])), networks,
      when: when || undefined, nextSlot: q.nextSlot === true, privacy: ["public", "unlisted", "private"].includes(q.privacy as string) ? (q.privacy as "public") : undefined,
      // One finished video makes one post, however often the button is pressed. After a post that failed or was cancelled, the next one gets a new name.
      once: `marketing-${c.id}-${c.createdAt}-${c.final.file}-${c.postsEnded ?? 0}`,
    });
    say(c, "You", `${when || q.nextSlot ? "Scheduled it" : "Posted it"} on ${networks.map(networkName).join(", ")}.`);
  } catch (e) {
    mark(c, "post", "you", words(e));
    save(c);
    throw e;
  } finally {
    posting.delete(id);
  }
  settle(c);
  save(c);
  return c;
}
export async function refreshPost(id: string): Promise<Campaign> {
  const c = load(id);
  if (!c.post) return c;
  const was = c.post.status;
  c.post = await checkPost(c.post.requestId);
  if (c.post.status !== was) say(c, "LahLah Post", c.post.status === "published" ? "The video is live." : `The post is now ${c.post.status}.`);
  settle(c);
  save(c);
  return c;
}
export async function reschedule(id: string, when: string): Promise<Campaign> {
  const c = load(id);
  if (!c.post) throw new Error("Nothing is scheduled.");
  if (!(Date.parse(when) > Date.now())) throw new Error("Choose a time in the future.");
  c.post = await movePost(c.post.requestId, when);
  settle(c);
  save(c);
  return c;
}
export async function cancel(id: string): Promise<Campaign> {
  const c = load(id);
  if (!c.post) return c;
  await cancelPost(c.post.requestId);
  c.post = undefined;
  c.postsEnded = (c.postsEnded ?? 0) + 1;
  settle(c);
  say(c, "You", "Cancelled the scheduled post.");
  save(c);
  return c;
}
