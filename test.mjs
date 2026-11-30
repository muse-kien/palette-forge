/* Palette Forge tests — run with: node --test test.mjs  (or: node test.mjs) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PF = require('./logic.js');

const { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, hslToHex, hexToHsl } = PF;
const { generateHarmony, contrastRatio, bestTextColor } = PF;
const { randomBaseColor, applyLocks, normalizeHex, isValidHex } = PF;

function hueOf(hex) {
  return hexToHsl(hex).h;
}

function hueClose(actual, expected, tol = 1.5) {
  const diff = Math.abs(actual - expected);
  const wrapped = Math.min(diff, 360 - diff);
  assert.ok(wrapped <= tol, `hue ${actual} should be within ${tol} of ${expected}`);
}

test('hex <-> rgb round-trips exactly', () => {
  assert.deepEqual(hexToRgb('#ff0000'), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hexToRgb('#00ff00'), { r: 0, g: 255, b: 0 });
  assert.deepEqual(hexToRgb('#0000ff'), { r: 0, g: 0, b: 255 });
  assert.equal(rgbToHex(255, 0, 0), '#ff0000');
  assert.equal(rgbToHex(0, 255, 0), '#00ff00');
  for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#123456', '#abcdef', '#f0a1c2']) {
    assert.equal(rgbToHex(...Object.values(hexToRgb(hex))), hex);
  }
  assert.equal(normalizeHex('#f00'), '#ff0000');
  assert.equal(normalizeHex('#ABCDEF'), '#abcdef');
  assert.equal(isValidHex('#12g456'), false);
  assert.equal(isValidHex('ff0000'), false);
  assert.throws(() => hexToRgb('not-a-color'), /Invalid hex/);
});

test('rgb <-> hsl round-trips for primary colors', () => {
  assert.deepEqual(rgbToHsl(255, 0, 0), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl(0, 255, 0), { h: 120, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl(0, 0, 255), { h: 240, s: 100, l: 50 });
  assert.deepEqual(hslToRgb(0, 100, 50), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hslToRgb(120, 100, 50), { r: 0, g: 255, b: 0 });
  assert.equal(hslToHex(120, 100, 50), '#00ff00');
  assert.equal(hslToHex(0, 0, 0), '#000000');
  assert.equal(hslToHex(0, 0, 100), '#ffffff');
  // gray round-trip: hue is 0, saturation 0
  assert.deepEqual(rgbToHsl(128, 128, 128), { h: 0, s: 0, l: 50.2 });
  for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff']) {
    const hsl = hexToHsl(hex);
    assert.equal(hslToHex(hsl.h, hsl.s, hsl.l), hex);
  }
});

test('complementary: base + 180 degrees', () => {
  const p = generateHarmony('#ff0000', 'complementary');
  assert.equal(p.length, 5);
  assert.equal(p[0], '#ff0000');
  hueClose(hueOf(p[1]), 180);
  hueClose(hueOf(p[3]), 180);
  assert.ok(p.every(isValidHex));
  assert.equal(new Set(p).size, 5, 'all 5 swatches distinct');
});

test('analogous: hues step by 15 degrees around the base', () => {
  const p = generateHarmony('#ff0000', 'analogous');
  assert.equal(p.length, 5);
  hueClose(hueOf(p[0]), 330);
  hueClose(hueOf(p[1]), 345);
  hueClose(hueOf(p[2]), 0);
  hueClose(hueOf(p[3]), 15);
  hueClose(hueOf(p[4]), 30);
});

test('triadic: hues at +120 and +240 degrees', () => {
  const p = generateHarmony('#ff0000', 'triadic');
  assert.equal(p.length, 5);
  hueClose(hueOf(p[0]), 0);
  hueClose(hueOf(p[1]), 120);
  hueClose(hueOf(p[2]), 240);
});

test('split-complementary and tetradic hue math', () => {
  const split = generateHarmony('#ff0000', 'split-complementary');
  assert.equal(split.length, 5);
  hueClose(hueOf(split[1]), 150);
  hueClose(hueOf(split[2]), 210);
  const tetra = generateHarmony('#ff0000', 'tetradic');
  assert.equal(tetra.length, 5);
  hueClose(hueOf(tetra[1]), 90);
  hueClose(hueOf(tetra[2]), 180);
  hueClose(hueOf(tetra[3]), 270);
});

test('monochromatic: same hue, lightness strictly increasing', () => {
  const p = generateHarmony('#3366cc', 'monochromatic');
  assert.equal(p.length, 5);
  const hues = p.map(hueOf);
  for (const h of hues) hueClose(h, hueOf('#3366cc'));
  const lights = p.map((c) => hexToHsl(c).l);
  for (let i = 1; i < lights.length; i++) {
    assert.ok(lights[i] > lights[i - 1], `lightness ${lights} must increase`);
  }
});

test('every harmony returns 5 valid, distinct swatches', () => {
  for (const mode of PF.HARMONIES) {
    const p = generateHarmony('#4a90d9', mode);
    assert.equal(p.length, 5, mode);
    assert.ok(p.every(isValidHex), mode);
    assert.equal(new Set(p).size, 5, `${mode} swatches must be distinct`);
  }
  assert.throws(() => generateHarmony('#ff0000', 'nope'), /Unknown harmony/);
});

test('contrast ratio: known WCAG values', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#ffffff', '#000000'), 21);
  assert.equal(contrastRatio('#123456', '#123456'), 1);
  assert.equal(contrastRatio('#ff0000', '#ffffff'), contrastRatio('#ffffff', '#ff0000'));
  const bw = contrastRatio('#000000', '#ffffff');
  assert.ok(bw > contrastRatio('#777777', '#ffffff'), 'black on white beats gray on white');
});

test('best text color picks the higher-contrast side', () => {
  assert.equal(bestTextColor('#ffffff').color, '#000000');
  assert.equal(bestTextColor('#000000').color, '#ffffff');
  assert.equal(bestTextColor('#ffffff').ratio, 21);
  assert.equal(bestTextColor('#000000').ratio, 21);
  const onYellow = bestTextColor('#ffeb3b');
  assert.equal(onYellow.color, '#000000');
  assert.ok(onYellow.ratio > 10, 'black text on yellow is very readable');
  const onNavy = bestTextColor('#0a1a3a');
  assert.equal(onNavy.color, '#ffffff');
});

test('seeded random base color is deterministic', () => {
  assert.equal(randomBaseColor(42), randomBaseColor(42));
  assert.equal(randomBaseColor(7), randomBaseColor(7));
  assert.notEqual(randomBaseColor(42), randomBaseColor(43));
  assert.ok(isValidHex(randomBaseColor(1)));
  assert.ok(isValidHex(randomBaseColor()));
});

test('applyLocks keeps locked swatches through regenerate', () => {
  const oldP = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff'];
  const newP = ['#111111', '#222222', '#333333', '#444444', '#555555'];
  const merged = applyLocks(newP, oldP, [true, false, true, false, false]);
  assert.deepEqual(merged, ['#ff0000', '#222222', '#0000ff', '#444444', '#555555']);
  assert.deepEqual(applyLocks(newP, oldP, [false, false, false, false, false]), newP);
  assert.deepEqual(applyLocks(newP, oldP, [true, true, true, true, true]), oldP);
  assert.throws(() => applyLocks(newP, oldP, [true, false]), /locks must be/);
});
