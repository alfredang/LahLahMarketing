import { useEffect, useState } from "react";
import { blankSteps, NETWORKS, networkName, type AppState, type Campaign, type FilmInfo, type Network, type PostState, type WriterInfo } from "../shared/types";
import { FORMATS } from "../shared/formats";
import { api } from "./api";
import { FlowMap } from "./FlowMap";
import { Icon, type IconName } from "./icons";
import { THEME_ICONS, THEME_NAMES, type ThemeControl } from "./theme";
import { Empty, Menu, Out, Problem, Switch, useAct, when } from "./ui";
import { Links } from "./panels";
import { UpdatesCard } from "./updates";

const LENGTHS = [8, 16, 24, 32, 48, 60];
export function NewPage({ app, made, goTo }: { app: AppState; made: (c: Campaign) => void; goTo: (p: "connections") => void }) {
  const s = app.settings;
  const [q, set] = useState({ topic: "", goal: "", brand: s.brand, audience: s.audience, language: s.language, format: "auto", aspect: "9:16" as Campaign["aspect"], seconds: 24, networks: s.networks, autoApprove: s.autoApprove, links: "" });
  const { act, busy, error } = useAct();
  const put = (x: Partial<typeof q>) => set({ ...q, ...x });
  const writer = app.writers.find((w) => w.id === s.writer && w.ready) ?? app.writers.find((w) => w.ready);
  return (
    <div className="page new">
      <FlowMap steps={{ ...blankSteps(), topic: { state: "you", note: "" } }} at="topic" auto={q.autoApprove} />
      <form className="panel" onSubmit={(e) => { e.preventDefault(); void act("new", async () => { await api.saveSettings({ brand: q.brand, audience: q.audience, language: q.language, networks: q.networks, autoApprove: q.autoApprove }); made(await api.create({ ...q, links: q.links.split(/\s+/).filter(Boolean) })); }); }}>
        <h1>What should your next video be about?</h1>
        <textarea className="topic" rows={2} autoFocus value={q.topic} onChange={(e) => put({ topic: e.target.value })} placeholder="A new perfume, launching this month" aria-label="Topic" />
        <fieldset className="formats"><legend>What kind of video?</legend>
          <div role="radiogroup" aria-label="What kind of video?">{FORMATS.map((f) => <button type="button" key={f.id} role="radio" className={`format ${q.format === f.id ? "on" : ""}`} aria-checked={q.format === f.id} onClick={() => put({ format: f.id })}><Icon name={f.id as IconName} size={20} /><span><b>{f.name}</b><small>{f.about}</small></span></button>)}</div>
        </fieldset>
        <div className="grid">
          <label>What it has to achieve<input value={q.goal} onChange={(e) => put({ goal: e.target.value })} placeholder="People who walk in and try it" /></label>
          <label>Who it is for<input value={q.audience} onChange={(e) => put({ audience: e.target.value })} placeholder="25 to 40 year olds who work nearby" /></label>
          <label className="full">Your brand<textarea rows={2} value={q.brand} onChange={(e) => put({ brand: e.target.value })} placeholder="Name, what you sell, how you sound, and what you never say" /></label>
          <div><span className="label">Length</span><p className="row chips">{LENGTHS.map((n) => <button type="button" key={n} className={`chip ${q.seconds === n ? "on" : ""}`} aria-pressed={q.seconds === n} onClick={() => put({ seconds: n })}>{n} s</button>)}</p></div>
          <div><span className="label">Shape</span><p className="row chips">{([["9:16", "Vertical"], ["16:9", "Wide"]] as const).map(([id, name]) => <button type="button" key={id} className={`chip ${q.aspect === id ? "on" : ""}`} aria-pressed={q.aspect === id} onClick={() => put({ aspect: id })}>{name}</button>)}</p></div>
          <div><span className="label">Channels</span><p className="row chips">{NETWORKS.map((n) => { const on = q.networks.includes(n.id); return <button type="button" key={n.id} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => put({ networks: on ? q.networks.filter((x: Network) => x !== n.id) : [...q.networks, n.id] })}>{n.name}</button>; })}</p></div>
          <label>Language<input value={q.language} onChange={(e) => put({ language: e.target.value })} /></label>
        </div>
        <details><summary>Videos you already like</summary><textarea rows={3} value={q.links} onChange={(e) => put({ links: e.target.value })} placeholder="Paste YouTube or TikTok links, one on each line. The Research agent studies them first." aria-label="Links" /></details>
        <div className="start">
          <Switch on={q.autoApprove} set={(autoApprove) => put({ autoApprove })} note={q.autoApprove ? "The agent's favourite idea goes straight to the script" : "You pick one of three ideas before anything is written"}>Auto approve</Switch>
          <button className="btn primary big" disabled={!!busy || q.topic.trim().length < 3 || !q.networks.length || !writer}>Start the agents</button>
        </div>
        {writer ? <p className="hint">{writer.name} does the thinking. <button type="button" className="link" onClick={() => goTo("connections")}>Change</button></p> : <p className="tip">The agents need a mind to think with. <button type="button" className="link" onClick={() => goTo("connections")}>Sign in with ChatGPT or Claude, or add a key</button></p>}
        <Problem>{error}</Problem>
      </form>
    </div>
  );
}

function KeyBox({ label, page, has, save }: { label: string; page?: string; has: boolean; save: (v: string) => Promise<unknown> }) {
  const [v, set] = useState("");
  const { act, error, busy } = useAct();
  return <form className="key" onSubmit={(e) => { e.preventDefault(); void act("save", async () => { await save(v); set(""); }); }}>
    <label>{label}<input type="password" autoComplete="off" spellCheck={false} value={v} onChange={(e) => set(e.target.value)} placeholder={has ? "Saved. Paste a new one to replace it" : "Paste it here"} /></label>
    <button className="btn" disabled={!!busy || !v.trim()}>Save</button>
    {has && <button type="button" className="btn" onClick={() => void act("drop", () => save(""))}>Remove</button>}
    {page && <Out href={page}>Get a key</Out>}
    <Problem>{error}</Problem>
  </form>;
}
function Writer({ w, on, use, refresh }: { w: WriterInfo; on: boolean; use: () => void; refresh: () => void }) {
  const { act, error, busy } = useAct();
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const [model, setModel] = useState(w.model);
  const list = () => void act("models", async () => setNames((await api.models(w.id)).models));
  const keep = (m: string) => { setModel(m); void api.state().then((s) => api.saveSettings({ models: { ...s.settings.models, [w.id]: m } })).then(refresh); };
  return (
    <li className={`conn ${on ? "on" : ""}`}>
      <button className="pickme" role="radio" aria-checked={on} disabled={!w.ready} onClick={use}><i /><span><b>{w.name}</b><small>{w.about}</small></span></button>
      <span className={w.ready ? "state published" : "state"}>{w.ready ? (w.kind === "signin" ? "Signed in" : "Key saved") : "Not connected"}</span>
      {w.kind === "signin" ? w.installed ? <button className="btn" disabled={!!busy} onClick={() => void act("in", async () => { await api.writerSignIn(w.id); for (let i = 0; i < 90; i++) { await new Promise((ok) => setTimeout(ok, 2000)); if ((await api.state(true)).writers.find((x) => x.id === w.id)?.ready) break; } refresh(); })}>{busy === "in" ? "Waiting for the browser" : w.ready ? "Sign in again" : "Sign in"}</button> : <Out href={w.install!} className="btn">{w.id === "codex" ? "Get the ChatGPT app" : "Get the Claude app"}</Out> : <button className="btn" onClick={() => setOpen(!open)}>{w.ready ? "Change" : "Add key"}</button>}
      {(open || (on && w.ready)) && <div className="more">
        {open && w.kind !== "signin" && <KeyBox label={w.kind === "subscription" ? "Subscription key of your plan" : "API key"} page={w.keyPage} has={w.ready} save={async (value) => { await api.saveKey({ writer: w.id, value }); refresh(); }} />}
        {w.id === "minimax" && open && <p className="hint">MiniMax has no browser sign-in for other apps. Your plan page gives you a subscription key instead: it uses your plan, not pay-as-you-go credit.</p>}
        {w.ready && <div className="row"><label className="inline">Model<input value={model} onChange={(e) => setModel(e.target.value)} onBlur={() => model !== w.model && keep(model.trim())} placeholder={w.kind === "signin" ? "Your plan's usual one" : "Newest one"} /></label>{names.length ? <Menu wide label="Models" value={model} options={names.map((n) => ({ id: n, name: n }))} set={keep} /> : w.id !== "codex" && <button className="btn" disabled={!!busy} onClick={list}>{busy === "models" ? "Asking" : "See the models"}</button>}</div>}
        {!w.web && w.ready && <p className="hint">This writer cannot search the web. The Research agent then uses YouTube through LahLah Post, or the links you paste.</p>}
        {!w.tested && w.ready && <p className="hint">Connected from its public documentation; not yet tried by our team.</p>}
      </div>}
      {w.kind === "signin" && !w.installed && <div className="more"><p className="hint">Install the {w.id === "codex" ? "ChatGPT" : "Claude"} desktop app, open it once and sign in there. Then press Check again, and a Sign in button appears here. If it does not, choose a writer with a key.</p><button className="btn" disabled={!!busy} onClick={() => void act("look", async () => { await api.state(true); refresh(); })}>{busy === "look" ? "Looking" : "Check again"}</button></div>}
      <Problem>{error}</Problem>
    </li>
  );
}
const REMOTE: Record<string, string> = { higgsfield: "higgsfield", "kling-mcp": "kling-mcp" };
function Film({ f, on, use, refresh }: { f: FilmInfo; on: boolean; use: () => void; refresh: () => void }) {
  const { act, error, busy } = useAct();
  const [open, setOpen] = useState(false);
  const [rate, setRate] = useState(f.rate ? String(f.rate) : "");
  return (
    <li className={`conn ${on ? "on" : ""}`}>
      <button className="pickme" role="radio" aria-checked={on} disabled={!f.ready} onClick={use}><i /><span><b>{f.name}</b><small>{f.about}</small></span></button>
      {f.kind !== "hand" && <span className={f.ready ? "state published" : "state"}>{f.ready ? "Connected" : "Not connected"}</span>}
      {f.kind === "hand" && f.url && <Out href={f.url} className="btn"><Icon name="out" /> Open</Out>}
      {f.kind === "signin" && (f.ready ? <button className="btn" onClick={() => void act("out", async () => { await api.disconnect(REMOTE[f.id]); refresh(); })}>Sign out</button> : <button className="btn" disabled={!!busy} onClick={() => void act("in", () => signIn(REMOTE[f.id], () => api.state().then((s) => s.films.find((x) => x.id === f.id)!.ready), refresh))}>{busy ? "Waiting for the browser" : "Sign in"}</button>)}
      {f.kind === "key" && <button className="btn" onClick={() => setOpen(!open)}>{f.ready ? "Change" : "Add key"}</button>}
      {open && <div className="more">{f.keys!.map((k) => <KeyBox key={k.env} label={k.label} has={k.has} page={f.keyPage} save={async (value) => { await api.saveKey({ name: k.env, value }); refresh(); }} />)}
        <form className="key" onSubmit={(e) => { e.preventDefault(); void act("rate", async () => { await api.saveKey({ rateOf: f.id, value: rate }); refresh(); }); }}><label>Cost of one second ({f.unit})<input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="From your plan page" /></label><button className="btn" disabled={!!busy}>Save</button></form>
        <p className="hint">{f.name} gives no price through its API, so the app works it out from this number before you say yes.</p></div>}
      <Problem>{error}</Problem>
    </li>
  );
}
async function signIn(id: string, ready: () => Promise<boolean>, done: () => void) {
  await api.connect(id);
  for (let i = 0; i < 120; i++) {
    await new Promise((ok) => setTimeout(ok, 1500));
    if (await ready()) return done();
  }
  throw new Error("The sign-in was not finished. Press Sign in to open the page again.");
}
export function ConnectionsPage({ app, refresh }: { app: AppState; refresh: () => void }) {
  const { act, error, busy } = useAct();
  const s = app.settings;
  const writer = app.writers.find((w) => w.id === s.writer && w.ready) ?? app.writers.find((w) => w.ready);
  const [all, setAll] = useState(false);
  const films = app.films.filter((f) => all || f.kind !== "key" || f.ready);
  return (
    <div className="page connections">
      <h1>Connections</h1>
      <p className="sub">Your sign-ins and keys stay on this computer, in a file only you can read.</p>
      <section className="panel"><header><div><h2>Who does the thinking</h2><p>The Research, Content and Script agents all use the one you choose.</p></div></header>
        <ul role="radiogroup" aria-label="Writer">{app.writers.map((w) => <Writer key={w.id + w.ready} w={w} on={w.id === writer?.id} refresh={refresh} use={() => void act("w", async () => { await api.saveSettings({ writer: w.id }); refresh(); })} />)}</ul></section>
      <section className="panel"><header><div><h2>Where the scenes are filmed</h2><p>With Meta Muse and the Gemini app you copy the prompt and bring the clip back. Connected sites film by themselves, after you agree to the price.</p></div></header>
        <ul role="radiogroup" aria-label="Video tool">{films.map((f) => <Film key={f.id + f.ready} f={f} on={f.id === s.film} refresh={refresh} use={() => void act("f", async () => { await api.saveSettings({ film: f.id }); refresh(); })} />)}</ul>
        {!all && <p><button className="link" onClick={() => setAll(true)}>Show the sites that work with an API key</button></p>}</section>
      <section className="panel"><header><div><h2>Where it is edited and posted</h2></div></header>
        <ul>
          <li className="conn"><span className="pickme plain"><span><b>LahLah Video</b><small>The editor. Your clips open there in story order.</small></span></span><span className={app.video.installed ? "state published" : "state"}>{app.video.running ? "Open now" : app.video.installed ? "Installed" : "Not installed"}</span>{!app.video.installed && <Out href={app.video.download} className="btn primary"><Icon name="save" /> Get it</Out>}</li>
          <li className="conn"><span className="pickme plain"><span><b>LahLah Post</b><small>Holds your channels, sends each post at its time, and gives the links back.</small></span></span><span className={app.post.connected ? "state published" : "state"}>{app.post.connected ? "Connected" : "Not connected"}</span>
            {app.post.connected ? <button className="btn" onClick={() => void act("out", async () => { await api.disconnect("lahlahpost"); refresh(); })}>Sign out</button> : <button className="btn primary" disabled={!!busy} onClick={() => void act("post", () => signIn("lahlahpost", () => api.state().then((x) => x.post.connected), refresh))}>{busy === "post" ? "Waiting for the browser" : "Sign in"}</button>}
            {app.post.connected && <div className="more"><p className="row chips">{app.post.accounts.map((a) => <span key={a.network + a.handle} className="chip on">{networkName(a.network)} <small>{a.handle}</small></span>)}<Out href={`${app.post.site}/users`}>Connect channels</Out></p><Problem>{app.post.error}</Problem></div>}</li>
        </ul></section>
      <Problem>{error}</Problem>
    </div>
  );
}

const GROUPS: [string, string[]][] = [["Coming up", ["scheduled", "publishing", "pending"]], ["Live", ["published", "partial"]], ["Needs a look", ["failed", "draft"]]];
export function PostsPage({ app, goTo }: { app: AppState; goTo: (p: "connections") => void }) {
  const [posts, set] = useState<PostState[] | null>(null);
  const { act, error } = useAct();
  const load = () => void act("load", async () => set((await api.posts()).posts));
  useEffect(() => { if (!app.post.connected) return; load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, [app.post.connected]);
  return (
    <div className="page"><div className="row between"><h1>Posts</h1><Out href={`${app.post.site}/calendar`} className="btn"><Icon name="out" /> Open the calendar</Out></div>
      <p className="sub">Everything LahLah Post has scheduled and sent, with the links once they are live.</p>
      {!app.post.connected ? <section className="panel"><Empty icon="post" title="Connect LahLah Post"><p>Your schedule and your links show here.</p><button className="btn primary" onClick={() => goTo("connections")}>Open Connections</button></Empty></section>
        : posts && !posts.length ? <section className="panel"><Empty icon="post" title="Nothing here yet"><p>Schedule your first video from a campaign.</p></Empty></section>
        : posts && GROUPS.map(([name, states]) => { const some = posts.filter((p) => states.includes(p.status)); if (name === "Coming up") some.sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "")); return some.length > 0 && <section key={name} className="panel"><h2>{name}</h2><ul className="posts">{some.map((p) => <li key={p.requestId}><div className="row between"><b>{p.title}</b>{p.scheduledAt && <span className="meta">{when(p.scheduledAt)}</span>}</div><Links post={p} /></li>)}</ul></section>; })}
      <Problem>{error}</Problem></div>
  );
}

export function SettingsPage({ app, theme, refresh }: { app: AppState; theme: ThemeControl; refresh: () => void }) {
  return (
    <div className="page"><h1>Settings</h1>
      <section className="panel"><h2>Appearance</h2><p className="row chips">{(["light", "dark", "system"] as const).map((t) => <button key={t} className={`chip ${theme.theme === t ? "on" : ""}`} aria-pressed={theme.theme === t} onClick={() => theme.set(t)}><Icon name={THEME_ICONS[t]} size={14} /> {THEME_NAMES[t]}</button>)}</p></section>
      <section className="panel"><h2>New campaigns</h2><Switch on={app.settings.autoApprove} set={(autoApprove) => void api.saveSettings({ autoApprove }).then(refresh)} note="You can still change it for each campaign. Filming with credits and posting always ask you.">Approve the agent's favourite idea automatically</Switch></section>
      <UpdatesCard />
      <section className="panel"><h2>Your campaigns</h2><p>They are in <b>{app.folder}</b>, one folder each. A deleted campaign moves to "Deleted campaigns" there.</p></section>
      <section className="panel"><h2>About</h2><p>LahLah Marketing version {app.version}, by Tertiary Infotech Academy. <Out href="https://github.com/alfredang/LahLahMarketing">Source code and releases</Out></p></section>
    </div>
  );
}
