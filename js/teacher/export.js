// Taking the numbers out: Google Sheets, CSV and a full backup.
import { call } from "../api.js?v=202612311838";
import { clear, el } from "../dom.js?v=202612311838";
import { errText, modal } from "./ui.js?v=202612311838";

/**
 * Google Sheets without linking a Google account to this site: the table is copied, and a blank sheet opens in the
 * teacher's own account to paste it into.
 */
export async function sheetBox(period, label) {
  const body = el("div", { class: "stack" }, el("p", { class: "muted" }, "Getting the table ready…")), box = modal("Open in Google Sheets", body); let r;
  try { r = await call("teacher", { action: "export_csv", period }); } catch (e) { clear(body).append(el("p", { class: "error" }, errText(e))); return; }
  if (!box.isConnected) return;
  // a cell that starts like a formula is kept as plain text, and a tab or new line can't break the columns
  const cell = (v) => { const t = String(v).replace(/[\t\r\n]+/g, " "); return /^[=+\-@]/.test(t) && !/^-?\d/.test(t) ? "'" + t : t; }, lines = [...r.table.map((x) => x.map(cell)), [], [cell(r.note)]];
  const table = document.createElement("table"); r.table.forEach((x, n) => { const tr = table.insertRow(); x.forEach((v) => { const c = n ? tr.insertCell() : tr.appendChild(document.createElement("th")); c.textContent = cell(v); }); }); table.insertRow(); table.insertRow().insertCell().textContent = cell(r.note);
  const text = lines.map((x) => x.join("\t")).join("\n"), keys = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ V" : "Ctrl + V", msg = el("p", { class: "small", role: "status" });
  const go = el("button", { class: "btn", type: "button", onclick: async () => {
    try {
      if (globalThis.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([table.outerHTML], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]); else await navigator.clipboard.writeText(text);
    } catch { msg.textContent = "This browser didn't allow copying. Close this and use Download CSV; in Google Sheets choose File, then Import."; return; }
    msg.textContent = `Copied. In the new sheet, press ${keys}.`; window.open("https://sheets.new", "_blank", "noopener");
  } }, "Copy and open a new sheet");
  clear(body).append(el("p", {}, `${label}: ${r.table.length - 1} ${r.table.length === 2 ? "student" : "students"}.`), el("ol", { class: "steps" }, el("li", {}, "Click the button. It copies the table and opens a blank Google Sheet."), el("li", {}, `Click the first cell (A1) and press ${keys}.`)), el("div", { class: "row" }, go), msg, el("p", { class: "small muted" }, "The sheet is made in whichever Google account you're signed in to. This site never connects to your account.")); go.focus();
}
