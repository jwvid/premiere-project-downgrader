#!/usr/bin/env node
// Command-line version: node tools/convert.mjs <in.prproj> [out.prproj]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { downgradeXml, isGzip } from '../src/downgrader.js';

const [, , input, output = input.replace(/\.prproj$/i, '') + '_2026.prproj'] = process.argv;
if (!input) { console.error('usage: node tools/convert.mjs <in.prproj> [out.prproj]'); process.exit(2); }
const raw = readFileSync(input);
const xml = (isGzip(raw) ? gunzipSync(raw) : raw).toString('utf8');
const { xml: out, report } = downgradeXml(xml, '26.5');
writeFileSync(output, gzipSync(Buffer.from(out, 'utf8')));
console.log(JSON.stringify({ output, ...report }, null, 1));
