// The small parts every page shares. Menus and questions are drawn by the app: the desktop window has no native ones.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { copyText } from "./clipboard";
import { api } from "./api";
import { Icon, type IconName } from "./icons";

export function useAct() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const act = async (name: string, f: () => Promise<unknown>) => {
    setBusy(name);
    setError("");
    try {
      await f();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy("");
    }
  };
  return { busy, error, act, setError };
}
export const Problem = ({ children }: { children: ReactNode }) => (children ? <p className="problem" role="alert"><Icon name="alert" /> <span>{children}</span></p> : null);

export function Copy({ text, children, className = "btn" }: { text: string; children: ReactNode; className?: string }) {
  const [done, set] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => set(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return <button className={className} onClick={() => { copyText(text); set(true); }}><Icon name={done ? "check" : "copy"} /> {done ? "Copied" : children}</button>;
}
/** A web link. It opens in the person's own browser, never in the app window. */
export const Out = ({ href, children, className = "link" }: { href: string; children: ReactNode; className?: string }) => (
  <a className={className} href={href} onClick={(e) => { e.preventDefault(); void api.open(href); }}>{children}</a>
);
export function Switch({ on, set, children, note }: { on: boolean; set: (v: boolean) => void; children: ReactNode; note?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => set(!on)}>
      <span className="track"><i /></span><span><b>{children}</b>{note && <small>{note}</small>}</span>
    </button>
  );
}
export function Menu<T extends string>({ value, options, set, label, wide, disabled }: { disabled?: boolean; value: T; options: { id: T; name: string; note?: string }[]; set: (v: T) => void; label: string; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const now = options.findIndex((o) => o.id === value);
  useEffect(() => {
    if (!open) return;
    setAt(Math.max(0, now));
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  useEffect(() => { if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" }); }, [at, open]);
  const pick = (i: number) => { if (options[i]) set(options[i].id); setOpen(false); };
  const keys = (e: React.KeyboardEvent) => {
    if (!open) { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); } return; }
    if (e.key === "ArrowDown") setAt(Math.min(options.length - 1, at + 1));
    else if (e.key === "ArrowUp") setAt(Math.max(0, at - 1));
    else if (e.key === "Enter" || e.key === " ") pick(at);
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); if (e.key === "Tab") return; }
    else return;
    e.preventDefault();
  };
  return (
    <div className={`menu ${wide ? "wide" : ""}`} ref={box}>
      <button disabled={disabled} type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={id} aria-activedescendant={open ? `${id}-${at}` : undefined} onClick={() => setOpen(!open)} onKeyDown={keys}>
        <span>{options[now]?.name ?? "Choose"}</span><Icon name="down" size={14} />
      </button>
      {open && <ul id={id} role="listbox" aria-label={label}>{options.map((o, i) => <li key={o.id} id={`${id}-${i}`} role="option" aria-selected={o.id === value} className={i === at ? "at" : ""} onMouseEnter={() => setAt(i)} onClick={() => pick(i)}>{o.name}{o.note && <small>{o.note}</small>}</li>)}</ul>}
    </div>
  );
}
export function Ask({ title, children, yes, no = "Cancel", onYes, onNo, danger }: { title: string; children: ReactNode; yes: string; no?: string; onYes: () => void; onNo: () => void; danger?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog ref={box} className="ask" onCancel={(e) => { e.preventDefault(); onNo(); }}>
      <h2>{title}</h2><div>{children}</div>
      <p className="row end"><button className="btn" onClick={onNo}>{no}</button><button className={`btn ${danger ? "danger" : "primary"}`} onClick={onYes}>{yes}</button></p>
    </dialog>
  );
}
/** A button that takes files: by click, or dropped on it. */
export function Files({ onFiles, children, className = "btn", multiple }: { onFiles: (f: File[]) => void; children: ReactNode; className?: string; multiple?: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <label className={`${className} ${over ? "over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]); }}>
      <input type="file" accept="video/mp4,video/quicktime,video/webm" multiple={multiple} onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
      {children}
    </label>
  );
}
export const Busy = ({ children }: { children: ReactNode }) => <p className="busy"><i aria-hidden="true" />{children}</p>;
export const Empty = ({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) => <div className="empty"><span><Icon name={icon} size={24} /></span><h3>{title}</h3><div>{children}</div></div>;

export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const count = (n: number) => new Intl.NumberFormat("en", { notation: n >= 10_000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);
export const when = (iso: string) => new Date(iso).toLocaleString("en-SG", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
