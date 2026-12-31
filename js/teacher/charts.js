// Charts for the teacher pages, drawn with plain page elements so the text stays sharp and every mark can be reached by
// keyboard. One measure at a time, bars always start at zero, and each chart can be read as a table.
import { clear, el } from "../dom.js?v=202612311213";

let tip = null;
/** Shows a small label while the pointer or the keyboard is on a mark. */
export function hint(node, title, lines) {
  const text = [title, ...lines].join(". "); node.setAttribute("aria-label", text); if (!node.hasAttribute("tabindex") && node.tagName !== "BUTTON") node.tabIndex = 0; if (!node.hasAttribute("role") && node.tagName === "DIV") node.setAttribute("role", "img");
  const show = () => { tip ||= document.body.appendChild(el("div", { class: "ch-tip", "aria-hidden": "true" })); clear(tip).append(el("strong", {}, title), ...lines.map((l) => el("span", {}, l))); tip.hidden = false; const r = node.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, m = (node.querySelector(".ch-fill") || node).getBoundingClientRect(); tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; tip.style.top = `${m.top - h - 8 < 4 ? r.bottom + 8 : m.top - h - 8}px`; };
  const hide = () => { if (tip) tip.hidden = true; };
  node.addEventListener("pointerenter", show); node.addEventListener("focus", show); node.addEventListener("pointerleave", hide); node.addEventListener("blur", hide); addEventListener("scroll", hide, { passive: true, once: true }); return node;
}
export const hideHint = () => { if (tip) tip.hidden = true; };

/** A round top for the scale, and its steps. */
function scale(most, whole) {
  if (!(most > 0)) return [0, 1]; const raw = most / 4, p = 10 ** Math.floor(Math.log10(raw)); let step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw - 1e-9); if (whole) step = Math.max(1, Math.ceil(step));
  return Array.from({ length: Math.ceil(most / step - 1e-9) + 1 }, (_, i) => Math.round(i * step * 1000) / 1000);
}

/** Upright bars. items: { label, title, value (null = no data), lines }. */
export function columns(items, { fmt = String, top, whole = false, tone = "", every = 1, height = 230, name = "" } = {}) {
  const ticks = top ? [0, top / 4, top / 2, (top * 3) / 4, top] : scale(Math.max(0, ...items.map((i) => i.value ?? 0)), whole), max = ticks.at(-1), best = items.reduce((b, i, n) => ((i.value ?? 0) > (items[b]?.value ?? 0) ? n : b), 0);
  return el("div", { class: `ch-cols ${tone}`, style: `--h:${height}px`, role: "group", "aria-label": name },
    el("div", { class: "ch-axis", "aria-hidden": "true" }, ...ticks.map((t) => el("span", { style: `bottom:${(t / max) * 100}%` }, fmt(t)))),
    el("div", { class: "ch-plot" }, ...ticks.map((t) => el("i", { class: "ch-line", style: `bottom:${(t / max) * 100}%` })),
      ...items.map((it, n) => hint(el("div", { class: "ch-col" }, el("div", { class: "ch-fill", style: `height:${((it.value ?? 0) / max) * 100}%` }, n === best && it.value ? el("b", {}, fmt(it.value)) : null)), it.title, it.lines))),
    el("div", { class: "ch-names", "aria-hidden": "true" }, ...items.map((it, n) => el("span", {}, n % every === 0 ? it.label : ""))));
}

/** Sideways bars out of 100 with their names in front. items: { name, note, value, lines, tone, onclick }. */
export function bars(items, { fmt = (v) => `${Math.round(v)}%`, max = 100, mark = null } = {}) {
  return el("div", { class: "ch-bars" }, ...items.map((it) => {
    const row = el(it.onclick ? "button" : "div", { class: `ch-bar ${it.tone || ""}`, ...(it.onclick ? { type: "button", onclick: it.onclick } : {}) }, el("span", { class: "ch-name" }, it.name, it.note ? el("small", {}, it.note) : null),
      el("span", { class: "ch-track" }, el("span", { class: "ch-fill", style: `width:${Math.min(100, (it.value / max) * 100)}%` }), mark ? el("i", { class: "ch-mark", style: `left:${(mark / max) * 100}%` }) : null), el("span", { class: "ch-value" }, fmt(it.value)));
    return hint(row, it.name, it.lines);
  }));
}

/** One whole in parts, for example homework done, part way and not started. parts: { name, value, tone }. */
export function split(parts, unit) {
  const all = parts.reduce((a, p) => a + p.value, 0) || 1, on = parts.filter((p) => p.value);
  return el("div", { class: "ch-split" }, el("div", { class: "ch-parts" }, ...on.map((p) => hint(el("div", { class: `ch-part ${p.tone}`, style: `flex:${p.value}` }), p.name, [`${p.value} of ${all} ${unit}`]))),
    el("div", { class: "ch-key" }, ...parts.map((p) => el("span", {}, el("i", { class: p.tone, "aria-hidden": "true" }), `${p.name} `, el("b", {}, String(p.value))))));
}

/** Days across hours: darker means more questions. cells: { day 1-7, hour, questions }. */
export function heat(cells) {
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], used = cells.map((c) => c.hour), from = Math.min(8, ...used), to = Math.max(20, ...used), most = Math.max(1, ...cells.map((c) => c.questions)), at = new Map(cells.map((c) => [`${c.day}|${c.hour}`, c.questions]));
  const clock = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`, hoursList = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return el("div", {}, el("div", { class: "ch-heat", style: `--n:${hoursList.length}` }, el("span"), ...hoursList.map((h) => el("span", { class: "ch-hour", "aria-hidden": "true" }, (h - from) % 3 === 0 ? clock(h) : "")),
    ...DAYS.flatMap((d, i) => [el("span", { class: "ch-day" }, d), ...hoursList.map((h) => { const q = at.get(`${i + 1}|${h}`) || 0; const c = el("div", { class: "ch-cell", style: q ? `--k:${Math.max(1, Math.ceil((q / most) * 5))}` : "", "data-k": q ? String(Math.max(1, Math.ceil((q / most) * 5))) : "0" }); return q ? hint(c, `${d}, ${clock(h)} to ${clock((h + 1) % 24)}`, [`${q} ${q === 1 ? "question" : "questions"}`]) : c; })])),
    el("div", { class: "ch-key" }, "Fewer", ...[1, 2, 3, 4, 5].map((k) => el("i", { class: "ch-cell", "data-k": String(k), "aria-hidden": "true" })), "More questions"));
}

/** Lets any chart be read as a plain table. head: column names; rows: arrays. */
export function asTable(chart, head, rows) {
  const t = el("div", { class: "tbl-wrap", hidden: true }, el("table", { class: "grid" }, el("thead", {}, el("tr", {}, ...head.map((h, i) => el("th", { class: i ? "num" : "" }, h)))), el("tbody", {}, ...rows.map((r) => el("tr", {}, ...r.map((v, i) => el("td", { class: i ? "num" : "" }, String(v))))))));
  const b = el("button", { class: "ch-swap", type: "button", onclick: () => { hideHint(); t.hidden = !t.hidden; chart.hidden = !t.hidden; b.textContent = t.hidden ? "Show as a table" : "Show the chart"; } }, "Show as a table");
  return el("div", { class: "ch-box" }, chart, t, b);
}
