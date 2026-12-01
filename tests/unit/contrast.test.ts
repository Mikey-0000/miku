// Theme tokens must meet WCAG AA for text (4.5:1) — parsed straight from tokens.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrastRatio } from '../../src/services/themeLogic';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
const vars = (body: string) => Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)].map((m) => [m[1], m[2]]));
const base = vars(blocks.find((b) => b.sel === ':root')!.body);
const themes = blocks.filter((b) => /^:root\[data-theme=/.test(b.sel)).map((b) => ({ name: b.sel.match(/'(.+)'/)![1], v: { ...base, ...vars(b.body) } }));
const high = { ...base, ...vars(blocks.find((b) => b.sel.includes("data-contrast='high'"))!.body) };

test('there are themes to check', () => assert.ok(themes.length >= 3));
for (const t of [{ name: 'default', v: base }, ...themes]) {
  test(`theme ${t.name}: text on background ≥ 4.5`, () => assert.ok(contrastRatio(t.v.text, t.v.bg) >= 4.5, String(contrastRatio(t.v.text, t.v.bg))));
  test(`theme ${t.name}: text on panel ≥ 4.5`, () => assert.ok(contrastRatio(t.v.text, t.v.panel) >= 4.5, String(contrastRatio(t.v.text, t.v.panel))));
  test(`theme ${t.name}: dim text on background ≥ 4.5`, () => assert.ok(contrastRatio(t.v.dim, t.v.bg) >= 4.5, String(contrastRatio(t.v.dim, t.v.bg))));
  test(`theme ${t.name}: accent on background ≥ 3 (UI components)`, () => assert.ok(contrastRatio(t.v.accent, t.v.bg) >= 3, String(contrastRatio(t.v.accent, t.v.bg))));
}
test('high contrast: text and dim text ≥ 7 (AAA)', () => {
  for (const t of [{ v: base }, ...themes]) {
    const v = { ...t.v, ...high };
    assert.ok(contrastRatio(v.text, v.bg) >= 7 && contrastRatio(v.dim, v.bg) >= 7);
  }
});
