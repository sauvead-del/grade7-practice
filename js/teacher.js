// Teacher site: sign in, first-time setup, and the hub (menu on the left, one page at a time on the right).
// Each page lives in js/teacher/. The address after # says which page is open, so Back and reload work.
import { call, currentSession, passwordSignIn, setSignedOutHandler, signOut } from "./api.js?v=202612311213";
import { clear, el } from "./dom.js?v=202612311213";
import { errText } from "./teacher/ui.js?v=202612311213";
import { hideHint } from "./teacher/charts.js?v=202612311213";
import { viewOverview } from "./teacher/overview.js?v=202612311213";
import { viewStudent } from "./teacher/student.js?v=202612311213";
import { viewEntry, viewStudents } from "./teacher/students.js?v=202612311213";
import { viewHomework } from "./teacher/homework.js?v=202612311213";
import { viewFeedback } from "./teacher/feedback.js?v=202612311213";
import { viewReview } from "./teacher/review.js?v=202612311213";
import { viewSettings } from "./teacher/settings.js?v=202612311213";

const app = document.getElementById("app");
const topbar = document.getElementById("topbar");

setSignedOutHandler((why) => showSignIn(why === "idle" ? "You were signed out after 15 minutes without activity." : "Please sign in again."));

// Dark mode: follows the computer's setting until the teacher picks one; the choice is remembered on this device.
const THEME = "g7.teacher.theme", darkOS = matchMedia("(prefers-color-scheme: dark)");
const themeNow = () => { let t = null; try { t = localStorage.getItem(THEME); } catch { /* storage blocked */ } return t === "dark" || t === "light" ? t : darkOS.matches ? "dark" : "light"; };
function applyTheme() { const t = themeNow(); document.documentElement.dataset.theme = t; const b = document.querySelector(".theme-btn"); if (b) b.textContent = t === "dark" ? "Light mode" : "Dark mode"; }
darkOS.addEventListener("change", applyTheme);


function setTop(signedIn) {
  document.body.classList.toggle("hub", signedIn); document.querySelectorAll(".modal-back").forEach((m) => m.remove()); hideHint();
  clear(topbar); topbar.hidden = signedIn; if (signedIn) return;
  topbar.append(el("div", { class: "brand" }, el("span", { class: "dot", "aria-hidden": "true" }), "Practice for teachers"), el("div", { class: "spacer" }), themeButton());
  applyTheme();
}
const themeButton = () => el("button", { class: "btn ghost small theme-btn", type: "button", onclick: () => { try { localStorage.setItem(THEME, themeNow() === "dark" ? "light" : "dark"); } catch { /* storage blocked */ } applyTheme(); } });

// ------------------------------------------------------------------ sign in and setup

function showSignIn(note) {
  setTop(false);
  const email = el("input", { class: "text", type: "email", id: "te", autocomplete: "username" });
  const pw = el("input", { class: "text", type: "password", id: "tp", autocomplete: "current-password" });
  const err = el("p", { class: "error", role: "alert" });
  const form = el("form", { class: "card stack", style: "max-width:440px;margin:30px auto" },
    el("h1", {}, "Teacher sign in"), note ? el("p", { class: "notice" }, note) : null,
    el("div", {}, el("label", { class: "field", for: "te" }, "Email"), email),
    el("div", {}, el("label", { class: "field", for: "tp" }, "Password"), pw),
    err, el("button", { class: "btn", type: "submit" }, "Sign in"),
    el("p", { class: "small muted" }, "First time here? ", el("a", { href: "#", onclick: (e) => { e.preventDefault(); showSetup(); } }, "Set up your teacher account"), "."),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    try {
      await passwordSignIn(email.value.trim(), pw.value);
      await call("teacher", { action: "whoami" });
      showMain();
    } catch (e2) { err.textContent = errText(e2); if (e2.code === "not_teacher") await signOut(); }
  });
  clear(app).append(form); email.focus();
}

function showSetup() {
  setTop(false);
  const email = el("input", { class: "text", type: "email", id: "se", autocomplete: "username" });
  const code = el("input", { class: "text", type: "text", id: "sc", autocomplete: "off", spellcheck: "false" });
  const pw = el("input", { class: "text", type: "password", id: "sp", autocomplete: "new-password", minlength: "10" });
  const pw2 = el("input", { class: "text", type: "password", id: "sp2", autocomplete: "new-password" });
  const err = el("p", { class: "error", role: "alert" });
  const form = el("form", { class: "card stack", style: "max-width:480px;margin:30px auto" },
    el("h1", {}, "Set up your teacher account"),
    el("p", { class: "small muted" }, "Use your own email address and the teacher code you were given. You choose your own password; nobody else sees it."),
    el("div", {}, el("label", { class: "field", for: "se" }, "Email"), email),
    el("div", {}, el("label", { class: "field", for: "sc" }, "Teacher code"), code),
    el("div", {}, el("label", { class: "field", for: "sp" }, "New password (at least 10 characters)"), pw),
    el("div", {}, el("label", { class: "field", for: "sp2" }, "Type the password again"), pw2),
    err, el("button", { class: "btn", type: "submit" }, "Create my account"),
    el("p", { class: "small" }, el("a", { href: "#", onclick: (e) => { e.preventDefault(); showSignIn(); } }, "Back to sign in")),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    if (pw.value.length < 10) { err.textContent = "Use at least 10 characters."; return; }
    if (pw.value !== pw2.value) { err.textContent = "The two passwords don't match."; return; }
    try {
      await call("auth", { action: "teacher_setup", email: email.value.trim(), password: pw.value, code: code.value.trim() }, { auth: false });
      showSignIn("Your account is ready. Sign in with your email and new password.");
    } catch (e2) { err.textContent = errText(e2); }
  });
  clear(app).append(form); email.focus();
}

// ------------------------------------------------------------------ the hub

const PAGES = { overview: ["Overview", viewOverview], students: ["Students", viewStudents], entry: ["Entry check", viewEntry], homework: ["Homework", viewHomework], feedback: ["Feedback", viewFeedback], review: ["Question review", viewReview], settings: ["Settings", viewSettings] };
let main = null, passing = null;

const badge = (n) => { const b = document.querySelector(".nav-count"); if (b) { b.textContent = n > 99 ? "99+" : String(n); b.hidden = !n; b.setAttribute("aria-label", `${n} new`); } };
const countNotes = () => { if (document.body.classList.contains("hub") && !document.hidden) call("teacher", { action: "feedback_count" }).then((r) => badge(r.fresh)).catch(() => {}); };
setInterval(countNotes, 180_000);

/** Opens a page. arg: a student's id, or something to start with (such as who to assign homework to). */
function go(page, arg) {
  const hash = `#${page}${typeof arg === "string" ? `/${arg}` : ""}`; passing = typeof arg === "object" ? arg : null;
  if (location.hash === hash) open(); else location.hash = hash;
}
addEventListener("hashchange", () => { if (document.body.classList.contains("hub")) open(); });

function open() {
  const [page, id] = location.hash.slice(1).split("/"), arg = passing; passing = null; hideHint(); document.querySelectorAll(".modal-back").forEach((m) => m.remove());
  const key = page === "student" && id ? "student" : PAGES[page] ? page : "overview";
  document.querySelectorAll(".side a").forEach((a) => (a.hash === `#${key === "student" ? "students" : key}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  const root = el("div", { class: "page" }); clear(main).append(root); scrollTo(0, 0); document.title = `${key === "student" ? "Student" : PAGES[key][0]}: Practice for teachers`;
  if (key === "student") viewStudent(root, go, id); else PAGES[key][1](root, go, arg || undefined, badge);
}

function showMain() {
  setTop(true); main = el("div", { class: "main", id: "main", tabindex: "-1" });
  clear(app).append(el("nav", { class: "side", "aria-label": "Teacher pages" }, el("div", { class: "side-brand" }, "Study Hub", el("small", {}, "for teachers")), ...Object.entries(PAGES).map(([k, [name]]) => el("a", { href: `#${k}` }, name, k === "feedback" ? el("span", { class: "nav-count", hidden: true }) : null)),
    el("div", { class: "side-foot" }, themeButton(), el("button", { class: "btn ghost small", type: "button", onclick: async () => { await signOut(); showSignIn("You are signed out."); } }, "Log out"))), main);
  applyTheme(); countNotes(); open();
}

// ------------------------------------------------------------------ start

if (currentSession()?.role === "teacher") showMain(); else showSignIn();
