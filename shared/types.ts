// What a campaign is. One folder per campaign holds campaign.json, the clips, and the edit file for LahLah Video.
export type Theme = "light" | "dark" | "system";

export const STEPS = ["topic", "research", "propose", "approve", "script", "video", "edit", "post"] as const;
export type StepId = (typeof STEPS)[number];
/** "you" = the flow has stopped and is waiting for the person. */
export type StepState = "waiting" | "working" | "you" | "done" | "failed";
export interface Step {
  state: StepState;
  note: string;
  at?: string;
}

export type Network = "youtube" | "tiktok" | "instagram" | "facebook" | "linkedin";
export const NETWORKS: { id: Network; name: string }[] = [
  { id: "youtube", name: "YouTube" },
  { id: "tiktok", name: "TikTok" },
  { id: "instagram", name: "Instagram" },
  { id: "facebook", name: "Facebook" },
  { id: "linkedin", name: "LinkedIn" },
];
export const networkName = (id: string) => NETWORKS.find((n) => n.id === id)?.name ?? id;

export type Aspect = "9:16" | "16:9";

export interface ViralVideo {
  url: string;
  site: "youtube" | "tiktok" | "instagram" | "other";
  title: string;
  author: string;
  /** Only when a source said so; `viewsFrom` names it. Never an estimate. */
  views?: number;
  viewsFrom?: string;
  why: string;
  /** The video's own site confirmed that this link exists, and its title and author come from there. */
  checked: boolean;
}
export interface Research {
  summary: string;
  patterns: string[];
  videos: ViralVideo[];
  /** Links the agent gave that turned out not to exist. They are dropped and counted. */
  dropped: number;
  from: string;
}
export interface Idea {
  id: string;
  title: string;
  hook: string;
  angle: string;
  why: string;
}
export interface Scene {
  id: string;
  seconds: number;
  beat: string;
  narration: string;
  onScreen: string;
  /** Goes to the video tool as it is. */
  prompt: string;
  file?: string;
  fileSeconds?: number;
  madeWith?: string;
  /** Filming this one scene through a connected site. */
  job?: { state: "working" | "failed"; note: string };
}
export interface Script {
  title: string;
  logline: string;
  look: string;
  scenes: Scene[];
  caption: string;
  captions: Partial<Record<Network, string>>;
}
export interface PostState {
  requestId: string;
  status: string;
  title: string;
  scheduledAt: string | null;
  results: Record<string, { status: string; url?: string; error?: string }>;
  checkedAt: string;
}
export interface Campaign {
  id: string;
  name: string;
  topic: string;
  audience: string;
  brand: string;
  goal: string;
  language: string;
  /** An id from shared/formats.ts. Missing in campaigns made before 1.1.0: the agents choose. */
  format?: string;
  aspect: Aspect;
  seconds: number;
  networks: Network[];
  /** Pasted links the Research agent has to look at first. */
  links: string[];
  /** true = the first idea is approved without asking. */
  autoApprove: boolean;
  createdAt: string;
  updatedAt: string;
  steps: Record<StepId, Step>;
  research?: Research;
  ideas: Idea[];
  /** What the person asked the Content agent to change. */
  feedback: string;
  chosen?: string;
  approvedBy?: "you" | "auto";
  script?: Script;
  sentToVideo?: string;
  export?: { state: "working" | "failed"; progress: number; note: string };
  final?: { file: string; seconds?: number; from: string };
  post?: PostState;
  /** Posts of this video that failed or were cancelled. Keeps a new post from being taken for an old one. */
  postsEnded?: number;
  log: { at: string; who: string; text: string }[];
}
export interface CampaignCard {
  id: string;
  name: string;
  updatedAt: string;
  step: StepId;
  state: StepState;
}

export interface WriterInfo {
  id: string;
  name: string;
  kind: "signin" | "subscription" | "key";
  /** A few words under the name. */
  about: string;
  ready: boolean;
  /** Installed, for the two that run a program on this computer. */
  installed?: boolean;
  install?: string;
  keyPage?: string;
  model: string;
  /** Can look things up on the web by itself. */
  web: boolean;
  tested: boolean;
}
export interface FilmInfo {
  id: string;
  name: string;
  kind: "hand" | "signin" | "key";
  about: string;
  url?: string;
  ready: boolean;
  tested: boolean;
  keys?: { env: string; label: string; has: boolean }[];
  keyPage?: string;
  /** What one second costs, as typed by the person, for sites that quote no price. */
  rate?: number;
  unit?: string;
}
export interface Settings {
  theme: Theme;
  writer: string;
  models: Record<string, string>;
  film: string;
  autoApprove: boolean;
  brand: string;
  audience: string;
  language: string;
  networks: Network[];
}
export interface AppState {
  app: "LahLah Marketing";
  version: string;
  folder: string;
  settings: Settings;
  campaigns: CampaignCard[];
  writers: WriterInfo[];
  films: FilmInfo[];
  video: { installed: boolean; running: boolean; project: string; download: string };
  post: { connected: boolean; site: string; accounts: { network: string; handle: string; status: string }[]; error?: string };
}
/** What a step shows while nothing else is known. */
export const blankSteps = (): Record<StepId, Step> => Object.fromEntries(STEPS.map((s) => [s, { state: s === "topic" ? "done" : "waiting", note: "" }])) as Record<StepId, Step>;

/** The step the flow stands at: the first one that is not done. */
export function currentStep(steps: Record<StepId, Step>): StepId {
  return STEPS.find((s) => steps[s].state !== "done") ?? "post";
}
