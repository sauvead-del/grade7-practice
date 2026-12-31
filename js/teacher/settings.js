// Settings. Class settings show one class, or all of them at once; every change saves straight away.
import { call } from "../api.js?v=202612311838";
import { clear, el } from "../dom.js?v=202612311838";
import { CLASSES, SECTIONS, act, btn, confirmBox, download, failed, fmtDay, loading, modal, panel, pick, remember, saved, segs } from "./ui.js?v=202612311838";
import { sheetBox } from "./export.js?v=202612311838";
import { addClass } from "./accounts.js?v=202612311838";

export async function viewSettings(root) {
  const box = el("div", { class: "hub-body settings" }, loading()); root.append(el("div", { class: "page-head" }, el("h1", {}, "Settings")), box); let s, which = saved.class_code || "all";
  async function load() { try { s = await call("teacher", { action: "settings_get" }); } catch (e) { clear(box).append(failed(e, load)); return; } draw(); }
  const row = (name, say, ...ctl) => el("div", { class: "set" }, el("div", {}, el("b", {}, name), say ? el("p", {}, say) : null), el("div", { class: "set-ctl" }, ...ctl));

  // ---- class settings
  const classBox = el("div");
  function drawClass() {
    const on = s.classes.filter((c) => which === "all" || c.code === which), same = (f) => (on.every((c) => f(c) === f(on[0])) ? f(on[0]) : null), many = on.length > 1;
    const save = async (patch, body) => { let ok = true; for (const c of on) { if (await act({ class_code: c.code, ...body })) Object.assign(c, patch); else { ok = false; break; } } drawClass(); if (ok) saidSaved(many ? "Saved for every class" : `Saved for ${on[0].code}`); };
    const toggle = (name, key, body, off = false) => { const v = same((c) => !!c[key]), i = el("input", { type: "checkbox", role: "switch", class: "switch", "aria-label": name, checked: v === true, disabled: off, onchange: () => save({ [key]: i.checked }, body(i.checked)) }); i.indeterminate = v === null; return el("span", { class: "set-pair" }, v === null ? el("small", {}, "Different in each class") : null, i); };
    const choose = (name, key, options, body) => { const v = same((c) => c[key]), list = options.some(([o]) => o === v) || v === null ? options : [...options, [v, String(v)]].sort((a, b) => a[0] - b[0]); return pick(name, [...(v === null ? [["", "Different in each class"]] : []), ...list.map(([o, t]) => [String(o), t])], v === null ? "" : String(v), (x) => { if (x !== "") { const val = list.find(([o]) => String(o) === x)[0]; save({ [key]: val }, body(val)); } }); };
    const typed = (name, key, unit, lo, hi, body) => { const v = same((c) => c[key]), i = el("input", { class: "text", type: "number", min: String(lo), max: String(hi), value: v === null ? "" : String(v), placeholder: v === null ? "Mixed" : "", "aria-label": name, onchange: () => { const n = Number(i.value); if (!Number.isInteger(n) || n < lo || n > hi) { i.setCustomValidity(`Use a number from ${lo} to ${hi}.`); i.reportValidity(); return; } i.setCustomValidity(""); save({ [key]: n }, body(n)); } }); return el("span", { class: "set-pair" }, i, el("small", {}, unit)); };
    const locked = same((c) => c.games_locked) === true, battles = same((c) => c.battles_classmates) !== false, notes = same((c) => c.feedback_on) !== false;
    clear(classBox).append(
      el("h3", {}, "Practice"),
      row("Weekly practice goal", "Students see a bar fill up during the week, never the number.", typed("Weekly goal", "weekly_goal_minutes", "minutes a week", 10, 600, (minutes) => ({ action: "class_goal_set", minutes }))),
      row("Questions in a round", "How many questions students get each time they start practising.", choose("Questions in a round", "round_length", [[5, "5 questions"], [8, "8 questions"], [10, "10 questions"], [12, "12 questions"], [15, "15 questions"], [20, "20 questions"]], (round_length) => ({ action: "class_options_set", round_length }))),
      el("h3", {}, "Story games"),
      row("Lock games", "Stops every game within about 20 seconds. Students keep their place and keep earning.", toggle("Lock games", "games_locked", (locked) => ({ action: "class_games_set", locked }))),
      row("Practice and game time", "At 80% practice, 3 minutes of play needs 12 minutes of practice first.", locked ? el("small", {}, "Locked") : choose("Practice and game time", "games_share", [[10, "90% practice, 10% games"], [20, "80% practice, 20% games"], [30, "70% practice, 30% games"], [40, "60% practice, 40% games"], [50, "50% practice, 50% games"]], (share) => ({ action: "class_games_set", share }))),
      row("Which games", null, locked ? el("small", {}, "Locked") : choose("Which games", "games_mode", [["new", "New chapters only"], ["all", "New chapters and past games"]], (mode) => ({ action: "class_games_set", mode }))),
      el("h3", {}, "Battles"),
      row("Classmate battles", "Live, or taking turns by typing a student number. Battles against the computer are always on. Students never see names.", toggle("Classmate battles", "battles_classmates", (on) => ({ action: "class_battles_set", on }))),
      row("Battles with other classes", "Must be on for both classes. Live battles always stay inside a class.", toggle("Battles with other classes", "battles_cross", (cross) => ({ action: "class_battles_set", cross }), !battles)),
      el("h3", {}, "Feedback button"),
      row("Students can send feedback", "Notes about glitches, questions and ideas go to the Feedback page.", toggle("Students can send feedback", "feedback_on", (feedback_on) => ({ action: "class_options_set", feedback_on }))),
      row("Pictures with feedback", "Only this site's page can be in the picture, never the rest of the screen.", toggle("Pictures with feedback", "feedback_pictures", (feedback_pictures) => ({ action: "class_options_set", feedback_pictures }), !notes)),
      el("h3", {}, "Class goal"),
      row("Size of the class goal", "It fills as anyone in the class finishes questions. Students see a picture, never a number.", typed("Class goal", "goal_target", "questions", 50, 100000, (target) => ({ action: "class_shared_goal_set", target }))),
      ...on.map((c) => row(`${c.code} so far`, `${c.goal_count} of ${c.goal_target} questions since ${fmtDay(c.goal_started_at)}.`, btn("Start a new goal", () => confirmBox(`Start a new class goal for ${c.code}? The class's picture starts again from the beginning.`, "Start a new goal", async () => { if (await act({ action: "class_shared_goal_set", class_code: c.code, restart: true }, "New goal started.")) load(); }), "ghost"))));
  }
  const said = el("span", { class: "said", role: "status" }); let clearSaid; const saidSaved = (t) => { said.textContent = t; clearTimeout(clearSaid); clearSaid = setTimeout(() => (said.textContent = ""), 3000); };

  function draw() {
    drawClass(); const num = (key, lo, hi, unit, name) => { const i = el("input", { class: "text", type: "number", min: String(lo), max: String(hi), step: key === "encouragement_few_share" ? "0.05" : "1", value: String(s.settings[key] ?? ""), "aria-label": name, onchange: async () => { if (await act({ action: "settings_set", key, value: Number(i.value) }, "Saved.")) s.settings[key] = Number(i.value); else i.value = String(s.settings[key] ?? ""); } }); return el("span", { class: "set-pair" }, i, unit ? el("small", {}, unit) : null); };
    let period = "year"; const names = { year: "School year", month: "This month", week: "This week" };
    clear(box).append(
      panel("Class settings", "Changes save straight away.", [said, segs("Class", [["all", "All classes"], ...CLASSES.map((c) => [c, c])], which, (v) => { which = v; drawClass(); })], classBox),
      panel("Student accounts", "Make every account for a class at once.", null, row("Add a class", "Choose the class and how many students it has. Everyone starts with the same PIN and makes their own the first time they sign in.", btn("Add a class", () => addClass()))),
      panel("Students to check on", "When the overview should point a student out. Shared by every teacher.", null, row("Days without practice", null, num("alert_quiet_days", 1, 60, "days", "Days without practice")), row("Low first-try score", "After 15 questions in the period you're looking at.", num("alert_accuracy", 10, 90, "% or lower", "Low first-try score"))),
      panel("My overview", "Kept on this computer, for you only.", null,
        row("Open with", null, pick("Period", [["week", "This week"], ["month", "This month"], ["year", "School year"]], saved.period, (v) => remember({ period: v })), pick("Class", [["", "All classes"], ...CLASSES.map((c) => [c, c])], saved.class_code, (v) => remember({ class_code: v }))),
        row("Usual homework length", null, pick("Homework length", [...new Set([10, 15, 20, 30, 45, 60, saved.minutes])].sort((a, b) => a - b).map((n) => [String(n), `${n} minutes`]), String(saved.minutes), (v) => remember({ minutes: Number(v) }))),
        row("What the overview shows", null, el("div", { class: "ticks" }, ...SECTIONS.map(([k, t]) => el("label", { class: "check" }, el("input", { type: "checkbox", checked: !saved.hide.includes(k), onchange: (e) => remember({ hide: e.target.checked ? saved.hide.filter((x) => x !== k) : [...saved.hide, k] }) }), t))))),
      panel("Encouragement messages", "The kind words students see after a question.", null,
        row("Students who must have tried a hard question", "“Only a few students have solved this” appears after at least this many tried it.", num("encouragement_min_students", 1, 120, "students", "Students who must have tried")),
        row("What counts as “a few”", "0.25 means fewer than 1 in 4 of those students got it first try, without help.", num("encouragement_few_share", 0.05, 0.5, "", "What counts as a few")),
        row("Special messages", "At most one every so many questions.", num("special_message_every", 5, 50, "questions", "Special messages"))),
      panel("Export and backup", "One row for each student: ID, class, time, questions, first-try score, estimates and skills. No names.", null,
        row("Table of students", null, pick("Period", Object.entries(names), period, (v) => { period = v; }), btn("Open in Google Sheets", () => sheetBox(period, names[period])), btn("Download CSV", async () => { const r = await act({ action: "export_csv", period }); if (r) download(r.filename, r.csv, "text/csv;charset=utf-8"); }, "ghost")),
        row("Full backup", "Everything students have done, as one file.", btn("Download backup", async () => { const r = await act({ action: "backup" }); if (r) download(r.filename, r.json, "application/json"); }, "ghost"))),
      panel("Teacher code", "Anyone with this code can make a teacher account, so share it only with teachers.", null, row("Make a new code", "The old one stops working at once. Teachers who already have accounts aren't affected.", btn("Make a new code", () => confirmBox("Make a new teacher code? The current code stops working right away.", "Make a new code", async () => {
        const r = await act({ action: "setup_code_new", confirm: "NEW" }); if (!r) return;
        modal("New teacher code", el("div", { class: "stack" }, el("div", { class: "pinbox", "aria-label": `Code ${r.code.split("").join(" ")}` }, r.code), el("p", { class: "notice" }, "Write this down or save it in a password manager now. It is stored scrambled and can't be shown again. Capitals, lowercase and dashes all work when typing it.")));
      }), "ghost"))));
  }
  await load();
}
