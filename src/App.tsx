import { useCallback, useEffect, useRef, useState } from "react";
import { currentStep, type AppState, type Campaign, type StepId } from "../shared/types";
import { api } from "./api";
import { FlowMap, STEP_INFO } from "./FlowMap";
import { Icon } from "./icons";
import { PANELS } from "./panels";
import { ConnectionsPage, NewPage, PostsPage, SettingsPage } from "./pages";
import { NEXT_THEME, THEME_ICONS, THEME_NAMES, useTheme } from "./theme";
import { Ask, Switch } from "./ui";
import { RestartToUpdate, useUpdates } from "./updates";

type Page = "new" | "posts" | "connections" | "settings" | { campaign: string };

function CampaignPage({ id, app, refresh, goTo }: { id: string; app: AppState; refresh: () => void; goTo: (p: Page) => void }) {
  const [c, setC] = useState<Campaign | null>(null);
  const [error, setError] = useState("");
  const [picked, pick] = useState<StepId | null>(null);
  const [ask, setAsk] = useState(false);
  const asking = useRef(0);
  const standing = c ? currentStep(c.steps) : null;
  const seen = useRef(standing);
  // The panel follows the flow: when the next step begins, it opens by itself.
  useEffect(() => { if (seen.current !== standing) { seen.current = standing; pick(null); } }, [standing]);

  const show = useCallback((x: Campaign) => { asking.current++; setC(x); refresh(); }, [refresh]);
  const busy = !!c && Object.entries(c.steps).some(([k, s]) => s.state === "working" && k !== "post");
  useEffect(() => {
    const load = async () => { const mine = ++asking.current; await api.campaign(id).then((x) => { if (mine === asking.current) { setC(x); setError(""); } }, (e: Error) => setError(e.message)); };
    void load();
    const t = setInterval(load, busy ? 1500 : 4000);
    return () => clearInterval(t);
  }, [id, busy]);
  const status = c?.post?.status;
  useEffect(() => {
    if (!status || !["scheduled", "publishing", "pending"].includes(status)) return;
    const t = setInterval(() => void api.act(id, "post-check").then(setC, () => undefined), status === "scheduled" ? 60_000 : 12_000);
    return () => clearInterval(t);
  }, [id, status]);

  if (!c) return <div className="page">{error && <p className="problem">{error}</p>}</div>;
  const at = picked ?? standing!;
  const Panel = PANELS[at];
  return (
    <div className="page campaign">
      <div className="row between top">
        <h1>{c.name}</h1>
        <div className="row">
          <Switch on={c.autoApprove} set={(autoApprove) => void api.brief(id, { autoApprove }).then(async (x) => { show(x); if (autoApprove && x.steps.approve.state === "you") show(await api.act(id, "retry")); })}>Auto approve</Switch>
          <button className="btn icon" title="Open the campaign folder" aria-label="Open the campaign folder" onClick={() => void api.act(id, "folder")}><Icon name="folder" /></button>
          <button className="btn icon" title="Delete this campaign" aria-label="Delete this campaign" onClick={() => setAsk(true)}><Icon name="trash" /></button>
        </div>
      </div>
      <FlowMap steps={c.steps} at={at} auto={c.autoApprove} onPick={pick} />
      <section className="stage" key={at} aria-label={STEP_INFO[at].name}><Panel c={c} app={app} set={show} refresh={refresh} goTo={goTo} /></section>
      <details className="log"><summary>What happened so far</summary><ol>{[...c.log].reverse().map((l, i) => <li key={i}><time>{new Date(l.at).toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" })}</time><b>{l.who}</b><span>{l.text}</span></li>)}</ol></details>
      {ask && <Ask danger title="Delete this campaign?" yes="Delete" onNo={() => setAsk(false)} onYes={() => void api.remove(id).then(() => { refresh(); goTo("new"); })}><p>It moves to "Deleted campaigns" in {app.folder}, with its clips. A post that is already scheduled stays in LahLah Post.</p></Ask>}
    </div>
  );
}

export function App() {
  const [app, setApp] = useState<AppState | null>(null);
  const [page, setPage] = useState<Page>("new");
  const [down, setDown] = useState(false);
  const theme = useTheme(app?.settings.theme);
  const update = useUpdates();
  const refresh = useCallback(() => void api.state().then((s) => { setApp(s); setDown(false); }, () => setDown(true)), []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);
  const first = useRef(true);
  useEffect(() => { if (app && first.current) { first.current = false; if (app.campaigns[0]) setPage({ campaign: app.campaigns[0].id }); } }, [app]);
  const open = typeof page === "object" ? page.campaign : "";
  const Nav = ({ to, icon, children }: { to: Exclude<Page, object>; icon: "post" | "plug" | "gear"; children: string }) => <button className={page === to ? "on" : ""} aria-current={page === to ? "page" : undefined} onClick={() => setPage(to)}><Icon name={icon} /> {children}</button>;
  return (
    <div className="shell">
      <nav className="side" aria-label="Main">
        <p className="brand"><img src="/icon.png" alt="" /><b>LahLah <span>Marketing</span></b></p>
        <button className="btn primary" onClick={() => setPage("new")}><Icon name="plus" /> New campaign</button>
        <ul className="campaigns">{app?.campaigns.map((c) => <li key={c.id}><button className={open === c.id ? "on" : ""} aria-current={open === c.id ? "page" : undefined} onClick={() => setPage({ campaign: c.id })}><i className={c.state} /><span>{c.name}<small>{c.state === "done" ? "Live" : c.state === "you" ? `Your turn: ${STEP_INFO[c.step].name}` : c.state === "failed" ? "Stopped" : STEP_INFO[c.step].name}</small></span></button></li>)}</ul>
        <div className="foot">
          <Nav to="posts" icon="post">Posts</Nav><Nav to="connections" icon="plug">Connections</Nav><Nav to="settings" icon="gear">Settings</Nav>
          <RestartToUpdate info={update} note />
          <p className="version"><span>Version {app?.version ?? update.current}</span><button title={`Appearance: ${THEME_NAMES[theme.theme]}`} aria-label={`Appearance: ${THEME_NAMES[theme.theme]}. Change`} onClick={() => theme.set(NEXT_THEME[theme.theme])}><Icon name={THEME_ICONS[theme.theme]} size={15} /></button></p>
        </div>
      </nav>
      <main>
        {down && <p className="problem" role="alert"><Icon name="alert" /> <span>LahLah Marketing stopped answering. Close it and open it again.</span></p>}
        {!app ? null : typeof page === "object" ? <CampaignPage key={page.campaign} id={page.campaign} app={app} refresh={refresh} goTo={setPage} />
          : page === "new" ? <NewPage app={app} made={(c) => { refresh(); setPage({ campaign: c.id }); }} goTo={setPage} />
          : page === "posts" ? <PostsPage app={app} goTo={setPage} /> : page === "connections" ? <ConnectionsPage app={app} refresh={refresh} /> : <SettingsPage app={app} theme={theme} refresh={refresh} />}
      </main>
    </div>
  );
}
