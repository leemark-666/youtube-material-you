(() => {
  'use strict';

  const CACHE_KEY = 'ytmy_fast_cache_v3';
  const STYLE_ID = 'ytmy-live-vars';
  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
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
    lastStyleSig: '',
    lastAttrSig: '',
    hydrated: false
  };

  let requestSeq = 0;
  let darkObserver = null;
  let styleEl = null;
  let pendingRaf = 0;
  let pendingRender = null;
  let cacheSaveTimer = 0;

  function isExtensionAlive() {
    try {
      return Boolean(chrome && chrome.runtime && chrome.runtime.id);
    } catch (_err) {
      return false;
    }
  }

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
        if (v && VIDEO_ID_RE.test(v)) return v;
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
            seedHex: state.activeSeedHex
          })
        );
      } catch (_err) {
        // ignore storage restrictions
      }
    }, 220);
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
    state.lastStyleSig = '';
  }

  // Align <html dark> & <ytd-masthead dark/.dark> cleanly for non-CSS YouTube JS/SVG edge cases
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
      masthead.classList.toggle('dark', shouldBeDark);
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
        root.removeAttribute('data-ytmy-mode');
        root.removeAttribute('data-ytmy-roundness');
        root.removeAttribute('data-ytmy-surface');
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

    const mode = s.themeMode || 'system';
    const surfaceStyle = s.surfaceStyle === 'glass' ? 'glass' : 'tonal';
    const attrSig = [
      mode,
      s.roundness,
      surfaceStyle,
      s.ambientGlow ? '1' : '0',
      s.hideShorts ? '1' : '0',
      s.hidePromos ? '1' : '0',
      s.rippleEnabled ? '1' : '0'
    ].join('|');

    if (attrSig !== state.lastAttrSig) {
      root.setAttribute('data-ytmy-enabled', 'true');
      root.setAttribute('data-ytmy-mode', mode);
      root.setAttribute('data-ytmy-roundness', s.roundness === 'expressive' ? 'expressive' : 'standard');
      root.setAttribute('data-ytmy-surface', surfaceStyle);
      root.setAttribute('data-ytmy-glow', s.ambientGlow ? 'true' : 'false');
      root.setAttribute('data-ytmy-hide-shorts', s.hideShorts ? 'true' : 'false');
      root.setAttribute('data-ytmy-hide-promos', s.hidePromos ? 'true' : 'false');
      RIPPLE.setEnabled(Boolean(s.rippleEnabled));
      state.lastAttrSig = attrSig;
    }

    if (mode === 'youtube') {
      syncNativeDarkAttribute(state.nativeYoutubeDark, true);
    } else {
      syncNativeDarkAttribute(state.dark, false);
    }
  }

  function commitPaletteNow(seedHex, overrideGlowRgb = null) {
    if (!state.settings.enabled) {
      applyDomAttributes();
      return;
    }

    const mode = state.settings.themeMode || 'system';
    const normalizedSeed = MONET.normalizeHex(seedHex, state.settings.seedColor);
    const styleSig = `${mode}|${state.settings.amoledDark ? 1 : 0}|${normalizedSeed}|${overrideGlowRgb || ''}`;
    state.activeSeedHex = normalizedSeed;

    // Only rewrite <style> when mode/amoled/seed actually changes — NEVER on OS light/dark flip!
    if (styleSig !== state.lastStyleSig) {
      const built = MONET.buildDualPaletteCss(normalizedSeed, {
        mode,
        amoled: state.settings.amoledDark,
        overrideGlowRgb,
        scope: 'html[data-ytmy-enabled="true"]'
      });
      const el = getOrCreateStyleEl();
      el.textContent = built.css;
      state.lastStyleSig = styleSig;
    }

    applyDomAttributes();
    scheduleSaveFastCache();
  }

  function schedulePalette(seedHex, overrideGlowRgb = null, options = {}) {
    const immediate = Boolean(options.immediate);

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

  function requestThumbnailColor(videoId, onDone) {
    if (!isExtensionAlive()) {
      onDone(null);
      return;
    }
    try {
      chrome.runtime.sendMessage(
        { type: 'EXTRACT_THUMBNAIL_COLOR', videoId },
        (response) => {
          if (chrome.runtime.lastError) {
            onDone(null);
            return;
          }
          if (response && response.ok && response.result && response.result.seedHex) {
            videoColorCache.set(videoId, response.result);
            onDone(response.result);
          } else {
            videoColorCache.set(videoId, null);
            onDone(null);
          }
        }
      );
    } catch (_err) {
      onDone(null);
    }
  }

  function prefetchVideoColor(videoId) {
    if (!state.settings.enabled || !state.settings.dynamicColor) return;
    if (!videoId || !VIDEO_ID_RE.test(videoId) || videoColorCache.has(videoId)) return;
    requestThumbnailColor(videoId, () => {});
  }

  function refreshActiveColor(options = {}) {
    const immediate = Boolean(options.immediate);
    const animateHue = Boolean(options.animateHue);

    if (!state.settings.enabled) {
      applyDomAttributes();
      return;
    }

    const videoId = getWatchVideoId();
    state.currentVideoId = videoId;

    if (!videoId || !state.settings.dynamicColor) {
      state.dynamicSeedHex = null;
      state.dynamicGlowRgb = null;
      schedulePalette(state.settings.seedColor, null, { immediate, animateHue });
      return;
    }

    // Instant <1ms apply from local per-tab cache
    if (videoColorCache.has(videoId)) {
      const cached = videoColorCache.get(videoId);
      if (cached && cached.seedHex) {
        state.dynamicSeedHex = cached.seedHex;
        state.dynamicGlowRgb = cached.glowRgb || null;
        schedulePalette(state.dynamicSeedHex, state.dynamicGlowRgb, { immediate, animateHue });
      } else {
        state.dynamicSeedHex = null;
        state.dynamicGlowRgb = null;
        schedulePalette(state.settings.seedColor, null, { immediate, animateHue });
      }
      return;
    }

    const mySeq = ++requestSeq;
    requestThumbnailColor(videoId, (result) => {
      if (mySeq !== requestSeq) return;
      if (result && result.seedHex) {
        state.dynamicSeedHex = result.seedHex;
        state.dynamicGlowRgb = result.glowRgb || null;
        schedulePalette(state.dynamicSeedHex, state.dynamicGlowRgb, { immediate: false, animateHue: true });
      } else {
        state.dynamicSeedHex = null;
        state.dynamicGlowRgb = null;
        schedulePalette(state.settings.seedColor, null, { immediate: false, animateHue: true });
      }
    });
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
    if (!changed) return;

    const onlySeedChanged = nextSettings.seedColor !== state.settings.seedColor &&
      nextSettings.themeMode === state.settings.themeMode &&
      nextSettings.amoledDark === state.settings.amoledDark;

    state.settings = nextSettings;
    state.dark = resolveEffectiveDark();

    if (!state.settings.enabled) {
      applyDomAttributes();
      scheduleSaveFastCache();
      return;
    }

    if (state.settings.dynamicColor && state.currentVideoId && state.dynamicSeedHex) {
      schedulePalette(state.dynamicSeedHex, state.dynamicGlowRgb, {
        immediate: !onlySeedChanged,
        animateHue: onlySeedChanged
      });
    } else {
      refreshActiveColor({
        immediate: !onlySeedChanged,
        animateHue: onlySeedChanged
      });
    }
  }

  function checkNavigation() {
    const nextUrl = location.href;
    const nextVideoId = getWatchVideoId(nextUrl);
    if (nextUrl !== state.lastUrl || nextVideoId !== state.currentVideoId) {
      state.lastUrl = nextUrl;
      refreshActiveColor({ immediate: false, animateHue: true });
    }
  }

  function initObservers() {
    // 1. Visual theme ALREADY flips at 0ms via pure CSS @media (prefers-color-scheme: dark);
    //    this listener ONLY keeps <html dark> / <ytd-masthead dark> aligned immediately with zero CSS rewrite!
    if (systemDarkMq) {
      const onSystemChange = () => {
        if (!state.settings.enabled) return;
        const nextDark = resolveEffectiveDark();
        state.dark = nextDark;
        if ((state.settings.themeMode || 'system') === 'system') {
          syncNativeDarkAttribute(nextDark, false);
        }
      };
      if (typeof systemDarkMq.addEventListener === 'function') {
        systemDarkMq.addEventListener('change', onSystemChange);
      } else if (typeof systemDarkMq.addListener === 'function') {
        systemDarkMq.addListener(onSystemChange);
      }
    }

    // 2. Align immediately when returning to a tab or refocusing Chrome
    const syncOnFocus = () => {
      if (document.hidden || !state.settings.enabled) return;
      const nextDark = resolveEffectiveDark();
      state.dark = nextDark;
      if ((state.settings.themeMode || 'system') !== 'youtube') {
        syncNativeDarkAttribute(nextDark, false);
      }
    };
    document.addEventListener('visibilitychange', syncOnFocus);
    window.addEventListener('focus', syncOnFocus, { passive: true });

    // 3. Watch YouTube's own <html dark> mutations
    darkObserver = new MutationObserver(() => {
      const domDark = document.documentElement.hasAttribute('dark');
      const mode = state.settings.themeMode || 'system';
      if (mode === 'youtube' || !state.settings.enabled) {
        state.nativeYoutubeDark = domDark;
        state.dark = resolveEffectiveDark();
      } else if (domDark !== state.dark) {
        state.nativeYoutubeDark = domDark;
        syncNativeDarkAttribute(state.dark, false);
      }
    });

    darkObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dark']
    });

    // 4. Prefetch thumbnail color early on hover intent (120ms) & yt-navigate-start
    let hoverTimer = 0;
    let lastHoveredVid = null;
    document.addEventListener('pointerover', (event) => {
      if (!state.settings.enabled || !state.settings.dynamicColor) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest('a[href*="/watch?v="]');
      if (!link) return;
      const vid = getWatchVideoId(link.href);
      if (!vid || vid === lastHoveredVid || videoColorCache.has(vid)) return;
      if (hoverTimer) window.clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(() => {
        hoverTimer = 0;
        lastHoveredVid = vid;
        prefetchVideoColor(vid);
      }, 120);
    }, { passive: true });

    window.addEventListener('yt-navigate-start', (event) => {
      try {
        const nextVid = event && event.detail && event.detail.endpoint &&
          event.detail.endpoint.watchEndpoint && event.detail.endpoint.watchEndpoint.videoId;
        if (nextVid) {
          prefetchVideoColor(nextVid);
        }
      } catch (_err) {
        // ignore unexpected event shape
      }
    }, { passive: true });

    window.addEventListener('yt-navigate-finish', checkNavigation, { passive: true });
    window.addEventListener('yt-page-data-updated', checkNavigation, { passive: true });
    window.addEventListener('popstate', checkNavigation, { passive: true });

    // Lightweight fallback only while tab is visible (0% CPU in background tabs)
    window.setInterval(() => {
      if (!document.hidden) {
        checkNavigation();
      }
    }, 1800);
  }

  function initMessaging() {
    if (!isExtensionAlive()) return;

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
          dark: resolveEffectiveDark(),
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
    // 1. Synchronous zero-FOUC dual-palette hydration at document_start
    const cached = loadFastCache();
    if (cached && cached.settings) {
      state.settings = { ...DEFAULTS, ...cached.settings };
    }
    state.dark = resolveEffectiveDark();
    if (state.settings.enabled) {
      commitPaletteNow((cached && cached.seedHex) || state.settings.seedColor, null, false);
    }

    initObservers();
    initMessaging();

    // 2. Authoritative load from chrome.storage.sync
    if (isExtensionAlive()) {
      chrome.storage.sync.get(DEFAULTS, (stored) => {
        if (chrome.runtime.lastError) return;
        state.settings = { ...DEFAULTS, ...stored };
        state.dark = resolveEffectiveDark();
        refreshActiveColor({ immediate: true, animateHue: false });
        state.hydrated = true;
      });
    } else {
      state.hydrated = true;
    }

    // 3. Move live style node into <head> and sync masthead once DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        if (styleEl && document.head && styleEl.parentNode !== document.head) {
          document.head.appendChild(styleEl);
        }
        if (state.settings.enabled && (state.settings.themeMode || 'system') !== 'youtube') {
          syncNativeDarkAttribute(resolveEffectiveDark(), false);
        }
      }, { once: true });
    }
  }

  bootstrap();
})();
