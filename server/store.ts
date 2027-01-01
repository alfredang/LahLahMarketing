// Campaigns on disk: ~/LahLah Marketing/<campaign>/campaign.json, with the clips beside it.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { blankSteps, currentStep, STEPS, type Campaign, type CampaignCard } from "../shared/types";

export const home = () => process.env.LAHLAH_MARKETING_HOME || path.join(os.homedir(), "LahLah Marketing");
export const now = () => new Date().toISOString();

const ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
export function folder(id: string): string {
  if (!ID.test(id)) throw new Error("There is no such campaign.");
  return path.join(home(), id);
}
const fileOf = (id: string) => path.join(folder(id), "campaign.json");

const cache = new Map<string, Campaign>();

export function load(id: string): Campaign {
  const known = cache.get(id);
  if (known && fs.existsSync(fileOf(id))) return known;
  if (!fs.existsSync(fileOf(id))) throw new Error("There is no such campaign.");
  const c = JSON.parse(fs.readFileSync(fileOf(id), "utf8")) as Campaign;
  c.steps = { ...blankSteps(), ...c.steps };
  // The app was closed while an agent was at work: say so instead of showing a spinner for ever.
  for (const s of STEPS) if (c.steps[s].state === "working" && !(s === "post" && c.post) && !(s === "video" || s === "edit")) c.steps[s] = { state: "failed", note: "The app was closed while this was running. Run it again." };
  for (const s of c.script?.scenes ?? []) if (s.job?.state === "working") s.job = { state: "failed", note: "The app was closed while this was being filmed. Look for the clip on the video site before you film it again: it may have been charged." };
  if (c.export?.state === "working") c.export = { state: "failed", progress: 0, note: "The app was closed while LahLah Video was exporting. Export it again." };
  if (c.steps.video.state === "working") c.steps.video = { state: "you", note: "Some scenes were not filmed" };
  if (c.steps.edit.state === "working") c.steps.edit = { state: "you", note: "The export did not finish" };
  if (c.steps.post.state === "working" && !c.post) c.steps.post = { state: "you", note: "The app was closed before LahLah Post had the video" };
  cache.set(id, c);
  return c;
}
const gone = new Set<string>();
export function save(c: Campaign) {
  if (gone.has(c.id)) return; // it was deleted while an agent was still at work
  c.updatedAt = now();
  fs.mkdirSync(folder(c.id), { recursive: true });
  const tmp = `${fileOf(c.id)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(c, null, 2), "utf8");
  fs.renameSync(tmp, fileOf(c.id));
  cache.set(c.id, c);
}
export function say(c: Campaign, who: string, text: string) {
  c.log = [...c.log.slice(-199), { at: now(), who, text }];
}
export function list(): CampaignCard[] {
  if (!fs.existsSync(home())) return [];
  const out: CampaignCard[] = [];
  for (const d of fs.readdirSync(home(), { withFileTypes: true })) {
    if (!d.isDirectory() || !ID.test(d.name) || !fs.existsSync(fileOf(d.name))) continue;
    try {
      const c = load(d.name);
      const step = currentStep(c.steps);
      out.push({ id: c.id, name: c.name, updatedAt: c.updatedAt, step, state: c.steps[step].state });
    } catch {
      /* one broken file must not hide the others */
    }
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export function newId(name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "") || "campaign";
  let id = base;
  for (let i = 2; fs.existsSync(path.join(home(), id)); i++) id = `${base}-${i}`;
  gone.delete(id);
  return id;
}
/** Moves the folder to "Deleted campaigns" beside the others, so nothing is ever lost by one click. */
export function remove(id: string) {
  const from = folder(id);
  const bin = path.join(home(), "Deleted campaigns");
  fs.mkdirSync(bin, { recursive: true });
  let to = path.join(bin, id);
  for (let i = 2; fs.existsSync(to); i++) to = path.join(bin, `${id}-${i}`);
  fs.renameSync(from, to);
  cache.delete(id);
  gone.add(id);
}
