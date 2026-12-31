// Boxes for making accounts and looking after PINs: add a class, show a PIN, set or reset a PIN.
import { call } from "../api.js?v=202612311838";
import { clear, el } from "../dom.js?v=202612311838";
import { CLASSES, act, btn, errText, modal, pick, plural, saved, toast } from "./ui.js?v=202612311838";

const START = "777777"; // what every new account starts with; it opens nothing until the student has chosen their own PIN
const row = (t, ...n) => el("div", { class: "field-row" }, el("span", {}, t), el("div", {}, ...n));
const pinBox = (pin) => el("div", { class: "pinbox", "aria-label": `PIN ${pin.split("").join(" ")}` }, pin);
const problem = () => el("p", { class: "error", role: "alert" });

/** 1, 2, 3, 7 becomes "1 to 3, 7". */
export function ranges(list) {
  const out = [];
  for (const n of [...list].sort((a, b) => a - b)) { const r = out.at(-1); if (r && r[1] === n - 1) r[1] = n; else out.push([n, n]); }
  return out.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a} to ${b}`)).join(", ");
}

/** What a new student needs to know, shown after making accounts. */
export function startNote(title, text) {
  modal(title, el("div", { class: "stack" }, el("p", {}, text), el("p", {}, "Starting PIN:"), pinBox(START), el("p", { class: "notice" }, "The first time a student signs in with it, they have to make their own PIN, and that's the one they use from then on. Do the first sign-in together in class: until a student has made their own PIN, anyone who types their ID and the starting PIN can claim the account.")));
}

/** Makes every account for a class at once. */
export async function addClass(done) {
  let rows; try { rows = await call("teacher", { action: "list_students" }); } catch (e) { if (e.code !== "signed_out") toast(errText(e), true); return; }
  const used = new Set(rows.map((s) => s.number)), next = Math.min(120, Math.max(0, ...rows.filter((s) => !s.is_test).map((s) => s.number)) + 1);
  const box = (label, value) => el("input", { class: "text tight", type: "text", inputmode: "numeric", maxlength: "3", value, "aria-label": label, oninput: () => plan() });
  const cls = pick("Class", CLASSES.map((c) => [c, c]), saved.class_code || "7A", () => plan()), many = box("Number of students", ""), first = box("First ID", String(next));
  const say = el("div", { role: "status" }), err = problem(), make = btn("Create accounts", create);
  const read = (i) => (/^\d{1,3}$/.test(i.value.trim()) ? Number(i.value) : 0);
  function plan() {
    const n = read(many), a = read(first), z = a + n - 1; err.textContent = ""; clear(say); make.disabled = true; make.textContent = "Create accounts";
    if (!n || !a) { say.append(el("p", { class: "muted" }, n ? "Type the first ID, from 1 to 120." : "Type how many students are in the class.")); return null; }
    if (z > 120) { say.append(el("p", { class: "error" }, `IDs only go up to 120, and this would need ID ${z}.`)); return null; }
    const ids = Array.from({ length: n }, (_, i) => a + i), free = ids.filter((x) => !used.has(x)), taken = ids.filter((x) => used.has(x));
    if (!free.length) { say.append(el("p", { class: "error" }, "All of those IDs are already in use.")); return null; }
    say.append(el("p", {}, el("strong", {}, `${plural(free.length, "new account")} in ${cls.value}: `), `ID ${ranges(free)}.`));
    if (taken.length) say.append(el("p", { class: "notice" }, `Already in use, and left as ${taken.length === 1 ? "it is" : "they are"}: ID ${ranges(taken)}. To reuse a test account's ID, delete that test account first.`));
    make.disabled = false; make.textContent = `Create ${plural(free.length, "account")}`; return { class_code: cls.value, first: a, count: n };
  }
  async function create() {
    const p = plan(); if (!p) return; make.disabled = true;
    try { const r = await call("teacher", { action: "create_class", ...p }); m.close(); startNote(`${p.class_code} is ready`, `${plural(r.created.length, "account")} made: ID ${ranges(r.created)}.${r.skipped.length ? ` Already in use and not changed: ID ${ranges(r.skipped)}.` : ""}`); done?.(); } catch (e) { make.disabled = false; err.textContent = errText(e); }
  }
  const m = modal("Add a class", el("div", {}, row("Class", cls), row("Students", many, el("p", { class: "small muted" }, "How many accounts to make.")), row("First ID", first, el("p", { class: "small muted" }, "The rest follow in order. Each ID is used once across all classes.")), say, err), [make]);
  plan(); many.focus();
}

/** Adds one student, waiting on the starting PIN like everyone else. */
export function addStudent(done) {
  const num = el("input", { class: "text", type: "text", inputmode: "numeric", placeholder: "1 to 120", "aria-label": "Student ID" }), cls = pick("Class", CLASSES.map((c) => [c, c]), saved.class_code || "7A"), test = el("input", { type: "checkbox" }), err = problem();
  const m = modal("Add a student", el("div", {}, row("ID number", num), row("Class", cls), row("Test account", el("label", { class: "check" }, test, "For trying things out. Sees questions you haven't approved.")), err), [btn("Add student", async () => {
    err.textContent = ""; const n = Number(num.value); if (!/^\d+$/.test(num.value.trim()) || n < 1 || n > 120) { err.textContent = "Type an ID from 1 to 120."; num.focus(); return; }
    try { await call("teacher", { action: "create_student", number: n, class_code: cls.value, is_test: test.checked, starting: true }); m.close(); startNote("New student", `Student ID ${n} is in ${cls.value}.`); done?.(); } catch (e) { err.textContent = errText(e); }
  })]);
}

/** Shows the PIN, with the reset one click away. */
export async function showPin(s, done) {
  const r = await act({ action: "show_pin", student_id: s.id }); if (!r) return;
  const m = modal(`PIN for student ${s.number}`, el("div", { class: "stack" }, r.pin ? pinBox(r.pin) : null, el("p", { class: "notice" }, r.waiting ? "This is the starting PIN. The student hasn't made their own yet: they'll be asked to when they sign in." : r.pin ? "The student made this PIN. Check that nobody else can see your screen." : "This PIN was made before PINs could be shown. It appears here after the student's next sign-in, or you can reset it.")), [btn("Reset this PIN", () => { m.close(); resetPin(s, done); })]);
}

/** Two ways to reset: the student types a new PIN here and now, or they go back to the starting PIN. */
function resetPin(s, done) {
  const field = (label) => el("input", { class: "text pin", type: "password", inputmode: "numeric", autocomplete: "new-password", maxlength: "6", "aria-label": label }), one = field("New PIN"), two = field("New PIN again"), err = problem();
  const save = async (body, say) => { err.textContent = ""; try { await call("teacher", { action: "set_pin", student_id: s.id, ...body }); m.close(); toast(say); done?.(); } catch (e) { err.textContent = errText(e); } };
  const mine = btn("Save this PIN", () => {
    const p = one.value.trim(); if (!/^\d{6}$/.test(p)) { err.textContent = "The PIN needs 6 digits."; one.focus(); return; }
    if (p !== two.value.trim()) { err.textContent = "Those two PINs don't match. Type them again."; two.value = ""; two.focus(); return; }
    save({ pin: p }, `Student ${s.number} has a new PIN. It works right away.`);
  });
  for (const i of [one, two]) i.addEventListener("keydown", (e) => { if (e.key === "Enter") mine.click(); });
  const m = modal(`Reset the PIN for student ${s.number}`, el("div", {}, el("p", {}, "The old PIN stops working and the student is signed out everywhere. Their progress is kept."),
    row("Student is here", el("div", { class: "stack" }, el("p", { class: "small muted" }, "Let the student type a new 6-digit PIN on this computer."), el("label", { class: "field" }, "New PIN", one), el("label", { class: "field" }, "Same PIN again", two), err, mine)),
    row("Or start over", el("p", { class: "small muted" }, `Back to ${START}. They make a new PIN the next time they sign in.`), btn(`Reset to ${START}`, () => save({}, `Student ${s.number} is back on the starting PIN.`), "ghost"))));
}
