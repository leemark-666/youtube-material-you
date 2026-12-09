<div align="center">

<img src="icons/icon128.png" width="88" height="88" alt="YouTube Material You Icon" />

# YouTube Material You

**Bring native Android 14–16 Material You design to YouTube Web**

*Live Monet dynamic color, 0ms pure-CSS system Light/Dark sync, pill navigation, tonal surfaces & non-invasive M3 ripples.*

![Version](https://img.shields.io/badge/version-2.0.0-4285F4?style=for-the-badge)
![Manifest](https://img.shields.io/badge/Chrome-Manifest%20V3-34A853?style=for-the-badge&logo=googlechrome&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-6750A4?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-B35C1E?style=for-the-badge)

[简体中文](README.md) | **English** | [Changelog](CHANGELOG.md)

</div>

---

## ✨ Overview

**YouTube Material You** is a lightweight, zero-dependency, no-build Chrome (and Edge / Brave / Chromium) extension that refreshes desktop YouTube with the look and tactile feel of **Android 14–16 Material You**.

Instead of disrupting desktop ergonomics, it combines a pure-JavaScript **OKLCH Monet color engine**, **0ms pure-CSS dual-palette OS theme sync**, and modular **Material Design 3** stylesheets so YouTube feels clean, instant, and genuinely Pixel-native.

---

## 🎨 Key Features

| Feature | Description |
| --- | --- |
| **Smart Hybrid Monet Dynamic Color** | Prefetches 2 KB thumbnails on `yt-navigate-start` before watch pages even finish loading, generating full Material 3 Light & Dark tonal palettes in OKLCH (with WCAG ≥ 4.5:1 contrast safeguards). Home & search pages use your chosen Pixel preset or custom seed color. |
| **0ms Pure-CSS System Light / Dark Sync** | Injects both Light and `@media (prefers-color-scheme: dark)` Dark palettes simultaneously into the page and popup. When Windows / macOS flips Light ↔ Dark, YouTube switches on **Frame 0 in lockstep with Chrome UI** — zero JS delay, zero reload. Also includes a 4-way selector (**System / YouTube / Light / Dark**). |
| **AMOLED Pure Black Mode** | Optional true-black base surface in dark mode while preserving clear M3 tonal card hierarchy. |
| **Material You Pro Popup Console** | Android 16 Quick Settings 2×2 Bento tile grid paired with a live interactive YouTube mini-preview stage, 7 Pixel Monet presets, custom color wheel, and click-to-copy active hex badge. |
| **Tonal & Liquid Glass Surfaces** | Switch live between authentic M3 Tonal surfaces and **Liquid Glass** frosted translucency with subtle specular highlights across the masthead, sidebar, cards, and popups. |
| **Native Android 14–16 Polish** | Translucent masthead, auto-contrasting wordmark, clean pill search box, seamless chip-bar fade masks, M3 Navigation Rail & Drawer pill indicators, subtle thumbnail hover zoom, avatar accent rings, and Standard / Expressive corners. |
| **Cinema Aura Player & Crisp Scrim** | Rounded player corners (auto-resetting to `0px` in fullscreen), 3-layer Monet Cinema Aura glow, themed progress & buffer bars, and a dark frosted settings scrim (>18:1 contrast in Light & Dark). |
| **Non-Invasive M3 Click Ripples** | Single delegated event listener with fixed clipped overlays — never mutates YouTube's Polymer DOM children. |
| **Optional Declutter (Off by Default)** | Opt-in toggles in the popup to hide Shorts shelves/sidebar entries and homepage promo banners. |
| **Zero-Build & Ultra-Light** | Pure Vanilla JS + modular CSS, atomic single-write style injection, zero background-tab CPU polling, zero telemetry. |

---

## 🚀 Installation (Chrome / Edge / Brave)

### Option 1: Download Release Zip (Recommended)
1. Download **`yt-material-you-v2.0.0.zip`** from the **[Releases](../../releases)** page and extract it to a permanent folder.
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
│   ├── monet.js           # Pure-JS OKLCH engine + dual-palette @media CSS builder + WCAG guard
│   ├── background.js      # MV3 Service Worker: 2 KB thumbnail hue quantization + dedup + LRU cache
│   ├── ripple.js          # Non-invasive delegated M3 click ripple engine
│   └── content.js         # 0ms dual-palette sync, yt-navigate-start prefetch & native dark alignment
├── styles/
│   ├── tokens.css         # Targeted YouTube theme-root --m3-* -> --yt-spec-* mappings & scrollbars
│   ├── layout.css         # Masthead, wordmark, pill search, chip fade masks, M3 nav & channel headers
│   ├── components.css     # Cards, channel grids, chips, action pills, comments & dialogs
│   ├── player.css         # Rounded player, Monet ambient glow, progress bar & dark settings scrim
│   ├── motion.css         # 0ms Light/Dark flip + Monet hue-shift glide & click ripple animations
│   └── declutter.css      # Opt-in declutter rules (off by default)
├── popup/                 # Android 15-styled popup UI (also powered by 0ms dual-palette CSS)
└── tests/verify.html      # Standalone browser test page (30 WCAG & player scrim assertions + ripple sandbox)
```

---

## 🔒 Privacy & Permissions

- **`storage`**: Stores your theme preferences locally/synced via `chrome.storage.sync`.
- **`https://www.youtube.com/*`**: Applies Material You styling and interactions on YouTube Web.
- **`https://i.ytimg.com/*`**: Used solely by the local background Service Worker to read public video thumbnails (~2–3 KB) without CORS canvas taint for Monet color extraction.
- **Zero telemetry**: All computations run 100% locally in your browser. No analytics, ads, or external servers.

---

## 🗺️ Roadmap & Feedback

- [ ] Ongoing compatibility updates as YouTube rolls out A/B UI experiments
- [ ] Channel banner dynamic color extraction & card density options
- [ ] Multi-language popup localization (EN / ZH / JA, etc.)

Found a visual glitch? Feel free to open an **[Issue](../../issues)** with a screenshot and URL!

---

## 🤖 Development Note

This project was designed, tested, and iteratively refined by the author with the assistance of AI coding tools. Every feature has been verified locally in Chrome — code reviews, bug reports, and pull requests are always welcome.

---

## 📄 License

Released under the [MIT License](LICENSE). Stars, forks, and PRs are welcome!
