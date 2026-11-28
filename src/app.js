import { downgradeXml, inspectXml, describeProjectVersion, isGzip, TARGETS } from './downgrader.js';

const $ = (s) => document.querySelector(s);
const lang = (navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en';
document.documentElement.lang = lang;

const T = {
  ko: {
    title: 'Premiere 프로젝트 다운그레이드',
    lead: 'Premiere Pro 2027에서 저장한 프로젝트를 Premiere Pro 2026(26.5)에서 열 수 있게 바꿉니다.',
    privacy: '파일은 이 브라우저 안에서만 처리합니다. 서버로 올라가지 않습니다.',
    drop: '.prproj 파일을 여기에 놓거나 눌러서 선택해 주세요',
    dropSub: '여러 파일을 한 번에 넣을 수 있습니다',
    warnTitle: '변환 전에 확인해 주세요',
    warn1: '2027에서만 있는 효과, 기능, 설정은 2026에서 사라지거나 오류가 날 수 있습니다.',
    warn2: '원본 파일은 바꾸지 않습니다. 변환한 사본을 새로 저장합니다. 원본은 지우지 말고 보관해 주세요.',
    warn3: '2026에서 연 뒤 시퀀스, 효과, 키프레임, 자막을 직접 확인해 주세요.',
    warn4: 'Adobe가 지원하는 방법이 아닙니다. 중요한 프로젝트는 백업을 먼저 해 주세요.',
    agree: '위 내용을 확인했습니다',
    target: '변환 대상',
    reading: '읽는 중',
    converting: '변환하는 중',
    saved: '저장 버전',
    project: '프로젝트 버전',
    changed: (n) => `버전 번호 ${n.toLocaleString()}곳을 바꿨습니다`,
    nothing: '이미 2026에서 열 수 있는 프로젝트입니다. 바꿀 것이 없습니다.',
    unknown: (n) => `2026 기준표에 없는 항목 ${n}종이 있습니다. 2026에서 사라지거나 오류가 날 수 있습니다.`,
    newer: '2027보다 새 버전에서 저장한 파일입니다. 변환은 하지만 열리지 않을 수 있습니다.',
    download: '변환한 파일 받기',
    again: '다시 받기',
    notPremiere: 'Premiere 프로젝트 파일이 아닙니다.',
    readFail: '파일을 읽지 못했습니다. 손상되었거나 다른 형식일 수 있습니다.',
    details: '바꾼 항목 보기',
    howTitle: '어떻게 바꾸나요',
    how: [
      '.prproj 파일은 gzip으로 압축한 XML입니다. 저장된 항목마다 Version 번호가 있고, Premiere는 자기가 아는 것보다 높은 번호가 있으면 파일을 열지 않습니다.',
      '실제 2026과 2027 프로젝트 약 2,100개를 비교한 결과, 2027에서 번호가 오른 항목은 프로젝트(45→46), 미디어(30→31, 27.1은 32), 비디오 스트림(23→24, 27.1은 25), 클립(18→19) 네 가지였습니다. 구조가 새로 생긴 항목은 없었습니다.',
      '이 도구는 2026이 직접 쓰는 최고 번호보다 높은 번호만 그 값으로 낮춥니다. 나머지 내용은 한 글자도 바꾸지 않습니다.',
    ],
    openTitle: '연 뒤에',
    open: '2026에서 열면 Premiere가 프로젝트를 변환한다고 묻거나 저장 위치를 물을 수 있습니다. 새 이름으로 저장해 주세요.',
    footer: '이 도구는 Adobe와 관계없는 비공식 도구입니다.',
    suffix: '_2026',
    file: '파일',
    count: '개수',
  },
  en: {
    title: 'Premiere Project Downgrader',
    lead: 'Makes a project saved in Premiere Pro 2027 open in Premiere Pro 2026 (26.5).',
    privacy: 'Files are processed in this browser only. Nothing is uploaded.',
    drop: 'Drop .prproj files here, or click to choose',
    dropSub: 'You can add several files at once',
    warnTitle: 'Please read before converting',
    warn1: 'Effects, features and settings that exist only in 2027 may be lost or cause errors in 2026.',
    warn2: 'Your original file is not changed. A converted copy is saved. Keep the original.',
    warn3: 'After opening in 2026, check sequences, effects, keyframes and captions.',
    warn4: 'This is not supported by Adobe. Back up important projects first.',
    agree: 'I understand',
    target: 'Target',
    reading: 'Reading',
    converting: 'Converting',
    saved: 'Saved with',
    project: 'Project version',
    changed: (n) => `Changed ${n.toLocaleString()} version numbers`,
    nothing: 'This project already opens in 2026. Nothing to change.',
    unknown: (n) => `${n} item types are not in the 2026 reference table. They may be lost or cause errors in 2026.`,
    newer: 'This file was saved by a version newer than 2027. It will be converted but may not open.',
    download: 'Download converted file',
    again: 'Download again',
    notPremiere: 'This is not a Premiere project file.',
    readFail: 'Could not read the file. It may be damaged or in another format.',
    details: 'Show changed items',
    howTitle: 'How it works',
    how: [
      'A .prproj file is gzip-compressed XML. Every saved item has a Version number, and Premiere refuses a file that contains a number higher than it knows.',
      'Comparing about 2,100 real 2026 and 2027 projects, 2027 raised four numbers: Project (45→46), Media (30→31, 32 in 27.1), VideoStream (23→24, 25 in 27.1) and Clip (18→19). No new structure was found.',
      'This tool lowers only the numbers that are higher than what 2026 itself writes. Everything else stays byte for byte the same.',
    ],
    openTitle: 'After opening',
    open: 'Premiere 2026 may ask to convert the project or where to save it. Save it under a new name.',
    footer: 'Unofficial tool, not affiliated with Adobe.',
    suffix: '_2026',
    file: 'File',
    count: 'Count',
  },
}[lang];

const TARGET_ID = '26.5';

function fill() {
  document.title = T.title;
  for (const el of document.querySelectorAll('[data-t]')) {
    const v = T[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  }
  $('#how').replaceChildren(...T.how.map((p) => Object.assign(document.createElement('p'), { textContent: p })));
  $('#targetName').textContent = TARGETS[TARGET_ID].label;
}

async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function gzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function outName(name) {
  const base = name.replace(/\.prproj$/i, '');
  return `${base}${T.suffix}.prproj`;
}

async function handle(file, auto) {
  const card = el('li', 'card');
  const head = el('div', 'card-head');
  head.append(el('strong', 'fname', file.name), el('span', 'state', T.reading));
  card.append(head);
  $('#results').prepend(card);
  const state = head.querySelector('.state');
  try {
    const raw = new Uint8Array(await file.arrayBuffer());
    let xmlBytes;
    try {
      xmlBytes = isGzip(raw) ? await gunzip(raw) : raw;
    } catch {
      throw new Error('READ_FAIL');
    }
    const xml = new TextDecoder('utf-8').decode(xmlBytes);
    const info = inspectXml(xml);
    state.textContent = T.converting;
    await new Promise((r) => setTimeout(r, 0));
    const { xml: out, report } = downgradeXml(xml, TARGET_ID);

    const meta = el('dl', 'meta');
    const row = (k, v) => meta.append(el('dt', null, k), el('dd', null, v));
    if (info.savedWith) row(T.saved, `Premiere Pro ${info.savedWith}`);
    const pvName = describeProjectVersion(info.projectVersion);
    row(T.project, `${info.projectVersion ?? '?'}${pvName ? ` (${pvName})` : ''} → ${report.afterProjectVersion}`);
    card.append(meta);

    if (report.changedTotal === 0) {
      state.textContent = '';
      card.append(el('p', 'note ok', T.nothing));
      card.classList.add('is-ok');
      return;
    }
    if (info.projectVersion > 46) card.append(el('p', 'note warn', T.newer));
    card.append(el('p', 'note ok', T.changed(report.changedTotal)));
    if (report.unknown.length) card.append(el('p', 'note warn', T.unknown(report.unknown.length)));

    const det = el('details');
    det.append(el('summary', null, T.details));
    const tbl = el('table');
    const tb = el('tbody');
    for (const c of report.changed) {
      const tr = el('tr');
      tr.append(el('td', 'mono', c.tag), el('td', 'mono', `${c.from.join(', ')} → ${c.to}`), el('td', 'num', c.count.toLocaleString()));
      tb.append(tr);
    }
    for (const u of report.unknown) {
      const tr = el('tr', 'unk');
      tr.append(el('td', 'mono', u.tag), el('td', 'mono', `v${u.version} ?`), el('td', 'num', u.count.toLocaleString()));
      tb.append(tr);
    }
    tbl.append(tb);
    det.append(tbl);
    card.append(det);

    const gz = await gzip(new TextEncoder().encode(out));
    const url = URL.createObjectURL(new Blob([gz], { type: 'application/octet-stream' }));
    const a = el('a', 'btn', T.download);
    a.href = url;
    a.download = outName(file.name);
    card.append(a);
    state.textContent = '';
    card.classList.add('is-done');
    if (auto) {
      a.click();
      a.textContent = T.again;
    }
  } catch (e) {
    state.textContent = '';
    card.classList.add('is-err');
    card.append(el('p', 'note err', e.message === 'NOT_PREMIERE' ? T.notPremiere : T.readFail));
  }
}

function setup() {
  fill();
  const agree = $('#agree');
  const drop = $('#drop');
  const input = $('#file');
  const sync = () => drop.classList.toggle('is-locked', !agree.checked);
  agree.addEventListener('change', sync);
  sync();
  const take = (files) => {
    if (!agree.checked) {
      $('#warn').classList.add('attn');
      setTimeout(() => $('#warn').classList.remove('attn'), 1200);
      agree.focus();
      return;
    }
    [...files].forEach((f) => handle(f, files.length === 1));
  };
  drop.addEventListener('click', () => agree.checked && input.click());
  drop.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && agree.checked) { e.preventDefault(); input.click(); }
  });
  input.addEventListener('change', () => { take(input.files); input.value = ''; });
  for (const ev of ['dragenter', 'dragover']) {
    drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); });
  }
  for (const ev of ['dragleave', 'drop']) {
    drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); });
  }
  drop.addEventListener('drop', (e) => take(e.dataTransfer.files));
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());
}

setup();
