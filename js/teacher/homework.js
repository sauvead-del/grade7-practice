// Homework: so many minutes of practice by a date. The server measures the time, so an open page doesn't count.
import { call } from "../api.js?v=202612311838";
import { clear, el } from "../dom.js?v=202612311838";
import { CLASSES, act, btn, confirmBox, empty, errText, failed, fmtDay, isoDay, loading, modal, pick, remember, saved, segs, table, tag, testTag } from "./ui.js?v=202612311838";
import { split } from "./charts.js?v=202612311838";

export const STATE = { done: ["done", "ok"], late: ["done late", "ok"], part: ["part way", "warn"], none: ["not started", "bad"] };

export async function viewHomework(root, go, start) {
  const box = el("div", { class: "hub-body" }); let d = null, show = "now";
  root.append(el("div", { class: "page-head" }, el("h1", {}, "Homework"), el("div", { class: "filters" }, segs("Which", [["now", "Now"], ["past", "Past"]], show, (v) => { show = v; draw(); }), btn("New homework", () => form(d, load), ""))), box);
  async function load() { if (!d) clear(box).append(loading()); try { d = await call("teacher", { action: "homework_list" }); } catch (e) { clear(box).append(failed(e, load)); return; } draw(); }
  function draw() {
    if (!d) return; const list = d.items.filter((h) => h.over === (show === "past")).sort((a, b) => (show === "past" ? -1 : 1) * (Date.parse(a.due_at) - Date.parse(b.due_at)));
    clear(box).append(...list.map((h) => card(h, load, go)));
    if (!list.length) box.append(show === "past" ? empty("No past homework yet.") : el("div", { class: "start" }, el("h2", {}, "Nothing assigned right now"), el("p", {}, "Give a class or a few students a number of minutes to practise by a date. The site measures the time, so leaving a page open doesn't count."), btn("New homework", () => form(d, load))));
  }
  await load(); if (start && d) form(d, load, start);
}

function card(h, load) {
  const c = h.counts, who = h.class_code || (h.students.length === 1 ? `Student ${h.students[0].number}` : `${h.students.length} chosen students`);
  const list = el("details", { class: "explain" }, el("summary", {}, "See each student"), table([{ key: "number", name: "ID", cell: (s) => el("span", {}, el("a", { href: `#student/${s.id}` }, String(s.number)), " ", testTag(s)) }, { key: "class_code", name: "Class" }, { key: "minutes", name: "Minutes done", num: true, cell: (s) => `${s.minutes} of ${h.minutes}` }, { key: "state", name: "Status", value: (s) => ["none", "part", "late", "done"].indexOf(s.state), cell: (s) => tag(...STATE[s.state]) }], h.students, { sort: "state", none: "No active students in this class.", label: "Homework by student" }));
  return el("section", { class: "panel hw" }, el("header", { class: "panel-head" }, el("div", {}, el("h2", {}, `${h.minutes} minutes: ${h.scope_name}`), el("p", {}, `${who}. ${h.over ? "Was due" : "Due"} ${fmtDay(h.due_at)}.${h.note ? ` “${h.note}”` : ""}`)), el("div", { class: "row" }, btn("Change due date", () => due(h, load), "ghost"), btn("Remove", () => confirmBox("Remove this homework? Students stop seeing it. The practice they did is kept.", "Remove", async () => { if (await act({ action: "homework_delete", id: h.id }, "Homework removed.")) load(); }), "ghost"))),
    split([{ name: "Done", value: c.done, tone: "good" }, { name: "Done late", value: c.late, tone: "late" }, { name: "Part way", value: c.part, tone: "part" }, { name: "Not started", value: c.none, tone: "none" }], "students"), list);
}

function due(h, load) {
  const day = el("input", { class: "text", type: "date", min: isoDay(new Date()), value: isoDay(new Date(Math.max(Date.now(), Date.parse(h.due_at)))), "aria-label": "Due date" });
  const m = modal("Change the due date", el("div", { class: "stack" }, el("p", {}, "It's due at the end of the day you choose."), day), [btn("Save", async () => { if (await act({ action: "homework_due", id: h.id, due: day.value }, "Due date changed.")) { m.close(); load(); } })]);
}

/** start: { ids, numbers } for chosen students, or { scope } for one skill. */
function form(d, load, start = {}) {
  let who = start.ids ? "some" : "class"; const err = el("p", { class: "error", role: "alert" });
  const classes = el("div", { class: "row" }, ...CLASSES.map((c) => el("label", { class: "check" }, el("input", { type: "checkbox", value: c, checked: saved.class_code === c }), c)));
  const ids = el("input", { class: "text", type: "text", value: (start.numbers || []).join(", "), placeholder: "For example: 4, 11, 27", "aria-label": "Student ID numbers" });
  const pickWho = el("div"), drawWho = () => clear(pickWho).append(who === "class" ? classes : ids);
  const amounts = [...new Set([10, 15, 20, 30, 45, 60, 90, saved.minutes])].sort((a, b) => a - b), minutes = pick("Minutes", amounts.map((n) => [String(n), `${n} minutes`]), String(saved.minutes));
  const group = (s, name) => el("optgroup", { label: `One ${name} skill` }, ...d.skills.filter((k) => k.subject === s).map((k) => el("option", { value: k.id }, `${k.code} ${k.title}`)));
  const scope = el("select", { class: "text", "aria-label": "What to practise" }, el("option", { value: "any" }, "Any practice"), el("option", { value: "math" }, "Math"), el("option", { value: "language" }, "Language"), group("math", "math"), group("language", "language")); scope.value = start.scope || "any";
  const day = el("input", { class: "text", type: "date", min: isoDay(new Date()), value: isoDay(new Date(Date.now() + 7 * 86_400_000)), "aria-label": "Due date" }), note = el("input", { class: "text", type: "text", maxlength: "120", placeholder: "Optional", "aria-label": "Note to students" });
  const field = (t, ...n) => el("div", { class: "field-row" }, el("span", {}, t), el("div", {}, ...n)); drawWho();
  const go = btn("Assign", async () => {
    err.textContent = ""; const body = { action: "homework_create", minutes: Number(minutes.value), scope: scope.value, due: day.value, note: note.value };
    if (who === "class") { body.class_codes = [...classes.querySelectorAll("input:checked")].map((i) => i.value); if (!body.class_codes.length) { err.textContent = "Choose at least one class."; return; } }
    else {
      const want = [...new Set(ids.value.split(/[^\d]+/).filter(Boolean).map(Number))]; if (!want.length) { err.textContent = "Type at least one student ID."; return; }
      const all = await call("teacher", { action: "list_students" }).catch(() => null); if (!all) { err.textContent = "Can't reach the server. Check your connection."; return; }
      const found = want.map((n) => all.find((s) => s.number === n && s.active)), gone = want.filter((_, i) => !found[i]); if (gone.length) { err.textContent = `No active student has ID ${gone.join(", ")}.`; return; } body.student_ids = found.map((s) => s.id);
    }
    go.disabled = true; try { await call("teacher", body); remember({ minutes: body.minutes }); m.close(); load(); } catch (e) { err.textContent = errText(e); go.disabled = false; }
  });
  const m = modal("New homework", el("div", { class: "stack hw-form" }, field("Who", segs("Who", [["class", "Whole classes"], ["some", "Chosen students"]], who, (v) => { who = v; drawWho(); }), pickWho), field("How long", minutes), field("What", scope), field("Due", day, el("small", {}, "At the end of that day.")), field("Note", note), err), [go]);
}
