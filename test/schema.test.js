import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ALERT_IDS, DEFAULT_CONFIG, loadConfig, starterConfig } from '../src/config.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const schema = JSON.parse(read('schema/codegrowth.schema.json'));

// The test suite runs without npm install. Check just the keywords used here.
function accepts(value, rule = schema) {
  if (rule.enum && !rule.enum.includes(value)) return false;
  if (rule.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    return Object.entries(value).every(([key, item]) => {
      if (Object.hasOwn(rule.properties, key)) return accepts(item, rule.properties[key]);
      return rule.additionalProperties !== false ||
        Object.keys(rule.patternProperties).some((pattern) => new RegExp(pattern).test(key));
    });
  }
  if (rule.type === 'array') return Array.isArray(value) && value.every((item) => accepts(item, rule.items));
  if (rule.type === 'integer' ? !Number.isInteger(value) : typeof value !== rule.type) return false;
  return !(value < rule.minimum || value > rule.maximum || value <= rule.exclusiveMinimum);
}

test('schema covers the CLI defaults and alert IDs', () => {
  function defaults(rule) {
    if (!rule.properties) return rule.default;
    return Object.fromEntries(Object.entries(rule.properties).map(([k, v]) => [k, defaults(v)]));
  }
  assert.deepEqual(defaults(schema), DEFAULT_CONFIG);
  assert.deepEqual(schema.properties.alerts.properties.disable.items.enum, ALERT_IDS);
  assert.ok(accepts(DEFAULT_CONFIG));
  assert.ok(accepts(starterConfig()));
  assert.ok(accepts({ $comment: 'notes', session: { $comment: 'local' } }));
  assert.ok(accepts({ points: 2, maxFileBytes: 0.5, session: { maxPct: 0 } }));
  assert.ok(accepts({ points: 52, ai: { days: 365 }, session: { maxPct: 100 } }));
});

test('schema accepts every README config and usage guide recipe', () => {
  for (const text of [read('README.md'), read('docs/usage.md').split('## Configuration recipes')[1]]) {
    const blocks = [...text.matchAll(/```json\r?\n([\s\S]*?)```/g)];
    assert.ok(blocks.length > 0);
    for (const [, json] of blocks) assert.ok(accepts(JSON.parse(json)), json);
  }
});

test('schema rejects invalid options alongside the CLI', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'codegrowth-schema-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const config of [
    { poinst: 5 }, { points: 1 }, { points: 53 }, { points: 2.5 }, { by: 'year' }, { compareTo: 'tag' },
    { ignore: '*.log' }, { ignore: [42] }, { maxFileBytes: 0 }, { maxFileBytes: '10' },
    { categories: { vendor: [] } }, { categories: { docs: 'docs/**' } },
    { alerts: { minLines: -1 } }, { alerts: { disable: 'all' } }, { alerts: { disable: ['nope'] } },
    { readme: { sparkline: 'yes' } }, { readme: { chart: 'pie' } }, { readme: { rows: 0 } },
    { readme: { alerts: 1 } }, { readme: { offer: null } }, { session: { enabled: 'no' } },
    { session: { maxLines: 0 } }, { session: { maxPct: 101 } }, { session: { minRepoLines: -1 } },
    { ai: { track: 1 } }, { ai: { days: 0 } }, { ai: { days: 366 } },
  ]) {
    const json = JSON.stringify(config);
    writeFileSync(join(dir, '.codegrowth.json'), json);
    assert.throws(() => loadConfig(dir), /invalid \.codegrowth\.json/, json);
    assert.equal(accepts(config), false, json);
  }
});
