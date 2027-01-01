// One interface for every site this app can film through.
export interface MediaJob {
  kind: "video";
  label: string;
  prompt: string;
  references: string[]; // pictures on this computer
  seconds: number;
  aspect: string;
  outBase: string; // absolute path without extension
}
export interface MediaResult {
  file: string;
  tool: string;
  note: string;
}
export interface MediaProvider {
  id: string;
  label: string;
  kinds: MediaJob["kind"][];
  paid: boolean;
  status: "verified" | "unverified";
  note: string;
  available(): Promise<boolean>;
  /** What this clip would cost, without making it. null = the site gives no price. */
  estimate(job: MediaJob): Promise<number | null>;
  generate(job: MediaJob): Promise<MediaResult>;
}
