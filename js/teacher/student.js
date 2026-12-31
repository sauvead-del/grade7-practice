// Everything about one student on one page.
import { call } from "../api.js?v=202612311838";
import { clear, el } from "../dom.js?v=202612311838";
import { act, ago, btn, empty, est, failed, fmtDate, fmtDay, hours, loading, modal, panel, pct, plural, remember, saved, segs, table, tag, testTag } from "./ui.js?v=202612311838";
import { PERIODS, timePanel } from "./overview.js?v=202612311838";
import { STATE } from "./homework.js?v=202612311838";

export async function viewStudent(root, go, id) {
  const box = el("div", { class: "hub-body" }), title = el("h1", {}, "Student"); let turn = 0;
  root.append(el("button", { class: "link back", type: "button", onclick: () => history.back() }, "← Back"), el("div", { class: "page-head" }, title, el("div", { class: "filters" }, segs("Period", PERIODS, saved.period, (v) => { remember({ period: v }); load(); }))), box);
  async function load() {
    const me = ++turn; clear(box).append(loading()); let d, hw;
    try { [d, hw] = await Promise.all([call("teacher", { action: "student_detail", student_id: id, period: saved.period }), call("teacher", { action: "homework_list" })]); } catch (e) { if (me === turn) clear(box).append(failed(e, load)); return; }
    if (me !== turn) return; const s = d.student, mine = hw.items.map((h) => ({ h, s: h.students.find((x) => x.id === id) })).filter((x) => x.s);
    clear(title).append(`Student ${s.number}`, el("small", {}, s.class_code), testTag(s) || "");
    const stat = (n, v, note) => el("div", { class: "stat" }, el("span", {}, n), el("strong", {}, v), note ? el("span", { class: "delta" }, note) : null);
    const level = (p) => [p.level === null ? "—" : p.level.toFixed(1), p.level === null ? "Not enough practice yet" : `${p.confidence} confidence`];
    clear(box).append(el("section", { class: "stats" }, stat("Practice time", hours(s.hours), `Last active ${ago(s.last_active)}`), stat("Questions finished", String(s.questions), plural(s.hints, "hint") + " used"), stat("Right on the first try", pct(s.accuracy)), stat("Math level", ...level(d.predicted.math)), stat("Language level", ...level(d.predicted.language))),
      el("div", { class: "hub-grid" },
        wide("w8", timePanel({ time: d.weekly.map((w) => ({ date: w.week, hours: w.hours, questions: w.questions })) }, ["hours", "questions"], 220)),
        wide("w4", panel("Homework", null, btn("Assign", () => go("homework", { ids: [id], numbers: [s.number] }), "ghost"), mine.length ? el("ul", { class: "plain-list" }, ...mine.slice(0, 6).map(({ h, s: x }) => el("li", {}, el("span", {}, el("b", {}, `${h.minutes} minutes`), ` ${h.scope_name}`, el("small", {}, `Due ${fmtDay(h.due_at)}, ${x.minutes} done`)), tag(...STATE[x.state])))) : empty("None assigned."))),
        wide("w8", skills(d)),
        wide("w4", panel("Common mistakes", null, null, d.mistakes.length ? el("ol", { class: "slips" }, ...d.mistakes.slice(0, 8).map((m) => el("li", {}, el("span", {}, el("b", {}, m.mistake), el("small", {}, m.skill)), el("span", { class: "slip-n" }, `${m.times}×`)))) : empty("None recorded in this period."))),
        wide("w12", panel("Last 10 sessions", null, btn("Entry check results", () => showArenaResults(id), "ghost"), table([{ key: "started", name: "Started", cell: (x) => fmtDate(x.started) }, { key: "minutes", name: "Active minutes", num: true }, { key: "questions", name: "Questions", num: true }, { key: "how_ended", name: "How it ended", cell: (x) => ({ logout: "Signed out", idle: "Left open", open: "Still open" })[x.how_ended] || x.how_ended }], d.sessions, { sort: "started", down: true, none: "No sessions yet." })))),
      el("p", { class: "foot-note" }, d.note));
  }
  const wide = (w, n) => { n.classList.add(w); return n; };
  await load();
}

function skills(d) {
  let subject = "math"; const hold = el("div");
  const draw = () => clear(hold).append(table([{ key: "title", name: "Skill", cell: (k) => el("span", { class: "two" }, k.title, el("small", {}, k.code)) }, { key: "level_now", name: "Level", num: true, cell: (k) => (k.level_now === null ? "—" : k.level_now.toFixed(1)) }, { key: "accuracy", name: "First try", num: true, cell: (k) => pct(k.accuracy) }, { key: "questions", name: "Questions", num: true }, { key: "hints", name: "Hints", num: true }, { key: "estimate", name: "Estimate", num: true, cell: (k) => est(k.estimate) }], d.skills.filter((k) => k.subject === subject), { sort: "accuracy", none: "Nothing practised here yet." }));
  draw(); return panel("Skills", "Lowest first-try score at the top. Click a heading to sort.", segs("Subject", [["math", "Math"], ["language", "Language"]], subject, (v) => { subject = v; draw(); }), hold);
}

/** What the entry check found for one student. Teachers see the grade level found for each skill. */
export async function showArenaResults(studentId) {
  const d = await act({ action: "arena_results", student_id: studentId }); if (!d) return;
  const body = el("div", { class: "stack" });
  if (!d.runs.length) body.append(empty("No entry check yet."));
  d.runs.forEach((r, i) => {
    const when = r.finished_at ? `finished ${fmtDay(r.finished_at)}` : r.started_at ? `part way (${r.done} of ${r.total} skills)` : "not started";
    body.append(el("details", { open: i === 0 }, el("summary", {}, `${r.reason === "teacher" ? "Assigned by a teacher" : "First sign-in"}, ${when}`), el("p", { class: "small muted" }, "Strongest first. “Level found” is the highest step answered right; that skill's practice starts there. Skills not in the check start at Grade 7 easy."),
      el("div", { class: "tbl-wrap" }, el("table", { class: "grid" }, el("tr", {}, ...["Skill", "Strand", "Level found", "Right", ""].map((h) => el("th", {}, h))), ...r.skills.map((k) => el("tr", {}, el("td", {}, k.title), el("td", { class: "small" }, k.strand.replace(/^[A-Z]\d?\.\s*/, "")), el("td", {}, k.found ?? (k.done ? "—" : "not tested yet")), el("td", {}, k.asked ? `${k.right} of ${k.asked}` : "", k.not_yet ? el("div", { class: "small muted" }, `${k.not_yet} not learned yet`) : null), el("td", {}, k.strong === true ? tag("strong", "ok") : k.strong === false ? tag("work on", "warn") : "")))))));
  });
  modal(`Entry check: student ${d.number} (${d.class_code})`, body, [], { wide: true });
}
