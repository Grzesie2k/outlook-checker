# Outlook Checker

![Outlook Checker](docs/images/banner.png)

A small Chrome (Manifest V3) extension that shows an unread-mail badge and
notifications for Outlook on the web, like Checker Plus for Gmail.

It reuses your existing browser session: **no sign-in, no OAuth app, no Microsoft
Graph access**. This makes it usable in organisations that whitelist the apps
you may sign in to.

> Unofficial. Not affiliated with or endorsed by Microsoft.

## How it works

A content script runs on the Outlook web page and reads the unread counters from
the folder pane. The background service worker shows the sum as a badge and sends
a notification when it grows. Nothing leaves your browser; settings are stored
locally with `chrome.storage`.

Because it parses the Outlook UI, it can break when Outlook changes its markup.
Folder names are recognised in several languages (English, Polish, German, French, Spanish and others for the Inbox); the list of ignored folders is editable in the options.

## Install

1. Clone or download this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. Open Outlook on the web once. The icon turns blue and shows the count.

Supported addresses: `outlook.office.com`, `outlook.office365.com`,
`outlook.live.com`, `outlook.cloud.microsoft`.

## Features

- Unread badge (sum of all folders, or Inbox only) and new-mail notifications.
- Grey icon when you are signed out.
- Optional pinned background tab, so the count stays fresh without an open
  Outlook tab. Turn it off in the options if you do not want it.
- Right-click the icon, **Mark all as read**: marks every folder with unread mail
  as read in the open Outlook tab. This changes your mailbox, so use it with care.

## Options

Right-click the icon, then **Options**: Outlook address (auto-detect or fixed),
counting scope, the pinned tab and the list of ignored folders.

![Options page](docs/images/options.png)

## License

MIT

See also [PRIVACY.md](PRIVACY.md) and [PERMISSIONS.md](PERMISSIONS.md).
