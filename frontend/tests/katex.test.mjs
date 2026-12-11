import assert from 'node:assert/strict';
import test from 'node:test';
import katex from 'katex';

test('KaTeX renders a solution-style equation to valid math markup', () => {
  const html = katex.renderToString('\\frac{0.161 \\times 120}{32.7} = 0.59\\ \\text{s}', {
    displayMode: true,
    throwOnError: false,
    strict: 'ignore',
  });

  assert.match(html, /class="katex"/);
  assert.match(html, /<mfrac>/);
  assert.match(html, /0\.59/);
  assert.doesNotMatch(html, /katex-error/);
});
