<div align="center">

<img src="icons/icon128.png" width="84" alt="Islamic Tasbeeh Reminder icon">

# Islamic Tasbeeh Reminder

**A cross-browser extension for dhikr reminders with Arabic audio, accurate prayer times with azan, daily Azkar, Surah Al-Mulk, and Jumu'ah and Ramadan reminders.**

![Manifest V3](https://img.shields.io/badge/Manifest-V3-0d1117?style=flat-square&labelColor=161b22&color=58a6ff)
![Version](https://img.shields.io/badge/version-1.6.0-0d1117?style=flat-square&labelColor=161b22&color=58a6ff)
![Chrome](https://img.shields.io/badge/Chrome%20%C2%B7%20Edge-supported-0d1117?style=flat-square&labelColor=161b22&color=3fb950)
![Firefox](https://img.shields.io/badge/Firefox%20128%2B-supported-0d1117?style=flat-square&labelColor=161b22&color=3fb950)
![Dependencies](https://img.shields.io/badge/dependencies-none-0d1117?style=flat-square&labelColor=161b22&color=8b949e)

<br>

<img src="docs/popup-dhikr.png" width="380" alt="Dhikr tab of the extension popup, with the reminder interval selector over an animated WebGL background">

</div>

## Overview

Islamic Tasbeeh Reminder runs quietly in the browser and reminds you to remember Allah through the day. It is written in plain JavaScript with no frameworks and no runtime dependencies, and the same source builds for both the Chrome Web Store and Firefox Add-ons.

The popup is organised into three tabs: **Dhikr**, **Salah** and **Azkar**.

## Features

### Dhikr

- Interval reminders, from every 5 minutes to every 2 hours or a custom value
- Nine built-in adhkar, each with Arabic text, transliteration, meaning and recorded audio
- Custom dhikr entries with your own Arabic text, name and meaning
- Shuffle mode, per-dhikr custom sounds, and a volume control
- Notification actions to stop the sound or snooze for 10 minutes

### Salah

- Prayer times for your location, detected by browser geolocation with an IP-based fallback, or entered as a city and country
- **Malaysia:** official JAKIM e-Solat zone times
- **Elsewhere:** Aladhan API by coordinates, with the calculation method chosen per country and overridable
- Azan audio and notifications at each prayer, plus a live countdown to the next prayer
- Per-prayer minute adjustments, a Hijri date header, and the next prayer shown on the toolbar icon
- Ramadan mode with Suhoor and Iftar times and a countdown
- Cached times with an offline warning when the network is unavailable

### Azkar and reminders

- Morning and evening Azkar reminders at times you choose
- Daily Surah Al-Mulk reminder with built-in recitation and playback-speed control
- Friday (Jumu'ah) reminder
- Custom audio uploads for azan, Azkar and Surah Al-Mulk

### Interface

- Light and dark themes that can switch automatically at Fajr and Maghrib
- Animated background rendered with a hand-written WebGL shader
- In-popup audio player bar with pause, resume, seek and volume

## Architecture

```mermaid
flowchart TB
    subgraph UI["Popup"]
        P["popup.js<br/>Dhikr, Azkar, settings"]
        S["salah.js<br/>location and prayer times"]
        W["webgl-bg.js<br/>shader background"]
    end
    subgraph BG["Background"]
        B["background.js<br/>alarms, notifications, badge"]
    end
    subgraph Audio["Audio playback"]
        O["offscreen.html / offscreen.js<br/>Chromium"]
        D["Audio element in background page<br/>Firefox"]
    end
    API1[("JAKIM e-Solat")]
    API2[("Aladhan API")]
    ST[("storage.local")]

    P <--> ST
    S <--> ST
    S --> API1
    S --> API2
    P -- "messages" --> B
    B <--> ST
    B -- "daily refresh" --> API1
    B -- "daily refresh" --> API2
    B -- "play / stop / seek" --> O
    B -- "play / stop / seek" --> D
    C["compat.js<br/>chrome.* shim over browser.*"] -.-> P
    C -.-> B
```

| File | Role |
| --- | --- |
| `background.js` | Schedules every reminder with `chrome.alarms`, raises notifications, drives audio, updates the toolbar badge, and refreshes prayer times once a day. Alarms are restored on browser startup. |
| `offscreen.html`, `offscreen.js` | Audio player for Chromium. A Manifest V3 service worker has no DOM, so playback happens in an offscreen document controlled by messages. |
| `compat.js` | Cross-browser shim. On Firefox it wraps the promise-based `browser.*` API in a `chrome.*` object that accepts either a callback or a promise and emulates `runtime.lastError`. On Chromium it does nothing. |
| `popup.html`, `popup.css`, `popup.js` | The three-tab interface, settings, theme handling and custom dhikr management. |
| `salah.js` | Location detection, JAKIM zone mapping, calculation-method selection, fetching, caching and rendering of prayer times. |
| `dhikr-audio.js` | Single source of truth for the dhikr-to-audio-file map. |
| `webgl-bg.js` | Animated line background in raw WebGL, with no 3D library. |
| `build.sh` | Produces the Chrome and Firefox packages. |

### Browser differences

| Concern | Chrome and Chromium | Firefox |
| --- | --- | --- |
| Background | Service worker, no DOM | Event page with DOM |
| Audio | Offscreen document | `Audio` element in the background page |
| API style | Native `chrome.*` | `compat.js` shim over `browser.*` |
| Notification buttons | Stop Sound, Snooze | Not available; clicking the notification stops the sound |

## Installation

### From source

```sh
git clone https://github.com/unknown707404/Islamic-tasbeh-reminder.git
```

**Chrome or Edge:** open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the cloned folder.

**Firefox:** run `./build.sh`, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and select `dist/firefox/manifest.json`.

### Build store packages

```sh
./build.sh
```

| Output | Target |
| --- | --- |
| `dist/islamic-tasbeeh-chrome.zip` | Chrome Web Store |
| `dist/islamic-tasbeeh-firefox.zip` | Firefox Add-ons (AMO) |

The build needs only `bash` and `zip`. See [PUBLISHING.md](PUBLISHING.md) for the store submission steps and the known Firefox limitations.

## Permissions

| Permission | Reason |
| --- | --- |
| `alarms` | Schedule dhikr, prayer, Azkar, Mulk and Jumu'ah reminders. |
| `notifications` | Show the reminders. |
| `storage`, `unlimitedStorage` | Save settings, cached prayer times and uploaded custom audio. |
| `geolocation` | Find prayer times for your location. Optional; you can enter a city instead. |
| `offscreen` (Chromium only) | Play audio from a service worker. |
| Host access to `api.aladhan.com` and `e-solat.gov.my` | Fetch prayer times. |
| Host access to IP-geolocation providers | Approximate location when browser geolocation is unavailable or denied. |

## Privacy

Settings, statistics and uploaded audio stay in the browser's local extension storage. Location is used only to request prayer times from the services listed above. The extension contains no analytics and no tracking.

## Project structure

```
Islamic-tasbeh-reminder/
├── manifest.json            Chromium manifest
├── manifest.firefox.json    Firefox manifest
├── background.js
├── compat.js
├── offscreen.html
├── offscreen.js
├── popup.html
├── popup.css
├── popup.js
├── salah.js
├── dhikr-audio.js
├── webgl-bg.js
├── build.sh
├── PUBLISHING.md
├── audio/                   Dhikr, azan and Surah Al-Mulk recordings
├── icons/
└── docs/
```

## Data sources

- [JAKIM e-Solat](https://www.e-solat.gov.my/) for prayer times in Malaysia
- [Aladhan Prayer Times API](https://aladhan.com/prayer-times-api) for all other locations
