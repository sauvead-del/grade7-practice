// Pieces every teacher page shares: messages, boxes that open over the page, dates, small controls, and saved choices.
import { call } from "../api.js?v=202612311838";
import { clear, el } from "../dom.js?v=202612311838";

export const CLASSES = ["7A", "7B", "7C", "7D"];

export function errText(e) {
  if (e?.message && e.message !== e.code) return e.message;
  return { offline: "Can't reach the server. Check your connection.", not_teacher: "This account is not a teacher account.", signed_out: "Please sign in again." }[e?.code] || "Something went wrong. Please try again.";
}

export function modal(title, body, actions = [], { wide = false } = {}) {
  const from = document.activeElement, back = el("div", { class: "modal-back", role: "dialog", "aria-modal": "true", "aria-label": title });
  const close = () => { back.remove(); removeEventListener("keydown", key); from?.isConnected && from.focus(); };
  const key = (e) => { if (e.key === "Escape" && back === [...document.querySelectorAll(".modal-back")].at(-1)) close(); };
  const box = el("div", { class: `modal stack${wide ? " wide" : ""}` }, el("h2", {}, title), body, el("div", { class: "row modal-foot" }, ...actions, el("button", { class: "btn ghost", type: "button", onclick: close }, "Close")));
  back.append(box); back.close = close; addEventListener("keydown", key);
  back.addEventListener("pointerdown", (e) => { if (e.target === back) close(); });
  document.body.append(back);
  box.querySelector("button, input, select, textarea")?.focus();
  return back;
}
export function confirmBox(text, label, onYes) {
  const m = modal("Please confirm", el("p", {}, text), [el("button", { class: "btn", type: "button", onclick: () => { m.close(); onYes(); } }, label)]);
}
export function typedConfirm(text, word, onYes) {
  const input = el("input", { class: "text", type: "text", "aria-label": `Type ${word} to confirm` });
  const go = el("button", { class: "btn danger", type: "button", disabled: true }, "Confirm");
  input.oninput = () => { go.disabled = input.value.trim() !== word; };
  const m = modal("Please confirm", el("div", { class: "stack" }, el("p", {}, text), el("label", { class: "field" }, `Type ${word} to confirm`), input), [go]);
  go.onclick = () => { m.close(); onYes(); };
}

/** A short message at the bottom of the page. */
export function toast(text, bad = false) {
  document.querySelector(".hub-toast")?.remove(); const t = el("div", { class: `hub-toast${bad ? " bad" : ""}`, role: "status" }, text); document.body.append(t); setTimeout(() => t.remove(), bad ? 7000 : 3500);
}
/** Runs a server action and says how it went. Returns the answer, or null if it failed. */
export async function act(body, done) {
  try { const r = await call("teacher", body); if (done) toast(done); return r; } catch (e) { if (e.code !== "signed_out") toast(errText(e), true); return null; }
}

export function download(filename, text, type) {
  const a = el("a", { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const TZ = "America/Toronto", F = (o) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, ...o });
export const fmtDate = (iso) => (iso ? F({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "—");
export const fmtDay = (iso) => (iso ? F({ weekday: "short", month: "short", day: "numeric" }).format(new Date(iso)) : "—");
export const isoDay = (d) => { const p = Object.fromEntries(F({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; };
/** "today", "yesterday", "5 days ago": easier to scan than a date. */
export function ago(iso) {
  if (!iso) return "never";
  const n = Math.round((Date.parse(isoDay(new Date())) - Date.parse(isoDay(new Date(iso)))) / 86_400_000);
  return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 14 ? `${n} days ago` : fmtDay(iso);
}
export const est = (v) => (v === null || v === undefined ? "—" : `Grade ${v}`);
export const pct = (v) => (v === null || v === undefined ? "—" : `${Math.round(v)}%`);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const hours = (h) => (h === 0 ? "0 h" : h < 1 ? `${Math.round(h * 60)} min` : `${Math.round(h * 10) / 10} h`);

export const btn = (text, onclick, cls = "") => el("button", { class: `btn small ${cls}`, type: "button", onclick }, text);
export const pick = (label, options, value, onchange, cls = "") => { const s = el("select", { class: `text ${cls}`, "aria-label": label }, ...options.map(([v, t]) => el("option", { value: v }, t))); s.value = value; s.onchange = () => onchange?.(s.value); return s; };
/** A row of buttons where one is on, for switching what is shown. */
export function segs(label, options, value, onchange) {
  const box = el("div", { class: "segs", role: "group", "aria-label": label });
  for (const [v, t] of options) box.append(el("button", { type: "button", "aria-pressed": String(v === value), onclick: (e) => { box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); onchange(v); } }, t));
  return box;
}
/** A titled block. tools sit at the right of the title. */
export const panel = (title, say, tools, ...body) => el("section", { class: "panel" }, el("header", { class: "panel-head" }, el("div", {}, el("h2", {}, title), say ? el("p", {}, say) : null), tools ? el("div", { class: "row" }, tools) : null), ...body);
export const empty = (text) => el("p", { class: "empty" }, text);
export const loading = () => el("p", { class: "empty", role: "status" }, "Loading…");
export const failed = (e, again) => el("div", { class: "empty" }, el("p", { class: "error" }, errText(e)), btn("Try again", again, "ghost"));
export const tag = (text, kind = "") => el("span", { class: `pill ${kind}` }, text);
export const testTag = (s) => (s.is_test ? tag("test", "warn") : null);

/** A table that sorts when a heading is clicked. cols: { key, name, num, value(row), cell(row) }. */
export function table(cols, rows, { sort = cols[0].key, down = false, onrow, none = "Nothing here yet.", label } = {}) {
  let key = sort, desc = down; const t = el("table", { class: "grid", "aria-label": label });
  const draw = () => {
    const c = cols.find((x) => x.key === key), val = c.value || ((r) => r[key]);
    const list = [...rows].sort((a, b) => { const x = val(a), y = val(b), nx = x === null || x === undefined, ny = y === null || y === undefined; if (nx || ny) return nx === ny ? 0 : nx ? 1 : -1; return (x > y ? 1 : x < y ? -1 : 0) * (desc ? -1 : 1); });
    clear(t).append(el("thead", {}, el("tr", {}, ...cols.map((x) => el("th", { scope: "col", class: x.num ? "num" : "", "aria-sort": x.key === key ? (desc ? "descending" : "ascending") : "none" }, x.fixed ? x.name : el("button", { type: "button", onclick: () => { desc = key === x.key ? !desc : !!x.num; key = x.key; draw(); t.querySelector(`[aria-sort]:not([aria-sort=none]) button`)?.focus(); } }, x.name, el("i", { "aria-hidden": "true" }, x.key === key ? (desc ? "↓" : "↑") : "")))))),
      el("tbody", {}, ...list.map((r) => el("tr", { class: onrow ? "go" : "", onclick: onrow ? (e) => { if (!e.target.closest("button, a, input, select, label")) onrow(r); } : null }, ...cols.map((x) => el("td", { class: x.num ? "num" : x.wrap ? "wrap-cell" : "" }, x.cell ? x.cell(r) : r[x.key] ?? "—"))))));
    if (!rows.length) t.append(el("tbody", {}, el("tr", {}, el("td", { colspan: String(cols.length) }, empty(none)))));
  };
  draw(); return el("div", { class: "tbl-wrap" }, t);
}

// ---- choices remembered on this computer only
const KEY = "g7.teacher.hub";
export const SECTIONS = [["time", "Practice over time"], ["attention", "Students to check on"], ["skills", "Skills"], ["mistakes", "Common mistakes"], ["levels", "Working levels"], ["when", "When students practise"], ["classes", "Class comparison"], ["students", "Student table"]];
const START = { period: "week", class_code: "", include_test: true, hide: [], minutes: 30, more: false };
export const saved = (() => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...START }; } })();
export function remember(patch) { Object.assign(saved, patch); try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* storage blocked */ } }
