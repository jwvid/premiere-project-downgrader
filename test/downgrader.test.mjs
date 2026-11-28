import test from 'node:test';
import assert from 'node:assert/strict';
import { downgradeXml, inspectXml } from '../src/downgrader.js';

const P = '62ad66dd-0dcd-42da-a660-6d8fbde94876';
const sample = (pv, media, vs, clip) => `<?xml version="1.0" encoding="UTF-8" ?>
<PremiereData Version="3">
\t<Project ObjectRef="1"/>
\t<Project ObjectID="1" ClassID="${P}" Version="${pv}">
\t\t<Node Version="1"><Properties Version="1"><MZ.BuildVersion.Modified>27.0.0x88 - Thu</MZ.BuildVersion.Modified></Properties></Node>
\t</Project>
\t<Media ObjectUID="a" ClassID="7a5c103e-f3ac-4391-b6b4-7cc3d2f9a7ff" Version="${media}"><Title>a &lt;b&gt; Version="99"</Title></Media>
\t<VideoStream ObjectID="2" ClassID="a36e4719-3ec6-4a0c-ab11-8b4aab377aa5" Version="${vs}"/>
\t<VideoClip ObjectID="3" ClassID="9308dbef-2440-4acb-9ab2-953b9a4e82ec" Version="11"><Clip Version="${clip}"/></VideoClip>
\t<FutureThing ObjectID="4" ClassID="00000000-0000-0000-0000-000000000000" Version="3"/>
</PremiereData>`;

test('2027 numbers come down to what 26.5 writes', () => {
  const { xml, report } = downgradeXml(sample(46, 31, 24, 19), '26.5');
  assert.equal(inspectXml(xml).projectVersion, 45);
  assert.match(xml, /ClassID="7a5c103e[^"]*" Version="30"/);
  assert.match(xml, /ClassID="a36e4719[^"]*" Version="23"/);
  assert.match(xml, /<Clip Version="18"\/>/);
  assert.match(xml, /ClassID="9308dbef[^"]*" Version="11"/);
  assert.equal(report.changedTotal, 4);
});

test('27.1 beta numbers too', () => {
  const { xml } = downgradeXml(sample(46, 32, 25, 19), '26.5');
  assert.match(xml, /Version="30"/);
  assert.match(xml, /ClassID="a36e4719[^"]*" Version="23"/);
});

test('text content and length otherwise untouched', () => {
  const src = sample(46, 31, 24, 19);
  const { xml } = downgradeXml(src, '26.5');
  assert.equal(xml.length, src.length);
  assert.ok(xml.includes('a &lt;b&gt; Version="99"'));
  const strip = (s) => s.replace(/ Version="\d+"/g, '');
  assert.equal(strip(xml), strip(src));
});

test('2026 project is left alone', () => {
  const src = sample(45, 30, 23, 18);
  const { xml, report } = downgradeXml(src, '26.5');
  assert.equal(xml, src);
  assert.equal(report.changedTotal, 0);
});

test('unknown classes are reported, not changed', () => {
  const { xml, report } = downgradeXml(sample(46, 31, 24, 19), '26.5');
  assert.ok(xml.includes('<FutureThing ObjectID="4" ClassID="00000000-0000-0000-0000-000000000000" Version="3"/>'));
  assert.deepEqual(report.unknown.map((u) => u.tag), ['FutureThing']);
});

test('non-Premiere XML is rejected', () => {
  assert.throws(() => downgradeXml('<?xml version="1.0"?><svg/>', '26.5'), /NOT_PREMIERE/);
});
