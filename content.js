const INBOX_NAMES = /^(inbox|skrzynka odbiorcza|odebrane|posteingang|boîte de réception|bandeja de entrada|posta in arrivo|caixa de entrada|postvak in|inkorgen|doručená pošta|входящие)\b/i;

function inboxUnread() {
  const items = document.querySelectorAll('[role="treeitem"]');
  for (const el of items) {
    const label = (el.getAttribute("title") || el.getAttribute("aria-label") || el.innerText || "").trim();
    if (!INBOX_NAMES.test(label)) continue;
    // title like "Inbox - 52 items (3 unread)"; text like "Inbox\n3\nunread"
    const m = label.match(/\((\d+)\s+[^)\d]+\)\s*$/) || (el.innerText || "").match(/(?:^|\n)\s*(\d+)\s*(?:\n|$)/);
    return m ? parseInt(m[1], 10) : 0;
  }
  return null; // folder pane not rendered (yet)
}

// folders that are not "new mail"; editable in options
const DEFAULT_EXCLUDED = [
  "Deleted Items", "Junk Email", "Drafts", "Sent Items",
  "Elementy usunięte", "Wiadomości-śmieci", "Wersje robocze", "Elementy wysłane",
  "Gelöschte Elemente", "Junk-E-Mail", "Entwürfe", "Gesendete Elemente",
  "Éléments supprimés", "Courrier indésirable", "Brouillons", "Éléments envoyés",
  "Elementos eliminados", "Correo no deseado", "Borradores", "Elementos enviados",
];
let excluded = new Set(DEFAULT_EXCLUDED.map((n) => n.toLowerCase()));

function allUnread() {
  const seen = new Map(); // name -> unread; dedupes Favourites vs. the folder tree
  let inboxFound = false;
  for (const el of document.querySelectorAll('[role="treeitem"]')) {
    const t = (el.getAttribute("title") || "").trim();
    const cut = t.lastIndexOf(" - ");
    if (cut < 0) continue;
    const name = t.slice(0, cut);
    if (INBOX_NAMES.test(name)) inboxFound = true;
    if (excluded.has(name.toLowerCase())) continue;
    const m = t.match(/\(([\d.,\s\u00a0]+)\s+[^)\d]+\)\s*$/);
    seen.set(name, m ? parseInt(m[1].replace(/\D/g, ""), 10) : 0);
  }
  if (!inboxFound) return null;
  return [...seen.values()].reduce((a, b) => a + b, 0);
}

let scope = "all";
const applyExcluded = (list) => (excluded = new Set((list ?? DEFAULT_EXCLUDED).map((n) => n.trim().toLowerCase()).filter(Boolean)));
chrome.storage.local.get(["scope", "excluded"]).then((r) => {
  scope = r.scope ?? "all";
  applyExcluded(r.excluded);
  report();
});
chrome.storage.onChanged.addListener((ch) => {
  if (!ch.scope && !ch.excluded) return;
  if (ch.scope) scope = ch.scope.newValue ?? "all";
  if (ch.excluded) applyExcluded(ch.excluded.newValue);
  last = undefined;
  report();
});

function titleUnread() {
  const m = document.title.match(/^\((\d+)\)/);
  return m ? parseInt(m[1], 10) : null;
}

let last;
function report(heartbeat = false) {
  const count = (scope === "all" ? allUnread() : inboxUnread()) ?? titleUnread();
  if (count === null || (count === last && !heartbeat)) return;
  last = count;
  try {
    chrome.runtime.sendMessage({ type: "unread", count }).catch(() => {});
  } catch {} // extension reloaded: this content script is orphaned
}

let timer;
new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(() => report(), 500);
}).observe(document.body, { childList: true, subtree: true, characterData: true });

setInterval(() => report(true), 30000);
report();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MARK_ALL = /mark all as read|oznacz wszystk\w* jako przeczytane/i;
const OK_LABEL = /^(ok|yes|tak)$/i;

async function markAllRead() {
  const folders = [...document.querySelectorAll('[role="treeitem"]')].filter((el) => {
    const t = el.getAttribute("title") || "";
    return t.includes(" - ") && /\(\s*[1-9][\d.,\s ]*\s+[^)\d]+\)\s*$/.test(t);
  });
  const done = new Set();
  for (const el of folders) {
    const name = el.getAttribute("title").slice(0, el.getAttribute("title").lastIndexOf(" - "));
    if (done.has(name)) continue;
    done.add(name);
    el.click();
    await sleep(1500);
    const btn = [...document.querySelectorAll("button")].find((b) => MARK_ALL.test(`${b.getAttribute("aria-label") || ""} ${b.textContent}`));
    if (!btn) continue;
    btn.click();
    await sleep(800);
    const dlg = document.querySelector('[role="dialog"],[role="alertdialog"]');
    const ok = dlg && [...dlg.querySelectorAll("button")].find((b) => OK_LABEL.test(b.textContent.trim()));
    if (ok) {
      ok.click();
      await sleep(3000);
    }
  }
  last = undefined;
  report();
}

try {
  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg?.type !== "markAllRead") return;
    markAllRead().then(() => reply({ ok: true }), (e) => reply({ ok: false, error: String(e) }));
    return true;
  });
} catch {}
