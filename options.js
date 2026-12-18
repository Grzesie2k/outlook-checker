const ORIGINS = [
  "https://outlook.cloud.microsoft",
  "https://outlook.office.com",
  "https://outlook.office365.com",
  "https://outlook.live.com",
];
const select = document.getElementById("origin");
const scopeEl = document.getElementById("scope");
const keepTab = document.getElementById("keepTab");
const listEl = document.getElementById("excludedList");
const newFolder = document.getElementById("newFolder");
let excluded = [];
const DEFAULT_EXCLUDED = [
  "Deleted Items", "Junk Email", "Drafts", "Sent Items",
  "Elementy usunięte", "Wiadomości-śmieci", "Wersje robocze", "Elementy wysłane",
  "Gelöschte Elemente", "Junk-E-Mail", "Entwürfe", "Gesendete Elemente",
  "Éléments supprimés", "Courrier indésirable", "Brouillons", "Éléments envoyés",
  "Elementos eliminados", "Correo no deseado", "Borradores", "Elementos enviados",
];
const detectedEl = document.getElementById("detected");

select.append(new Option("Auto-detect (first mailbox that reports)", "auto"));
for (const o of ORIGINS) select.append(new Option(o.replace("https://", ""), o));

async function load() {
  const { origin = "auto", keepTab: keep = true, detected = null, scope = "all", excluded: excl = DEFAULT_EXCLUDED } = await chrome.storage.local.get(["origin", "keepTab", "detected", "scope", "excluded"]);
  excluded = excl;
  renderList();
  scopeEl.value = scope;
  select.value = origin;
  keepTab.checked = keep;
  const txt = origin === "auto" ? (detected ? `Detected: ${detected.replace("https://", "")}` : "Not detected yet — sign in to Outlook in any tab.") : "";
  if (detectedEl.textContent !== txt) detectedEl.textContent = txt;
}

select.addEventListener("change", () => chrome.storage.local.set({ origin: select.value }));
scopeEl.addEventListener("change", () => chrome.storage.local.set({ scope: scopeEl.value }));
keepTab.addEventListener("change", () => chrome.storage.local.set({ keepTab: keepTab.checked }));
function renderList() {
  listEl.replaceChildren(...excluded.map((name) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = name;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "×";
    btn.title = `Remove ${name}`;
    btn.addEventListener("click", () => chrome.storage.local.set({ excluded: excluded.filter((n) => n !== name) }));
    li.append(span, btn);
    return li;
  }));
}
document.getElementById("addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = newFolder.value.trim();
  newFolder.value = "";
  if (!name || excluded.some((n) => n.toLowerCase() === name.toLowerCase())) return;
  chrome.storage.local.set({ excluded: [...excluded, name] });
});
document.getElementById("resetExcluded").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.storage.local.remove("excluded");
});
chrome.storage.onChanged.addListener((ch, area) => { if (area === "local") load(); });
load();
