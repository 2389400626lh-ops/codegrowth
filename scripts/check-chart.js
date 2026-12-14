// CI renders one golden SVG with the runner's Chrome. npm test checks the SVG itself.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage();
  await page.goto(new URL('../test/fixtures/charts/long-labels.svg', import.meta.url).href);
  const labels = await page.locator('text').evaluateAll((nodes) => nodes.map((node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect();
    return { text: node.textContent, left, right, top, bottom };
  }));

  assert.ok(labels.length > 1, 'expected chart labels');
  for (const [i, a] of labels.entries()) {
    for (const b of labels.slice(i + 1)) {
      assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
        `"${a.text}" overlaps "${b.text}"`);
    }
  }
  console.log(`${labels.length} chart labels rendered without overlap`);
} finally {
  await browser.close();
}
