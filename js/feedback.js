// The Feedback button: a student can tell the teacher about a glitch, a confusing question or an idea, and attach the
// question and a picture. The picture is drawn from this page only (never the rest of the screen), so nothing else
// that is open on the computer can end up in it, and the student sees and trims it before anything is sent.
import { call } from "./api.js?v=202612311213";
import { announce, clear, el } from "./dom.js?v=202612311213";

const MOST = 175_000; // characters; the server takes up to 180,000
const KINDS = [["glitch", "Something broke"], ["question", "A question seems wrong"], ["idea", "I have an idea"]];
const SCREENS = { home: "home", explore: "choosing a skill", practice: "a question", "placement-run": "the entry check", placement: "the entry check", "battle-menu": "battles", "battle-lobby": "battles", battle: "a battle", goal: "class goal", me: "my page", story: "the story", shop: "the shop", worlds: "choosing a world" };

let app = null, tab = null, box = null, wasReplied = new Set();

/** Puts the button on the page, and shows a teacher's reply once. */
export function feedbackButton(theApp) {
  app = theApp; if (tab) return refresh();
  tab = el("button", { class: "fb-tab", type: "button", onclick: () => open() }, "Feedback"); document.body.append(tab);
  setInterval(refresh, 1000); refresh();
}
export function feedbackLeave() { box?.close(); tab?.remove(); tab = null; }
const fresh = () => (app.data?.notes?.sent || []).filter((n) => n.fresh);
function refresh() {
  if (!tab) return; const n = app.data?.notes, on = !!n && (n.on || fresh().length > 0) && !app.playing;
  tab.hidden = !on; const news = fresh().length > 0; tab.classList.toggle("news", news); const t = news ? "Your teacher replied" : "Feedback"; if (tab.textContent !== t) tab.textContent = t;
}
/** Called when a student arrives home after signing in. */
export function showReplies() { if (fresh().some((n) => !wasReplied.has(n.id)) && !box) open(); }

function open() {
  if (box) return;
  const news = fresh(); news.forEach((n) => wasReplied.add(n.id));
  box = el("dialog", { class: "fb-box", "aria-label": "Feedback" });
  box.addEventListener("close", () => { box.remove(); box = null; refresh(); });
  for (const ev of ["keydown", "pointerdown"]) box.addEventListener(ev, (e) => e.stopPropagation()); // typing here never reaches the page behind
  document.body.append(box); news.length ? replies(news) : form(); box.showModal();
}
const head = (t) => el("header", { class: "fb-head" }, el("h2", {}, t), el("button", { class: "fb-x", type: "button", "aria-label": "Close", onclick: () => box.close() }, "×"));

function replies(news) {
  clear(box).append(head("Your teacher replied"), ...news.map((n) => el("div", { class: "fb-reply" }, el("p", { class: "fb-mine" }, `You wrote: ${n.note}`), el("p", {}, n.reply))),
    el("div", { class: "fb-row" }, el("button", { class: "fb-go", type: "button", onclick: () => box.close() }, "Got it"), app.data.notes.on ? el("button", { class: "fb-plain", type: "button", onclick: () => form() }, "Send another note") : null));
  app.data.notes.sent.forEach((n) => (n.fresh = false));
  call("practice", { action: "notes_seen" }).catch(() => {});
}

function form() {
  const q = app.question, here = q?.panel?.isConnected; let kind = here ? "question" : "glitch", shot = null, crop = null;
  const kinds = el("div", { class: "fb-kinds", role: "radiogroup", "aria-label": "What is it about?" }, ...KINDS.map(([k, t]) => el("label", {}, el("input", { type: "radio", name: "fb-kind", value: k, checked: k === kind, onchange: () => { kind = k; if (q) attach.querySelector("input").checked = k !== "idea" && (here || k === "question"); } }), el("span", {}, t))));
  const note = el("textarea", { id: "fb-note", rows: "4", maxlength: "500", placeholder: "What happened, or what would make this better?" });
  const attach = q ? el("label", { class: "fb-check" }, el("input", { type: "checkbox", checked: here }), el("span", {}, here ? "Send this question with my note" : "Send the last question I did with my note", el("small", {}, q.title))) : null;
  const pic = el("div", { class: "fb-pic" }), err = el("p", { class: "fb-err", role: "alert" }), send = el("button", { class: "fb-go", type: "submit" }, "Send to my teacher");
  const offer = () => clear(pic).append(el("button", { class: "fb-plain", type: "button", onclick: snap }, "Add a picture of this page"));
  async function snap(e) {
    const b = e.currentTarget; b.disabled = true; b.textContent = "Taking the picture…"; err.textContent = "";
    try { shot = await picturePage(); crop = null; show(); } catch (x) { console.warn("No picture:", x); shot = null; offer(); err.textContent = "The picture didn't work this time. You can still send your note."; }
  }
  function show() {
    const frame = el("div", { class: "fb-frame" }, shot), sel = el("div", { class: "fb-sel", hidden: true }); frame.append(sel); let from = null;
    const at = (e) => { const r = shot.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
    frame.addEventListener("pointerdown", (e) => { from = at(e); crop = null; sel.hidden = true; try { frame.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ } e.preventDefault(); });
    frame.addEventListener("pointermove", (e) => { if (!from) return; const p = at(e), x = Math.min(from[0], p[0]), y = Math.min(from[1], p[1]), w = Math.abs(p[0] - from[0]), h = Math.abs(p[1] - from[1]); crop = w > 0.03 && h > 0.03 ? { x, y, w, h } : null; sel.hidden = !crop; if (crop) sel.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%`; });
    for (const ev of ["pointerup", "pointercancel"]) frame.addEventListener(ev, () => (from = null));
    clear(pic).append(el("p", { class: "fb-tip" }, "Drag a box around the part you mean, or send all of it."), frame, el("button", { class: "fb-plain", type: "button", onclick: () => { shot = crop = null; offer(); } }, "Take the picture off"));
  }
  const f = el("form", { class: "fb-form" }, kinds, el("label", { class: "fb-label", for: "fb-note" }, "Your note"), note, el("p", { class: "fb-tip" }, "Please don't write anyone's name."), attach, app.data.notes.pictures ? pic : null, err, el("div", { class: "fb-row" }, send));
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = ""; if (!note.value.trim()) { err.textContent = "Write a few words first."; note.focus(); return; }
    send.disabled = true; send.textContent = "Sending…";
    try {
      app.data.notes = await call("practice", { action: "note_send", kind, note: note.value.trim(), place: where(), ...(attach?.querySelector("input").checked ? { instance_id: q.id } : {}), ...(shot ? { picture: shrink(shot, crop) } : {}) });
      clear(box).append(head("Sent. Thank you!"), el("p", {}, "Your teacher will read it. If they write back, you'll see it here."), el("div", { class: "fb-row" }, el("button", { class: "fb-go", type: "button", onclick: () => box.close() }, "Done"))); announce("Your note was sent.");
    } catch (x) { if (x.code === "signed_out") return box?.close(); send.disabled = false; send.textContent = "Send to my teacher"; err.textContent = x.status && x.status < 500 && x.message !== x.code ? x.message : x.code === "offline" ? x.message : "That didn't send. Please try again."; }
  });
  const past = app.data.notes.sent.filter((n) => n.reply);
  offer(); clear(box).append(head("Tell your teacher"), f, past.length ? el("details", { class: "fb-past" }, el("summary", {}, "Earlier replies"), ...past.map((n) => el("div", { class: "fb-reply" }, el("p", { class: "fb-mine" }, `You wrote: ${n.note}`), el("p", {}, n.reply)))) : ""); if (box.open) note.focus();
}
function where() {
  const u = navigator.userAgent, b = /Edg\//.test(u) ? "Edge" : /Firefox\//.test(u) ? "Firefox" : /Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "another browser";
  return `${app.WORLDS[app.world]?.name || "No world yet"}, ${SCREENS[app.screen] || app.screen || "home"}, ${b}, window ${innerWidth}×${innerHeight}`.slice(0, 160);
}

/** The chosen part as a small JPEG, made smaller until it fits. */
export function shrink(c, crop) {
  const r = crop || { x: 0, y: 0, w: 1, h: 1 }, sw = r.w * c.width, sh = r.h * c.height, out = document.createElement("canvas");
  for (let wide = Math.min(1200, sw), q = 0.8; ; q > 0.5 ? (q -= 0.12) : (wide *= 0.8)) {
    out.width = Math.max(1, Math.round(wide)); out.height = Math.max(1, Math.round((wide * sh) / sw)); out.getContext("2d").drawImage(c, r.x * c.width, r.y * c.height, sw, sh, 0, 0, out.width, out.height);
    const u = out.toDataURL("image/jpeg", q); if (u.length <= MOST || wide < 60) return u;
  }
}

// ------------------------------------------------------------------ drawing the page
const asData = async (url) => { const b = await (await fetch(url)).blob(); return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }); };

/** Draws what this page shows onto a canvas: a copy of the page with its own styles and pictures packed inside one image. */
export async function picturePage() {
  const W = innerWidth, H = innerHeight, kept = new Map(), pack = (u) => { if (!kept.has(u)) kept.set(u, asData(u).catch(() => "")); return kept.get(u); };
  const copy = document.body.cloneNode(true), live = [document.body, ...document.body.querySelectorAll("*")], twin = [copy, ...copy.querySelectorAll("*")], jobs = [];
  live.forEach((a, i) => {
    const b = twin[i];
    if (a.tagName === "CANVAS") {
      const im = document.createElement("img"), s = getComputedStyle(a); im.className = a.className; let u = "";
      try { u = a.snap ? a.snap() : a.toDataURL(); } catch { /* leave it blank */ }
      im.setAttribute("src", u); im.setAttribute("style", `${a.getAttribute("style") || ""};width:${s.width};height:${s.height}`); b.replaceWith(im);
    } else if (a.tagName === "IMG") jobs.push(pack(a.currentSrc || a.src).then((u) => { b.removeAttribute("srcset"); b.removeAttribute("loading"); b.setAttribute("src", u); }));
    else if (a.tagName === "INPUT") { a.type === "password" ? b.removeAttribute("value") : b.setAttribute("value", a.value); a.checked ? b.setAttribute("checked", "") : b.removeAttribute("checked"); }
    else if (a.tagName === "TEXTAREA") b.textContent = a.value;
    else if (a.tagName === "SELECT") [...b.options].forEach((o, k) => o.toggleAttribute("selected", k === a.selectedIndex));
    if (a.scrollTop && a !== document.body) for (const k of b.children) k.style.translate = `0 ${-a.scrollTop}px`;
  });
  copy.querySelectorAll(".fb-tab, .fb-box, script, noscript, video, audio, iframe").forEach((n) => n.remove());
  let css = ""; for (const sheet of document.styleSheets) { try { css += await rules(sheet.cssRules, sheet.href || location.href, pack); } catch { /* not ours to read */ } }
  await Promise.all(jobs);
  css += "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";
  const shell = document.createElement("div"); shell.setAttribute("style", `position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${getComputedStyle(document.documentElement).backgroundColor}`);
  copy.style.margin = getComputedStyle(document.body).margin; copy.style.minHeight = `${H}px`; if (scrollY) copy.style.translate = `0 ${-scrollY}px`;
  const st = document.createElement("style"); st.textContent = css; shell.append(st, copy);
  const xml = new XMLSerializer().serializeToString(shell).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xml}</foreignObject></svg>`, im = new Image();
  im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await im.decode(); await new Promise((r) => setTimeout(r, 120)); // packed fonts need a moment
  const c = document.createElement("canvas"), k = Math.min(1.5, 1600 / W); c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); c.toDataURL("image/jpeg", 0.1); return c;
}
/** The style rules this page is really using, with their fonts and pictures packed in. */
async function rules(list, base, pack) {
  let out = "";
  for (const r of list) {
    if (r instanceof CSSStyleRule) { let used = true; try { used = !!document.querySelector(r.selectorText.replace(/::?(before|after|placeholder|marker|selection|hover|focus-visible|focus-within|focus|active|-[\w-]+)(\([^)]*\))?/g, "") || "*"); } catch { /* keep it */ } if (used) out += await urls(r.cssText, base, pack); }
    else if (r instanceof CSSFontFaceRule) { const fam = r.style.getPropertyValue("font-family").replace(/["']/g, ""); if ([...document.fonts].some((f) => f.status === "loaded" && f.family.replace(/["']/g, "") === fam)) out += await urls(r.cssText, base, pack); }
    else if (r instanceof CSSMediaRule) { if (matchMedia(r.conditionText).matches) out += await rules(r.cssRules, base, pack); }
    else if (r instanceof CSSKeyframesRule) continue;
    else if (r.cssRules) out += `${r.cssText.slice(0, r.cssText.indexOf("{"))}{${await rules(r.cssRules, base, pack)}}`;
  }
  return out;
}
async function urls(text, base, pack) {
  const hit = [...text.matchAll(/url\((["']?)(.*?)\1\)/g)].filter((m) => m[2] && !/^(data:|#)/.test(m[2])); for (const m of hit) text = text.replaceAll(m[0], `url("${await pack(new URL(m[2], base).href)}")`); return text;
}
