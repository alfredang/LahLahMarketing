// What opens under the flow map: one panel per step.
import { useEffect, useMemo, useState } from "react";
import { NETWORKS, networkName, type AppState, type Campaign, type Idea, type Network, type Scene, type StepId } from "../shared/types";
import { FORMATS, formatOf } from "../shared/formats";
import { api } from "./api";
import { editing } from "./clipboard";
import { Icon } from "./icons";
import { Ask, Busy, Copy, Empty, Files, many, count, Menu, Out, Problem, useAct, when } from "./ui";

export interface PanelProps { c: Campaign; app: AppState; set: (c: Campaign) => void; refresh: () => void; goTo: (p: "connections") => void }

const again = (c: Campaign, step: StepId) => (c.steps.video.state !== "waiting" && c.script?.scenes.some((s) => s.file) ? `This starts again from here. Your ${step === "script" ? "clips stay in the campaign folder, but leave" : "script and clips stay in the campaign folder, but leave"} this page.` : "");
function Again({ c, step, set, children }: { c: Campaign; step: StepId; set: PanelProps["set"]; children: string }) {
  const { act, error, busy } = useAct();
  const [ask, setAsk] = useState("");
  const run = () => void act("run", async () => set(await api.act(c.id, "run", { step })));
  const working = Object.values(c.steps).some((s) => s.state === "working");
  return <>
    <button className="btn" disabled={!!busy || working} onClick={() => (again(c, step) ? setAsk(again(c, step)) : run())}><Icon name="redo" /> {children}</button>
    <Problem>{error}</Problem>
    {ask && <Ask title={`${children}?`} yes="Start again" onNo={() => setAsk("")} onYes={() => { setAsk(""); run(); }}><p>{ask}</p></Ask>}
  </>;
}
/** Shown instead of a panel while its agent works, waits or has stopped. */
function Standing({ c, step, set, working, waiting }: { c: Campaign; step: StepId; set: PanelProps["set"]; working: string; waiting: string }) {
  const { act, busy } = useAct();
  const s = c.steps[step];
  if (s.state === "working") return <Empty icon={step} title={s.note || "Working"}><Busy>{working}</Busy></Empty>;
  if (s.state === "failed") return <Empty icon="alert" title="This step stopped"><p className="reason">{s.note}</p><button className="btn primary" disabled={!!busy} onClick={() => void act("go", async () => set(await api.act(c.id, "retry")))}><Icon name="redo" /> Try again</button></Empty>;
  return <Empty icon={step} title="Not yet"><p>{waiting}</p></Empty>;
}

function FormatPicker({ c, set }: { c: Campaign; set: PanelProps["set"] }) {
  const { act, busy, error } = useAct();
  const [ask, setAsk] = useState("");
  const working = Object.values(c.steps).some((s) => s.state === "working");
  const change = (format: string) => void act("format", async () => set(await api.act(c.id, "format", { format })));
  const f = formatOf(c.format);
  return <>
    <Menu wide label="Kind of video" value={f.id} options={FORMATS.map((x) => ({ id: x.id, name: x.name, note: x.about }))} set={(id) => id !== f.id && (c.ideas.length ? setAsk(id) : change(id))} disabled={!!busy || working} />
    <Problem>{error}</Problem>
    {ask && <Ask title={`Make it: ${formatOf(ask).name}?`} yes="New ideas" onNo={() => setAsk("")} onYes={() => { const id = ask; setAsk(""); change(id); }}><p>The Content agent pitches three new videos of this kind, and the script is written again. Clips you made stay in the campaign folder.</p></Ask>}
  </>;
}
export function TopicPanel({ c, set }: PanelProps) {
  const rows: [string, string][] = [["Topic", c.topic], ["Goal", c.goal], ["Brand", c.brand], ["For", c.audience], ["Channels", c.networks.map(networkName).join(", ")], ["Shape", `${c.aspect}, about ${c.seconds} seconds, in ${c.language}`]];
  return <div className="panel"><header><div><h2>What you asked for</h2><p>Every agent works from this brief.</p></div></header><dl className="brief"><div><dt>Kind</dt><dd><FormatPicker c={c} set={set} /></dd></div>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}{c.links.length > 0 && <div><dt>Links</dt><dd>{c.links.map((l) => <p key={l}><Out href={l}>{l}</Out></p>)}</dd></div>}</dl></div>;
}

export function ResearchPanel(p: PanelProps) {
  const r = p.c.research;
  if (!r || p.c.steps.research.state !== "done") return <Standing c={p.c} step="research" set={p.set} working="The agent searches, opens the videos, and checks that each link exists. This takes a few minutes." waiting="The Research agent starts as soon as you have a topic." />;
  return (
    <div className="panel">
      <header><div><h2>What people watch on this topic</h2><p>{r.summary}</p></div><Again c={p.c} step="research" set={p.set}>Search again</Again></header>
      <div className="split">
        <ul className="videos">{r.videos.map((v) => (
          <li key={v.url}>
            <div className="row between"><Out href={v.url} className="link title">{v.title}</Out>{v.views !== undefined && <span className="views" title={`As read on ${v.viewsFrom}`}><b>{count(v.views)}</b> views</span>}</div>
            <p className="meta"><span className={`site ${v.site}`}>{v.site === "other" ? new URL(v.url).hostname.replace(/^www\./, "") : networkName(v.site)}</span>{v.author && <span>{v.author}</span>}<span className={v.checked ? "good" : ""}>{v.checked ? "Link checked" : "Link not checked"}</span></p>
            <p>{v.why}</p>
          </li>))}
        </ul>
        <aside><h3>Worth borrowing</h3><ol className="patterns">{r.patterns.map((x) => <li key={x}>{x}</li>)}</ol>
          <p className="hint">Found by {r.from}.{r.dropped ? ` ${many(r.dropped, "link")} did not exist and ${r.dropped === 1 ? "was" : "were"} thrown out.` : ""} View counts are shown only where a page gave one.</p></aside>
      </div>
    </div>
  );
}

function IdeaCard({ idea, n, c, set }: { idea: Idea; n: number; c: Campaign; set: PanelProps["set"] }) {
  const [edit, setEdit] = useState<Idea | null>(null);
  const { act, busy, error } = useAct();
  const mine = c.chosen === idea.id;
  const open = c.steps.approve.state === "you";
  const v = edit ?? idea;
  return (
    <article className={`idea ${mine ? "mine" : ""} ${c.chosen && !mine ? "past" : ""}`}>
      <p className="meta">{mine ? <span className="good"><Icon name="check" size={13} /> {c.approvedBy === "auto" ? "Approved automatically" : "Approved by you"}</span> : n === 0 && open ? <span className="pick">The agent would make this one</span> : <span>Idea {n + 1}</span>}</p>
      {edit ? <>
        <label>Title<input value={v.title} onChange={(e) => setEdit({ ...v, title: e.target.value })} /></label>
        <label>First two seconds<textarea rows={3} value={v.hook} onChange={(e) => setEdit({ ...v, hook: e.target.value })} /></label>
        <label>Story<textarea rows={5} value={v.angle} onChange={(e) => setEdit({ ...v, angle: e.target.value })} /></label>
      </> : <>
        <h3>{v.title}</h3>
        <p className="hook">{v.hook}</p>
        <p>{v.angle}</p>
        <p className="why">{v.why}</p>
      </>}
      <Problem>{error}</Problem>
      {open && <p className="row"><button className="btn primary" disabled={!!busy} onClick={() => void act("yes", async () => set(await api.act(c.id, "approve", { idea: idea.id, ...edit })))}>{edit ? "Approve my version" : "Approve"}</button><button className="btn" onClick={() => setEdit(edit ? null : idea)}>{edit ? "Undo my changes" : "Edit"}</button></p>}
    </article>
  );
}
export function IdeasPanel(p: PanelProps) {
  const { c, set } = p;
  const [ask, setAsk] = useState("");
  const { act, busy, error } = useAct();
  if (!c.ideas.length || c.steps.propose.state !== "done") return <Standing c={c} step="propose" set={set} working="Three videos, each built on a pattern the research found." waiting="The Content agent starts when the research is done." />;
  const open = c.steps.approve.state === "you";
  return (
    <div className="panel">
      <header><div><h2>{open ? "Which video shall we make?" : "The ideas"}</h2><p>{formatOf(c.format).opens && `${formatOf(c.format).name}. `}{open ? "Nothing is written or filmed until you approve one." : "The Script agent works from the approved idea."}</p></div></header>
      <div className="ideas">{c.ideas.map((i, n) => <IdeaCard key={i.id + i.title} idea={i} n={n} c={c} set={set} />)}</div>
      {open && <form className="row retry" onSubmit={(e) => { e.preventDefault(); void act("no", async () => { set(await api.act(c.id, "reject", { feedback: ask })); setAsk(""); }); }}>
        <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="None of these? Say what you would like instead" aria-label="What you would like instead" /><button className="btn" disabled={!!busy}><Icon name="redo" /> Three new ideas</button></form>}
      <Problem>{error}</Problem>
    </div>
  );
}

const allPrompts = (c: Campaign) => c.script!.scenes.map((s) => `SCENE ${Number(s.id)} (about ${s.seconds} seconds)\n${s.prompt}`).join("\n\n");
function Field({ value, save, rows, label }: { value: string; save: (t: string) => Promise<unknown>; rows: number; label: string }) {
  const [text, setText] = useState(value);
  const { act, error } = useAct();
  useEffect(() => { setText(value); }, [value]);
  useEffect(() => { editing.dirty = text !== value; return () => { editing.dirty = false; }; }, [text, value]);
  return <><textarea aria-label={label} rows={rows} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && text.trim() && void act("save", () => save(text))} /><Problem>{error}</Problem></>;
}
export function ScriptPanel({ c, set }: PanelProps) {
  const s = c.script;
  if (!s || c.steps.script.state !== "done") return <Standing c={c} step="script" set={set} working="One prompt per scene, each with the full look of every person and place, so the clips match." waiting="The Script agent starts when a video is approved." />;
  const save = (q: object) => api.act(c.id, "script", q).then(set);
  return (
    <div className="panel">
      <header><div><h2>{s.title}</h2><p>{s.logline}</p></div><div className="row"><Copy text={allPrompts(c)}>Copy all prompts</Copy><Again c={c} step="script" set={set}>Write it again</Again></div></header>
      <ol className="lines">{s.scenes.map((x) => (
        <li key={x.id}>
          <div className="when"><b>{x.beat}</b><span>{x.seconds} s</span></div>
          <div><label>Words<Field label={`Words of scene ${Number(x.id)}`} rows={2} value={x.narration} save={(narration) => save({ scene: x.id, narration })} /></label></div>
          <div><label>Prompt for the video tool<Field label={`Prompt of scene ${Number(x.id)}`} rows={7} value={x.prompt} save={(prompt) => save({ scene: x.id, prompt })} /></label></div>
        </li>))}</ol>
      <p className="hint">Click any text to change it. It is saved when you leave the box.</p>
    </div>
  );
}

const MADE = new Set(["muse", "gemini-app"]);
function SceneCard({ c, s, set, tool, byHand, price }: { c: Campaign; s: Scene; set: PanelProps["set"]; tool: string; byHand: boolean; price: () => void }) {
  const { act, busy, error } = useAct();
  const add = (f?: File) => f && void act("add", async () => set(await api.addClip(c.id, s.id, f, byHand && tool !== "Another tool, or your own camera" ? tool : "Your own file")));
  return (
    <li className="scene">
      <div className={`frame ${c.aspect === "16:9" ? "wide" : ""}`}>
        {s.file ? <video src={`${api.file(c.id, s.file)}#t=0.1`} controls preload="metadata" playsInline />
          : s.job?.state === "working" || busy ? <Busy>{busy ? "Adding" : s.job!.note}</Busy>
          : <Files className="drop" onFiles={(f) => add(f[0])}><Icon name="plus" size={20} /><span>Drop the clip here</span></Files>}
      </div>
      <div className="about">
        <h3>{Number(s.id)}. {s.beat} <small>{s.fileSeconds ?? s.seconds} s</small></h3>
        {s.narration && <p className="say">{s.narration}</p>}
        {!s.file && <p className="prompt">{s.prompt}</p>}
        {s.file && <p className="meta"><span>{s.madeWith}</span></p>}
        {s.job?.state === "failed" && <Problem>{s.job.note}</Problem>}
        <Problem>{error}</Problem>
        <p className="row">
          {!s.file && <Copy text={s.prompt} className={byHand ? "btn primary" : "btn"}>Copy prompt</Copy>}
          {!s.file && !byHand && <button className="btn primary" disabled={s.job?.state === "working"} onClick={price}>See the price</button>}
          {s.file && <a className="btn" href={api.file(c.id, s.file, true)} download><Icon name="save" /> Save</a>}
          {s.file && <button className="btn" onClick={() => void act("drop", async () => set(await api.dropClip(c.id, s.id)))}><Icon name="redo" /> Film it again</button>}
        </p>
      </div>
    </li>
  );
}
export function VideoPanel({ c, set, app, refresh, goTo }: PanelProps) {
  const { act, busy, error, setError } = useAct();
  const [quote, setQuote] = useState<{ ids: string[]; name: string; unit: string; total: number | null } | null>(null);
  const s = c.script;
  if (!s || c.steps.script.state !== "done") return <Standing c={c} step="video" set={set} working="" waiting="The scenes appear here when the script is written." />;
  const film = app.films.find((f) => f.id === app.settings.film) ?? app.films[0];
  const byHand = film.kind === "hand";
  const todo = s.scenes.filter((x) => !x.file && x.job?.state !== "working");
  const price = (ids: string[]) => void act("price", async () => { const q = await api.price(c.id, film.id, ids); setQuote({ ids, name: q.name, unit: q.unit, total: q.total }); });
  const dropMany = (files: File[]) => void act("add", async () => {
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
    let last: Campaign | undefined;
    for (const [i, f] of sorted.slice(0, todo.length).entries()) last = await api.addClip(c.id, todo[i].id, f, MADE.has(film.id) ? film.name : "Your own file");
    if (last) set(last);
    if (sorted.length > todo.length) setError(`There ${todo.length === 1 ? "was" : "were"} ${many(todo.length, "empty scene")}, so ${many(sorted.length - todo.length, "file")} did not fit.`);
  });
  return (
    <div className="panel">
      <header><div><h2>{todo.length ? `${many(todo.length, "scene")} to film` : "Every scene has a clip"}</h2><p>{s.look}</p></div></header>
      {todo.length > 0 && formatOf(c.format).attach && <p className="tip"><b>{formatOf(c.format).name}.</b> With each prompt, attach {formatOf(c.format).attach}, so every clip matches.</p>}
      <div className="bar">
        <span className="lead">Film with</span>
        <Menu label="Film with" value={film.id} options={app.films.map((f) => ({ id: f.id, name: f.name, note: f.ready ? f.about : "Not connected yet" }))} set={(id) => void act("film", async () => { await api.saveSettings({ film: id }); refresh(); })} />
        {byHand && film.url && <Out href={film.url} className="btn"><Icon name="out" /> Open {film.name}</Out>}
        {byHand && <Copy text={allPrompts(c)}>Copy all prompts</Copy>}
        {byHand && todo.length > 1 && <Files multiple onFiles={dropMany}><Icon name="plus" /> Add {many(todo.length, "clip")}</Files>}
        {!byHand && film.ready && todo.length > 0 && <button className="btn primary" disabled={!!busy} onClick={() => price(todo.map((x) => x.id))}>{busy === "price" ? "Asking" : `Price for ${many(todo.length, "scene")}`}</button>}
        {!byHand && !film.ready && <button className="btn primary" onClick={() => goTo("connections")}><Icon name="plug" /> Connect {film.name}</button>}
      </div>
      {byHand && todo.length > 0 && film.id !== "other" && <p className="tip"><b>In {film.name}:</b> start one chat for this campaign, paste a prompt, and save the clip it makes. Then drop the clip on its scene below.</p>}
      {!byHand && !film.tested && <p className="tip">{film.name} was connected from its public documentation and has not been filmed with by our team yet. Try one scene before you film them all.</p>}
      <Problem>{error}</Problem>
      <ol className="scenes">{s.scenes.map((x) => <SceneCard key={x.id} c={c} s={x} set={set} tool={film.name} byHand={byHand || !film.ready} price={() => price([x.id])} />)}</ol>
      {quote && <Ask title={`Film ${many(quote.ids.length, "scene")} with ${quote.name}?`} yes={quote.total === null ? "Film it anyway" : `Film it for ${quote.total} ${quote.unit}`} onNo={() => setQuote(null)} onYes={() => { const q = quote; setQuote(null); void act("go", async () => set(await api.act(c.id, "film", { film: film.id, scenes: q.ids, agreed: q.total === null ? "unknown" : q.total }))); }}>
        {quote.total === null ? <p>{quote.name} does not name a price before it films. It charges your own {quote.name} account. Check the balance there first{film.kind === "key" ? ", or type the cost of one second under Connections to see a price here" : ""}.</p> : <p>This uses <b>{quote.total} {quote.unit}</b> from your own {quote.name} account. Nothing is charged until you say yes.</p>}
      </Ask>}
    </div>
  );
}

export function EditPanel({ c, set, app }: PanelProps) {
  const { act, busy, error } = useAct();
  const [replaces, setReplaces] = useState("");
  const clips = c.script?.scenes.filter((s) => s.file) ?? [];
  if (!clips.length || (c.steps.video.state !== "done" && !c.final)) return <Standing c={{ ...c, steps: { ...c.steps, edit: { state: "waiting", note: "" } } }} step="edit" set={set} working="" waiting="When every scene has a clip, they open in LahLah Video in story order." />;
  const send = (replace: boolean) => void act("send", async () => { const r = await api.toVideo(c.id, replace); set(r.campaign); setReplaces(r.replaces ?? ""); });
  const exporting = c.export?.state === "working";
  return (
    <div className="panel two">
      <div>
        <h2>Edit it in LahLah Video</h2>
        <p className="sub">{many(clips.length, "clip")} in story order, with your words as subtitles.</p>
        {!app.video.installed && <div className="tip"><p><b>LahLah Video is not on this computer yet.</b> It is free, for Mac and Windows.</p><p><Out href={app.video.download} className="btn primary"><Icon name="save" /> Get LahLah Video</Out></p></div>}
        <ol className="todo">
          <li className={c.sentToVideo ? "ok" : ""}><div><b>Open the clips</b><p>LahLah Video starts by itself and lays them on the timeline.</p><button className={`btn ${c.sentToVideo ? "" : "primary"}`} disabled={!!busy || !app.video.installed} onClick={() => send(false)}>{busy === "send" ? "Opening" : c.sentToVideo ? "Open them again" : "Open in LahLah Video"}</button></div></li>
          <li><div><b>Make it yours</b><p>Trim the slow parts, check the subtitles, add music.</p></div></li>
          <li className={c.final ? "ok" : ""}><div><b>Bring it back</b><p>Export straight into this campaign, or add an MP4 you exported yourself.</p>
            {exporting ? <><progress max={1} value={c.export!.progress} /> <small>{Math.round(c.export!.progress * 100)}%</small></> : <p className="row"><button className={`btn ${c.sentToVideo && !c.final ? "primary" : ""}`} disabled={!!busy || !c.sentToVideo} onClick={() => void act("back", async () => set(await api.act(c.id, "from-video")))}>Export and bring back</button><Files onFiles={(f) => f[0] && void act("final", async () => set(await api.addFinal(c.id, f[0])))}><Icon name="plus" /> {busy === "final" ? "Adding" : "Add an MP4"}</Files></p>}
            {c.export?.state === "failed" && <Problem>{c.export.note}</Problem>}</div></li>
        </ol>
        {clips.length === 1 && !c.final && <p className="hint">Only one clip? <button className="link" onClick={() => void act("use", async () => set(await api.act(c.id, "use-clip", { scene: clips[0].id })))}>Post it as it is</button></p>}
        <Problem>{error}</Problem>
      </div>
      <div className="result">{c.final ? <><video key={c.final.file} src={`${api.file(c.id, c.final.file)}#t=0.1`} controls preload="metadata" playsInline /><p className="meta"><span>{c.final.from}</span>{c.final.seconds && <span>{c.final.seconds} s</span>}</p></> : <div className="strip">{clips.map((s) => <video key={s.id} src={`${api.file(c.id, s.file!)}#t=0.1`} preload="metadata" muted playsInline />)}</div>}</div>
      {replaces && <Ask danger title="Replace the open project?" yes="Replace it" no="Keep it" onNo={() => setReplaces("")} onYes={() => { setReplaces(""); send(true); }}><p>LahLah Video has <b>{replaces}</b> open, with work that is not saved. Opening these clips closes it. Keep it if you want to save it first.</p></Ask>}
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const dayId = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The chosen day and time on this computer's own clock, as a time the whole world reads the same way. */
const toIso = (day: string, time: string) => new Date(`${day}T${time}:00`).toISOString();
export function PickTime({ day, time, set }: { day: string; time: string; set: (day: string, time: string) => void }) {
  const days = useMemo(() => Array.from({ length: 60 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return { id: dayId(d), name: i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short" }) }; }), []);
  const times = useMemo(() => Array.from({ length: 96 }, (_, i) => { const h = Math.floor(i / 4), m = (i % 4) * 15; return { id: `${pad(h)}:${pad(m)}`, name: `${h % 12 || 12}:${pad(m)} ${h < 12 ? "am" : "pm"}` }; }), []);
  return <span className="row"><Menu label="Day" value={day} options={days} set={(d) => set(d, time)} /><Menu label="Time" value={time} options={times} set={(t) => set(day, t)} /></span>;
}
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return dayId(d); };
const SAY: Record<string, string> = { published: "Live", failed: "Failed", publishing: "Going out", pending: "Waiting", scheduled: "Scheduled" };

export function Links({ post }: { post: NonNullable<Campaign["post"]> }) {
  return <ul className="links">{Object.entries(post.results).map(([n, r]) => <li key={n}><b>{networkName(n)}</b><span className={`state ${r.status}`}>{post.status === "scheduled" ? "Scheduled" : SAY[r.status] ?? r.status}</span>{r.url && <><Out href={r.url}>{r.url.replace(/^https?:\/\/(www\.)?/, "")}</Out><Copy text={r.url} className="btn small">Copy link</Copy></>}{r.error && <span className="reason">{r.error}</span>}</li>)}</ul>;
}
export function PostPanel({ c, set, app, goTo }: PanelProps) {
  const { act, busy, error } = useAct();
  const on = (n: string) => app.post.accounts.some((a) => a.network === n && a.status === "connected");
  const [picked, pick] = useState<Network[] | null>(null);
  const networks = picked ?? c.networks.filter(on);
  const [mode, setMode] = useState<"at" | "slot" | "now">("at");
  const [day, setDay] = useState(tomorrow());
  const [time, setTime] = useState("12:00");
  const [ask, setAsk] = useState(false);
  const [moving, setMoving] = useState(false);
  const [tab, setTab] = useState<Network>(c.networks[0]);
  if (!c.script || !c.final) return <Standing c={{ ...c, steps: { ...c.steps, post: { state: "waiting", note: "" } } }} step="post" set={set} working="" waiting="The finished video comes here, with a caption for each channel." />;
  const s = c.script;
  const p = c.post;
  const save = (q: object) => api.act(c.id, "script", q).then(set);
  const send = () => void act("send", async () => set(await api.act(c.id, "post", { networks, ...(mode === "at" ? { when: toIso(day, time) } : mode === "slot" ? { nextSlot: true } : {}) })));
  const names = new Intl.ListFormat("en").format(networks.map(networkName));
  return (
    <div className="panel two">
      <div>
        {p && p.status !== "failed" ? <>
          <h2>{p.status === "published" ? "Your video is live" : p.status === "scheduled" ? `Goes out ${p.scheduledAt ? when(p.scheduledAt) : "soon"}` : p.status === "partial" ? "Live on some channels" : "On its way"}</h2>
          <p className="sub">{p.status === "scheduled" ? "LahLah Post sends it at that time, even when this computer is off." : p.status === "publishing" ? "The links appear here as each channel finishes. This takes a few minutes." : ""}</p>
          <Links post={p} />
          <p className="row">
            {p.status === "scheduled" && <button className="btn" onClick={() => setMoving(!moving)}><Icon name="clock" /> Change the time</button>}
            {p.status === "scheduled" && <button className="btn" disabled={!!busy} onClick={() => void act("cancel", async () => set(await api.act(c.id, "post-cancel")))}><Icon name="x" /> Cancel the post</button>}
            <button className="btn" disabled={!!busy} onClick={() => void act("check", async () => set(await api.act(c.id, "post-check")))}><Icon name="redo" /> Check now</button>
            <Out href={`${app.post.site}/calendar`} className="btn"><Icon name="out" /> Calendar</Out>
          </p>
          {moving && p.status === "scheduled" && <p className="row"><PickTime day={day} time={time} set={(d, t) => { setDay(d); setTime(t); }} /><button className="btn primary" disabled={!!busy} onClick={() => void act("move", async () => { set(await api.act(c.id, "post-move", { when: toIso(day, time) })); setMoving(false); })}>Move it</button></p>}
        </> : <>
          <h2>Schedule it with LahLah Post</h2>
          <p className="sub">Read the words, choose the channels, pick a time.</p>
          {p?.status === "failed" && <><Problem>It did not go out. The reasons are below; fix them and try again.</Problem><Links post={p} /></>}
          {!app.post.connected ? <div className="tip"><p><b>Connect LahLah Post first.</b> It is free for the first year and holds your YouTube, TikTok and Instagram sign-ins.</p><p><button className="btn primary" onClick={() => goTo("connections")}><Icon name="plug" /> Connect LahLah Post</button></p></div> : <>
            <h3>Channels</h3>
            <p className="row chips">{NETWORKS.filter((n) => c.networks.includes(n.id) || on(n.id)).map((n) => <button key={n.id} className={`chip ${networks.includes(n.id) ? "on" : ""}`} aria-pressed={networks.includes(n.id)} disabled={!on(n.id)} title={on(n.id) ? "" : `Connect ${n.name} in LahLah Post first`} onClick={() => pick(networks.includes(n.id) ? networks.filter((x) => x !== n.id) : [...networks, n.id])}>{networks.includes(n.id) && <Icon name="check" size={13} />}{n.name}</button>)}<Out href={`${app.post.site}/users`}>Connect more channels</Out></p>
            <h3>When</h3>
            <p className="row chips">{([["at", "At a time I choose"], ["slot", "Next free slot"], ["now", "Now"]] as const).map(([id, name]) => <button key={id} className={`chip ${mode === id ? "on" : ""}`} aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>)}</p>
            {mode === "at" && <PickTime day={day} time={time} set={(d, t) => { setDay(d); setTime(t); }} />}
            <p className="row"><button className="btn primary big" disabled={!!busy || !networks.length || (mode === "at" && Date.parse(toIso(day, time)) <= Date.now())} onClick={() => setAsk(true)}>{busy === "send" ? "Sending the video" : mode === "now" ? "Post now" : "Schedule"}</button></p>
          </>}
        </>}
        <Problem>{error || app.post.error}</Problem>
      </div>
      <div className="words">
        <video key={c.final.file} src={`${api.file(c.id, c.final.file)}#t=0.1`} controls preload="metadata" playsInline />
        <div>
          <label>Title<Field label="Title" rows={2} value={s.title} save={(title) => save({ title })} /></label>
          <div className="tabs" role="tablist">{c.networks.map((n) => <button key={n} role="tab" aria-selected={tab === n} onClick={() => setTab(n)}>{networkName(n)}</button>)}</div>
          <Field key={tab} label={`Words for ${networkName(tab)}`} rows={8} value={s.captions[tab] ?? s.caption} save={(t) => save({ captions: { [tab]: t } })} />
          <p className="hint">Each channel has its own words. AI-made videos need a label on YouTube, TikTok and Instagram: keep "Made with AI" in the text.</p>
        </div>
      </div>
      {ask && <Ask title={mode === "now" ? "Post it now?" : "Schedule it?"} yes={mode === "now" ? "Post now" : "Schedule"} onNo={() => setAsk(false)} onYes={() => { setAsk(false); send(); }}><p><b>{s.title}</b> goes out in public on {names} {mode === "now" ? "right away" : mode === "slot" ? "at your next free slot" : `on ${when(toIso(day, time))}`}.</p></Ask>}
    </div>
  );
}
export const PANELS: Record<StepId, (p: PanelProps) => React.ReactNode> = { topic: TopicPanel, research: ResearchPanel, propose: IdeasPanel, approve: IdeasPanel, script: ScriptPanel, video: VideoPanel, edit: EditPanel, post: PostPanel };
