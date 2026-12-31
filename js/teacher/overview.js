// The overview: how practice is going, which skills need teaching, and which students to check on.
import { call } from "../api.js?v=202612311213";
import { clear, el } from "../dom.js?v=202612311213";
import { CLASSES, ago, btn, empty, est, failed, hours, loading, panel, pct, pick, plural, remember, saved, segs, table, testTag } from "./ui.js?v=202612311213";
import { asTable, bars, columns, heat } from "./charts.js?v=202612311213";

export const PERIODS = [["week", "This week"], ["month", "This month"], ["year", "School year"]];
const day = (iso, o) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...o }).format(new Date(`${iso}T12:00:00Z`));

/** The row of filters above everything they change. */
export function filterRow(redraw, period = true) {
  return el("div", { class: "filters" }, period ? segs("Period", PERIODS, saved.period, (v) => { remember({ period: v }); redraw(); }) : null,
    pick("Class", [["", "All classes"], ...CLASSES.map((c) => [c, c])], saved.class_code, (v) => { remember({ class_code: v }); redraw(); }),
    el("label", { class: "check" }, el("input", { type: "checkbox", checked: saved.include_test, onchange: (e) => { remember({ include_test: e.target.checked }); redraw(); } }), "Test accounts"));
}

export async function viewOverview(root, go) {
  const box = el("div", { class: "hub-body" }); let turn = 0;
  root.append(el("div", { class: "page-head" }, el("h1", {}, "Overview"), filterRow(() => load())), box);
  async function load() {
    const me = ++turn; clear(box).append(loading()); let d;
    try { d = await call("teacher", { action: "dashboard", period: saved.period, class_code: saved.class_code || null, include_test: saved.include_test }); } catch (e) { if (me === turn) clear(box).append(failed(e, load)); return; }
    if (me === turn) draw(clear(box), d, go);
  }
  await load();
}

function draw(box, d, go) {
  const t = d.totals, l = d.last, when = saved.period === "week" ? "last week" : "last month", show = (k) => !saved.hide.includes(k);
  if (!t.students) { box.append(el("div", { class: "start" }, el("h2", {}, "No students to show yet"), el("p", {}, "Add students, give each one their ID number and PIN, and their practice appears here. ID 0 is the tester and never counts."), btn("Add students", () => go("students")))); return; }
  // ---- headline numbers, each compared with the same point last time
  const delta = (now, then, fmt) => { if (then === null || then === undefined || now === null) return null; const x = now - then; return el("span", { class: `delta ${Math.abs(x) < 1e-9 ? "" : x > 0 ? "up" : "down"}` }, Math.abs(x) < 1e-9 ? `Same as ${when}` : `${x > 0 ? "▲" : "▼"} ${fmt(Math.abs(x))} from ${when}`); };
  const stat = (name, value, note) => el("div", { class: "stat" }, el("span", {}, name), el("strong", {}, value), typeof note === "string" ? el("span", { class: "delta" }, note) : note);
  box.append(el("section", { class: "stats", "aria-label": "Headline numbers" },
    stat("Students practising", `${d.practised} of ${t.students}`, d.practised === t.students ? "Everyone has practised" : `${plural(t.students - d.practised, "student")} not yet`),
    stat("Practice time", hours(t.hours), l ? delta(t.hours, l.hours, hours) : `${hours(t.hours / t.students)} each on average`),
    stat("Questions finished", t.questions.toLocaleString("en-CA"), l ? delta(t.questions, l.questions, (x) => x.toLocaleString("en-CA")) : `${Math.round(t.questions / t.students)} each on average`),
    stat("Right on the first try", pct(t.accuracy), l ? delta(t.accuracy, l.accuracy, (x) => `${Math.round(x)} points`) : null),
    stat("Entry check finished", `${d.entry_done} of ${t.students}`, d.entry_done < t.students ? el("button", { class: "link", type: "button", onclick: () => go("entry") }, "See who's left") : "Everyone is done")));
  const grid = el("div", { class: "hub-grid" }); box.append(grid); const put = (k, wide, node) => { if (show(k)) { node.classList.add(wide); grid.append(node); } };
  put("time", "w8", timePanel(d)); put("attention", "w4", attentionPanel(d, go));
  put("skills", "w8", skillsPanel(d, go)); put("mistakes", "w4", mistakesPanel(d));
  put("levels", "w6", levelsPanel(d)); put("when", "w6", whenPanel(d));
  if (!saved.class_code) put("classes", "w12", classesPanel(d));
  put("students", "w12", studentsPanel(d.students, go));
  if (t.play_hours > 0) box.append(el("p", { class: "foot-note" }, `Story games took ${hours(t.play_hours)} in this period. Game time is never counted as practice.`));
}

const MEASURES = { hours: { name: "Time", fmt: hours, say: "Active practice time" }, questions: { name: "Questions", fmt: (v) => Number(v).toLocaleString("en-CA"), whole: true, say: "Questions finished" }, accuracy: { name: "First try", fmt: pct, top: 100, say: "Right on the first try" }, students: { name: "Students", fmt: String, whole: true, say: "Students who practised" } };
export function timePanel(d, which = ["hours", "questions", "accuracy", "students"], height = 330) {
  let m = which[0]; const hold = el("div"), byWeek = d.time.length > 1 && Date.parse(d.time[1].date) - Date.parse(d.time[0].date) > 86_400_000 * 2, n = d.time.length, say = el("span");
  const title = (x) => (byWeek ? `Week of ${day(x.date, { month: "short", day: "numeric" })}` : day(x.date, { weekday: "long", month: "short", day: "numeric" }));
  const draw = () => {
    const M = MEASURES[m]; say.textContent = `${M.say}, ${byWeek ? "week by week" : "day by day"}.`; if (!d.time.some((x) => x.questions || x.hours)) { clear(hold).append(empty("No practice in this period yet.")); return; }
    const items = d.time.map((x) => ({ label: byWeek ? day(x.date, { month: "short", day: "numeric" }) : n <= 7 ? day(x.date, { weekday: "short" }) : String(Number(x.date.slice(8))), title: title(x), value: x[m], lines: which.map((k) => `${MEASURES[k].say}: ${MEASURES[k].fmt(x[k])}`) }));
    clear(hold).append(asTable(columns(items, { fmt: M.fmt, top: M.top, whole: M.whole, height, every: n > 40 ? 6 : n > 20 ? 4 : n > 10 ? 2 : 1, name: M.say }), [byWeek ? "Week" : "Day", ...which.map((k) => MEASURES[k].name)], d.time.map((x) => [title(x), ...which.map((k) => MEASURES[k].fmt(x[k]))])));
  };
  draw(); return panel("Practice over time", say, segs("Measure", which.map((k) => [k, MEASURES[k].name]), m, (v) => { m = v; draw(); }), hold);
}

function attentionPanel(d, go) {
  const all = d.attention, KIND = { quiet: "Not practising", homework: "Homework", accuracy: "Finding it hard", entry: "Entry check" }; let kind = ""; const list = el("ul", { class: "watch" }), foot = el("div", { class: "row panel-foot" });
  const draw = () => {
    const rows = all.filter((a) => !kind || a.why.some((w) => w.kind === kind)); clear(list).append(...rows.slice(0, 60).map((a) => el("li", {}, el("button", { type: "button", onclick: () => go("student", a.id) }, el("b", {}, String(a.number)), el("span", {}, a.class_code), el("span", { class: "why" }, ...a.why.map((w) => el("em", {}, w.text)))))));
    if (!rows.length) list.append(el("li", {}, empty(all.length ? "Nobody in this group." : "Nobody right now. Everyone is practising."))); clear(foot); if (rows.length) foot.append(btn(`Assign homework to ${rows.length === 1 ? "this student" : `these ${rows.length}`}`, () => go("homework", { ids: rows.map((r) => r.id), numbers: rows.map((r) => r.number) }), "ghost"));
  };
  draw(); const kinds = Object.keys(KIND).filter((k) => all.some((a) => a.why.some((w) => w.kind === k)));
  return panel("Students to check on", `No practice for ${plural(d.rules.quiet_days, "day")}, under ${d.rules.accuracy}% on the first try, or work not finished.`, null, kinds.length > 1 ? pick("Reason", [["", `Every reason (${all.length})`], ...kinds.map((k) => [k, `${KIND[k]} (${all.filter((a) => a.why.some((w) => w.kind === k)).length})`])], "", (v) => { kind = v; draw(); }, "tight") : null, list, foot);
}

function skillsPanel(d, go) {
  let subject = d.skills.some((s) => s.subject === "math") ? "math" : "language", order = "low"; const hold = el("div");
  const draw = () => {
    const MIN = 10, all = d.skills.filter((s) => s.subject === subject), enough = all.filter((s) => s.questions >= MIN).sort((a, b) => (order === "low" ? a.accuracy - b.accuracy : order === "high" ? b.accuracy - a.accuracy : b.questions - a.questions)), few = all.length - enough.length;
    if (!enough.length) { clear(hold).append(empty(`No skill has ${MIN} questions in this period yet.`)); return; }
    const chart = el("div", {}, bars(enough.slice(0, 10).map((s) => ({ name: s.title, note: s.code, value: s.accuracy, tone: subject, lines: [`${pct(s.accuracy)} right on the first try`, plural(s.questions, "question"), plural(s.students, "student"), `${s.hints} hints per question`, "Click to assign homework on it"], onclick: () => go("homework", { scope: s.id }) }))));
    clear(hold).append(asTable(chart, ["Skill", "First try", "Questions", "Students", "Hints per question"], enough.map((s) => [`${s.code} ${s.title}`, pct(s.accuracy), s.questions, s.students, s.hints])));
    const more = [enough.length > 10 ? `Showing 10 of ${enough.length}; the table has them all.` : "", few ? `${plural(few, "skill")} with fewer than ${MIN} questions ${few === 1 ? "is" : "are"} left out.` : ""].filter(Boolean).join(" "); if (more) hold.append(el("p", { class: "foot-note" }, more));
  };
  draw();
  return panel("Skills", "Right on the first try. Click a skill to assign homework on it.", [segs("Subject", [["math", "Math"], ["language", "Language"]], subject, (v) => { subject = v; draw(); }), pick("Order", [["low", "Hardest first"], ["high", "Strongest first"], ["most", "Most practised"]], order, (v) => { order = v; draw(); }, "tight")], hold);
}

const mistakesPanel = (d) => panel("Common mistakes", "What went wrong most often, by number of students.", null, d.mistakes.length ? el("ol", { class: "slips" }, ...d.mistakes.slice(0, 8).map((m) => el("li", {}, el("span", {}, el("b", {}, m.mistake.charAt(0).toUpperCase() + m.mistake.slice(1)), el("small", {}, m.skill)), el("span", { class: "slip-n" }, plural(m.students, "student"))))) : empty("None recorded in this period."));

function levelsPanel(d) {
  const BANDS = [4, 5, 6, 7, 8, 9], hold = el("div", { class: "pair" });
  for (const [s, name] of [["math", "Math"], ["language", "Language"]]) {
    const list = d.students.filter((x) => x[`predicted_${s}`] !== null), n = (b) => list.filter((x) => Math.min(9, Math.max(4, Math.floor(x[`predicted_${s}`]))) === b).length;
    hold.append(el("div", {}, el("h3", {}, name, el("small", {}, d.totals[`predicted_${s}`] === null ? "" : `average ${d.totals[`predicted_${s}`]}`)), list.length ? asTable(columns(BANDS.map((b) => ({ label: String(b), title: `Working at Grade ${b}`, value: n(b), lines: [plural(n(b), "student")] })), { whole: true, tone: s, height: 170, name: `${name}: students at each grade` }), ["Working at", "Students"], BANDS.map((b) => [`Grade ${b}`, n(b)])) : empty("Not enough practice yet.")));
  }
  return panel("Working levels", "Students at each grade, from where their practice has settled. A guide, not a report card mark.", null, hold);
}

const whenPanel = (d) => panel("When students practise", "Questions by day and hour, Toronto time.", null, d.when.length ? heat(d.when) : empty("No practice in this period yet."));

function classesPanel(d) {
  const rows = CLASSES.map((c) => { const s = d.students.filter((x) => x.class_code === c), q = s.reduce((a, x) => a + x.questions, 0), h = s.reduce((a, x) => a + x.hours, 0), right = s.reduce((a, x) => a + (x.accuracy ?? 0) * x.questions, 0); return { c, n: s.length, on: s.filter((x) => x.questions > 0).length, each: s.length ? h / s.length : 0, q: s.length ? q / s.length : 0, acc: q ? right / q : null }; }).filter((r) => r.n);
  if (!rows.length) return panel("Class comparison", null, null, empty("No students yet."));
  return panel("Class comparison", "Averages for each student, so classes of different sizes compare fairly.", null, table([{ key: "c", name: "Class" }, { key: "on", name: "Practised", num: true, cell: (r) => `${r.on} of ${r.n}` }, { key: "each", name: "Time each", num: true, cell: (r) => hours(r.each) }, { key: "q", name: "Questions each", num: true, cell: (r) => String(Math.round(r.q)) }, { key: "acc", name: "First try", num: true, cell: (r) => pct(r.acc) }], rows, { label: "Class comparison" }));
}

export function levelCell(level, conf) { return level === null || level === undefined ? el("span", { class: "muted" }, "—") : el("span", { title: `How sure: ${conf}. It firms up with practice.` }, level.toFixed(1), el("i", { class: `sure ${conf}`, "aria-label": `, ${conf} confidence` })); }
function studentsPanel(rows, go) {
  const hold = el("div"), find = el("input", { class: "text tight", type: "search", inputmode: "numeric", placeholder: "Find an ID", "aria-label": "Find a student ID" });
  const cols = () => [{ key: "number", name: "ID", cell: (r) => el("span", {}, el("button", { class: "link", type: "button", onclick: () => go("student", r.id) }, String(r.number)), " ", testTag(r)) }, { key: "class_code", name: "Class" }, { key: "hours", name: "Time", num: true, cell: (r) => hours(r.hours) }, { key: "questions", name: "Questions", num: true }, { key: "accuracy", name: "First try", num: true, cell: (r) => pct(r.accuracy) },
    { key: "predicted_math", name: "Math level", num: true, cell: (r) => levelCell(r.predicted_math, r.predicted_math_confidence) }, { key: "predicted_language", name: "Language level", num: true, cell: (r) => levelCell(r.predicted_language, r.predicted_language_confidence) },
    ...(saved.more ? [{ key: "est_math", name: "Math estimate", num: true, cell: (r) => est(r.est_math) }, { key: "est_language", name: "Language estimate", num: true, cell: (r) => est(r.est_language) }, { key: "play_minutes", name: "Game minutes", num: true, cell: (r) => String(r.play_minutes ?? 0) }] : []),
    { key: "strongest", name: "Strongest", wrap: true }, { key: "weakest", name: "Needs work", wrap: true }, { key: "last_active", name: "Last active", cell: (r) => ago(r.last_active) }];
  const draw = () => { const q = find.value.trim(); clear(hold).append(table(cols(), q ? rows.filter((r) => String(r.number).startsWith(q)) : rows, { onrow: (r) => go("student", r.id), none: q ? "No student with that ID here." : "No students yet.", label: "Students" })); };
  find.oninput = draw; draw();
  return panel("Students", "Click a student for the full picture. Click a heading to sort.", [find, el("label", { class: "check" }, el("input", { type: "checkbox", checked: saved.more, onchange: (e) => { remember({ more: e.target.checked }); draw(); } }), "More columns")], hold, el("details", { class: "explain" }, el("summary", {}, "What the numbers mean"), el("p", {}, "Weeks run Monday to Sunday, Toronto time. Time counts active practice only. The level is where each skill's practice has settled (Grade 7 easy is 7.0, medium 7.3, hard 7.7), middle value across skills. It starts from the entry check and firms up with practice: the dot is empty for low confidence, half for medium and full for high. The estimate needs 15 questions in a skill. Both are a practice guide, not a report card mark.")));
}
