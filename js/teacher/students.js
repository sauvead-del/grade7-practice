// Student accounts, and the list of who still has to finish the entry check.
import { call } from "../api.js?v=202612311213";
import { clear, el } from "../dom.js?v=202612311213";
import { CLASSES, act, ago, btn, confirmBox, empty, errText, failed, fmtDay, loading, modal, panel, pick, plural, remember, saved, segs, table, tag, testTag, toast, typedConfirm } from "./ui.js?v=202612311213";
import { split } from "./charts.js?v=202612311213";
import { showArenaResults } from "./student.js?v=202612311213";

function showPin(number, pin, title) {
  modal(title, el("div", { class: "stack" }, el("p", {}, "Student ID: ", el("strong", {}, String(number))), el("p", {}, "PIN:"), el("div", { class: "pinbox", "aria-label": `PIN ${pin.split("").join(" ")}` }, pin), el("p", { class: "notice" }, "Write this PIN down now and give it to the student. It is stored scrambled and can't be shown again. If it's lost, reset it.")));
}
const entryTag = (a) => (!a ? tag("not signed in yet") : a.status === "done" ? tag("done", "ok") : a.started ? tag(`${a.done} of ${a.total} skills`, "warn") : tag("not started", "bad"));

export async function viewStudents(root, go) {
  let rows = []; const hold = el("div", {}, loading()), find = el("input", { class: "text tight", type: "search", inputmode: "numeric", placeholder: "Find an ID", "aria-label": "Find a student ID", oninput: () => draw() });
  root.append(el("div", { class: "page-head" }, el("h1", {}, "Students"), el("div", { class: "filters" }, find, pick("Class", [["", "All classes"], ...CLASSES.map((c) => [c, c])], saved.class_code, (v) => { remember({ class_code: v }); draw(); }), btn("Add a student", add))), el("div", { class: "hub-body" }, el("section", { class: "panel" }, hold), el("div", { class: "row" }, btn("Clear practice data for all test accounts", () => typedConfirm("Clear practice data for ALL test accounts? Real students are not affected. This can't be undone.", "CLEAR", async () => { const r = await act({ action: "clear_practice", all_test: true, confirm: "CLEAR" }, "Practice data cleared for every test account."); if (r) load(); }), "ghost")), el("p", { class: "foot-note" }, "Keep the list that matches IDs to names in your own spreadsheet. Names never go in this site.")));
  async function load() { try { rows = await call("teacher", { action: "list_students" }); } catch (e) { clear(hold).append(failed(e, load)); return; } draw(); }
  function draw() {
    const q = find.value.trim(), list = rows.filter((s) => (!saved.class_code || s.class_code === saved.class_code) && (!q || String(s.number).startsWith(q)));
    clear(hold).append(table([{ key: "number", name: "ID", cell: (s) => el("span", {}, el("button", { class: "link", type: "button", onclick: () => go("student", s.id) }, String(s.number)), " ", s.number === 0 ? tag("tester", "warn") : testTag(s)) }, { key: "class_code", name: "Class" }, { key: "active", name: "Account", value: (s) => (s.locked ? 0 : s.active ? 2 : 1), cell: (s) => (s.locked ? tag("locked", "bad") : s.active ? "Active" : tag("turned off")) }, { key: "arena", name: "Entry check", value: (s) => (!s.arena ? 0 : s.arena.status === "done" ? 3 : s.arena.started ? 2 : 1), cell: (s) => entryTag(s.arena) }, { key: "questions", name: "Questions this year", num: true }, { key: "last_active", name: "Last active", cell: (s) => ago(s.last_active) },
      { key: "do", name: "", fixed: true, cell: (s) => el("div", { class: "row row-end" }, s.locked ? btn("Unlock", async () => { if (await act({ action: "unlock", student_id: s.id }, `Student ${s.number} is unlocked.`)) load(); }) : null, btn("Reset PIN", () => reset(s), "ghost"), btn("Manage", () => manage(s), "ghost")) }], list, { none: rows.length ? "No students match." : "No students yet. Add the first one.", label: "Student accounts" }));
  }
  const reset = (s) => confirmBox(`Reset the PIN for student ${s.number}? The old PIN stops working and they are signed out.`, "Reset PIN", async () => { const r = await act({ action: "reset_pin", student_id: s.id }); if (r) { showPin(s.number, r.pin, "New PIN"); load(); } });
  function manage(s) {
    const run = (body, say) => async () => { if (await act({ student_id: s.id, ...body }, say)) { m.close(); load(); } }, line = (name, say, ...b) => el("div", { class: "field-row" }, el("span", {}, name), el("div", {}, say ? el("p", { class: "small muted" }, say) : null, el("div", { class: "row" }, ...b)));
    const m = modal(`Student ${s.number}`, el("div", {}, line("Class", null, pick("Class", CLASSES.map((c) => [c, c]), s.class_code, async (v) => { if (await act({ action: "move_class", student_id: s.id, class_code: v }, `Student ${s.number} moved to ${v}.`)) load(); }, "tight")),
      line("Entry check", s.arena?.status === "done" ? `Finished ${fmtDay(s.arena.finished_at)}.` : s.arena ? "Waiting for the student. It opens when they sign in." : "Opens by itself the first time they sign in.", s.arena ? btn("See results", () => showArenaResults(s.id), "ghost") : null, s.arena?.status === "open" ? btn("Cancel it", run({ action: "arena_cancel" }, "Entry check cancelled."), "ghost") : btn(s.arena ? "Ask for it again" : "Assign it now", async () => { if (await act({ action: "arena_assign", student_ids: [s.id] }, "Entry check assigned.")) { m.close(); load(); } }, "ghost")),
      line("Account", s.active ? "Turning it off signs them out. Their progress is kept." : "Turned off. They can't sign in.", btn(s.active ? "Turn off" : "Turn back on", run({ action: "set_active", active: !s.active }, s.active ? "Account turned off." : "Account is on."), "ghost")),
      s.number === 0 ? null : line("Kind", s.is_test ? "A test account sees questions you haven't approved, and can be cleared." : "A real student only gets approved questions.", btn(s.is_test ? "Make this a real student" : "Make this a test account", run({ action: "set_test", is_test: !s.is_test }, "Saved."), "ghost")),
      s.is_test ? line("Data", "Only test accounts can be cleared or deleted.", btn("Clear practice data", () => typedConfirm(`Clear all practice data for test account ${s.number}? This can't be undone.`, "CLEAR", run({ action: "clear_practice", confirm: "CLEAR" }, "Practice data cleared.")), "ghost"), s.number === 0 ? null : btn("Delete account", () => typedConfirm(`Delete test account ${s.number} completely? This frees the ID and can't be undone.`, "DELETE", run({ action: "delete_test_student", confirm: "DELETE" }, "Account deleted.")), "danger")) : null));
  }
  function add() {
    const num = el("input", { class: "text", type: "text", inputmode: "numeric", placeholder: "1 to 120", "aria-label": "Student ID" }), cls = pick("Class", CLASSES.map((c) => [c, c]), saved.class_code || "7A"), test = el("input", { type: "checkbox" }), err = el("p", { class: "error", role: "alert" });
    const row = (t, ...n) => el("div", { class: "field-row" }, el("span", {}, t), el("div", {}, ...n));
    const m = modal("Add a student", el("div", {}, row("ID number", num), row("Class", cls), row("Test account", el("label", { class: "check" }, test, "For trying things out. Sees questions you haven't approved.")), err), [btn("Add and show the PIN", async () => {
      err.textContent = ""; const n = Number(num.value); if (!/^\d+$/.test(num.value.trim()) || n < 1 || n > 120) { err.textContent = "Type an ID from 1 to 120."; num.focus(); return; }
      try { const r = await call("teacher", { action: "create_student", number: n, class_code: cls.value, is_test: test.checked }); m.close(); showPin(r.student.number, r.pin, "New student"); load(); } catch (e) { err.textContent = errText(e); }
    })]);
  }
  await load();
}

// ------------------------------------------------------------------ who still has to finish the entry check

export async function viewEntry(root, go) {
  let rows = [], show = "left"; const box = el("div", { class: "hub-body" }, loading());
  const cls = pick("Class", [["", "All classes"], ...CLASSES.map((c) => [c, c])], saved.class_code, (v) => { remember({ class_code: v }); draw(); });
  root.append(el("div", { class: "page-head" }, el("h1", {}, "Entry check"), el("div", { class: "filters" }, segs("Who", [["left", "Not finished"], ["done", "Finished"]], show, (v) => { show = v; draw(); }), cls)), box);
  const step = (s) => (s.arena?.status === "done" ? 3 : s.arena?.started ? 2 : s.arena ? 1 : 0), WHAT = ["Hasn't signed in yet", "Signed in, not started", "Part way", "Finished"];
  async function load() { try { rows = await call("teacher", { action: "list_students" }); } catch (e) { clear(box).append(failed(e, load)); return; } draw(); }
  function draw() {
    const all = rows.filter((s) => s.active && s.number !== 0 && (!saved.class_code || s.class_code === saved.class_code)), n = (k) => all.filter((s) => step(s) === k).length, list = all.filter((s) => (step(s) === 3) === (show === "done")), where = saved.class_code || "all classes";
    const cols = [{ key: "number", name: "ID", cell: (s) => el("span", {}, el("button", { class: "link", type: "button", onclick: () => go("student", s.id) }, String(s.number)), " ", testTag(s)) }, { key: "class_code", name: "Class" }, { key: "arena", name: "Entry check", value: step, cell: (s) => tag(step(s) === 2 ? `Part way, ${s.arena.done} of ${s.arena.total} skills` : WHAT[step(s)], ["bad", "bad", "warn", "ok"][step(s)]) }, show === "done" ? { key: "fin", name: "Finished", value: (s) => s.arena.finished_at, cell: (s) => fmtDay(s.arena.finished_at) } : { key: "last_active", name: "Last active", cell: (s) => ago(s.last_active) },
      { key: "do", name: "", fixed: true, cell: (s) => el("div", { class: "row row-end" }, step(s) >= 2 ? btn("Results", () => showArenaResults(s.id), "ghost") : null) }];
    const copy = async () => { try { await navigator.clipboard.writeText(list.map((s) => s.number).sort((a, b) => a - b).join(", ")); toast("ID numbers copied."); } catch { toast("This browser didn't allow copying.", true); } };
    const again = () => confirmBox(`Ask ${plural(list.length, "student")} to do the entry check again? They'll see it when they next sign in, and their starting points are set from the new answers.`, "Ask for it again", async () => { const r = await act({ action: "arena_assign", student_ids: list.map((s) => s.id) }, "Entry check assigned."); if (r) load(); });
    clear(box).append(panel(all.length && n(3) === all.length ? "Everyone is finished" : `${all.length - n(3)} of ${all.length} students still to finish`, `The entry check finds each student's starting point. It opens by itself the first time they sign in, and they can stop and come back.`, null, all.length ? split([{ name: "Finished", value: n(3), tone: "good" }, { name: "Part way", value: n(2), tone: "part" }, { name: "Not started", value: n(1), tone: "none" }, { name: "Not signed in yet", value: n(0), tone: "off" }], "students") : null),
      panel(show === "done" ? "Finished" : "Not finished", `Showing ${where}.`, list.length ? [btn("Copy ID numbers", copy, "ghost"), show === "done" ? btn("Ask for it again", again, "ghost") : null] : null, list.length ? table(cols, list, { sort: show === "done" ? "fin" : "arena", down: show === "done", label: "Entry check" }) : empty(show === "done" ? "Nobody has finished yet." : all.length ? "Nobody left. Every student here has finished." : "No students here yet.")));
  }
  await load();
}
