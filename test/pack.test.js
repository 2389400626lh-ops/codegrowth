import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { checkFiles } from '../scripts/check-pack.js';

test('package check: the files we ship pass', () => {
  const src = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`);
  assert.deepEqual(checkFiles(['package.json', 'README.md', 'LICENSE', 'CHANGELOG.md', 'cli/codegrowth.js', 'schema/codegrowth.schema.json', ...src]), []);
});

test('package check: flags stray files and missing imports', () => {
  const problems = checkFiles(['package.json', 'cli/codegrowth.js', 'test/format.test.js']);
  assert.ok(problems.includes('missing schema/codegrowth.schema.json'));
  assert.ok(problems.some((p) => p === 'unexpected file in package: test/format.test.js'));
  assert.ok(problems.some((p) => p === 'cli/codegrowth.js imports ../src/cli.js, which is not in the package'));
});
