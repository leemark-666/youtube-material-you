(() => {
  'use strict';

  const CACHE_KEY = 'ytmy_fast_cache_v2';
  const STYLE_ID = 'ytmy-live-vars';
  const DEFAULTS = globalThis.YTMY_DEFAULTS;
  const MONET = globalThis.YTMY_MONET;
  const RIPPLE = globalThis.YTMY_RIPPLE;

  const systemDarkMq =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const videoColorCache = new Map();

  const state = {
    settings: { ...DEFAULTS },
    nativeYoutubeDark: document.documentElement.hasAttribute('dark'),
    dark: false,
    currentVideoId: null,
    activeSeedHex: DEFAULTS.seedColor,
    dynamicSeedHex: null,
    dynamicGlowRgb: null,
    lastUrl: location.href,
    lastPaletteSig: '',
    lastAttrSig: ''
  };

  let requestSeq = 0;
  let darkObserver = null;
  let styleEl = null;
  let pendingRaf = 0;
  let pendingRender = null;
  let cacheSaveTimer = 0;

  function isSystemDark() {
    return Boolean(systemDarkMq && systemDarkMq.matches);
  }

  function resolveEffectiveDark() {
    const mode = state.settings.themeMode || 'system';
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    if (mode === 'youtube') return state.nativeYoutubeDark;
    return systemDarkMq ? systemDarkMq.matches : state.nativeYoutubeDark;
  }

  function getWatchVideoId(urlStr = location.href) {
    try {
      const url = new URL(urlStr);
      if (url.pathname === '/watch') {
        const v = url.searchParams.get('v');
        if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      }
    } catch (_err) {
      // ignore malformed URL
    }
    return null;
  }

  function scheduleSaveFastCache() {
    if (cacheSaveTimer) {
      window.clearTimeout(cacheSaveTimer);
    }
    cacheSaveTimer = window.setTimeout(() => {
      cacheSaveTimer = 0;
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            settings: state.settings,
            dark: state.dark,
            seedHex: state.activeSeedHex
          })
        );
      } catch (_err) {
        // ignore storage restrictions
      }
    }, 250);
  }

  function loadFastCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_err) {
      return null;
    }
  }

  function getOrCreateStyleEl() {
    if (styleEl && styleEl.isConnected) return styleEl;
    const existing = document.getElementById(STYLE_ID);
    if (existing) {
      styleEl = existing;
      return styleEl;
    }
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    (document.head || document.documentElement).appendChild(styleEl);
    return styleEl;
  }

  function removeLiveStyleEl() {
    if (styleEl && styleEl.isConnected) {
      styleEl.remove();
    }
    styleEl = null;
    state.lastPaletteSig = '';
  }

  // Synchronously align <html dark>, <ytd-masthead dark>, and color-scheme without observer loops
  function syncNativeDarkAttribute(targetDark, restoreNative = false) {
    const root = document.documentElement;
    const shouldBeDark = restoreNative ? state.nativeYoutubeDark : Boolean(targetDark);

    if (shouldBeDark) {
      if (!root.hasAttribute('dark')) root.setAttribute('dark', '');
    } else if (root.hasAttribute('dark')) {
      root.removeAttribute('dark');
    }

    const masthead = document.querySelector('ytd-masthead');
    if (masthead) {
      if (shouldBeDark) {
        if (!masthead.hasAttribute('dark')) masthead.setAttribute('dark', '');
      } else if (masthead.hasAttribute('dark')) {
        masthead.removeAttribute('dark');
      }
    }

    const desiredScheme = restoreNative ? '' : (shouldBeDark ? 'dark' : 'light');
    if (root.style.colorScheme !== desiredScheme) {
      if (desiredScheme) {
        root.style.setProperty('color-scheme', desiredScheme);
      } else {
        root.style.removeProperty('color-scheme');
      }
    }

    if (darkObserver) {
      darkObserver.takeRecords();
    }
  }

  function applyDomAttributes() {
    const root = document.documentElement;
    const s = state.settings;

    if (!s.enabled) {
      if (state.lastAttrSig !== 'DISABLED') {
        root.removeAttribute('data-ytmy-enabled');
        root.removeAttribute('data-ytmy-dark');
        root.removeAttribute('data-ytmy-amoled');
        root.removeAttribute('data-ytmy-roundness');
        root.removeAttribute('data-ytmy-glow');
        root.removeAttribute('data-ytmy-hide-shorts');
        root.removeAttribute('data-ytmy-hide-promos');
        removeLiveStyleEl();
        syncNativeDarkAttribute(state.nativeYoutubeDark, true);
        RIPPLE.setEnabled(false);
        state.lastAttrSig = 'DISABLED';
      }
      return;
    }

    const attrSig = [
      state.dark ? '1' : '0',
      s.amoledDark ? '1' : '0',
      s.roundness,
      s.ambientGlow ? '1' : '0',
      s.hideShorts ? '1' : '0',
      s.hidePromos ? '1' : '0',
      s.rippleEnabled ? '1' : '0',
      s.themeMode || 'system'
    ].join('|');

    if (attrSig !== state.lastAttrSig) {
      root.setAttribute('data-ytmy-enabled', 'true');
      root.setAttribute('data-ytmy-dark', state.dark ? 'true' : 'false');
      root.setAttribute('data-ytmy-amoled', state.dark && s.amoledDark ? 'true' : 'false');
      root.setAttribute('data-ytmy-roundness', s.roundness === 'expressive' ? 'expressive' : 'standard');
      root.setAttribute('data-ytmy-glow', s.ambientGlow ? 'true' : 'false');
      root.setAttribute('data-ytmy-hide-shorts', s.hideShorts ? 'true' : 'false');
      root.setAttribute('data-ytmy-hide-promos', s.hidePromos ? 'true' : 'false');

      if (s.themeMode === 'youtube') {
        syncNativeDarkAttribute(state.nativeYoutubeDark, true);
      } else {
        syncNativeDarkAttribute(state.dark, false);
      }

      RIPPLE.setEnabled(Boolean(s.rippleEnabled));
      state.lastAttrSig = attrSig;
    }
  }

  function commitPaletteNow(seedHex, overrideGlowRgb = null) {
    if (!state.settings.enabled) {
      applyDomAttributes();
      return;
    }

    const normalizedSeed = MONET.normalizeHex(seedHex, state.settings.seedColor);
    const paletteSig = `${state.dark ? 1 : 0}|${state.settings.amoledDark ? 1 : 0}|${normalizedSeed}|${overrideGlowRgb || ''}`;
    state.activeSeedHex = normalizedSeed;

    if (paletteSig !== state.lastPaletteSig) {
      const theme = MONET.generateTheme(normalizedSeed, {
        dark: state.dark,
        amoled: state.settings.amoledDark
      });

      const entries = Object.entries(theme.cssVars);
      const decls = [];
      for (let i = 0; i < entries.length; i++) {
        const key = entries[i][0];
        const val = key === '--m3-glow-rgb' && overrideGlowRgb ? overrideGlowRgb : entries[i][1];
        decls.push(`${key}:${val}`);
      }

      // Atomic single-write stylesheet injection (avoids 29 sequential inline style mutations)
      const el = getOrCreateStyleEl();
      el.textContent = `html[data-ytmy-enabled="true"]{${decls.join(';')};}`;
      state.lastPaletteSig = paletteSig;
    }

    applyDomAttributes();
    scheduleSaveFastCache();
  }

  function schedulePalette(seedHex, overrideGlowRgb = null, immediate = false) {
    if (immediate) {
      if (pendingRaf) {
        window.cancelAnimationFrame(pendingRaf);
        pendingRaf = 0;
      }
      pendingRender = null;
      commitPaletteNow(seedHex, overrideGlowRgb);
      return;
    }

    pendingRender = { seedHex, overrideGlowRgb };
    if (pendingRaf) return;

    pendingRaf = window.requestAnimationFrame(() => {
      pendingRaf = 0;
      const job = pendingRender;
      pendingRender = null;
      if (job) {
        commitPaletteNow(job.seedHex, job.overrideGlowRgb);
      }
    });
  }

  function getActiveSeedAndGlow() {
    if (state.settings.dynamicColor && state.currentVideoId && state.dynamicSeedHex) {
      return { seed: state.dynamicSeedHex, glow: state.dynamicGlowRgb };
    }
    return { seed: state.settings.seedColor, glow: null };
  }

  function reconcileDarkMode() {
    const nextDark = resolveEffectiveDark();
    const darkChanged = nextDark !== state.dark;
    state.dark = nextDark;

    if (!state.settings.enabled) {
      applyDomAttributes();
      return;
    }

    if (darkChanged) {
      const { seed, glow } = getActiveSeedAndGlow();
      schedulePalette(seed, glow, false);
    } else if (state.settings.themeMode !== 'youtube') {
      syncNativeDarkAttribute(state.dark, false);
    }
  }

  function refreshActiveColor(immediate = false) {
    if (!state.settings.enabled) {
      applyDomAttributes();
      return;
    }

    const videoId = getWatchVideoId();
    state.currentVideoId = videoId;

    if (!videoId || !state.settings.dynamicColor) {
      state.dynamicSeedHex = null;
      state.dynamicGlowRgb = null;
      schedulePalette(state.settings.seedColor, null, immediate);
      return;
    }

    // Instant <1ms apply from local per-tab cache
    if (videoColorCache.has(videoId)) {
      const cached = videoColorCache.get(videoId);
      if (cached && cached.seedHex) {
        state.dynamicSeedHex = cached.seedHex;
        state.dynamicGlowRgb = cached.glowRgb || null;
        schedulePalette(state.dynamicSeedHex, state.dynamicGlowRgb, immediate);
      } else {
        state.dynamicSeedHex = null;
        state.dynamicGlowRgb = null;
        schedulePalette(state.settings.seedColor, null, immediate);
      }
      return;
    }

    const mySeq = ++requestSeq;

    try {
      chrome.runtime.sendMessage(
        { type: 'EXTRACT_THUMBNAIL_COLOR', videoId },
        (response) => {
          if (chrome.runtime.lastError) {
            if (mySeq === requestSeq) {
              state.dynamicSeedHex = null;
              state.dynamicGlowRgb = null;
              schedulePalette(state.settings.seedColor, null, false);
            }
            return;
          }

          if (mySeq !== requestSeq) return;

          if (response && response.ok && response.result && response.result.seedHex) {
            videoColorCache.set(videoId, response.result);
            state.dynamicSeedHex = response.result.seedHex;
            state.dynamicGlowRgb = response.result.glowRgb || null;
            schedulePalette(state.dynamicSeedHex, state.dynamicGlowRgb, false);
          } else {
            videoColorCache.set(videoId, null);
            state.dynamicSeedHex = null;
            state.dynamicGlowRgb = null;
            schedulePalette(state.settings.seedColor, null, false);
          }
        }
      );
    } catch (_err) {
      schedulePalette(state.settings.seedColor, null, false);
    }
  }

  function handleSettingsChanged(partial) {
    const nextSettings = { ...DEFAULTS, ...state.settings, ...partial };
    let changed = false;
    for (const key of Object.keys(DEFAULTS)) {
      if (nextSettings[key] !== state.settings[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return; // Zero-cost dedup when storage.onChanged follows sendMessage

    state.settings = nextSettings;
    state.dark = resolveEffectiveDark();

    if (!state.settings.enabled) {
      applyDomAttributes();
      scheduleSaveFastCache();
      return;
    }

    if (state.settings.dynamicColor && state.currentVideoId && state.dynamicSeedHex) {
      schedulePalette(state.dynamicSeedHex, state.dynamicGlowRgb, false);
    } else {
      refreshActiveColor(false);
    }
  }

  function checkNavigation() {
    const nextUrl = location.href;
    const nextVideoId = getWatchVideoId(nextUrl);
    if (nextUrl !== state.lastUrl || nextVideoId !== state.currentVideoId) {
      state.lastUrl = nextUrl;
      refreshActiveColor(false);
    }
  }

  function initObservers() {
    // 1. Live OS / Chrome prefers-color-scheme listener
    if (systemDarkMq) {
      const onSystemChange = () => {
        if (state.settings.themeMode === 'system') {
          reconcileDarkMode();
        }
      };
      if (typeof systemDarkMq.addEventListener === 'function') {
        systemDarkMq.addEventListener('change', onSystemChange);
      } else if (typeof systemDarkMq.addListener === 'function') {
        systemDarkMq.addListener(onSystemChange);
      }
    }

    // 2. Reconcile immediately when returning to a background tab
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.settings.enabled) {
        reconcileDarkMode();
      }
    });

    // 3. Watch YouTube's own <html dark> changes
    darkObserver = new MutationObserver(() => {
      const domDark = document.documentElement.hasAttribute('dark');
      if (state.settings.themeMode === 'youtube' || !state.settings.enabled) {
        state.nativeYoutubeDark = domDark;
        if (state.settings.enabled) {
          reconcileDarkMode();
        }
      } else if (domDark !== state.dark) {
        state.nativeYoutubeDark = domDark;
        syncNativeDarkAttribute(state.dark, false);
      }
    });

    darkObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dark']
    });

    // 4. Watch YouTube Polymer SPA navigations
    window.addEventListener('yt-navigate-finish', checkNavigation, { passive: true });
    window.addEventListener('yt-page-data-updated', checkNavigation, { passive: true });
    window.addEventListener('popstate', checkNavigation, { passive: true });
    window.setInterval(checkNavigation, 1200);
  }

  function initMessaging() {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'sync') return;
      const patch = {};
      for (const key of Object.keys(changes)) {
        if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) {
          patch[key] = changes[key].newValue;
        }
      }
      if (Object.keys(patch).length > 0) {
        handleSettingsChanged(patch);
      }
    });

    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message) return false;

      if (message.type === 'YTMY_SETTINGS_UPDATE' && message.settings) {
        handleSettingsChanged(message.settings);
        sendResponse({ ok: true });
        return false;
      }

      if (message.type === 'YTMY_GET_PAGE_STATE') {
        sendResponse({
          ok: true,
          dark: state.dark,
          systemDark: isSystemDark(),
          nativeYoutubeDark: state.nativeYoutubeDark,
          videoId: state.currentVideoId,
          activeSeedHex: state.activeSeedHex,
          dynamicSeedHex: state.dynamicSeedHex,
          isWatchPage: Boolean(state.currentVideoId)
        });
        return false;
      }

      return false;
    });
  }

  function bootstrap() {
    // 1. Synchronous zero-FOUC hydration from localStorage
    const cached = loadFastCache();
    if (cached && cached.settings) {
      state.settings = { ...DEFAULTS, ...cached.settings };
    }
    state.dark = resolveEffectiveDark();
    if (state.settings.enabled) {
      schedulePalette((cached && cached.seedHex) || state.settings.seedColor, null, true);
    }

    initObservers();
    initMessaging();

    // 2. Authoritative load from chrome.storage.sync
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      state.settings = { ...DEFAULTS, ...stored };
      state.dark = resolveEffectiveDark();
      refreshActiveColor(false);
    });

    // 3. Ensure masthead & live style node sit cleanly once DOM is parsed
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        if (styleEl && document.head && styleEl.parentNode !== document.head) {
          document.head.appendChild(styleEl);
        }
        reconcileDarkMode();
      }, { once: true });
    }
  }

  bootstrap();
})();
