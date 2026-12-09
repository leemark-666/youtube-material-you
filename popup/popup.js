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
    appRoot: document.getElementById('appRoot'),
    enabledToggle: document.getElementById('enabledToggle'),
    previewStage: document.getElementById('previewStage'),
    dynamicColorTile: document.getElementById('dynamicColorTile'),
    amoledDarkTile: document.getElementById('amoledDarkTile'),
    ambientGlowTile: document.getElementById('ambientGlowTile'),
    rippleTile: document.getElementById('rippleTile'),
    hideShortsChip: document.getElementById('hideShortsChip'),
    hidePromosChip: document.getElementById('hidePromosChip'),
    controlsContainer: document.getElementById('controlsContainer'),
    swatchGrid: document.getElementById('swatchGrid'),
    seedHexText: document.getElementById('seedHexText'),
    liveStatusText: document.getElementById('liveStatusText'),
    liveColorChip: document.getElementById('liveColorChip'),
    liveColorDot: document.getElementById('liveColorDot'),
    liveColorLabel: document.getElementById('liveColorLabel'),
    copyToast: document.getElementById('copyToast'),
    resetBtn: document.getElementById('resetBtn'),
    resetBtnText: document.getElementById('resetBtnText'),
    themeModeButtons: Array.from(document.querySelectorAll('.theme-mode-btn')),
    roundnessButtons: Array.from(document.querySelectorAll('.roundness-btn')),
    surfaceStyleButtons: Array.from(document.querySelectorAll('.surface-style-btn'))
  };

  let customColorInput = null;
  let storageDebounceTimer = 0;
  let broadcastRaf = 0;
  let popupStyleEl = null;
  let copyTimer = 0;
  let resetTimer = 0;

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
      youtube: `YouTube · ${effectiveDark ? '深色' : '浅色'}`,
      light: '固定浅色模式',
      dark: '固定深色模式'
    };

    if (!settings.enabled) {
      els.liveStatusText.textContent = '已暂停美化 · 原生模式';
    } else if (settings.dynamicColor && pageState.isWatchPage && pageState.dynamicSeedHex) {
      els.liveStatusText.textContent = `封面取色中 · ${effectiveDark ? '深色' : '浅色'}`;
    } else {
      const modeText = modeLabels[mode] || modeLabels.system;
      els.liveStatusText.textContent = effectiveDark && settings.amoledDark
        ? `${modeText} · AMOLED`
        : modeText;
    }
  }

  function createCheckSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '9');
    svg.setAttribute('height', '9');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '3.2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M20 6 9 17l-5-5');
    svg.appendChild(path);
    return svg;
  }

  function createPlusSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 5v14M5 12h14');
    svg.appendChild(path);
    return svg;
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
      check.appendChild(createCheckSvg());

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
    inner.appendChild(createPlusSvg());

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

  function syncTileState(tileEl, active) {
    const isOn = Boolean(active);
    tileEl.classList.toggle('is-active', isOn);
    tileEl.setAttribute('aria-checked', String(isOn));
    const stateLabel = tileEl.querySelector('.qs-state');
    if (stateLabel) {
      stateLabel.textContent = isOn ? '已开启' : '已关闭';
    }
  }

  function syncChipState(chipEl, active) {
    const isOn = Boolean(active);
    chipEl.classList.toggle('is-active', isOn);
    chipEl.setAttribute('aria-checked', String(isOn));
  }

  function syncUi() {
    const enabled = Boolean(settings.enabled);
    const surfaceStyle = settings.surfaceStyle === 'glass' ? 'glass' : 'tonal';
    const roundness = settings.roundness === 'expressive' ? 'expressive' : 'standard';

    els.enabledToggle.checked = enabled;
    els.appRoot.classList.toggle('is-master-off', !enabled);
    els.appRoot.classList.toggle('is-glass', surfaceStyle === 'glass');
    els.controlsContainer.classList.toggle('is-disabled', !enabled);

    els.previewStage.setAttribute('data-roundness', roundness);
    els.previewStage.setAttribute('data-glow', settings.ambientGlow ? 'true' : 'false');
    els.previewStage.setAttribute('data-surface', surfaceStyle);

    syncTileState(els.dynamicColorTile, settings.dynamicColor);
    syncTileState(els.amoledDarkTile, settings.amoledDark);
    syncTileState(els.ambientGlowTile, settings.ambientGlow);
    syncTileState(els.rippleTile, settings.rippleEnabled);

    syncChipState(els.hideShortsChip, settings.hideShorts);
    syncChipState(els.hidePromosChip, settings.hidePromos);

    for (const btn of els.themeModeButtons) {
      btn.classList.toggle('is-active', btn.dataset.themeMode === (settings.themeMode || 'system'));
    }

    for (const btn of els.roundnessButtons) {
      btn.classList.toggle('is-active', btn.dataset.roundness === roundness);
    }

    for (const btn of els.surfaceStyleButtons) {
      btn.classList.toggle('is-active', btn.dataset.surfaceStyle === surfaceStyle);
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

    els.dynamicColorTile.addEventListener('click', () => updateSettings({ dynamicColor: !settings.dynamicColor }));
    els.amoledDarkTile.addEventListener('click', () => updateSettings({ amoledDark: !settings.amoledDark }));
    els.ambientGlowTile.addEventListener('click', () => updateSettings({ ambientGlow: !settings.ambientGlow }));
    els.rippleTile.addEventListener('click', () => updateSettings({ rippleEnabled: !settings.rippleEnabled }));

    els.hideShortsChip.addEventListener('click', () => updateSettings({ hideShorts: !settings.hideShorts }));
    els.hidePromosChip.addEventListener('click', () => updateSettings({ hidePromos: !settings.hidePromos }));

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

    for (const btn of els.surfaceStyleButtons) {
      btn.addEventListener('click', () => {
        updateSettings({ surfaceStyle: btn.dataset.surfaceStyle });
      });
    }

    els.liveColorChip.addEventListener('click', async () => {
      const hex = els.liveColorLabel.textContent || '#4285F4';
      try {
        await navigator.clipboard.writeText(hex);
        els.copyToast.textContent = '已复制';
        if (copyTimer) window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(() => {
          els.copyToast.textContent = '';
          copyTimer = 0;
        }, 1400);
      } catch (_err) {
        // ignore clipboard permission issues
      }
    });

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
      els.resetBtnText.textContent = '已恢复';
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        els.resetBtnText.textContent = '恢复默认';
        resetTimer = 0;
      }, 1400);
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
