import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkNode, NODE_MESSAGE } from '../src/node-check.js';

const sink = () => { const s = { text: '', write: (t) => { s.text += t; } }; return s; };

test('Node 22 and newer run normally', () => {
  for (const v of ['22.0.0', '22.11.0', '24.1.0']) assert.equal(checkNode(['snapshot'], v, sink()), null);
});

test('an old Node gets one clear line for commands a person runs', () => {
  const err = sink();
  assert.equal(checkNode(['snapshot'], '20.18.0', err), 1);
  assert.equal(err.text, `${NODE_MESSAGE} (this is Node 20.18.0).\n`);
  assert.match(err.text, /Node 22 or newer.*https:\/\/nodejs\.org\//);
});

test('session hooks stay silent on an old Node', () => {
  const err = sink();
  assert.equal(checkNode(['hook', 'stop'], '16.20.2', err), 0);
  assert.equal(err.text, '');
});

test('hooks run node directly with command + args (no shell string)', () => {
  const hooks = JSON.parse(readFileSync(new URL('../hooks/hooks.json', import.meta.url), 'utf8')).hooks;
  const handlers = Object.entries(hooks).flatMap(([event, groups]) => groups.flatMap((g) => g.hooks.map((h) => ({ event, ...h }))));
  assert.equal(handlers.length, 3);
  const events = { SessionStart: 'session-start', Stop: 'stop', SessionEnd: 'session-end' };
  for (const h of handlers) {
    assert.equal(h.type, 'command');
    assert.equal(h.command, 'node');
    assert.deepEqual(h.args, ['${CLAUDE_PLUGIN_ROOT}/cli/codegrowth.js', 'hook', events[h.event]]);
  }
});
