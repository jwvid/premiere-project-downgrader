#!/usr/bin/env node
// Command-line version:
//   node tools/convert.mjs <in.prproj> [--target 2026|2026-early|2025] [out.prproj]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { downgradeXml, isGzip, TARGETS } from '../src/downgrader.js';

const args = process.argv.slice(2);
const ti = args.indexOf('--target');
const target = ti >= 0 ? args.splice(ti, 2)[1] : '2026';
const [input, output = input?.replace(/\.prproj$/i, '') + `_${target}.prproj`] = args;
if (!input || !TARGETS[target]) {
  console.error(`usage: node tools/convert.mjs <in.prproj> [--target ${Object.keys(TARGETS).join('|')}] [out.prproj]`);
  process.exit(2);
}
const raw = readFileSync(input);
const xml = (isGzip(raw) ? gunzipSync(raw) : raw).toString('utf8');
const { xml: out, report } = downgradeXml(xml, target);
writeFileSync(output, gzipSync(Buffer.from(out, 'utf8')));
console.log(JSON.stringify({ output, ...report }, null, 1));
