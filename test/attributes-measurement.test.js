import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffCommits } from '../src/diff.js';
import { readWorkingTree } from '../src/prune.js';
import { DEFAULT_CONFIG } from '../src/config.js';
import { FixtureRepo, lines, T0, DAY } from './fixture.js';

test('diff reclassifies unchanged blobs with the rules on each side', () => {
  const r = new FixtureRepo();
  try {
    r.commit(T0, { 'gen/output.js': lines(5), 'site/sample.js': lines(2) });
    r.commit(T0 + DAY, { '.gitattributes': 'gen/** linguist-generated\nsite/** linguist-documentation\n' });
    const d = diffCommits(r.dir, DEFAULT_CONFIG, 'HEAD~1');
    assert.equal(d.delta.source, -7);
    assert.equal(d.delta.docs, 2);
    assert.equal(d.files.find(({ path }) => path === 'gen/output.js')?.delta, -5);
    assert.equal(diffCommits(r.dir, { ...DEFAULT_CONFIG, gitattributes: false }, 'HEAD~1').delta.source, 0);
  } finally { r.cleanup(); }
});

test('prune reads nested uncommitted attributes and respects opt-out', () => {
  const r = new FixtureRepo();
  try {
    r.commit(T0, { 'gen/output.js': lines(5), 'site/sample.js': lines(2) });
    r.write({ 'gen/.gitattributes': '*.js linguist-generated\n', 'site/.gitattributes': '*.js linguist-documentation\n' });
    const files = readWorkingTree(r.dir, DEFAULT_CONFIG);
    assert.equal(files.some(({ path }) => path === 'gen/output.js'), false);
    assert.equal(files.find(({ path }) => path === 'site/sample.js')?.category, 'docs');
    assert.ok(readWorkingTree(r.dir, { ...DEFAULT_CONFIG, gitattributes: false }).some(({ path }) => path === 'gen/output.js'));
  } finally { r.cleanup(); }
});
