// Notes students send with the Feedback button: read, look at the question and picture, reply, mark done.
import { call } from "../api.js?v=202612311213";
import { clear, el } from "../dom.js?v=202612311213";
import { mountWidget } from "../widgets/index.js?v=202612311213";
import { act, btn, confirmBox, empty, failed, fmtDate, loading, modal, pick, segs, tag, testTag } from "./ui.js?v=202612311213";

const KIND = { glitch: "Something broke", question: "Question", idea: "Idea" }, STATUS = { new: ["new", "bad"], working: ["looking into it", "warn"], done: ["done", "ok"] };

export async function viewFeedback(root, go, _arg, badge) {
  let items = [], show = "open", kind = "", on = null; const list = el("div", { class: "inbox-list" }), side = el("div", { class: "inbox-side" });
  root.append(el("div", { class: "page-head" }, el("h1", {}, "Feedback"), el("div", { class: "filters" }, segs("Which", [["open", "To do"], ["done", "Done"], ["all", "All"]], show, (v) => { show = v; draw(); }), pick("Kind", [["", "Every kind"], ...Object.entries(KIND)], "", (v) => { kind = v; draw(); }))), el("div", { class: "inbox" }, list, side));
  async function load() { if (!items.length) clear(list).append(loading()); try { items = (await call("teacher", { action: "feedback_list" })).items; } catch (e) { clear(list).append(failed(e, load)); return; } badge(items.filter((i) => i.status === "new").length); draw(); }
  function draw() {
    const rows = items.filter((i) => (show === "all" || (show === "done") === (i.status === "done")) && (!kind || i.kind === kind));
    clear(list).append(...rows.map((i) => el("button", { type: "button", class: `note${i.status === "new" ? " new" : ""}`, "aria-pressed": String(on === i.id), onclick: () => open(i.id) }, el("span", { class: "note-top" }, el("b", {}, `Student ${i.number}`), el("span", {}, i.class_code), el("time", {}, fmtDate(i.created_at))), el("span", { class: "note-text" }, i.note), el("span", { class: "note-tags" }, tag(KIND[i.kind]), i.has_picture ? tag("with a picture") : null, i.has_question ? tag("with the question") : null, i.reply ? tag("replied", "ok") : null, i.status === "working" ? tag(...STATUS.working) : null))));
    if (!rows.length) list.append(empty(items.length ? "Nothing in this list." : "No notes yet. Students send them with the Feedback button at the edge of their screen."));
    if (!rows.some((i) => i.id === on)) { on = null; clear(side); if (rows.length) side.append(empty("Choose a note to read it.")); }
  }
  async function open(id) {
    on = id; draw(); clear(side).append(loading()); let n; try { n = await call("teacher", { action: "feedback_get", id }); } catch (e) { clear(side).append(failed(e, () => open(id))); return; } if (on !== id) return;
    const set = async (patch, say) => { if (await act({ action: "feedback_set", id, ...patch }, say)) { await load(); if (on === id) open(id); } };
    const reply = el("textarea", { class: "text", rows: "3", maxlength: "300", "aria-label": "Your reply", placeholder: "Thanks for telling me!" });
    clear(side).append(el("article", { class: "note-full" }, el("header", {}, el("h2", {}, el("a", { href: `#student/${n.student_id}` }, `Student ${n.number}`), " ", testTag(n)), el("p", {}, [`${n.class_code}, ${fmtDate(n.created_at)}`, el("br"), n.place])), el("blockquote", {}, n.note),
      n.picture ? picture(n.picture) : null, n.question ? question(n.question, go) : n.kind === "question" ? el("p", { class: "small muted" }, "No question was attached.") : null,
      n.reply ? el("div", { class: "replied" }, el("b", {}, "Your reply"), el("p", {}, n.reply), el("small", {}, n.reply_seen_at ? `Seen ${fmtDate(n.reply_seen_at)}` : "They'll see it when they next sign in.")) : null,
      el("div", { class: "stack" }, reply, el("p", { class: "small muted" }, "Keep it short, and leave names out."), el("div", { class: "row" }, btn(n.reply ? "Replace my reply" : "Send reply", () => { if (reply.value.trim()) set({ reply: reply.value }, "Reply sent."); else reply.focus(); }), n.status === "done" ? btn("Open it again", () => set({ status: "working" }), "ghost") : btn("Mark as done", () => set({ status: "done" }, "Marked as done."), "ghost"), n.status === "new" ? btn("Looking into it", () => set({ status: "working" }), "ghost") : null,
        btn("Delete", () => confirmBox("Delete this note, its picture and your reply? This can't be undone.", "Delete note", async () => { if (await act({ action: "feedback_delete", id }, "Note deleted.")) { on = null; load(); } }), "ghost")))));
  }
  await load();
}

function picture(src) {
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src)) return null; // the server checks this too
  return el("button", { class: "shot", type: "button", "aria-label": "Make the picture bigger", onclick: () => modal("Picture from the student", el("img", { src, alt: "The page as the student saw it", class: "shot-big" }), [], { wide: true }) }, el("img", { src, alt: "The page as the student saw it" }));
}

function question(q, go) {
  const p = el("div", { class: "prompt" }), area = el("div"), box = el("div", { class: "card stack sample" }, p); p.innerHTML = q.prompt; // question text is made only by our own code
  if (q.svg) { const s = el("div", { class: "diagram" }); s.innerHTML = q.svg; box.append(s); } box.append(area); try { mountWidget(area, q.widget, { onEnter() {} }).lock?.(); } catch { area.textContent = "(answer area)"; }
  const steps = el("ol", { class: "steps" }, ...q.explain.map((x) => { const li = el("li"); li.innerHTML = x; return li; }));
  box.append(el("details", {}, el("summary", {}, `Answer: ${q.answer}`), steps));
  return el("div", { class: "note-q" }, el("h3", {}, `${q.code} ${q.skill}`), el("p", { class: "small muted" }, `Grade ${q.grade}, ${q.difficulty}. ${q.tries} ${q.tries === 1 ? "try" : "tries"}, ${q.hints} ${q.hints === 1 ? "hint" : "hints"}${q.finished ? (q.first_correct ? ", right on the first try" : ", not right on the first try") : ", not finished"}. Question type ${q.template}.`), box,
    el("div", { class: "row" }, btn("Turn off this step", () => confirmBox(`Turn off ${q.skill}, Grade ${q.grade}, ${q.difficulty}? Students stop getting these questions until you turn them back on in Question review.`, "Turn off", () => act({ action: "review_set", skill_id: q.skill_id, grade: q.grade, difficulty: q.difficulty, enabled: false }, "Turned off. Students won't get these questions.")), "ghost"), btn("Open question review", () => go("review", { subject: q.skill_id.startsWith("M") ? "math" : "language", skill: q.skill_id }), "ghost")));
}
