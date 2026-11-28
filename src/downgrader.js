// Premiere Pro project (.prproj) downgrader core.
// A .prproj is gzip-compressed XML. Every serialized object carries a Version
// attribute, and Premiere refuses a project when the Project object or any
// class version is newer than the build it is running. Downgrading rewrites
// those numbers to the newest values the target build writes itself.
// Pure string work: no DOM, the rest of the file stays byte-identical.

import { TARGETS, PROJECT_CLASS_ID } from './version-tables.js';

const OPEN_TAG = /<([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
const VERSION_ATTR = /(\sVersion\s*=\s*")(\d+)(")/;
const CLASS_ATTR = /\sClassID\s*=\s*"([^"]*)"/;

export const PROJECT_VERSION_NAMES = {
  33: 'Premiere Pro CC 2017',
  38: 'Premiere Pro 2020 (14.x)',
  40: 'Premiere Pro 2022',
  41: 'Premiere Pro 2023',
  42: 'Premiere Pro 2024',
  43: 'Premiere Pro 2025',
  45: 'Premiere Pro 2026',
  46: 'Premiere Pro 2027',
};

export function describeProjectVersion(v) {
  if (v == null) return null;
  if (PROJECT_VERSION_NAMES[v]) return PROJECT_VERSION_NAMES[v];
  if (v > 46) return 'Premiere Pro 2027+';
  return null;
}

/** Reads the project version and the build that last saved the file. */
export function inspectXml(xml) {
  const head = xml.slice(0, 4096);
  if (!/<PremiereData[\s>]/.test(head)) {
    throw new Error('NOT_PREMIERE');
  }
  const proj = xml.match(
    new RegExp(`<Project\\s[^>]*ClassID="${PROJECT_CLASS_ID}"[^>]*>`)
  );
  const pv = proj ? Number((proj[0].match(VERSION_ATTR) || [])[2]) : null;
  const modified = (xml.match(/<MZ\.BuildVersion\.Modified>([^<]*)</) || [])[1] || null;
  const created = (xml.match(/<MZ\.BuildVersion\.Created>([^<]*)</) || [])[1] || null;
  const build = (s) => (s ? s.split(' ')[0].replace(/x\d+$/, '') : null);
  return {
    projectVersion: Number.isFinite(pv) ? pv : null,
    savedWith: build(modified),
    createdWith: build(created),
  };
}

const PROJECT_KEY = `Project|${PROJECT_CLASS_ID}`;
const buildTuple = (s) => (s && /^\d+\.\d+\.\d+$/.test(s) ? s.split('.').map(Number) : null);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Target ids that are older than the build the project came from, newest first. */
export function targetsFor(info) {
  const src = buildTuple(info.savedWith);
  return Object.entries(TARGETS)
    .filter(([, t]) => {
      if (src) return cmp(src, buildTuple(t.upTo)) > 0;
      return info.projectVersion != null && info.projectVersion > t.classes[PROJECT_KEY];
    })
    .sort(([, a], [, b]) => cmp(buildTuple(b.upTo), buildTuple(a.upTo)))
    .map(([id]) => id);
}

/**
 * Lowers every Version attribute that is newer than the target build.
 * Returns the rewritten XML and a report of what changed.
 */
export function downgradeXml(xml, targetId) {
  const target = TARGETS[targetId];
  if (!target) throw new Error('UNKNOWN_TARGET');
  const info = inspectXml(xml);
  const changes = new Map(); // key -> {tag, from:Set, to, count}
  const unknown = new Map(); // key -> {tag, version, count}

  const out = xml.replace(OPEN_TAG, (whole, tag, attrs) => {
    const vm = attrs.match(VERSION_ATTR);
    if (!vm) return whole;
    const cm = attrs.match(CLASS_ATTR);
    const key = `${tag}|${cm ? cm[1] : ''}`;
    const version = Number(vm[2]);
    const max = target.classes[key];
    if (max === undefined) {
      // Class the target build never writes. Usually harmless (rare element
      // missing from the reference table) but may be a newer feature.
      const u = unknown.get(key) || { tag, version, count: 0 };
      u.count += 1;
      u.version = Math.max(u.version, version);
      unknown.set(key, u);
      return whole;
    }
    if (version <= max) return whole;
    const c = changes.get(key) || { tag, from: new Set(), to: max, count: 0 };
    c.from.add(version);
    c.count += 1;
    changes.set(key, c);
    return whole.replace(VERSION_ATTR, `$1${max}$3`);
  });

  const filled = target.fill ? fillDefaults(out, target.fill) : { xml: out, filled: [] };
  const after = inspectXml(filled.xml);
  return {
    xml: filled.xml,
    report: {
      target: targetId,
      before: info,
      afterProjectVersion: after.projectVersion,
      changed: [...changes.values()]
        .map((c) => ({ tag: c.tag, from: [...c.from].sort((a, b) => a - b), to: c.to, count: c.count }))
        .sort((a, b) => b.count - a.count),
      changedTotal: [...changes.values()].reduce((n, c) => n + c.count, 0),
      unknown: [...unknown.values()].sort((a, b) => b.count - a.count),
      filled: filled.filled,
      filledTotal: filled.filled.reduce((n, f) => n + f.count, 0),
    },
  };
}

const ANY_TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
const OBJ_ATTR = /\sObject(?:U)?ID\s*=/;

/**
 * Premiere 2026 stopped writing fields that hold their default value;
 * Premiere 2025 still expects them. Puts them back, in 2025's order.
 * rules: { "Tag|ClassID/child/...": { fill: {field: value}, order: [...],
 *          unlessChild: {field: childTag} } }  (skip the field when childTag exists)
 */
export function fillDefaults(xml, rules) {
  const edits = []; // [pos, deleteCount, text]
  const counts = new Map();
  const stack = [];
  ANY_TAG.lastIndex = 0;
  let m;
  while ((m = ANY_TAG.exec(xml))) {
    const [whole, closing, tag, attrs, selfClose] = m;
    const start = m.index;
    if (closing) {
      const f = stack.pop();
      if (f && f.tag === tag && f.rule) apply(f, start, null);
      continue;
    }
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push({ tag, start });
    let key = null;
    if (stack.length === 1 && OBJ_ATTR.test(attrs)) {
      const cm = attrs.match(CLASS_ATTR);
      key = `${tag}|${cm ? cm[1] : ''}`;
    } else if (parent && parent.key && !OBJ_ATTR.test(attrs)) {
      key = `${parent.key}/${tag}`;
    }
    const frame = { tag, attrs, key, rule: key ? rules[key] : undefined, start, end: start + whole.length, children: [] };
    if (selfClose) {
      if (frame.rule) apply(frame, null, whole);
      continue;
    }
    stack.push(frame);
  }

  function lineIndent(pos) {
    const nl = xml.lastIndexOf('\n', pos - 1);
    const ws = xml.slice(nl + 1, pos);
    return /^[ \t]*$/.test(ws) ? ws : '';
  }

  function apply(f, closeStart, selfTag) {
    const have = new Set(f.children.map((c) => c.tag));
    const unless = f.rule.unlessChild || {};
    const missing = Object.keys(f.rule.fill).filter((k) => !have.has(k) && !(unless[k] && have.has(unless[k])));
    if (!missing.length) return;
    const order = f.rule.order || [];
    const outer = lineIndent(f.start);
    const inner = outer + '\t';
    const line = (k) => `<${k}>${f.rule.fill[k]}</${k}>`;
    for (const k of missing) {
      const c = counts.get(f.key + ' ' + k) || { tag: f.key.split('|')[0], field: k, count: 0 };
      c.count += 1;
      counts.set(f.key + ' ' + k, c);
    }
    if (selfTag) {
      const body = missing.map((k) => `\n${inner}${line(k)}`).join('');
      edits.push([f.start, selfTag.length, `${selfTag.replace(/\s*\/>$/, '>')}${body}\n${outer}</${f.tag}>`]);
      return;
    }
    for (const k of missing) {
      const idx = order.indexOf(k);
      const next = idx < 0 ? null : f.children.find((c) => {
        const j = order.indexOf(c.tag);
        return j > idx;
      });
      if (next) edits.push([next.start, 0, `${line(k)}\n${lineIndent(next.start)}`]);
      else edits.push([closeStart, 0, `\t${line(k)}\n${lineIndent(closeStart)}`]);
    }
  }

  if (!edits.length) return { xml, filled: [] };
  edits.sort((a, b) => a[0] - b[0]);
  let out = '';
  let pos = 0;
  for (const [at, del, text] of edits) {
    out += xml.slice(pos, at) + text;
    pos = at + del;
  }
  out += xml.slice(pos);
  return { xml: out, filled: [...counts.values()].sort((a, b) => b.count - a.count) };
}

export function isGzip(bytes) {
  return bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export { TARGETS };
