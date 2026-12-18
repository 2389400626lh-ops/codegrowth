import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DAY, FixtureRepo, T0 } from './fixture.js';
import { run } from './helpers.js';

const cliPath = fileURLToPath(new URL('../cli/codegrowth.js', import.meta.url));

function invokeCli(args, cwd, { debug = '', input = '' } = {}) {
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: 'utf8',
    input,
    env: { ...process.env, CODEGROWTH_DEBUG: debug, CODEGROWTH_DISABLE: '' },
  });
  if (result.error) throw result.error;
  return result;
}

test('CLI reports invalid commands, options and missing history with exit code 2', (t) => {
  const repo = new FixtureRepo();
  t.after(() => repo.cleanup());
  const limit = /codegrowth: --limit must be a whole number from 1 to 100/;
  const threshold = /codegrowth: --threshold must be a whole number greater than 0/;
  const cases = [
    [['unknown-command'], /codegrowth: unknown command "unknown-command"/],
    [['snapshot', '--not-an-option'], /codegrowth: unknown option --not-an-option/],
    [['snapshot', '--by'], /codegrowth: option --by needs a value/],
    [['diff'], /codegrowth: usage: codegrowth diff <base> \[<head>\]/],
    [['prune', '--limit', '-3'], limit],
    [['prune', '--limit=0'], limit],
    [['prune', '--limit', '1.5'], limit],
    [['prune', '--limit', '101'], limit],
    [['diff', 'HEAD~1', '--threshold', '-5'], threshold],
    [['diff', 'HEAD~1', '--threshold=0'], threshold],
    [['diff', 'HEAD~1', '--threshold', '1.5'], threshold],
    [['ai'], /codegrowth: the repository has no commits yet/],
    [['ai', '--cwd', join(repo.dir, 'missing')], /codegrowth: not a git repository:/],
    [['hook', 'unknown-event'], /codegrowth: unknown hook event "unknown-event"/],
  ];

  for (const [args, diagnostic] of cases) {
    const { status, stdout, stderr } = invokeCli(args, repo.dir);
    assert.equal(status, 2, args.join(' '));
    assert.equal(stdout, '', args.join(' '));
    assert.match(stderr, diagnostic);
  }
});

test('prune and diff accept the numeric option boundaries', async (t) => {
  const repo = new FixtureRepo();
  t.after(() => repo.cleanup());
  repo.commit(T0, { 'a.js': 'a\n' });
  repo.commit(T0 + DAY, { 'a.js': 'a\nb\n', 'b.js': 'c\n' });

  for (const [limit, expected] of [[1, 1], [100, 2]]) {
    const result = await run(['prune', '--by', 'commit', '--json', `--limit=${limit}`], repo.dir);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).biggestAdditions.length, expected);
  }

  const result = await run(['diff', 'HEAD~1', '--json', '--threshold=1'], repo.dir);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).over, true);
});

test('config prints the resolved configuration and diagnoses a missing explicit file', (t) => {
  const repo = new FixtureRepo();
  t.after(() => repo.cleanup());
  repo.write({ 'custom.json': '{"readme":{"offer":false}}' });

  const resolved = invokeCli(['config', '--config', join(repo.dir, 'custom.json')], repo.dir);
  assert.equal(resolved.status, 0);
  assert.equal(resolved.stderr, '');
  assert.equal(JSON.parse(resolved.stdout).readme.offer, false);

  const missing = invokeCli(['config', '--config', join(repo.dir, 'missing.json')], repo.dir);
  assert.equal(missing.status, 2);
  assert.equal(missing.stdout, '');
  assert.match(missing.stderr, /codegrowth: config file not found: .*missing\.json/);
});

test('hook config errors leave the hook successful and are reported in debug mode', (t) => {
  const repo = new FixtureRepo();
  t.after(() => repo.cleanup());
  repo.write({ '.codegrowth.json': '{' });
  const input = JSON.stringify({ cwd: repo.dir });

  const quiet = invokeCli(['hook', 'stop'], repo.dir, { input });
  assert.equal(quiet.status, 0);
  assert.equal(quiet.stdout, '');
  assert.equal(quiet.stderr, '');

  const debug = invokeCli(['hook', 'stop'], repo.dir, { input, debug: '1' });
  assert.equal(debug.status, 0);
  assert.equal(debug.stdout, '');
  assert.match(debug.stderr, /codegrowth hook: Error: could not read .*\.codegrowth\.json/);
});
