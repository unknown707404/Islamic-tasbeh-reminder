# Building & Publishing — Islamic Tasbeeh Reminder

The same source now builds for **both** Chrome and Firefox. The only per-browser
file is the manifest; a small compat layer handles the API differences at runtime.

## Build

```bash
./build.sh
```

Produces:

- `dist/islamic-tasbeeh-chrome.zip`  → Chrome Web Store
- `dist/islamic-tasbeeh-firefox.zip` → Firefox Add-ons (AMO)

## How cross-browser support works

| Concern | Chrome / Chromium | Firefox |
| --- | --- | --- |
| Background | `service_worker` (no DOM) | `background.scripts` event page (has DOM) |
| Audio | Offscreen document (`offscreen.html/js`) | Played directly with `new Audio()` in the background page |
| API style | Native `chrome.*` (promises + callbacks) | `compat.js` wraps promise-based `browser.*` into a dual-mode `chrome.*` |
| Notification buttons | Supported (Stop Sound, Snooze) | Not supported — `createNotification()` falls back to a basic notification |

`compat.js` is inert on Chrome (it returns immediately when the `browser` global
is absent), so the Chrome build is byte-for-byte the previous behavior plus the
bug fixes.

## Firefox (AMO) submission

1. Run `./build.sh`.
2. Go to https://addons.mozilla.org/developers/ → **Submit a New Add-on**.
3. Upload `dist/islamic-tasbeeh-firefox.zip`.
4. The add-on id (`islamic-tasbeeh-reminder@teamlabatrix.dev`) and
   `strict_min_version: 128.0` are already set in `manifest.firefox.json`.
   Change the id if you own a different domain.

### Known Firefox limitations (by design, documented for reviewers)

- **No notification action buttons.** Firefox `notifications` has no `buttons`,
  so the "Stop Sound" and "Snooze 10 min" buttons don't appear. Clicking the
  notification body still stops the sound; audio also stops on its own when it
  finishes. Snooze is unavailable on Firefox.
- **Host permissions.** On Firefox 128+ the listed host permissions
  (aladhan.com, e-solat.gov.my, IP-geolocation providers) are granted at install.
  On older builds the user may need to grant them from the add-on's permission
  prompt for prayer-time fetching to work.
- **Package size.** `audio/surah-al-mulk.mp3` is ~15 MB, so the package is ~18 MB.
  That is within AMO limits but expect a slightly longer automated review.

## Chrome (Web Store) submission

1. Run `./build.sh`.
2. Upload `dist/islamic-tasbeeh-chrome.zip` in the Chrome Web Store dashboard.
   The Chrome build keeps the `offscreen` permission and the `key` field.
