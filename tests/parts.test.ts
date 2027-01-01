import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { mp4, ROOT } from "./helpers";
import { sceneCount } from "../server/agents";
import { childEnv, redact } from "../server/env";
import { argsFor, films, videoLinks, videoSeconds, valueOf } from "../server/film/index";
import { saveKey } from "../server/keys";
import { readSettings, saveSettings } from "../server/settings";
import { jsonIn, testWith, writeJson, writers } from "../server/writers";

afterEach(() => void testWith(null));

describe("answers from a model", () => {
  it("finds the JSON among other words", () => {
    expect(jsonIn('Sure {not json} then {"a":"}","b":{"c":1}} bye')).toEqual({ a: "}", b: { c: 1 } });
    expect(() => jsonIn("no")).toThrow();
  });
  it("asks once more with the reason, then gives up", async () => {
    const asked: string[] = [];
    testWith(async (q) => (asked.push(q.prompt), asked.length === 1 ? "{}" : '{"ok":1}'));
    const check = (v: unknown) => {
      if (!(v as { ok?: number }).ok) throw new Error('"ok" is missing.');
      return v;
    };
    expect(await writeJson({ system: "", prompt: "p" }, check)).toEqual({ ok: 1 });
    expect(asked[1]).toContain('"ok" is missing.');
    testWith(async () => "{}");
    await expect(writeJson({ system: "", prompt: "p" }, check)).rejects.toThrow("missing");
  });
});

describe("video tools", () => {
  it("fills in a tool's own fields and stays inside its limits", () => {
    const tool = { name: "text_to_video", inputSchema: { properties: { prompt: { type: "string" }, aspect_ratio: { type: "string", enum: ["16:9", "9:16"] }, duration: { type: "string", enum: ["5", "10"] }, seed: { type: "integer" } } } };
    expect(argsFor(tool, { prompt: "p", seconds: 8, aspect: "9:16" })).toEqual({ prompt: "p", aspect_ratio: "9:16", duration: "10" });
    expect(argsFor({ name: "x", inputSchema: { properties: { prompt: {}, seconds: { type: "integer", maximum: 6 } } } }, { prompt: "p", seconds: 8, aspect: "9:16" })).toEqual({ prompt: "p", seconds: 6 });
  });
  it("finds the clip and the job number wherever they sit", () => {
    expect(videoLinks({ a: [{ b: "see https://x.test/v.mp4?sig=1 now" }, "https://x.test/p.png"] })).toEqual(["https://x.test/v.mp4?sig=1"]);
    expect(valueOf({ data: [{ task: { task_id: 42 } }] }, ["task_id"])).toBe("42");
  });
  it("reads how long a clip runs from the file itself", () => {
    const f = path.join(ROOT, "x.mp4");
    fs.writeFileSync(f, mp4(7));
    expect(videoSeconds(f)).toBe(7);
    fs.writeFileSync(f, "not a video");
    expect(videoSeconds(f)).toBeUndefined();
  });
  it("starts with Meta Muse, which needs no key", () => {
    expect(readSettings().film).toBe("muse");
    expect(films()[0]).toMatchObject({ id: "muse", kind: "hand", ready: true });
  });
  it("plans clips short enough for Meta Muse", () => expect([8, 24, 60].map(sceneCount)).toEqual([1, 3, 8]));
});

describe("keys", () => {
  it("stores only names it knows, in a file only this user reads, and never returns one", async () => {
    expect(() => saveKey("AWS_SECRET", "abcdefghijkl")).toThrow();
    expect(() => saveKey("GLM_API_KEY", "two words here")).toThrow();
    saveKey("GLM_API_KEY", "glm-very-secret-value");
    const f = path.join(process.env.LAHLAH_MARKETING_CONFIG!, "keys.env");
    if (process.platform !== "win32") expect(fs.statSync(f).mode & 0o077).toBe(0);
    const glm = (await writers()).find((w) => w.id === "glm")!;
    expect(glm.ready).toBe(true);
    expect(JSON.stringify([await writers(), films(), readSettings()])).not.toContain("glm-very-secret-value");
    expect(redact("it said glm-very-secret-value")).toBe("it said [hidden]");
    expect(Object.values(childEnv())).not.toContain("glm-very-secret-value"); // a sign-in must not be billed to a key
    saveKey("GLM_API_KEY", "");
    expect(fs.readFileSync(f, "utf8")).not.toContain("glm-very");
  });
  it("keeps only settings it knows", () => {
    saveSettings({ theme: "pink", brand: "Kampong Kopi", other: 1 } as never);
    expect(readSettings()).toMatchObject({ theme: "light", brand: "Kampong Kopi" });
    expect(readSettings()).not.toHaveProperty("other");
  });
});
