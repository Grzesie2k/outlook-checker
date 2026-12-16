# Permission justification

Why each permission is requested. Used for the Chrome Web Store review form.

## Single purpose

Show the number of unread mails from Outlook on the web as a toolbar badge, with
notifications, using the Outlook session already open in the browser.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `storage` | Saves the user's options (address, counting scope, pinned tab) and the latest unread count. |
| `alarms` | Runs a once-a-minute check that refreshes the icon state and keeps the Outlook tab available. |
| `notifications` | Shows a notification when the unread count increases. |
| `contextMenus` | Adds the "Mark all as read" item to the toolbar icon's right-click menu. |

## Host permissions

`https://outlook.office.com/*`, `https://outlook.office365.com/*`,
`https://outlook.live.com/*`, `https://outlook.cloud.microsoft/*`

A content script runs only on these Outlook web addresses. It reads the unread
counters from the folder pane and, on explicit user action, clicks Outlook's own
"Mark all as read" button. It reads no message content.

## Remote code

None. All code is bundled in the package.

## Data usage

No data is collected, sold or transferred. See [PRIVACY.md](PRIVACY.md).

## Notes for the reviewer

- The extension can keep a **pinned background Outlook tab** so the unread count
  stays current without an open Outlook tab. It is optional and can be turned off
  in the options.
- The extension is unofficial and not affiliated with Microsoft.
