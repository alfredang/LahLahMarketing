// Settings on disk. Nothing secret is kept here: keys live in keys.ts, sign-ins in mcp.ts.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Settings } from "../shared/types";

/** Keys, sign-ins and settings: one private folder, away from the campaigns. */
export const configDir = () =>
  process.env.LAHLAH_MARKETING_CONFIG || (process.platform === "win32" ? path.join(process.env.APPDATA ?? os.homedir(), "lahlah-marketing") : path.join(os.homedir(), ".config", "lahlah-marketing"));

/** Writes a file only this user can read, all at once. */
export function writePrivate(file: string, text: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, file);
  if (process.platform !== "win32") fs.chmodSync(file, 0o600);
}

export const DEFAULTS: Settings = {
  theme: "light",
  writer: "",
  models: {},
  film: "muse",
  autoApprove: false,
  brand: "",
  audience: "",
  language: "English",
  networks: ["youtube", "tiktok", "instagram"],
};
const file = () => path.join(configDir(), "settings.json");

export function readSettings(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(fs.readFileSync(file(), "utf8")) as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}
export function saveSettings(change: Partial<Settings>): Settings {
  const now = readSettings();
  for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (change[k] !== undefined && typeof change[k] === typeof DEFAULTS[k]) Object.assign(now, { [k]: change[k] });
  if (!["light", "dark", "system"].includes(now.theme)) now.theme = "light";
  writePrivate(file(), JSON.stringify(now, null, 2));
  return now;
}
