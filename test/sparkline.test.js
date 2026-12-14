import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { growthChartSvg } from '../src/sparkline.js';

function point(label, source, tests, docs, config) {
  return { label, totals: { source, tests, docs, config, total: source + tests + docs + config } };
}

const charts = {
  single: [point('now', 120, 40, 15, 5)],
  flat: ['Jan', 'Feb', 'Mar'].map((label) => point(label, 100, 50, 8, 2)),
  'steep-growth': [
    point('Jan', 10, 2, 0, 1),
    point('Feb', 15, 4, 3, 1),
    point('Mar', 4000, 1500, 120, 30),
  ],
  shrinking: [
    point('Jan', 800, 320, 80, 20),
    point('Feb', 500, 200, 50, 10),
    point('Mar', 100, 40, 0, 0),
  ],
  'huge-numbers': [
    point('v1', 100_000_000, 80_000_000, 500_000, 40_000),
    point('v2', 1_250_000_000, 350_000_000, 5_000_000, 25_000),
  ],
  'long-labels': [
    point('release-2026-01-01 <preview> & "alpha" 1234567', 200, 100, 50, 10),
    point('release-2026-12-31-production-candidate-42', 300, 295, 280, 10),
  ],
};

for (const [name, points] of Object.entries(charts)) {
  test(`growth chart matches golden SVG: ${name}`, () => {
    const file = new URL(`./fixtures/charts/${name}.svg`, import.meta.url);
    const svg = growthChartSvg(points);
    // After an intentional layout change, run node test/sparkline.test.js --update and review the diff.
    if (process.argv.includes('--update')) writeFileSync(file, svg);
    assert.equal(svg, readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
  });
}
