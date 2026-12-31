// Homework from the teacher: so many minutes of practice by a date. Shown on every world's home and "me" page.
import { el } from "./dom.js?v=202612311213";

const day = (iso) => {
  const d = new Date(iso), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : days > 1 && days < 7 ? d.toLocaleDateString("en-CA", { weekday: "long" }) : d.toLocaleDateString("en-CA", { month: "long", day: "numeric" });
};
const what = (h) => `${h.minutes} minutes of ${h.skill_title ? `“${h.skill_title}”` : h.subject || "practice"}`;
const left = (h) => (h.done ? "Done. Nice work!" : h.fraction === 0 ? "Not started yet." : `About ${h.minutes_left} ${h.minutes_left === 1 ? "minute" : "minutes"} to go.`);
const bar = (h) => el("div", { class: "hw-bar", "aria-hidden": "true" }, el("i", { style: `width:${Math.round(h.fraction * 100)}%` }));
const opts = (h) => (h.skill_id ? { mode: "skill", skill_id: h.skill_id } : h.subject ? { mode: "keep", subject: h.subject } : { mode: "keep" });

export const homeworkWaiting = (d) => (d.homework || []).filter((h) => !h.done);

/** The note on a world's home page: the homework due first, with a button that starts it. */
export function homeworkNote(app, btn, cls) {
  const [h, ...more] = homeworkWaiting(app.data);
  if (!h) return null;
  return el("aside", { class: `${cls} hw-note` }, el("strong", {}, "Homework"),
    el("p", {}, `${what(h)}, ${h.over ? "was due" : "by"} ${day(h.due_at)}. ${left(h)}`), h.note ? el("p", { class: "hw-say" }, h.note) : null, bar(h),
    btn(h.fraction ? "Keep going" : "Start", () => app.go("practice", { opts: opts(h), meta: {} }), "small"),
    more.length ? el("p", { class: "hw-more" }, more.length === 1 ? `Next: ${what(more[0])}, by ${day(more[0].due_at)}.` : `And ${more.length} more after this.`) : null);
}
