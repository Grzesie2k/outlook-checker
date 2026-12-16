const ORIGINS = [
  "https://outlook.cloud.microsoft",
  "https://outlook.office.com",
  "https://outlook.office365.com",
  "https://outlook.live.com",
];
const select = document.getElementById("origin");
const scopeEl = document.getElementById("scope");
const keepTab = document.getElementById("keepTab");
const detectedEl = document.getElementById("detected");

select.append(new Option("Auto-detect (first mailbox that reports)", "auto"));
for (const o of ORIGINS) select.append(new Option(o.replace("https://", ""), o));

async function load() {
  const { origin = "auto", keepTab: keep = true, detected = null, scope = "all" } = await chrome.storage.local.get(["origin", "keepTab", "detected", "scope"]);
  scopeEl.value = scope;
  select.value = origin;
  keepTab.checked = keep;
  detectedEl.textContent = origin === "auto" ? (detected ? `Detected: ${detected.replace("https://", "")}` : "Not detected yet — sign in to Outlook in any tab.") : "";
}

select.addEventListener("change", () => chrome.storage.local.set({ origin: select.value }));
scopeEl.addEventListener("change", () => chrome.storage.local.set({ scope: scopeEl.value }));
keepTab.addEventListener("change", () => chrome.storage.local.set({ keepTab: keepTab.checked }));
chrome.storage.onChanged.addListener(load);
load();
