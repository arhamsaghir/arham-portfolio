const { test } = require('node:test');
const assert = require('node:assert');
const { cleanCSS } = require('./build.js');

test('cleanCSS should remove :root blocks', () => {
  const input = `
    :root {
      --bg: #0C0C10;
    }
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes(':root'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should remove reset blocks (* { box-sizing: ... })', () => {
  const input = `
    * { box-sizing: border-box; }
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes('box-sizing'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should remove reset blocks (*, *::before, *::after)', () => {
  const input = `
    *, *::before, *::after { box-sizing: border-box; }
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes('*::before'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should remove body blocks', () => {
  const input = `
    body { background: black; }
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes('body {'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should remove duplicate a resets', () => {
  const input = `
    a { text-decoration: none; }
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes('text-decoration: none'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should remove DESIGN TOKENS comment blocks', () => {
  const input = `
    /* ==============================================
       DESIGN TOKENS
    ============================================== */
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes('DESIGN TOKENS'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should remove RESET & BASE comment blocks', () => {
  const input = `
    /* ==============================================
       RESET & BASE
    ============================================== */
    .card { color: red; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes('RESET & BASE'));
  assert.ok(result.includes('.card { color: red; }'));
});

test('cleanCSS should preserve other CSS rules', () => {
  const input = `.my-class { display: block; }`;
  assert.strictEqual(cleanCSS(input), input);
});

test('cleanCSS should handle multiple removals', () => {
  const input = `
    :root { --var: 1; }
    * { box-sizing: border-box; }
    body { margin: 0; }
    .content { padding: 10px; }
  `;
  const result = cleanCSS(input);
  assert.ok(!result.includes(':root'));
  assert.ok(!result.includes('box-sizing'));
  assert.ok(!result.includes('body'));
  assert.ok(result.includes('.content'));
});
