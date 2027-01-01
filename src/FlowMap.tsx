// The picture of the flow: who does each step, where it stands, and what it waits for. Click a step to open it.
import { STEPS, type Step, type StepId } from "../shared/types";
import { Icon } from "./icons";

export const STEP_INFO: Record<StepId, { name: string; who: "You" | "Agent" | "App"; idle: string }> = {
  topic: { name: "Topic", who: "You", idle: "What the video is about" },
  research: { name: "Research agent", who: "Agent", idle: "Finds videos that spread" },
  propose: { name: "Content agent", who: "Agent", idle: "Proposes three videos" },
  approve: { name: "Approval", who: "You", idle: "You pick one, or auto" },
  script: { name: "Script agent", who: "Agent", idle: "Script and scene prompts" },
  video: { name: "Film", who: "App", idle: "Meta Muse, Higgsfield, Kling" },
  edit: { name: "LahLah Video", who: "App", idle: "Cut, caption, export" },
  post: { name: "LahLah Post", who: "App", idle: "Schedule, then live links" },
};
const WORD = { waiting: "", working: "Working", you: "Your turn", done: "Done", failed: "Stopped" };

export function FlowMap({ steps, at, auto, onPick }: { steps: Record<StepId, Step>; at?: StepId; auto: boolean; onPick?: (s: StepId) => void }) {
  return (
    <ol className="flow" aria-label="The flow">
      {STEPS.map((id, i) => {
        const s = steps[id];
        const info = STEP_INFO[id];
        const next = STEPS[i + 1];
        const line = next && (steps[next].state === "working" ? "moving" : s.state === "done" && steps[next].state !== "waiting" ? "done" : "");
        const who = id === "approve" && auto ? "Auto" : info.who;
        return (
          <li key={id} className={`node ${s.state} ${at === id ? "at" : ""}`}>
            {next && <span className={`wire ${line}`} aria-hidden="true" />}
            <button onClick={() => onPick?.(id)} disabled={!onPick} aria-current={at === id ? "step" : undefined}>
              <span className="dot"><Icon name={id} size={22} />{s.state === "done" && <i className="tick"><Icon name="check" size={11} /></i>}{s.state === "failed" && <i className="tick bad"><Icon name="x" size={11} /></i>}</span>
              <small className={`who ${who.toLowerCase()}`}>{who}</small>
              <b>{info.name}</b>
              <span className="note">{s.state === "waiting" || !s.note || s.note.length > 60 ? WORD[s.state] || info.idle : s.note}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
