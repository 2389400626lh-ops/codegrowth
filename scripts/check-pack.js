#!/usr/bin/env node
// Checks what `npm publish` would ship: only the CLI, its sources, the config
// schema and docs, every relative import resolvable inside the package, and the
// packed CLI actually runs. Used in CI and before publishing.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCHEMA = 'schema/codegrowth.schema.json';
const ALLOWED = [/^cli\/[^/]+\.js$/, /^src\/[^/]+\.js$/, /^(README|CHANGELOG)\.md$/, /^LICENSE$/, /^package\.json$/];
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' });

export function checkFiles(files) {
  const problems = [];
  const set = new Set(files);
  if (!set.has(SCHEMA)) problems.push('missing ' + SCHEMA);
  for (const f of files) if (f !== SCHEMA && !ALLOWED.some((re) => re.test(f))) problems.push(`unexpected file in package: ${f}`);
  for (const f of files.filter((p) => p.endsWith('.js'))) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/(?:(?:^|\n)\s*import\s[^'"(]*|\bimport\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = posix.normalize(posix.join(posix.dirname(f), m[1]));
      if (!set.has(target)) problems.push(`${f} imports ${m[1]}, which is not in the package`);
    }
  }
  return problems;
}

function main() {
  const [info] = JSON.parse(run(npm, ['pack', '--dry-run', '--json', '--ignore-scripts'], ROOT));
  const files = info.files.map((f) => f.path.replace(/\\/g, '/'));
  const problems = checkFiles(files);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  // Pack for real, install the tarball in an empty project and run the bin.
  const dir = mkdtempSync(join(tmpdir(), 'codegrowth-pack-'));
  try {
    const [packed] = JSON.parse(run(npm, ['pack', '--json', '--ignore-scripts', '--pack-destination', dir], ROOT));
    writeFileSync(join(dir, 'package.json'), '{"private":true}');
    run(npm, ['install', '--no-audit', '--no-fund', '--ignore-scripts', join(dir, packed.filename)], dir);
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    const v = run(process.execPath, [join(dir, 'node_modules', 'codegrowth', 'cli', 'codegrowth.js'), '--version'], dir).trim();
    if (v !== pkg.version) throw new Error(`packed CLI printed "${v}", expected ${pkg.version}`);
    console.log(`ok: ${files.length} files, ${(info.size / 1024).toFixed(1)} kB packed, installed CLI prints ${v}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
