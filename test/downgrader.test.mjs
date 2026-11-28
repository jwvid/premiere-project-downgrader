import test from 'node:test';
import assert from 'node:assert/strict';
import { downgradeXml, inspectXml, targetsFor } from '../src/downgrader.js';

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
  const { xml, report } = downgradeXml(sample(46, 31, 24, 19), '2026');
  assert.equal(inspectXml(xml).projectVersion, 45);
  assert.match(xml, /ClassID="7a5c103e[^"]*" Version="30"/);
  assert.match(xml, /ClassID="a36e4719[^"]*" Version="23"/);
  assert.match(xml, /<Clip Version="18"\/>/);
  assert.match(xml, /ClassID="9308dbef[^"]*" Version="11"/);
  assert.equal(report.changedTotal, 4);
});

test('27.1 beta numbers too', () => {
  const { xml } = downgradeXml(sample(46, 32, 25, 19), '2026');
  assert.match(xml, /Version="30"/);
  assert.match(xml, /ClassID="a36e4719[^"]*" Version="23"/);
});

test('text content and length otherwise untouched', () => {
  const src = sample(46, 31, 24, 19);
  const { xml } = downgradeXml(src, '2026');
  assert.equal(xml.length, src.length);
  assert.ok(xml.includes('a &lt;b&gt; Version="99"'));
  const strip = (s) => s.replace(/ Version="\d+"/g, '');
  assert.equal(strip(xml), strip(src));
});

test('2026 project is left alone', () => {
  const src = sample(45, 30, 23, 18);
  const { xml, report } = downgradeXml(src, '2026');
  assert.equal(xml, src);
  assert.equal(report.changedTotal, 0);
});

test('unknown classes are reported, not changed', () => {
  const { xml, report } = downgradeXml(sample(46, 31, 24, 19), '2026');
  assert.ok(xml.includes('<FutureThing ObjectID="4" ClassID="00000000-0000-0000-0000-000000000000" Version="3"/>'));
  assert.deepEqual(report.unknown.map((u) => u.tag), ['FutureThing']);
});

test('non-Premiere XML is rejected', () => {
  assert.throws(() => downgradeXml('<?xml version="1.0"?><svg/>', '2026'), /NOT_PREMIERE/);
});

test('2025 target lowers the 2026 class bumps too', () => {
  const { xml } = downgradeXml(sample(46, 31, 24, 19), '2025');
  assert.equal(inspectXml(xml).projectVersion, 43);
  assert.match(xml, /ClassID="a36e4719[^"]*" Version="21"/);
  assert.match(xml, /ClassID="9308dbef[^"]*" Version="11"/);
});

test('early 2026 target uses VideoStream 22', () => {
  const { xml } = downgradeXml(sample(46, 31, 24, 19), '2026-early');
  assert.match(xml, /ClassID="a36e4719[^"]*" Version="22"/);
});

test('targets offered depend on the saving build', () => {
  assert.deepEqual(targetsFor({ savedWith: '27.0.0', projectVersion: 46 }), ['2026', '2026-early', '2025']);
  assert.deepEqual(targetsFor({ savedWith: '26.5.2', projectVersion: 45 }), ['2026-early', '2025']);
  assert.deepEqual(targetsFor({ savedWith: '26.2.2', projectVersion: 45 }), ['2025']);
  assert.deepEqual(targetsFor({ savedWith: '25.6.6', projectVersion: 43 }), []);
  assert.deepEqual(targetsFor({ savedWith: null, projectVersion: 46 }), ['2026', '2026-early', '2025']);
});

test('2025 target puts back defaults 2026 leaves out, in order, keyframes respected', () => {
  const src = `<?xml version="1.0" encoding="UTF-8" ?>
<PremiereData Version="3">
\t<Project ObjectID="1" ClassID="${P}" Version="46"/>
\t<VideoClipTrack ObjectID="5" ClassID="f68dcd81-8805-11d5-af2d-9bfa89d4ddd4" Version="9">
\t\t<ClipTrack Version="5">
\t\t\t<Track Version="4">
\t\t\t\t<ID>1</ID>
\t\t\t</Track>
\t\t</ClipTrack>
\t</VideoClipTrack>
\t<VideoComponentParam ObjectID="6" ClassID="fe47129e-6c94-4fc0-95d5-c056a517aaf3" Version="10">
\t\t<Name>Scale</Name>
\t</VideoComponentParam>
\t<VideoComponentParam ObjectID="7" ClassID="fe47129e-6c94-4fc0-95d5-c056a517aaf3" Version="10">
\t\t<Name>Scale</Name>
\t\t<IsTimeVarying>true</IsTimeVarying>
\t\t<Keyframes>1,2;</Keyframes>
\t</VideoComponentParam>
</PremiereData>`;
  const { xml, report } = downgradeXml(src, '2025');
  assert.match(xml, /<Track Version="3">[\s\S]*<IsLocked>false<\/IsLocked>[\s\S]*<IsSyncLocked>true<\/IsSyncLocked>[\s\S]*<\/Track>/);
  const p6 = xml.slice(xml.indexOf('ObjectID="6"'), xml.indexOf('ObjectID="7"'));
  const p7 = xml.slice(xml.indexOf('ObjectID="7"'));
  assert.match(p6, /<IsTimeVarying>false<\/IsTimeVarying>/);
  assert.doesNotMatch(p7, /<IsTimeVarying>false/);
  assert.ok(report.filledTotal >= 4);
  assert.doesNotThrow(() => inspectXml(xml));
});
