(() => {
  'use strict';

  const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function normalizeHex(hex, fallback = '#4285F4') {
    if (typeof hex !== 'string') return fallback;
    const match = hex.trim().match(HEX_RE);
    if (!match) return fallback;
    let raw = match[1];
    if (raw.length === 3) {
      raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
    }
    return '#' + raw.toLowerCase();
  }

  function hexToRgb(hex) {
    const clean = normalizeHex(hex).slice(1);
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToHex({ r, g, b }) {
    const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function rgbTuple({ r, g, b }) {
    return `${clamp(Math.round(r), 0, 255)}, ${clamp(Math.round(g), 0, 255)}, ${clamp(Math.round(b), 0, 255)}`;
  }

  function srgbToLinear(c) {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(v) {
    const clamped = clamp(v, 0, 1);
    const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return clamp(Math.round(s * 255), 0, 255);
  }

  // Oklab / OKLCH conversions (Björn Ottosson's perceptual color space)
  function rgbToOklch({ r, g, b }) {
    const lr = srgbToLinear(r);
    const lg = srgbToLinear(g);
    const lb = srgbToLinear(b);

    const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

    const l_ = Math.cbrt(l);
    const m_ = Math.cbrt(m);
    const s_ = Math.cbrt(s);

    const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
    const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
    const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

    const C = Math.sqrt(a * a + bVal * bVal);
    let H = (Math.atan2(bVal, a) * 180) / Math.PI;
    if (H < 0) H += 360;
    return { L, C, H };
  }

  function oklchToLinearRgb(L, C, H) {
    const rad = (H * Math.PI) / 180;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);

    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    return {
      lr: +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      lg: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      lb: -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    };
  }

  function inSrgbGamut({ lr, lg, lb }) {
    const eps = 0.0005;
    return (
      lr >= -eps && lr <= 1 + eps &&
      lg >= -eps && lg <= 1 + eps &&
      lb >= -eps && lb <= 1 + eps
    );
  }

  // Smooth chroma-preserving gamut clamp (keeps hue & lightness intact)
  function oklchToRgb(L, C, H) {
    const safeL = clamp(L, 0, 1);
    const safeH = ((H % 360) + 360) % 360;
    let lin = oklchToLinearRgb(safeL, Math.max(0, C), safeH);

    if (!inSrgbGamut(lin) && C > 0) {
      let lo = 0;
      let hi = C;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) * 0.5;
        const candidate = oklchToLinearRgb(safeL, mid, safeH);
        if (inSrgbGamut(candidate)) {
          lo = mid;
          lin = candidate;
        } else {
          hi = mid;
        }
      }
    }

    return {
      r: linearToSrgb(lin.lr),
      g: linearToSrgb(lin.lg),
      b: linearToSrgb(lin.lb)
    };
  }

  function relativeLuminance({ r, g, b }) {
    return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
  }

  function contrastRatio(rgbA, rgbB) {
    const l1 = relativeLuminance(rgbA);
    const l2 = relativeLuminance(rgbB);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  // Adjust foreground lightness along the same hue until WCAG ratio >= minRatio
  function ensureContrast(fgOklch, bgRgb, minRatio, direction) {
    let L = clamp(fgOklch.L, 0, 1);
    let C = Math.max(0, fgOklch.C);
    const H = fgOklch.H;
    let rgb = oklchToRgb(L, C, H);

    if (contrastRatio(rgb, bgRgb) >= minRatio) {
      return rgb;
    }

    const step = direction === 'lighter' ? 0.025 : -0.025;
    for (let i = 0; i < 40; i++) {
      L = clamp(L + step, 0, 1);
      // Taper chroma softly near black/white extremes so luminance moves cleanly
      const extremeFactor = L < 0.18 || L > 0.92 ? 0.55 : 0.92;
      C = C * extremeFactor;
      rgb = oklchToRgb(L, C, H);
      if (contrastRatio(rgb, bgRgb) >= minRatio) {
        return rgb;
      }
      if (L <= 0.001 || L >= 0.999) break;
    }

    // Fallback to pure white or pure near-black whichever has higher contrast
    const white = { r: 255, g: 255, b: 255 };
    const black = { r: 15, g: 15, b: 15 };
    return contrastRatio(white, bgRgb) >= contrastRatio(black, bgRgb) ? white : black;
  }

  function generateTheme(seedHex, options = {}) {
    const dark = Boolean(options.dark);
    const amoled = Boolean(options.amoled);
    const cleanSeed = normalizeHex(seedHex);
    const seedRgb = hexToRgb(cleanSeed);
    const seedLch = rgbToOklch(seedRgb);

    // Handle achromatic seeds (black/white/gray) gracefully with Pixel slate hue
    const isNeutral = seedLch.C < 0.022;
    const hue = isNeutral ? 255 : seedLch.H;
    const tertiaryHue = (hue + 56) % 360;
    const chromaScale = isNeutral ? 0.035 : clamp(seedLch.C, 0.08, 0.19);
    const surfaceChroma = isNeutral ? 0.004 : clamp(chromaScale * 0.14, 0.008, 0.022);

    let tokens;

    if (!dark) {
      // Material 3 Light Tonal Scheme
      const surface = oklchToRgb(0.985, surfaceChroma * 0.55, hue);
      const surfaceDim = oklchToRgb(0.925, surfaceChroma * 0.95, hue);
      const surfaceBright = oklchToRgb(0.992, surfaceChroma * 0.35, hue);
      const surfaceLowest = { r: 255, g: 255, b: 255 };
      const surfaceLow = oklchToRgb(0.968, surfaceChroma * 0.75, hue);
      const surfaceContainer = oklchToRgb(0.948, surfaceChroma * 0.92, hue);
      const surfaceHigh = oklchToRgb(0.926, surfaceChroma * 1.08, hue);
      const surfaceHighest = oklchToRgb(0.902, surfaceChroma * 1.25, hue);

      const onSurface = ensureContrast({ L: 0.20, C: surfaceChroma * 0.65, H: hue }, surface, 7.0, 'darker');
      const onSurfaceVariant = ensureContrast({ L: 0.41, C: surfaceChroma * 1.15, H: hue }, surfaceContainer, 4.6, 'darker');

      const primaryBase = oklchToRgb(0.49, clamp(chromaScale * 0.95, 0.04, 0.165), hue);
      // Ensure primary itself pops crisply against light surfaces & holds readable white on-primary
      const primary = ensureContrast(
        { L: 0.48, C: clamp(chromaScale * 0.95, 0.04, 0.165), H: hue },
        { r: 255, g: 255, b: 255 },
        4.6,
        'darker'
      );
      const onPrimary = ensureContrast({ L: 0.99, C: 0.004, H: hue }, primary, 4.6, 'lighter');

      const primaryContainer = oklchToRgb(0.905, clamp(chromaScale * 0.52, 0.025, 0.088), hue);
      const onPrimaryContainer = ensureContrast(
        { L: 0.24, C: clamp(chromaScale * 0.62, 0.02, 0.095), H: hue },
        primaryContainer,
        5.5,
        'darker'
      );

      const secondary = ensureContrast(
        { L: 0.46, C: clamp(chromaScale * 0.36, 0.015, 0.055), H: hue },
        surface,
        4.6,
        'darker'
      );
      const onSecondary = ensureContrast({ L: 0.99, C: 0.004, H: hue }, secondary, 4.6, 'lighter');
      const secondaryContainer = oklchToRgb(0.908, clamp(chromaScale * 0.32, 0.018, 0.055), hue);
      const onSecondaryContainer = ensureContrast(
        { L: 0.25, C: clamp(chromaScale * 0.38, 0.015, 0.06), H: hue },
        secondaryContainer,
        5.5,
        'darker'
      );

      const tertiaryContainer = oklchToRgb(0.91, clamp(chromaScale * 0.44, 0.02, 0.075), tertiaryHue);
      const onTertiaryContainer = ensureContrast(
        { L: 0.25, C: clamp(chromaScale * 0.5, 0.02, 0.08), H: tertiaryHue },
        tertiaryContainer,
        5.5,
        'darker'
      );

      const outline = oklchToRgb(0.57, surfaceChroma * 1.1, hue);
      const outlineVariant = oklchToRgb(0.83, surfaceChroma * 0.95, hue);
      const inverseSurface = oklchToRgb(0.25, surfaceChroma * 0.85, hue);
      const inverseOnSurface = ensureContrast({ L: 0.96, C: 0.006, H: hue }, inverseSurface, 7.0, 'lighter');
      const glowRgb = oklchToRgb(0.68, clamp(chromaScale * 1.05, 0.05, 0.17), hue);
      const playerScrim = oklchToRgb(0.18, surfaceChroma * 0.85, hue);

      tokens = {
        primary, onPrimary, primaryContainer, onPrimaryContainer,
        secondary, onSecondary, secondaryContainer, onSecondaryContainer,
        tertiaryContainer, onTertiaryContainer,
        surface, surfaceDim, surfaceBright,
        surfaceLowest, surfaceLow, surfaceContainer, surfaceHigh, surfaceHighest,
        onSurface, onSurfaceVariant, outline, outlineVariant,
        inverseSurface, inverseOnSurface,
        glowRgb: glowRgb || primaryBase,
        playerScrim
      };
    } else {
      // Material 3 Dark Tonal Scheme (with optional AMOLED pure black surface)
      const surface = amoled
        ? { r: 0, g: 0, b: 0 }
        : oklchToRgb(0.168, surfaceChroma * 0.75, hue);
      const surfaceDim = amoled
        ? { r: 0, g: 0, b: 0 }
        : oklchToRgb(0.145, surfaceChroma * 0.65, hue);
      const surfaceBright = oklchToRgb(amoled ? 0.265 : 0.305, surfaceChroma * 1.05, hue);
      const surfaceLowest = amoled
        ? { r: 0, g: 0, b: 0 }
        : oklchToRgb(0.128, surfaceChroma * 0.65, hue);
      const surfaceLow = oklchToRgb(amoled ? 0.138 : 0.198, surfaceChroma * 0.85, hue);
      const surfaceContainer = oklchToRgb(amoled ? 0.172 : 0.224, surfaceChroma * 0.96, hue);
      const surfaceHigh = oklchToRgb(amoled ? 0.218 : 0.262, surfaceChroma * 1.12, hue);
      const surfaceHighest = oklchToRgb(amoled ? 0.268 : 0.304, surfaceChroma * 1.26, hue);

      const onSurface = ensureContrast({ L: 0.93, C: surfaceChroma * 0.55, H: hue }, surfaceHigh, 7.0, 'lighter');
      const onSurfaceVariant = ensureContrast({ L: 0.785, C: surfaceChroma * 1.1, H: hue }, surfaceContainer, 4.6, 'lighter');

      const primary = ensureContrast(
        { L: 0.825, C: clamp(chromaScale * 0.74, 0.03, 0.125), H: hue },
        surfaceContainer,
        5.5,
        'lighter'
      );
      const onPrimary = ensureContrast(
        { L: 0.23, C: clamp(chromaScale * 0.55, 0.02, 0.085), H: hue },
        primary,
        5.5,
        'darker'
      );

      const primaryContainer = oklchToRgb(0.355, clamp(chromaScale * 0.62, 0.025, 0.105), hue);
      const onPrimaryContainer = ensureContrast(
        { L: 0.925, C: clamp(chromaScale * 0.34, 0.015, 0.055), H: hue },
        primaryContainer,
        5.5,
        'lighter'
      );

      const secondary = ensureContrast(
        { L: 0.81, C: clamp(chromaScale * 0.32, 0.015, 0.052), H: hue },
        surfaceContainer,
        5.0,
        'lighter'
      );
      const onSecondary = ensureContrast(
        { L: 0.24, C: clamp(chromaScale * 0.32, 0.015, 0.05), H: hue },
        secondary,
        5.0,
        'darker'
      );
      const secondaryContainer = oklchToRgb(0.325, clamp(chromaScale * 0.34, 0.018, 0.055), hue);
      const onSecondaryContainer = ensureContrast(
        { L: 0.915, C: clamp(chromaScale * 0.25, 0.012, 0.045), H: hue },
        secondaryContainer,
        5.5,
        'lighter'
      );

      const tertiaryContainer = oklchToRgb(0.35, clamp(chromaScale * 0.45, 0.02, 0.08), tertiaryHue);
      const onTertiaryContainer = ensureContrast(
        { L: 0.92, C: clamp(chromaScale * 0.28, 0.015, 0.05), H: tertiaryHue },
        tertiaryContainer,
        5.5,
        'lighter'
      );

      const outline = oklchToRgb(0.62, surfaceChroma * 0.95, hue);
      const outlineVariant = oklchToRgb(amoled ? 0.30 : 0.35, surfaceChroma * 0.95, hue);
      const inverseSurface = oklchToRgb(0.92, surfaceChroma * 0.6, hue);
      const inverseOnSurface = ensureContrast({ L: 0.22, C: surfaceChroma * 0.6, H: hue }, inverseSurface, 7.0, 'darker');
      const glowRgb = oklchToRgb(0.64, clamp(chromaScale * 1.15, 0.05, 0.18), hue);
      const playerScrim = oklchToRgb(amoled ? 0.14 : 0.19, surfaceChroma * 0.85, hue);

      tokens = {
        primary, onPrimary, primaryContainer, onPrimaryContainer,
        secondary, onSecondary, secondaryContainer, onSecondaryContainer,
        tertiaryContainer, onTertiaryContainer,
        surface, surfaceDim, surfaceBright,
        surfaceLowest, surfaceLow, surfaceContainer, surfaceHigh, surfaceHighest,
        onSurface, onSurfaceVariant, outline, outlineVariant,
        inverseSurface, inverseOnSurface,
        glowRgb,
        playerScrim
      };
    }

    const cssVars = {
      '--m3-primary': rgbToHex(tokens.primary),
      '--m3-on-primary': rgbToHex(tokens.onPrimary),
      '--m3-primary-container': rgbToHex(tokens.primaryContainer),
      '--m3-on-primary-container': rgbToHex(tokens.onPrimaryContainer),
      '--m3-secondary': rgbToHex(tokens.secondary),
      '--m3-on-secondary': rgbToHex(tokens.onSecondary),
      '--m3-secondary-container': rgbToHex(tokens.secondaryContainer),
      '--m3-on-secondary-container': rgbToHex(tokens.onSecondaryContainer),
      '--m3-tertiary-container': rgbToHex(tokens.tertiaryContainer),
      '--m3-on-tertiary-container': rgbToHex(tokens.onTertiaryContainer),
      '--m3-surface': rgbToHex(tokens.surface),
      '--m3-surface-dim': rgbToHex(tokens.surfaceDim),
      '--m3-surface-bright': rgbToHex(tokens.surfaceBright),
      '--m3-surface-container-lowest': rgbToHex(tokens.surfaceLowest),
      '--m3-surface-container-low': rgbToHex(tokens.surfaceLow),
      '--m3-surface-container': rgbToHex(tokens.surfaceContainer),
      '--m3-surface-container-high': rgbToHex(tokens.surfaceHigh),
      '--m3-surface-container-highest': rgbToHex(tokens.surfaceHighest),
      '--m3-on-surface': rgbToHex(tokens.onSurface),
      '--m3-on-surface-variant': rgbToHex(tokens.onSurfaceVariant),
      '--m3-outline': rgbToHex(tokens.outline),
      '--m3-outline-variant': rgbToHex(tokens.outlineVariant),
      '--m3-inverse-surface': rgbToHex(tokens.inverseSurface),
      '--m3-inverse-on-surface': rgbToHex(tokens.inverseOnSurface),
      '--m3-primary-rgb': rgbTuple(tokens.primary),
      '--m3-surface-rgb': rgbTuple(tokens.surface),
      '--m3-surface-low-rgb': rgbTuple(tokens.surfaceLow),
      '--m3-on-surface-rgb': rgbTuple(tokens.onSurface),
      '--m3-glow-rgb': rgbTuple(tokens.glowRgb),
      '--m3-player-scrim-rgb': rgbTuple(tokens.playerScrim),
      '--m3-elev-1': dark
        ? '0 1px 3px rgba(0, 0, 0, 0.36)'
        : '0 1px 2px rgba(0, 0, 0, 0.08), 0 1px 3px 1px rgba(0, 0, 0, 0.05)',
      '--m3-elev-2': dark
        ? '0 4px 12px rgba(0, 0, 0, 0.44)'
        : '0 2px 6px 2px rgba(0, 0, 0, 0.10), 0 1px 2px rgba(0, 0, 0, 0.08)',
      '--m3-elev-3': dark
        ? '0 8px 28px rgba(0, 0, 0, 0.58)'
        : '0 6px 20px 4px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.10)',
      '--m3-glow-alpha-outer': dark ? '0.36' : '0.24',
      '--m3-glow-alpha-inner': dark ? '0.24' : '0.14',
      '--m3-card-border': dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.06)',
      'color-scheme': dark ? 'dark' : 'light'
    };

    return {
      seedHex: cleanSeed,
      dark,
      amoled,
      tokens,
      cssVars
    };
  }

  function serializeCssVars(cssVars, overrideGlowRgb = null) {
    const entries = Object.entries(cssVars);
    const decls = [];
    for (let i = 0; i < entries.length; i++) {
      const key = entries[i][0];
      const val = key === '--m3-glow-rgb' && overrideGlowRgb ? overrideGlowRgb : entries[i][1];
      if (key === 'color-scheme') {
        decls.push(`${key}:${val} !important`);
      } else {
        decls.push(`${key}:${val}`);
      }
    }
    return decls.join(';') + ';';
  }

  // Emit BOTH Light & Dark palettes into native CSS rules so OS theme flips happen at 0ms (Frame 0)
  function buildDualPaletteCss(seedHex, options = {}) {
    const amoled = Boolean(options.amoled);
    const overrideGlowRgb = options.overrideGlowRgb || null;
    const scope = options.scope || 'html[data-ytmy-enabled="true"]';
    const mode = options.mode || 'system';

    const lightTheme = generateTheme(seedHex, { dark: false, amoled: false });
    const darkTheme = generateTheme(seedHex, { dark: true, amoled });
    const lightDecls = serializeCssVars(lightTheme.cssVars, overrideGlowRgb);
    const darkDecls = serializeCssVars(darkTheme.cssVars, overrideGlowRgb);

    let css;
    if (mode === 'light') {
      css = `${scope}{${lightDecls}}`;
    } else if (mode === 'dark') {
      css = `${scope}{${darkDecls}}`;
    } else if (mode === 'youtube') {
      css = `${scope}{${lightDecls}}${scope}[dark]{${darkDecls}}`;
    } else {
      // 'system': pure CSS @media (prefers-color-scheme: dark) — zero JS latency on OS switch!
      css = `${scope}{${lightDecls}}@media (prefers-color-scheme: dark){${scope}{${darkDecls}}}`;
    }

    return {
      seedHex: lightTheme.seedHex,
      lightTheme,
      darkTheme,
      css
    };
  }

  globalThis.YTMY_MONET = Object.freeze({
    normalizeHex,
    hexToRgb,
    rgbToHex,
    rgbToOklch,
    oklchToRgb,
    relativeLuminance,
    contrastRatio,
    generateTheme,
    serializeCssVars,
    buildDualPaletteCss
  });
})();
