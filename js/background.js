'use strict';

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const MAX_CACHE_ENTRIES = 80;
const FETCH_TIMEOUT_MS = 2500;
const SESSION_CACHE_KEY = 'ytmy_thumb_lru_v1';
const colorCache = new Map();
const inFlight = new Map();
let sessionSaveTimer = 0;

// Hydrate LRU cache from chrome.storage.session so MV3 Service Worker sleep never loses warm colors
const sessionHydrated = (async () => {
  try {
    if (!chrome.storage || !chrome.storage.session) return;
    const stored = await chrome.storage.session.get(SESSION_CACHE_KEY);
    const entries = stored && stored[SESSION_CACHE_KEY];
    if (Array.isArray(entries)) {
      for (const item of entries) {
        if (Array.isArray(item) && typeof item[0] === 'string' && !colorCache.has(item[0])) {
          colorCache.set(item[0], item[1]);
        }
      }
    }
  } catch (_err) {
    // ignore if session storage unavailable
  }
})();

function scheduleSessionPersist() {
  if (!chrome.storage || !chrome.storage.session) return;
  if (sessionSaveTimer) clearTimeout(sessionSaveTimer);
  sessionSaveTimer = setTimeout(() => {
    sessionSaveTimer = 0;
    try {
      chrome.storage.session.set({
        [SESSION_CACHE_KEY]: Array.from(colorCache.entries())
      });
    } catch (_err) {
      // ignore quota errors
    }
  }, 300);
}

function setCache(videoId, value) {
  if (colorCache.has(videoId)) {
    colorCache.delete(videoId);
  }
  colorCache.set(videoId, value);
  if (colorCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = colorCache.keys().next().value;
    colorCache.delete(oldestKey);
  }
  scheduleSessionPersist();
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (h < 60) {
    rn = c; gn = x; bn = 0;
  } else if (h < 120) {
    rn = x; gn = c; bn = 0;
  } else if (h < 180) {
    rn = 0; gn = c; bn = x;
  } else if (h < 240) {
    rn = 0; gn = x; bn = c;
  } else if (h < 300) {
    rn = x; gn = 0; bn = c;
  } else {
    rn = c; gn = 0; bn = x;
  }

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255)
  };
}

function rgbToHex(r, g, b) {
  const toHex = (n) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Monet-inspired hue-bucket dominant color scorer
function extractSeedFromImageData(imageData, width, height) {
  const data = imageData.data;
  const BUCKETS = 24;
  const buckets = Array.from({ length: BUCKETS }, () => ({
    score: 0,
    rSum: 0,
    gSum: 0,
    bSum: 0,
    weightSum: 0
  }));

  // Crop outer border slightly to avoid black letterbox bars
  const xStart = Math.floor(width * 0.06);
  const xEnd = Math.ceil(width * 0.94);
  const yStart = Math.floor(height * 0.10);
  const yEnd = Math.ceil(height * 0.90);

  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3];
      if (a < 128) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const { h, s, l } = rgbToHsl(r, g, b);

      // Ignore shadows, blown highlights, and muddy grays
      if (l < 0.13 || l > 0.91 || s < 0.16) continue;

      const lightnessWeight = Math.max(0.12, 1 - Math.abs(l - 0.50) * 1.45);
      const chromaWeight = s * s;
      const weight = chromaWeight * lightnessWeight;

      const bucketIdx = Math.floor((h % 360) / (360 / BUCKETS)) % BUCKETS;
      const bucket = buckets[bucketIdx];
      bucket.score += weight;
      bucket.rSum += r * weight;
      bucket.gSum += g * weight;
      bucket.bSum += b * weight;
      bucket.weightSum += weight;
    }
  }

  // Smooth scores across adjacent hue buckets (+/- 15 deg) for stability
  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < BUCKETS; i++) {
    const prev = buckets[(i + BUCKETS - 1) % BUCKETS];
    const curr = buckets[i];
    const next = buckets[(i + 1) % BUCKETS];
    const smoothed = curr.score + 0.35 * (prev.score + next.score);
    if (smoothed > bestScore) {
      bestScore = smoothed;
      bestIdx = i;
    }
  }

  if (bestIdx === -1 || buckets[bestIdx].weightSum < 0.35) {
    return null;
  }

  const chosen = buckets[bestIdx];
  const avgR = chosen.rSum / chosen.weightSum;
  const avgG = chosen.gSum / chosen.weightSum;
  const avgB = chosen.bSum / chosen.weightSum;

  // Normalize extracted seed into a pleasant Material You chroma/lightness band
  const hsl = rgbToHsl(avgR, avgG, avgB);
  const refinedS = Math.min(0.82, Math.max(0.42, hsl.s));
  const refinedL = Math.min(0.58, Math.max(0.42, hsl.l));
  const refined = hslToRgb(hsl.h, refinedS, refinedL);

  return {
    seedHex: rgbToHex(refined.r, refined.g, refined.b),
    glowRgb: `${refined.r}, ${refined.g}, ${refined.b}`
  };
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'force-cache', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchThumbnailColor(videoId) {
  if (!VIDEO_ID_RE.test(videoId)) {
    return null;
  }

  await sessionHydrated;

  if (colorCache.has(videoId)) {
    const cached = colorCache.get(videoId);
    setCache(videoId, cached);
    return cached;
  }

  if (inFlight.has(videoId)) {
    return inFlight.get(videoId);
  }

  const job = (async () => {
    // default.jpg (120x90, ~2-3KB) downloads ~5x faster than mqdefault.jpg with identical dominant hue
    const urls = [
      `https://i.ytimg.com/vi/${videoId}/default.jpg`,
      `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
    ];

    for (const url of urls) {
      try {
        const response = await fetchWithTimeout(url, FETCH_TIMEOUT_MS);
        if (!response.ok) continue;

        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        const width = 32;
        const height = 24;
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();

        const imageData = ctx.getImageData(0, 0, width, height);
        const result = extractSeedFromImageData(imageData, width, height);
        setCache(videoId, result);
        return result;
      } catch (_err) {
        // Try fallback resolution or gracefully return null
      }
    }

    setCache(videoId, null);
    return null;
  })();

  inFlight.set(videoId, job);
  try {
    return await job;
  } finally {
    inFlight.delete(videoId);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'EXTRACT_THUMBNAIL_COLOR') {
    return false;
  }

  fetchThumbnailColor(message.videoId)
    .then((result) => sendResponse({ ok: true, result }))
    .catch(() => sendResponse({ ok: false, result: null }));

  return true; // keep message channel open for async response
});
