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

  const after = inspectXml(out);
  return {
    xml: out,
    report: {
      target: targetId,
      before: info,
      afterProjectVersion: after.projectVersion,
      changed: [...changes.values()]
        .map((c) => ({ tag: c.tag, from: [...c.from].sort((a, b) => a - b), to: c.to, count: c.count }))
        .sort((a, b) => b.count - a.count),
      changedTotal: [...changes.values()].reduce((n, c) => n + c.count, 0),
      unknown: [...unknown.values()].sort((a, b) => b.count - a.count),
    },
  };
}

export function isGzip(bytes) {
  return bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export { TARGETS };
