<div align="center">

<img src="icons/icon128.png" width="88" height="88" alt="YouTube Material You Icon" />

# YouTube Material You

**Bring native Android 14–16 Material You design to YouTube Web**

*Live Monet dynamic color, tonal surfaces, pill navigation, real-time Light/Dark sync & non-invasive M3 ripples.*

![Version](https://img.shields.io/badge/version-1.0.0--beta-4285F4?style=for-the-badge)
![Manifest](https://img.shields.io/badge/Chrome-Manifest%20V3-34A853?style=for-the-badge&logo=googlechrome&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-6750A4?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-B35C1E?style=for-the-badge)

[简体中文](README.md) | **English**

</div>

---

## ✨ Overview

**YouTube Material You** is a lightweight, zero-dependency, no-build Chrome (and Edge / Brave / Chromium) extension that refreshes desktop YouTube with the look and tactile feel of **Android 14–16 Material You**.

Instead of breaking desktop ergonomics, it combines a pure-JavaScript **OKLCH Monet color engine** with modular **Material Design 3** stylesheets so YouTube feels clean, cohesive, and genuinely Pixel-native.

> Currently in **v1.0.0 Public Beta** — core styling, dynamic thumbnail colors, and live Light/Dark syncing are ready to try. Issues, screenshots, and PRs are warmly welcome!

---

## 🎨 Key Features

| Feature | Description |
| --- | --- |
| **Smart Hybrid Monet Dynamic Color** | On watch pages, extracts the dominant accent hue from the current video thumbnail in real time and generates full Material 3 Light & Dark tonal palettes in OKLCH (with WCAG ≥ 4.5:1 contrast safeguards). Home & search pages use your chosen Pixel preset or custom seed color. |
| **Real-Time Light / Dark Sync (No Reload)** | Follows OS/browser `prefers-color-scheme` live without reloading YouTube, syncing both the page and popup simultaneously. Includes a 4-way selector (**System / YouTube / Light / Dark**) right in the popup. |
| **AMOLED Pure Black Mode** | Optional true-black base surface in dark mode while preserving clear M3 tonal card hierarchy. |
| **Native Android 14–16 Polish** | Translucent masthead, pill search box, M3 Navigation Rail & Drawer pill active indicators, rounded video & comment cards, and two corner presets (**Standard 16px** / **Expressive 24px**). |
| **Rounded Player & Ambient Glow** | Rounded player corners in normal/theater mode (auto-resetting to `0px` in fullscreen), subtle Monet ambient glow, and themed progress/scrubber bar. |
| **Non-Invasive M3 Click Ripples** | Single delegated event listener with fixed clipped overlays — never mutates YouTube's Polymer DOM children. |
| **Optional Declutter (Off by Default)** | Opt-in toggles in the popup to hide Shorts shelves/sidebar entries and homepage promo banners. |
| **Zero-Build & Ultra-Light** | Pure Vanilla JS + modular CSS (~41 KB), atomic single-frame style injection, deduplicated state updates, and 2 KB thumbnail sampling. |

---

## 🚀 Installation (Chrome / Edge / Brave)

### Option 1: Download Release Zip (Recommended)
1. Download `yt-material-you-v1.0.0-beta.zip` from the **[Releases](../../releases)** page and extract it to a permanent folder.
2. Open `chrome://extensions/` (or `edge://extensions/`) and enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the extracted folder.
4. Open [YouTube](https://www.youtube.com/) — click the extension icon anytime to switch colors, modes, or toggles live with zero reloads.

### Option 2: Clone Source
```bash
git clone https://github.com/leemark-666/youtube-material-you.git
```
Load the cloned folder via **Load unpacked** in `chrome://extensions/` — no `npm install` or build step required.

---

## 🧩 Project Structure

```text
youtube-material-you/
├── manifest.json          # Chrome Manifest V3 minimal-permission manifest
├── icons/                 # Anti-aliased Material You PNG icons (16/32/48/128px)
├── js/
│   ├── defaults.js        # Default settings & 6 Pixel Monet seed presets
│   ├── monet.js           # Pure-JS OKLCH M3 tonal generator + WCAG contrast guard
│   ├── background.js      # MV3 Service Worker: 2 KB thumbnail hue quantization + LRU cache
│   ├── ripple.js          # Non-invasive delegated M3 click ripple engine
│   └── content.js         # Live Light/Dark sync, SPA navigation & atomic style injection
├── styles/
│   ├── tokens.css         # --m3-* to YouTube --yt-spec-* semantic mapping & scrollbars
│   ├── layout.css         # Masthead, pill search & M3 Navigation Rail / Drawer
│   ├── components.css     # Cards, filter chips, action pills, comments & dialogs
│   ├── player.css         # Rounded player, Monet ambient glow & progress bar
│   ├── motion.css         # Lightweight shell transitions & ripple animations
│   └── declutter.css      # Opt-in declutter rules (off by default)
├── popup/                 # Android 15-styled popup UI (dynamically themed with Monet)
└── tests/verify.html      # Standalone browser test page (30 WCAG assertions + ripple sandbox)
```

---

## 🔒 Privacy & Permissions

- **`storage`**: Stores your theme preferences locally/synced via `chrome.storage.sync`.
- **`https://www.youtube.com/*`**: Applies Material You styling and interactions on YouTube Web.
- **`https://i.ytimg.com/*`**: Used solely by the local background Service Worker to read public video thumbnails (~2–3 KB) without CORS canvas taint for Monet color extraction.
- **Zero telemetry**: All computations run 100% locally in your browser. No analytics, ads, or external servers.

---

## 🧪 Known Beta Limitations & Roadmap (`v1.0.0-beta`)

- [ ] Because YouTube frequently rolls out A/B UI experiments, occasional subpages or newly rolled-out layouts may need additional selector coverage.
- [ ] Minor styling overlaps with other third-party YouTube extensions may occur.
- [ ] Planned improvements: channel banner color extraction, card density options, additional M3 Expressive motion polish, and multi-language popup localization.

Found a visual glitch? Feel free to open an **[Issue](../../issues)** with a screenshot and URL!

---

## 🤖 Development Note

This project was designed, tested, and iteratively refined by the author with the assistance of AI coding tools. Every feature has been verified locally in Chrome — code reviews, bug reports, and pull requests are always welcome.

---

## 📄 License

Released under the [MIT License](LICENSE). Stars, forks, and PRs are welcome!
