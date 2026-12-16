const ORIGINS = [
  "https://outlook.cloud.microsoft",
  "https://outlook.office.com",
  "https://outlook.office365.com",
  "https://outlook.live.com",
];
const select = document.getElementById("origin");
const scopeEl = document.getElementById("scope");
const keepTab = document.getElementById("keepTab");
const excludedEl = document.getElementById("excluded");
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
  const { origin = "auto", keepTab: keep = true, detected = null, scope = "all", excluded = DEFAULT_EXCLUDED } = await chrome.storage.local.get(["origin", "keepTab", "detected", "scope", "excluded"]);
  if (document.activeElement !== excludedEl) excludedEl.value = excluded.join("\n");
  scopeEl.value = scope;
  select.value = origin;
  keepTab.checked = keep;
  detectedEl.textContent = origin === "auto" ? (detected ? `Detected: ${detected.replace("https://", "")}` : "Not detected yet — sign in to Outlook in any tab.") : "";
}

select.addEventListener("change", () => chrome.storage.local.set({ origin: select.value }));
scopeEl.addEventListener("change", () => chrome.storage.local.set({ scope: scopeEl.value }));
keepTab.addEventListener("change", () => chrome.storage.local.set({ keepTab: keepTab.checked }));
excludedEl.addEventListener("change", () => chrome.storage.local.set({ excluded: excludedEl.value.split("\n").map((n) => n.trim()).filter(Boolean) }));
document.getElementById("resetExcluded").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.storage.local.remove("excluded");
});
chrome.storage.onChanged.addListener(load);
load();
