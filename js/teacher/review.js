// Question review: look at samples of every step, approve them, or turn them off.
import { call } from "../api.js?v=202612311213";
import { clear, el } from "../dom.js?v=202612311213";
import { mountWidget } from "../widgets/index.js?v=202612311213";
import { confirmBox, empty, errText, modal, pick, segs } from "./ui.js?v=202612311213";

export async function viewReview(root, go, start = {}) {
  root.append(el("p", { class: "muted" }, "Loading…"));
  let list;
  try { list = await call("teacher", { action: "review_list" }); } catch (e) { clear(root).append(el("p", { class: "error" }, errText(e))); return; }
  let subject = start.subject || "math", show = "all", first = start.skill;
  const tools = el("div", { class: "filters" }, segs("Subject", [["math", "Math"], ["language", "Language"]], subject, (v) => { subject = v; render(); }), pick("Show", [["all", "Every skill"], ["left", "Needs approval"], ["off", "Has steps turned off"]], show, (v) => { show = v; render(); }));
  const body = el("div"), all = el("div", { class: "card stack approve-all" });
  const drawAll = () => {
    const steps = list.flatMap((s) => s.grades.flatMap((g) => g.steps)), left = steps.filter((x) => !x.approved).length, msg = el("p", { class: "small", role: "status" });
    clear(all).append(el("p", {}, left ? `${left} of ${steps.length} steps still need approval. Students can't practise a step until it's approved.` : "Every question step is approved. Students can practise all of them, except any you've turned off."));
    if (left) all.append(el("div", { class: "row" }, el("button", { class: "btn green", type: "button", onclick: () => confirmBox("Approve every math and language question, in every grade and difficulty? Students can start using them right away. Steps you turned off stay off, and you can still turn any step off later.", "Approve all questions", async () => {
      msg.textContent = "Approving…";
      try { await call("teacher", { action: "review_approve_all", confirm: "ALL" }); list = await call("teacher", { action: "review_list" }); render(); } catch (e) { msg.textContent = errText(e); }
    }) }, "Approve all questions"), msg));
  };
  clear(root).append(el("div", { class: "page-head" }, el("h1", {}, "Question review"), tools),
    el("p", { class: "lead" }, "Preview samples for any step, then approve it or turn it off. Real students only get approved steps; test accounts get every step that is on. Grades shown as skipped have no matching expectation."), all, body);
  const opened = new Set();
  const render = () => {
    drawAll();
    clear(body);
    for (const s of list.filter((x) => x.subject === subject)) {
      const steps = s.grades.flatMap((g) => g.steps);
      const approved = steps.filter((x) => x.approved).length;
      if ((show === "left" && approved === steps.length) || (show === "off" && steps.every((x) => x.enabled))) continue;
      const card = el("details", { class: "panel fold", open: s.id === first || opened.has(s.id), ontoggle: (e) => (e.target.open ? opened.add(s.id) : opened.delete(s.id)) }, el("summary", { style: "cursor:pointer;font-weight:650" }, `${s.code} · ${s.title} `, el("span", { class: `pill ${approved === steps.length ? "ok" : approved ? "warn" : ""}` }, `${approved}/${steps.length} approved`)));
      card.append(el("p", { class: "small muted" }, `Students see: “${s.student_title}”.${s.skipped_grades.length ? ` Skipped grades (no matching expectation): ${s.skipped_grades.join(", ")}.` : ""}`),
        el("div", { class: "row" }, el("button", { class: "btn small green", type: "button", onclick: async () => { await call("teacher", { action: "review_set", skill_id: s.id, grade: "all", difficulty: "all", approved: true }); list = await call("teacher", { action: "review_list" }); render(); } }, "Approve every step of this skill")));
      const t = el("table", { class: "grid" }, el("tr", {}, ...["Grade", "Expectation", "Easy", "Medium", "Hard"].map((h) => el("th", {}, h))));
      for (const g of s.grades) {
        t.append(el("tr", {}, el("td", {}, String(g.grade)), el("td", { class: "small" }, `${g.expectation} · ${g.source}`),
          ...g.steps.map((st) => el("td", {}, el("div", { class: "row", style: "gap:4px" },
            el("button", { class: "btn small ghost", type: "button", onclick: () => preview(s, g.grade, st.difficulty) }, "Preview"),
            el("button", { class: `btn small ${st.approved ? "green" : "ghost"}`, type: "button", "aria-pressed": String(st.approved), onclick: async () => { await call("teacher", { action: "review_set", skill_id: s.id, grade: g.grade, difficulty: st.difficulty, approved: !st.approved }); st.approved = !st.approved; render(); } }, st.approved ? "Approved ✓" : "Approve"),
            el("button", { class: `btn small ${st.enabled ? "ghost" : "danger"}`, type: "button", onclick: async () => { await call("teacher", { action: "review_set", skill_id: s.id, grade: g.grade, difficulty: st.difficulty, enabled: !st.enabled }); st.enabled = !st.enabled; render(); } }, st.enabled ? "Turn off" : "Off: turn on"))))));
      }
      card.append(el("div", { class: "tbl-wrap" }, t));
      body.append(card); if (s.id === first) { first = null; requestAnimationFrame(() => card.scrollIntoView({ block: "center" })); }
    }
    if (!body.children.length) body.append(empty("No skills in this list."));
  };
  render();
}

async function preview(skill, grade, difficulty) {
  const body = el("div", {}, el("p", { class: "muted" }, "Loading…"));
  modal(`${skill.code}, Grade ${grade}, ${difficulty}`, body, [], { wide: true });
  let d;
  try { d = await call("teacher", { action: "review_preview", skill_id: skill.id, grade, difficulty, count: 3 }); } catch (e) { clear(body).append(el("p", { class: "error" }, errText(e))); return; }
  clear(body).append(el("p", { class: "small muted" }, `${d.expectation} · ${d.source}`));
  d.samples.forEach((s, i) => {
    const card = el("div", { class: "card stack sample", style: "margin-top:8px" }, el("div", { class: "small muted" }, `Sample ${i + 1} · ${s.template}`));
    const p = el("div", { class: "prompt" }); p.innerHTML = s.prompt; card.append(p);
    if (s.svg) { const sv = el("div", { class: "diagram" }); sv.innerHTML = s.svg; card.append(sv); }
    const area = el("div"); card.append(area);
    try { mountWidget(area, s.widget, { onEnter() {} }); } catch { area.textContent = "(answer area)"; }
    const help = el("details", {}, el("summary", {}, "Hint, explanation, answer and common mistakes"),
      el("p", {}, el("strong", {}, "Hint: "), s.hint),
      el("ol", { class: "steps" }, ...s.explain.map((x) => { const li = el("li"); li.innerHTML = x; return li; })),
      el("p", {}, el("strong", {}, "Answer: "), s.answer),
      s.mistakes.length ? el("ul", { class: "small" }, ...s.mistakes.map((x) => el("li", {}, el("strong", {}, x.code.replace(/_/g, " ") + ": "), x.nudge))) : null);
    card.append(help);
    body.append(card);
  });
}
