import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attributeFor, parseAttributes, rulesByDir } from '../src/gitattributes.js';
import { classify } from '../src/classify.js';
import { DEFAULT_CONFIG } from '../src/config.js';

test('parse Linguist set/unset forms, CRLF, and quoted paths', () => {
  const rules = parseAttributes([
    '# comment', '', '*.js linguist-generated linguist-vendored=false eol=lf',
    '"two words.js" -linguist-generated linguist-documentation=true', 'unrelated text=auto',
  ].join('\r\n'));
  assert.deepEqual(rules, [
    { pattern: '*.js', attrs: { 'linguist-generated': true, 'linguist-vendored': false } },
    { pattern: 'two words.js', attrs: { 'linguist-generated': false, 'linguist-documentation': true } },
  ]);
  assert.deepEqual(attributeFor('two words.js', rules), {
    'linguist-generated': false, 'linguist-vendored': false, 'linguist-documentation': true,
  });
});

test('rules are scoped by directory; a directory name is not recursive', () => {
  const rules = rulesByDir([
    ['web/.gitattributes', parseAttributes('/lib/** -linguist-vendored\n*.js linguist-documentation=true\n')],
    ['.gitattributes', parseAttributes('**/lib/** linguist-vendored\nfixtures linguist-generated\n')],
  ]);
  assert.deepEqual(attributeFor('web/lib/a.js', rules), { 'linguist-vendored': false, 'linguist-documentation': true });
  assert.deepEqual(attributeFor('web/deep/lib/a.js', rules), { 'linguist-vendored': true, 'linguist-documentation': true });
  assert.deepEqual(attributeFor('server/lib/a.js', rules), { 'linguist-vendored': true });
  assert.equal(attributeFor('fixtures/a.js', rules), undefined);
});

test('classify honors explicit user rules ahead of attributes and skip defaults', () => {
  assert.equal(classify('vendor/a.js', DEFAULT_CONFIG), null);
  assert.equal(classify('vendor/a.js', DEFAULT_CONFIG, { 'linguist-vendored': false }), 'source');
  assert.equal(classify('src/a.js', { ...DEFAULT_CONFIG, ignore: ['src/**'] }, { 'linguist-documentation': true }), null);
  assert.equal(classify('src/a.js', { ...DEFAULT_CONFIG, categories: { tests: ['src/**'] } }, { 'linguist-generated': true }), 'tests');
  assert.equal(classify('src/a.js', DEFAULT_CONFIG, { 'linguist-vendored': true, 'linguist-generated': false }), null);
});
