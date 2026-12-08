(() => {
  'use strict';

  const DEFAULTS = globalThis.YTMY_DEFAULTS;
  const PRESETS = globalThis.YTMY_PRESETS;
  const MONET = globalThis.YTMY_MONET;

  const systemDarkMq =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  let settings = { ...DEFAULTS };
  let pageState = {
    systemDark: Boolean(systemDarkMq && systemDarkMq.matches),
    nativeYoutubeDark: Boolean(systemDarkMq && systemDarkMq.matches),
    activeSeedHex: DEFAULTS.seedColor,
    dynamicSeedHex: null,
    isWatchPage: false
  };

  const els = {
    enabledToggle: document.getElementById('enabledToggle'),
    dynamicColorToggle: document.getElementById('dynamicColorToggle'),
    amoledDarkToggle: document.getElementById('amoledDarkToggle'),
    rippleToggle: document.getElementById('rippleToggle'),
    ambientGlowToggle: document.getElementById('ambientGlowToggle'),
    hideShortsToggle: document.getElementById('hideShortsToggle'),
    hidePromosToggle: document.getElementById('hidePromosToggle'),
    controlsContainer: document.getElementById('controlsContainer'),
    swatchGrid: document.getElementById('swatchGrid'),
    seedHexText: document.getElementById('seedHexText'),
    liveStatusText: document.getElementById('liveStatusText'),
    liveColorDot: document.getElementById('liveColorDot'),
    liveColorLabel: document.getElementById('liveColorLabel'),
    resetBtn: document.getElementById('resetBtn'),
    themeModeButtons: Array.from(document.querySelectorAll('.theme-mode-btn')),
    roundnessButtons: Array.from(document.querySelectorAll('.roundness-btn'))
  };

  let customColorInput = null;
  let storageDebounceTimer = 0;
  let broadcastRaf = 0;
  let popupStyleEl = null;

  function resolvePopupDark() {
    const mode = settings.themeMode || 'system';
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    if (mode === 'youtube') return pageState.nativeYoutubeDark;
    return pageState.systemDark;
  }

  function applyPopupTheme() {
    const mode = settings.themeMode || 'system';
    const effectiveDark = resolvePopupDark();
    const effectiveSeed =
      settings.dynamicColor && pageState.dynamicSeedHex
        ? pageState.dynamicSeedHex
        : settings.seedColor;

    // Emit dual-palette @media (prefers-color-scheme: dark) CSS so popup also flips at 0ms
    const popupMode = mode === 'youtube' ? (pageState.nativeYoutubeDark ? 'dark' : 'light') : mode;
    const built = MONET.buildDualPaletteCss(effectiveSeed, {
      mode: popupMode,
      amoled: settings.amoledDark,
      scope: ':root'
    });

    if (!popupStyleEl) {
      popupStyleEl = document.createElement('style');
      popupStyleEl.id = 'ytmy-popup-vars';
      document.head.appendChild(popupStyleEl);
    }
    popupStyleEl.textContent = built.css;

    els.liveColorDot.style.backgroundColor = built.seedHex;
    els.liveColorLabel.textContent = built.seedHex.toUpperCase();
    els.seedHexText.textContent = MONET.normalizeHex(settings.seedColor).toUpperCase();

    const modeLabels = {
      system: `跟随系统 · ${effectiveDark ? '深色' : '浅色'}`,
      youtube: `YouTube 外观 · ${effectiveDark ? '深色' : '浅色'}`,
      light: '固定浅色模式',
      dark: '固定深色模式'
    };

    if (!settings.enabled) {
      els.liveStatusText.textContent = '已暂停美化 · 原生模式';
    } else if (settings.dynamicColor && pageState.isWatchPage && pageState.dynamicSeedHex) {
      els.liveStatusText.textContent = `莫奈取色 · ${effectiveDark ? '深色' : '浅色'}`;
    } else {
      const modeText = modeLabels[mode] || modeLabels.system;
      els.liveStatusText.textContent = effectiveDark && settings.amoledDark
        ? `${modeText} · AMOLED`
        : modeText;
    }
  }

  function renderSwatches() {
    els.swatchGrid.innerHTML = '';
    const activeSeed = MONET.normalizeHex(settings.seedColor);

    for (const preset of PRESETS) {
      const preview = MONET.generateTheme(preset.hex, { dark: false });
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.title = `${preset.name} (${preset.hex})`;
      btn.setAttribute('aria-label', preset.name);
      if (MONET.normalizeHex(preset.hex) === activeSeed) {
        btn.classList.add('is-active');
      }

      const pie = document.createElement('span');
      pie.className = 'swatch-pie';

      const top = document.createElement('span');
      top.className = 'top';
      top.style.backgroundColor = preview.cssVars['--m3-primary'];

      const bl = document.createElement('span');
      bl.style.backgroundColor = preview.cssVars['--m3-primary-container'];

      const br = document.createElement('span');
      br.style.backgroundColor = preview.cssVars['--m3-tertiary-container'];

      pie.append(top, bl, br);

      const check = document.createElement('span');
      check.className = 'swatch-check';
      check.textContent = '✓';

      btn.append(pie, check);
      btn.addEventListener('click', () => {
        updateSettings({ seedColor: preset.hex });
      });

      els.swatchGrid.appendChild(btn);
    }

    // Custom Color Picker Swatch
    const customWrap = document.createElement('label');
    customWrap.className = 'custom-picker-wrap';
    customWrap.title = '自定义莫奈种子色';

    const inner = document.createElement('span');
    inner.className = 'custom-picker-inner';
    inner.textContent = '+';

    customColorInput = document.createElement('input');
    customColorInput.type = 'color';
    customColorInput.value = activeSeed;
    customColorInput.setAttribute('aria-label', '自定义种子色');
    customColorInput.addEventListener('input', (e) => {
      updateSettings({ seedColor: e.target.value }, { throttle: true });
    });
    customColorInput.addEventListener('change', (e) => {
      updateSettings({ seedColor: e.target.value });
    });

    customWrap.append(inner, customColorInput);
    els.swatchGrid.appendChild(customWrap);
  }

  function syncUi() {
    els.enabledToggle.checked = Boolean(settings.enabled);
    els.dynamicColorToggle.checked = Boolean(settings.dynamicColor);
    els.amoledDarkToggle.checked = Boolean(settings.amoledDark);
    els.rippleToggle.checked = Boolean(settings.rippleEnabled);
    els.ambientGlowToggle.checked = Boolean(settings.ambientGlow);
    els.hideShortsToggle.checked = Boolean(settings.hideShorts);
    els.hidePromosToggle.checked = Boolean(settings.hidePromos);

    els.controlsContainer.classList.toggle('is-disabled', !settings.enabled);

    for (const btn of els.themeModeButtons) {
      btn.classList.toggle('is-active', btn.dataset.themeMode === (settings.themeMode || 'system'));
    }

    for (const btn of els.roundnessButtons) {
      btn.classList.toggle('is-active', btn.dataset.roundness === settings.roundness);
    }

    const activeSeed = MONET.normalizeHex(settings.seedColor);
    const swatchButtons = els.swatchGrid.querySelectorAll('.swatch-btn');
    swatchButtons.forEach((btn, idx) => {
      const preset = PRESETS[idx];
      if (!preset) return;
      btn.classList.toggle('is-active', MONET.normalizeHex(preset.hex) === activeSeed);
    });
    if (customColorInput) {
      customColorInput.value = activeSeed;
    }

    applyPopupTheme();
  }

  function broadcastToYouTubeTabs(nextSettings) {
    chrome.tabs.query({ url: 'https://www.youtube.com/*' }, (tabs) => {
      if (chrome.runtime.lastError || !Array.isArray(tabs)) return;
      for (const tab of tabs) {
        if (typeof tab.id !== 'number') continue;
        chrome.tabs.sendMessage(
          tab.id,
          { type: 'YTMY_SETTINGS_UPDATE', settings: nextSettings },
          () => {
            // Ignore tabs where content script is not yet injected
            void chrome.runtime.lastError;
          }
        );
      }
    });
  }

  function updateSettings(patch, options = {}) {
    settings = { ...DEFAULTS, ...settings, ...patch };
    syncUi();

    if (options.throttle) {
      if (!broadcastRaf) {
        broadcastRaf = window.requestAnimationFrame(() => {
          broadcastRaf = 0;
          broadcastToYouTubeTabs(settings);
        });
      }
      if (storageDebounceTimer) {
        window.clearTimeout(storageDebounceTimer);
      }
      storageDebounceTimer = window.setTimeout(() => {
        storageDebounceTimer = 0;
        chrome.storage.sync.set(settings);
      }, 140);
      return;
    }

    if (storageDebounceTimer) {
      window.clearTimeout(storageDebounceTimer);
      storageDebounceTimer = 0;
    }
    broadcastToYouTubeTabs(settings);
    chrome.storage.sync.set(settings);
  }

  function queryActiveTabState() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (chrome.runtime.lastError || !tabs || !tabs[0] || typeof tabs[0].id !== 'number') {
        return;
      }
      chrome.tabs.sendMessage(tabs[0].id, { type: 'YTMY_GET_PAGE_STATE' }, (resp) => {
        if (chrome.runtime.lastError || !resp || !resp.ok) return;
        pageState = {
          systemDark: typeof resp.systemDark === 'boolean' ? resp.systemDark : pageState.systemDark,
          nativeYoutubeDark: typeof resp.nativeYoutubeDark === 'boolean' ? resp.nativeYoutubeDark : Boolean(resp.dark),
          activeSeedHex: resp.activeSeedHex || settings.seedColor,
          dynamicSeedHex: resp.dynamicSeedHex || null,
          isWatchPage: Boolean(resp.isWatchPage)
        };
        applyPopupTheme();
      });
    });
  }

  function bindEvents() {
    els.enabledToggle.addEventListener('change', (e) => updateSettings({ enabled: e.target.checked }));
    els.dynamicColorToggle.addEventListener('change', (e) => updateSettings({ dynamicColor: e.target.checked }));
    els.amoledDarkToggle.addEventListener('change', (e) => updateSettings({ amoledDark: e.target.checked }));
    els.rippleToggle.addEventListener('change', (e) => updateSettings({ rippleEnabled: e.target.checked }));
    els.ambientGlowToggle.addEventListener('change', (e) => updateSettings({ ambientGlow: e.target.checked }));
    els.hideShortsToggle.addEventListener('change', (e) => updateSettings({ hideShorts: e.target.checked }));
    els.hidePromosToggle.addEventListener('change', (e) => updateSettings({ hidePromos: e.target.checked }));

    for (const btn of els.themeModeButtons) {
      btn.addEventListener('click', () => {
        updateSettings({ themeMode: btn.dataset.themeMode });
      });
    }

    for (const btn of els.roundnessButtons) {
      btn.addEventListener('click', () => {
        updateSettings({ roundness: btn.dataset.roundness });
      });
    }

    if (systemDarkMq) {
      const onSystemThemeChange = (e) => {
        pageState.systemDark = Boolean(e.matches);
        applyPopupTheme();
      };
      if (typeof systemDarkMq.addEventListener === 'function') {
        systemDarkMq.addEventListener('change', onSystemThemeChange);
      } else if (typeof systemDarkMq.addListener === 'function') {
        systemDarkMq.addListener(onSystemThemeChange);
      }
    }

    els.resetBtn.addEventListener('click', () => {
      updateSettings({ ...DEFAULTS });
    });
  }

  function init() {
    renderSwatches();
    bindEvents();
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      syncUi();
      queryActiveTabState();
    });
  }

  init();
})();
