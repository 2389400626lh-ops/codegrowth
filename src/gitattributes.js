import { globToRegExp } from './glob.js';
import { readBlobs } from './git.js';

const attr = /^(?:(-)(linguist-(?:generated|vendored|documentation))|(linguist-(?:generated|vendored|documentation))(?:=(true|false))?)$/;
const file = '.gitattributes';

export function parseAttributes(text) {
  const rules = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const fields = line.match(/^("(?:[^"\\]|\\.)*"|\S+)\s+(.*)$/);
    if (!fields) continue;
    let [, pattern, rest] = fields;
    if (pattern.startsWith('"')) {
      try { pattern = JSON.parse(pattern); } catch { continue; }
    }
    if (!pattern || pattern.startsWith('!') || pattern.endsWith('/')) continue;
    const attrs = {};
    for (const field of rest.split(/\s+/)) {
      const match = attr.exec(field);
      if (match) attrs[match[2] ?? match[3]] = !match[1] && match[4] !== 'false';
    }
    if (Object.keys(attrs).length) rules.push({ pattern, attrs });
  }
  return rules;
}

export function isAttributesFile(path) {
  return path === file || path.endsWith('/' + file);
}

export function rulesByDir(files) {
  return new Map(files.filter(([, rules]) => rules?.length).map(([path, rules]) => [path.slice(0, -file.length), rules]));
}

export function attributeFor(path, rules) {
  let attrs;
  const apply = (relative, list) => {
    for (const rule of list ?? []) {
      if (globToRegExp(rule.pattern, false).test(relative)) Object.assign(attrs ??= {}, rule.attrs);
    }
  };
  if (Array.isArray(rules)) apply(path, rules);
  else if (rules?.size) {
    apply(path, rules.get(''));
    for (let slash = path.indexOf('/'); slash !== -1; slash = path.indexOf('/', slash + 1)) {
      apply(path.slice(slash + 1), rules.get(path.slice(0, slash + 1)));
    }
  }
  return attrs;
}

// Parse each distinct blob once, then scope it by path in each commit.
export function treeAttributes(root, trees, config) {
  if (config.gitattributes === false) return trees.map(() => undefined);
  const files = trees.map((entries) => entries.filter((e) => isAttributesFile(e.path) && e.size <= config.maxFileBytes));
  const parsed = new Map();
  readBlobs(root, [...new Set(files.flatMap((entries) => entries.map((e) => e.sha)))], (sha, buf) => {
    parsed.set(sha, parseAttributes(buf.toString('utf8')));
  });
  return files.map((entries) => rulesByDir(entries.map(({ path, sha }) => [path, parsed.get(sha)])));
}
