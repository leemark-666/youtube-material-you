(() => {
  'use strict';

  const YTMY_DEFAULTS = Object.freeze({
    enabled: true,
    themeMode: 'system', // 'system' | 'youtube' | 'light' | 'dark'
    dynamicColor: true,
    seedColor: '#4285F4',
    amoledDark: false,
    roundness: 'standard', // 'standard' (16px) | 'expressive' (24px)
    surfaceStyle: 'tonal', // 'tonal' | 'glass'
    rippleEnabled: true,
    ambientGlow: true,
    hideShorts: false,
    hidePromos: false
  });

  const YTMY_PRESETS = Object.freeze([
    { id: 'pixel-blue', name: 'Pixel 蓝', hex: '#4285F4' },
    { id: 'sage-green', name: '鼠尾草绿', hex: '#386A20' },
    { id: 'lavender', name: '丁香紫', hex: '#6750A4' },
    { id: 'terracotta', name: '暖陶橘', hex: '#B35C1E' },
    { id: 'cherry-rose', name: '樱桃粉', hex: '#B3265E' },
    { id: 'deep-teal', name: '深海青', hex: '#006874' },
    { id: 'amber-gold', name: '琥珀金', hex: '#9E6B00' }
  ]);

  globalThis.YTMY_DEFAULTS = YTMY_DEFAULTS;
  globalThis.YTMY_PRESETS = YTMY_PRESETS;
})();
