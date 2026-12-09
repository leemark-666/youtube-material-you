(() => {
  'use strict';

  const TARGET_SELECTOR = [
    'button',
    '.ytSpecButtonShapeNextHost',
    'yt-button-shape a',
    '.ytChipShapeChip',
    'yt-chip-cloud-chip-renderer:not(:has(.ytChipShapeChip))',
    '.ytSuggestionComponentSuggestion',
    'ytd-guide-entry-renderer a#endpoint',
    'ytd-mini-guide-entry-renderer a#endpoint',
    'tp-yt-paper-item',
    'ytd-menu-service-item-renderer',
    'ytd-toggle-menu-service-item-renderer',
    'ytd-compact-link-renderer a#endpoint',
    'a.ytLockupViewModelContentImage',
    'ytd-thumbnail a#thumbnail',
    '.ytmy-ripple-target'
  ].join(', ');

  const IGNORE_INSIDE = '.html5-video-player, .ytp-chrome-bottom, .ytp-progress-bar-container, input, textarea';

  let isEnabled = false;
  let listenerAttached = false;

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function findRippleHost(rawTarget) {
    if (!(rawTarget instanceof Element)) return null;
    if (rawTarget.closest(IGNORE_INSIDE)) return null;

    const host = rawTarget.closest(TARGET_SELECTOR);
    if (!host) return null;
    if (host.hasAttribute('disabled') || host.getAttribute('aria-disabled') === 'true') {
      return null;
    }

    const rect = host.getBoundingClientRect();
    if (rect.width < 14 || rect.height < 14 || rect.width > 960 || rect.height > 640) {
      return null;
    }
    return { host, rect };
  }

  function spawnRipple(event) {
    if (!isEnabled || event.button !== 0 || prefersReducedMotion()) return;
    if (!document.body) return;

    const found = findRippleHost(event.target);
    if (!found) return;

    const { host, rect } = found;
    const style = window.getComputedStyle(host);
    const radius = style.borderRadius || '12px';

    // Non-invasive fixed clipped overlay: never mutates YouTube's Polymer DOM children
    const overlay = document.createElement('span');
    overlay.className = 'ytmy-ripple-overlay';
    overlay.style.left = `${rect.left}px`;
    overlay.style.top = `${rect.top}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;
    overlay.style.borderRadius = radius;

    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const maxDistX = Math.max(localX, rect.width - localX);
    const maxDistY = Math.max(localY, rect.height - localY);
    const diameter = Math.hypot(maxDistX, maxDistY) * 2.15;

    const wave = document.createElement('span');
    wave.className = 'ytmy-ripple-wave';
    wave.style.width = `${diameter}px`;
    wave.style.height = `${diameter}px`;
    wave.style.left = `${localX - diameter / 2}px`;
    wave.style.top = `${localY - diameter / 2}px`;

    overlay.appendChild(wave);
    document.body.appendChild(overlay);

    let released = false;
    let removed = false;
    let releaseDelayTimer = 0;
    let autoFadeTimer = 0;
    let removeTimer = 0;
    let hardRemoveTimer = 0;

    const detachListeners = () => {
      window.removeEventListener('pointerup', onRelease, true);
      window.removeEventListener('pointercancel', onRelease, true);
      window.removeEventListener('wheel', fadeOut, true);
      window.removeEventListener('scroll', fadeOut, true);
    };

    const removeOverlay = () => {
      if (removed) return;
      removed = true;
      detachListeners();
      if (releaseDelayTimer) window.clearTimeout(releaseDelayTimer);
      if (autoFadeTimer) window.clearTimeout(autoFadeTimer);
      if (removeTimer) window.clearTimeout(removeTimer);
      if (hardRemoveTimer) window.clearTimeout(hardRemoveTimer);
      overlay.remove();
    };

    function fadeOut() {
      if (released) return;
      released = true;
      detachListeners();
      wave.classList.add('ytmy-ripple-fade');
      removeTimer = window.setTimeout(removeOverlay, 280);
    }

    function onRelease() {
      detachListeners();
      releaseDelayTimer = window.setTimeout(fadeOut, 90);
    }

    window.requestAnimationFrame(() => {
      if (!removed) {
        wave.classList.add('ytmy-ripple-expand');
      }
    });

    window.addEventListener('pointerup', onRelease, true);
    window.addEventListener('pointercancel', onRelease, true);
    window.addEventListener('wheel', fadeOut, { capture: true, passive: true });
    window.addEventListener('scroll', fadeOut, { capture: true, passive: true });
    autoFadeTimer = window.setTimeout(fadeOut, 440);
    hardRemoveTimer = window.setTimeout(removeOverlay, 860);
  }

  function setEnabled(next) {
    isEnabled = Boolean(next);
    if (isEnabled && !listenerAttached) {
      document.addEventListener('pointerdown', spawnRipple, { capture: true, passive: true });
      listenerAttached = true;
    }
  }

  globalThis.YTMY_RIPPLE = Object.freeze({
    setEnabled,
    isEnabled: () => isEnabled
  });
})();
