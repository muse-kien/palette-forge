/* Palette Forge — pure color logic.
 * Shared by the browser UI (classic script, exposes window.PaletteForge)
 * and the Node tests (CommonJS require). No dependencies, no DOM. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PaletteForge = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var HARMONIES = [
    'complementary',
    'analogous',
    'triadic',
    'split-complementary',
    'tetradic',
    'monochromatic'
  ];

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function hueShift(h, d) {
    return (((h + d) % 360) + 360) % 360;
  }

  function isValidHex(hex) {
    return typeof hex === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex);
  }

  function normalizeHex(hex) {
    if (!isValidHex(hex)) {
      throw new Error('Invalid hex color: ' + String(hex));
    }
    var h = hex.slice(1).toLowerCase();
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    return '#' + h;
  }

  function hexToRgb(hex) {
    var h = normalizeHex(hex).slice(1);
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function componentToHex(c) {
    var s = clamp(Math.round(c), 0, 255).toString(16);
    return s.length === 1 ? '0' + s : s;
  }

  function rgbToHex(r, g, b) {
    return '#' + componentToHex(r) + componentToHex(g) + componentToHex(b);
  }

  /* Standard RGB -> HSL. h in [0,360), s/l in [0,100], rounded to 1 decimal. */
  function rgbToHsl(r, g, b) {
    var rn = clamp(r, 0, 255) / 255;
    var gn = clamp(g, 0, 255) / 255;
    var bn = clamp(b, 0, 255) / 255;
    var max = Math.max(rn, gn, bn);
    var min = Math.min(rn, gn, bn);
    var l = (max + min) / 2;
    var h = 0;
    var s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) {
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
      } else if (max === gn) {
        h = (bn - rn) / d + 2;
      } else {
        h = (rn - gn) / d + 4;
      }
      h *= 60;
    }
    return {
      h: Math.round(h * 10) / 10,
      s: Math.round(s * 1000) / 10,
      l: Math.round(l * 1000) / 10
    };
  }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  /* Standard HSL -> RGB. h in [0,360), s/l in [0,100]. Returns integer channels. */
  function hslToRgb(h, s, l) {
    var hn = (((h % 360) + 360) % 360) / 360;
    var sn = clamp(s, 0, 100) / 100;
    var ln = clamp(l, 0, 100) / 100;
    var r, g, b;
    if (sn === 0) {
      r = g = b = ln;
    } else {
      var q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
      var p = 2 * ln - q;
      r = hueToRgb(p, q, hn + 1 / 3);
      g = hueToRgb(p, q, hn);
      b = hueToRgb(p, q, hn - 1 / 3);
    }
    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  function hslToHex(h, s, l) {
    var rgb = hslToRgb(h, s, l);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function hexToHsl(hex) {
    var rgb = hexToRgb(hex);
    return rgbToHsl(rgb.r, rgb.g, rgb.b);
  }

  /* Small deterministic PRNG (mulberry32) so tests can seed randomness. */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* A pleasant random base color. Pass a seed for a deterministic result. */
  function randomBaseColor(seed) {
    var rand = typeof seed === 'number' ? mulberry32(seed) : Math.random;
    var h = Math.floor(rand() * 360);
    var s = 55 + Math.floor(rand() * 31); // 55-85%
    var l = 45 + Math.floor(rand() * 21); // 45-65%
    return hslToHex(h, s, l);
  }

  /* Harmony generators. Each returns exactly 5 swatches as #rrggbb strings.
   * The first swatch is always the base color itself. */
  function generateHarmony(baseHex, mode) {
    var hsl = hexToHsl(baseHex);
    var h = hsl.h;
    var s = hsl.s;
    var l = hsl.l;
    function H(hh, ss, ll) {
      return hslToHex(hueShift(hh, 0), ss === undefined ? s : ss, ll === undefined ? l : ll);
    }
    function HL(hh, dl) {
      return hslToHex(hueShift(hh, 0), s, clamp(l + dl, 0, 100));
    }
    switch (mode) {
      case 'complementary':
        return [H(h), H(h + 180), HL(h, 18), HL(h + 180, 18), HL(h, -18)];
      case 'analogous':
        return [H(h - 30), H(h - 15), H(h), H(h + 15), H(h + 30)];
      case 'triadic':
        return [H(h), H(h + 120), H(h + 240), HL(h, 18), HL(h + 120, -15)];
      case 'split-complementary':
        return [H(h), H(h + 150), H(h + 210), HL(h, 18), HL(h + 150, 18)];
      case 'tetradic':
        return [H(h), H(h + 90), H(h + 180), H(h + 270), HL(h, 20)];
      case 'monochromatic':
        return [
          HL(h, -30),
          HL(h, -15),
          H(h),
          HL(h, 15),
          HL(h, 30)
        ];
      default:
        throw new Error('Unknown harmony mode: ' + String(mode));
    }
  }

  /* WCAG relative luminance + contrast ratio, rounded to 2 decimals. */
  function relativeLuminance(hex) {
    var rgb = hexToRgb(hex);
    function linear(c) {
      var v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * linear(rgb.r) + 0.7152 * linear(rgb.g) + 0.0722 * linear(rgb.b);
  }

  function contrastRatio(hexA, hexB) {
    var l1 = relativeLuminance(hexA);
    var l2 = relativeLuminance(hexB);
    var hi = Math.max(l1, l2);
    var lo = Math.min(l1, l2);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }

  /* Best readable text color (pure black or pure white) on a background. */
  function bestTextColor(hex) {
    var black = contrastRatio(hex, '#000000');
    var white = contrastRatio(hex, '#ffffff');
    if (black >= white) {
      return { color: '#000000', ratio: black };
    }
    return { color: '#ffffff', ratio: white };
  }

  /* Merge a freshly generated palette with locked swatches from the old one.
   * locks: array of 5 booleans. Locked slots keep their old color. */
  function applyLocks(newPalette, oldPalette, locks) {
    if (!Array.isArray(newPalette) || newPalette.length !== 5) {
      throw new Error('newPalette must be an array of 5 colors');
    }
    if (!Array.isArray(oldPalette) || oldPalette.length !== 5) {
      throw new Error('oldPalette must be an array of 5 colors');
    }
    if (!Array.isArray(locks) || locks.length !== 5) {
      throw new Error('locks must be an array of 5 booleans');
    }
    return newPalette.map(function (c, i) {
      return locks[i] ? oldPalette[i] : c;
    });
  }

  return {
    HARMONIES: HARMONIES,
    isValidHex: isValidHex,
    normalizeHex: normalizeHex,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    hslToHex: hslToHex,
    hexToHsl: hexToHsl,
    mulberry32: mulberry32,
    randomBaseColor: randomBaseColor,
    generateHarmony: generateHarmony,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    bestTextColor: bestTextColor,
    applyLocks: applyLocks
  };
});
