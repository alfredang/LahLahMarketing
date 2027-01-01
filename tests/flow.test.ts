import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FORMATS } from "../shared/formats";
import { fakePost, fakeVideo, mp4, until } from "./helpers";

type Api = {
  Flow: typeof import("../server/flow"); Store: typeof import("../server/store"); Writers: typeof import("../server/writers"); Film: typeof import("../server/film/index");
  Agents: typeof import("../server/agents"); Mcp: typeof import("../server/mcp"); Post: typeof import("../server/post"); Settings: typeof import("../server/settings");
};
let a: Api;
let post: Awaited<ReturnType<typeof fakePost>>;
let video: Awaited<ReturnType<typeof fakeVideo>>;
const asked: { system: string; prompt: string }[] = [];
let scriptFails = "";
let standIn: NonNullable<Parameters<typeof a.Writers.testWith>[0]>;

beforeAll(async () => {
  post = await fakePost();
  video = await fakeVideo();
  process.env.LAHLAH_POST_URL = post.base; // read when the module loads
  a = {
    Flow: await import("../server/flow"), Store: await import("../server/store"), Writers: await import("../server/writers"), Film: await import("../server/film/index"),
    Agents: await import("../server/agents"), Mcp: await import("../server/mcp"), Post: await import("../server/post"), Settings: await import("../server/settings"),
  };
  process.env.DEEPSEEK_API_KEY = "test-deepseek-key"; // a writer has to be connected, and the stand-in answers for it
  a.Settings.saveSettings({ writer: "deepseek" });
  a.Agents.testLookUp(async (url) => (url.includes("gone") ? "gone" : { title: "The real title", author: "The real channel" }));
  a.Writers.testWith(standIn = async (q) => {
    asked.push(q);
    if (q.system.includes("Research agent"))
      return JSON.stringify({ summary: "People watch breakfast.", patterns: ["A crunch in the first second", "One hand, one cup"], videos: [
        { url: "https://www.youtube.com/watch?v=real1", title: "made up", author: "made up", views: 1200000, views_from: "https://www.youtube.com/watch?v=real1", why: "Sound." },
        { url: "https://www.youtube.com/watch?v=gone1", title: "never existed", why: "x" },
        { url: "https://www.tiktok.com/@a/video/2", title: "t", author: "a", views: 999, why: "No source for the number." },
      ] });
    if (q.system.includes("Content agent")) return `Here you go:\n\`\`\`json\n${JSON.stringify({ ideas: [1, 2, 3].map((n) => ({ title: `Idea ${n}`, hook: "A crunch {loud}", angle: "Start. End.", why: "Sound." })) })}\n\`\`\``;
    if (scriptFails) throw new Error(scriptFails);
    return JSON.stringify({ title: "Kaya toast", logline: "x", look: "x", caption: "Come by. Made with AI #kopi", captions: { youtube: "For YouTube", tiktok: "For TikTok", instagram: "For Instagram" }, scenes: [1, 2].map((n) => ({ seconds: 8, beat: `Beat ${n}`, narration: "Hi", on_screen: n === 1 ? "Crunch" : "", prompt: `9:16 vertical portrait video, about 8 seconds. ${/about N seconds\. (.+?)", then/.exec(q.prompt)?.[1] ?? ""} ${"A fictional woman eats toast. ".repeat(5)}` })) });
  });
});
afterAll(() => (post.close(), video.close()));
beforeEach(() => {
  scriptFails = "";
  a.Film.testWith(null);
});

const links = ["https://www.youtube.com/watch?v=pasted"]; // DeepSeek cannot search, so the person pastes a link
const start = async (more: object = {}) => {
  const c = a.Flow.create({ topic: "Kaya toast for the office crowd", links, seconds: 16, ...more });
  await until(() => !["research", "propose", "script"].some((s) => a.Store.load(c.id).steps[s as "script"].state === "working") && a.Store.load(c.id).steps.propose.state !== "waiting", "the agents");
  return c.id;
};
const ready = async () => {
  const id = await start({ autoApprove: true });
  await until(() => a.Store.load(id).steps.video.state === "you", "the script");
  a.Flow.addClip(id, "01", mp4(8), "mp4", "Meta Muse");
  a.Flow.addClip(id, "02", mp4(7), "mp4", "Meta Muse");
  return id;
};

describe("the agents", () => {
  it("stops at the approval, and writes nothing until an idea is approved", async () => {
    const id = await start();
    const c = a.Store.load(id);
    expect(c.steps.approve.state).toBe("you");
    expect(c.ideas).toHaveLength(3);
    expect(c.script).toBeUndefined();
    a.Flow.approve(id, "idea-2", { hook: "My own hook" });
    await until(() => a.Store.load(id).steps.script.state === "done", "the script");
    expect(a.Store.load(id)).toMatchObject({ chosen: "idea-2", approvedBy: "you" });
    expect(asked.at(-1)!.prompt).toContain("My own hook");
  });
  it("goes straight to the script when approval is automatic, and says so", async () => {
    const id = await start({ autoApprove: true });
    await until(() => a.Store.load(id).steps.script.state === "done", "the script");
    expect(a.Store.load(id)).toMatchObject({ chosen: "idea-1", approvedBy: "auto" });
    expect(a.Store.load(id).steps.video).toMatchObject({ state: "you", note: "2 scenes to film" });
  });
  it("keeps only videos whose link exists, takes the title from the site, and shows no number without a source", async () => {
    const r = a.Store.load(await start()).research!;
    expect(r.videos.map((v) => v.title)).toEqual(["The real title", "The real title"]);
    expect(r.dropped).toBe(1);
    expect(r.videos[0]).toMatchObject({ views: 1200000, viewsFrom: "youtube.com", checked: true });
    expect(r.videos[1].views).toBeUndefined();
  });
  it("sends the person's words back to the Content agent", async () => {
    const id = await start();
    a.Flow.reject(id, "Make it funnier");
    await until(() => a.Store.load(id).steps.approve.state === "you", "new ideas");
    expect(asked.at(-1)!.prompt).toContain("Make it funnier");
  });
  it("says what went wrong, and can go on from there", async () => {
    scriptFails = "No credit left for sk-abcdefghijklmnop1234";
    const id = await start({ autoApprove: true });
    await until(() => a.Store.load(id).steps.script.state === "failed", "the failure");
    expect(a.Store.load(id).steps.script.note).toBe("No credit left for [hidden]");
    scriptFails = "";
    a.Flow.go(id);
    await until(() => a.Store.load(id).steps.script.state === "done", "the second try");
  });
  it("makes the kind of video the person chose, in the ideas, the order of scenes and every prompt", async () => {
    for (const f of FORMATS.slice(1)) {
      asked.length = 0;
      const id = await start({ format: f.id, autoApprove: true });
      await until(() => a.Store.load(id).steps.video.state === "you", "the script");
      const c = a.Store.load(id);
      expect(c.format).toBe(f.id);
      expect(asked.find((q) => q.system.includes("Content agent"))!.prompt).toContain(f.ideas);
      const script = asked.find((q) => q.system.includes("Script agent"))!.prompt;
      expect(script).toContain(f.scenes);
      expect(script).toContain(f.look);
      for (const s of c.script!.scenes) expect(s.prompt).toContain(f.opens);
    }
  });
  it("sends a prompt back that is not of the chosen kind", async () => {
    const id = await start({ format: "product" });
    a.Flow.approve(id, "idea-1");
    await until(() => a.Store.load(id).steps.video.state === "you", "the script");
    const c = a.Store.load(id);
    const bad = { title: "T", caption: "C", scenes: [{ seconds: 8, prompt: `9:16 vertical portrait video, about 8 seconds. ${"Someone talks. ".repeat(9)}` }] };
    const good = { ...bad, scenes: [{ seconds: 8, prompt: `9:16 vertical portrait video, about 8 seconds. ${FORMATS.find((f) => f.id === "product")!.opens} ${"The bottle turns. ".repeat(9)}` }] };
    const answers = [bad, good];
    let asks = 0;
    a.Writers.testWith(async () => JSON.stringify(answers[asks++]));
    const s = await a.Agents.writeScript(c).finally(() => a.Writers.testWith(standIn));
    expect(asks).toBe(2);
    expect(s.scenes[0].prompt).toContain("the product is the hero");
  });
  it("changes the kind later: new ideas on the same research, and an unknown kind changes nothing", async () => {
    const id = await start();
    expect(a.Store.load(id).format).toBe("auto");
    const found = a.Store.load(id).research;
    expect(() => a.Flow.changeFormat(id, "nonsense")).toThrow(/no such kind/);
    a.Flow.changeFormat(id, "influencer");
    await until(() => a.Store.load(id).steps.approve.state === "you", "new ideas");
    const c = a.Store.load(id);
    expect(c.format).toBe("influencer");
    expect(c.research).toEqual(found);
    expect(asked.at(-1)!.prompt).toContain("openly AI");
  });
  it("still runs a campaign from before the kinds existed", async () => {
    const id = await start();
    const c = a.Store.load(id);
    delete c.format;
    a.Store.save(c);
    a.Flow.approve(id, "idea-1");
    await until(() => a.Store.load(id).steps.video.state === "you", "the script");
    expect(asked.at(-1)!.prompt).not.toContain("kind of video the person chose");
  });
  it("needs a topic", () => expect(() => a.Flow.create({ topic: " " })).toThrow(/topic/));
});

describe("filming with paid credits", () => {
  let made = 0;
  const site = (cost: number | null) => ({
    id: "x", label: "X", kinds: ["video" as const], paid: true, status: "unverified" as const, note: "", available: async () => true, estimate: async () => cost,
    generate: async (j: { outBase: string }) => (made++, fs.writeFileSync(`${j.outBase}.mp4`, mp4(5)), { file: `${j.outBase}.mp4`, tool: "X", note: "" }),
  });
  it("films nothing without a yes to exactly this price", async () => {
    const id = await start({ autoApprove: true });
    await until(() => a.Store.load(id).steps.video.state === "you", "the script");
    a.Film.testWith(site(35));
    expect(await a.Flow.priceOf(id, "higgsfield", [])).toMatchObject({ total: 70 });
    for (const agreed of [undefined, 0, 35, "unknown"]) await expect(a.Flow.film(id, "higgsfield", [], agreed)).rejects.toThrow(/Nothing was filmed/);
    expect(made).toBe(0);
    await a.Flow.film(id, "higgsfield", ["01"], 35);
    await until(() => !!a.Store.load(id).script!.scenes[0].file, "one clip");
    expect(made).toBe(1);
    expect(a.Store.load(id).script!.scenes[0]).toMatchObject({ fileSeconds: 5, madeWith: "X" });
    expect(a.Store.load(id).steps.video).toMatchObject({ state: "you", note: "1 scene to film" });
  });
  it("needs its own yes when the site names no price", async () => {
    const id = await start({ autoApprove: true });
    await until(() => a.Store.load(id).steps.video.state === "you", "the script");
    a.Film.testWith(site(null));
    await expect(a.Flow.film(id, "kling-mcp", ["01"], null)).rejects.toThrow(/Nothing was filmed/);
    await a.Flow.film(id, "kling-mcp", ["01"], "unknown");
    await until(() => !!a.Store.load(id).script!.scenes[0].file, "one clip");
  });
});

describe("LahLah Video", () => {
  it("asks before it replaces work that is not saved, then opens the clips and brings the edit back", async () => {
    const id = await ready();
    expect(a.Store.load(id).steps.edit.state).toBe("you");
    video.at.project = { name: "The Cleaner", path: null, clips: 9, unsavedChanges: true };
    expect((await a.Flow.toVideo(id, false)).replaces).toBe("The Cleaner");
    expect(video.at.handoffs).toHaveLength(0);
    await expect(a.Flow.fromVideo(id)).rejects.toThrow(/has "The Cleaner" open/);
    expect(video.at.exportsAsked).toHaveLength(0);

    await a.Flow.toVideo(id, true);
    const edit = JSON.parse(fs.readFileSync(video.at.handoffs[0], "utf8"));
    expect(edit).toMatchObject({ schema: "lahlah-edit/1", platform: "tiktok", aspect: "9:16" });
    expect(edit.clips.map((x: { duration: number }) => x.duration)).toEqual([8, 7]);
    for (const x of edit.clips) expect(fs.existsSync(path.join(a.Store.folder(id), x.src))).toBe(true);

    await a.Flow.fromVideo(id);
    await until(() => !!a.Store.load(id).final, "the export");
    expect(a.Store.load(id).final).toMatchObject({ seconds: 25, from: "Edited in LahLah Video" });
    expect(a.Store.load(id).steps.post.state).toBe("you");
    a.Flow.addClip(id, "01", mp4(4), "mp4", "Meta Muse"); // a new clip makes the old edit out of date
    expect(a.Store.load(id).final).toBeUndefined();
  });
});

describe("LahLah Post", () => {
  it("signs in with PKCE, renews a token that has ended, and never writes a token where the page can read it", async () => {
    const back = new URLSearchParams({ state: "made-up", code: "x" });
    await expect(a.Mcp.finishSignIn(back)).rejects.toThrow(/too old/);
    const link = await a.Mcp.signIn(a.Post.LAHLAH_POST, 4757);
    expect(new URL(link).searchParams.get("code_challenge_method")).toBe("S256");
    await a.Mcp.finishSignIn(post.agree(link));
    expect((await a.Post.postStatus(true)).accounts).toEqual([{ network: "youtube", handle: "Kampong Kopi", status: "connected" }]);
    const before = post.seen.refreshes;
    post.endTokens();
    const both = await Promise.all([a.Post.allPosts(), a.Post.postStatus(true)]);
    expect(both[1].error).toBeUndefined();
    expect(post.seen.refreshes).toBe(before + 1); // two calls, one renewal
    const file = path.join(process.env.LAHLAH_MARKETING_CONFIG!, "connections.json");
    if (process.platform !== "win32") expect(fs.statSync(file).mode & 0o077).toBe(0);
    expect(JSON.stringify(await a.Post.postStatus())).not.toContain("secret-access");
  });
  it("schedules once, moves it, shows the links when it is live", async () => {
    const id = await ready();
    a.Flow.useClip(id, "01");
    await expect(a.Flow.post(id, { when: "2020-01-01T00:00:00Z" })).rejects.toThrow(/future/);
    const when = new Date(Date.now() + 86_400_000).toISOString();
    const two = await Promise.allSettled([a.Flow.post(id, { when }), a.Flow.post(id, { when })]);
    expect(two.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect(post.seen.made).toHaveLength(1);
    expect(post.seen.made[0]).toMatchObject({ platforms: ["youtube", "tiktok", "instagram"], scheduled_date: when, platform_captions: { tiktok: "For TikTok" } });
    expect(post.seen.uploads).toEqual([mp4(8).length]);
    expect(a.Store.load(id).steps.post).toMatchObject({ state: "working", note: "Scheduled" });
    const later = new Date(Date.now() + 2 * 86_400_000).toISOString();
    expect((await a.Flow.reschedule(id, later)).post!.scheduledAt).toBe(later);
    Object.assign(post.posts.get(a.Store.load(id).post!.requestId)!, { status: "published", results: { youtube: { status: "published", url: "https://youtu.be/abc" } } });
    const live = await a.Flow.refreshPost(id);
    expect(live.post!.results.youtube.url).toBe("https://youtu.be/abc");
    expect(live.steps.post).toMatchObject({ state: "done", note: "Live" });
  });
  it("can be cancelled and sent again, and a refusal leaves the video ready to post", async () => {
    const id = await ready();
    a.Flow.useClip(id, "02");
    post.failOn("upload_video");
    await expect(a.Flow.post(id, { nextSlot: true })).rejects.toThrow("The channel is not connected.");
    expect(a.Store.load(id).steps.post.state).toBe("you");
    post.failOn("");
    await a.Flow.post(id, { nextSlot: true });
    await a.Flow.cancel(id);
    expect(a.Store.load(id).post).toBeUndefined();
    expect(a.Store.load(id).steps.post.state).toBe("you");
    await a.Flow.post(id, { nextSlot: true, networks: ["youtube"], privacy: "unlisted" });
    expect(post.seen.made.at(-1)).toMatchObject({ platforms: ["youtube"], youtube_privacy: "unlisted", use_next_slot: true });
    expect(a.Store.load(id).post!.status).toBe("scheduled");
  });
});

describe("campaign folders", () => {
  it("moves a deleted campaign aside, and an unfinished agent cannot bring it back", async () => {
    const id = await start();
    const c = a.Store.load(id);
    a.Store.remove(id);
    a.Store.save(c);
    expect(a.Store.list().some((x) => x.id === id)).toBe(false);
    expect(fs.existsSync(path.join(a.Store.home(), "Deleted campaigns", id, "campaign.json"))).toBe(true);
  });
  it("accepts no path in place of a name", () => {
    for (const id of ["../config", "a/b", "", "A", "Deleted campaigns"]) expect(() => a.Store.folder(id)).toThrow();
  });
});
