const KNOWN_ORIGINS = [
  "https://outlook.cloud.microsoft",
  "https://outlook.office.com",
  "https://outlook.office365.com",
  "https://outlook.live.com",
];
const DEFAULT_ORIGIN = KNOWN_ORIGINS[0];
const STALE_MS = 4 * 60 * 1000; // no heartbeat from Outlook for this long => treat as signed out

async function getCfg() {
  const { origin = "auto", keepTab = true, detected = null } = await chrome.storage.local.get(["origin", "keepTab", "detected"]);
  return { origin, keepTab, detected };
}

const targetOrigin = (cfg) => (cfg.origin === "auto" ? cfg.detected : cfg.origin);

let grayIcons;
async function getGrayIcons() {
  if (grayIcons) return grayIcons;
  const out = {};
  for (const s of [16, 32, 48, 128]) {
    const bmp = await createImageBitmap(await (await fetch(chrome.runtime.getURL(`icon${s}.png`))).blob());
    const ctx = new OffscreenCanvas(s, s).getContext("2d");
    ctx.filter = "grayscale(1)";
    ctx.globalAlpha = 0.55;
    ctx.drawImage(bmp, 0, 0);
    out[s] = ctx.getImageData(0, 0, s, s);
  }
  return (grayIcons = out);
}

async function refreshState() {
  const cfg = await getCfg();
  const { count = 0, lastSeen = 0 } = await chrome.storage.session.get(["count", "lastSeen"]);
  if (Date.now() - lastSeen < STALE_MS) {
    await chrome.action.setIcon({ path: { 16: "icon16.png", 32: "icon32.png", 48: "icon48.png", 128: "icon128.png" } });
    await chrome.action.setBadgeBackgroundColor({ color: "#d13438" });
    await chrome.action.setBadgeText({ text: count > 0 ? String(count) : "" });
    await chrome.action.setTitle({ title: `Outlook: ${count} unread` });
    return;
  }
  try {
    await chrome.action.setIcon({ imageData: await getGrayIcons() });
  } catch (e) {
    console.warn("gray icon failed", e);
  }
  await chrome.action.setBadgeText({ text: "" });
  await chrome.action.setTitle({
    title: targetOrigin(cfg) ? "Outlook: not signed in (click to open)" : "Outlook: choose your Outlook address in the extension options",
  });
}

chrome.runtime.onMessage.addListener(async (msg, sender) => {
  if (msg?.type !== "unread" || !sender.origin) return;
  const cfg = await getCfg();
  let target = targetOrigin(cfg);
  if (!target && cfg.origin === "auto") {
    target = sender.origin; // first mailbox that reports becomes the detected one
    await chrome.storage.local.set({ detected: target });
  }
  if (sender.origin !== target) return;

  const { count: prev } = await chrome.storage.session.get("count");
  await chrome.storage.session.set({ count: msg.count, lastSeen: Date.now() });
  await refreshState();
  if (prev !== undefined && msg.count > prev) {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icon128.png",
      title: "Outlook",
      message: `Unread mail: ${msg.count} (+${msg.count - prev})`,
    });
  }
});

async function ownTab() {
  const { tabId } = await chrome.storage.session.get("tabId");
  if (tabId === undefined) return null;
  return chrome.tabs.get(tabId).catch(() => null);
}

async function findOutlookTab(cfg) {
  const own = await ownTab();
  if (own) return own;
  const target = targetOrigin(cfg);
  const tabs = await chrome.tabs.query({ url: (target ? [target] : KNOWN_ORIGINS).map((o) => `${o}/*`) });
  return tabs[0] ?? null;
}

async function ensureTab() {
  const cfg = await getCfg();
  if (!cfg.keepTab) return;
  const found = await findOutlookTab(cfg);
  if (found) {
    // adopt a surviving pinned Outlook tab (e.g. restored after restart) so it is tracked across sign-in redirects
    if (found.pinned) await chrome.storage.session.set({ tabId: found.id });
    return;
  }
  const tab = await chrome.tabs.create({ url: `${targetOrigin(cfg) ?? DEFAULT_ORIGIN}/mail/`, active: false, pinned: true });
  await chrome.tabs.update(tab.id, { autoDiscardable: false });
  await chrome.storage.session.set({ tabId: tab.id });
}

async function openOutlook() {
  const cfg = await getCfg();
  const tab = await findOutlookTab(cfg);
  if (tab) {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: `${targetOrigin(cfg) ?? DEFAULT_ORIGIN}/mail/` });
  }
}

chrome.action.onClicked.addListener(openOutlook);

let menuSetup = Promise.resolve();
function setupMenu() {
  // serialized: overlapping calls would hit "duplicate id"
  menuSetup = menuSetup.then(async () => {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({ id: "markAllRead", title: "Mark all as read", contexts: ["action"] }, () => void chrome.runtime.lastError);
  });
}

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== "markAllRead") return;
  const tab = await findOutlookTab(await getCfg());
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { type: "markAllRead" }).catch(() => {});
});
chrome.notifications.onClicked.addListener(openOutlook);

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { tabId: own } = await chrome.storage.session.get("tabId");
  if (tabId !== own) return;
  await chrome.storage.session.remove(["tabId", "count"]);
  await chrome.storage.session.set({ lastSeen: 0 });
  await refreshState();
  await ensureTab();
});

// own tab bounced to a sign-in page => signed out right away
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (!info.url) return;
  const { tabId: own } = await chrome.storage.session.get("tabId");
  if (tabId !== own || KNOWN_ORIGINS.some((o) => info.url.startsWith(o))) return;
  await chrome.storage.session.set({ lastSeen: 0 });
  await refreshState();
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;
  if (changes.origin) {
    // mailbox address changed: drop old state and send the own tab to the new address
    await chrome.storage.local.remove("detected");
    await chrome.storage.session.remove("count");
    await chrome.storage.session.set({ lastSeen: 0 });
    const own = await ownTab();
    const cfg = await getCfg();
    if (own) await chrome.tabs.update(own.id, { url: `${targetOrigin(cfg) ?? DEFAULT_ORIGIN}/mail/` });
  }
  await refreshState();
  await ensureTab();
});

async function tick() {
  await refreshState();
  await ensureTab();
}

chrome.alarms.create("check", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(tick);
chrome.runtime.onStartup.addListener(() => { setupMenu(); tick(); });
chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === "install") chrome.runtime.openOptionsPage();
  setupMenu();
  tick();
});
