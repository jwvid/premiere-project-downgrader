import { downgradeXml, inspectXml, describeProjectVersion, isGzip, targetsFor, TARGETS } from './downgrader.js';

const $ = (s) => document.querySelector(s);
const lang = (navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en';
document.documentElement.lang = lang;

const T = {
  ko: {
    title: 'Premiere 프로젝트 다운그레이드',
    moved: '이 도구는 루카모티브 홈페이지에서도 제공합니다. 새 버전표는 그곳에 먼저 반영됩니다.',
    movedLink: '루카모티브에서 열기',
    lead: '새 버전 Premiere Pro에서 저장한 프로젝트를 2026이나 2025에서 열 수 있게 바꿉니다.',
    privacy: '파일은 이 브라우저 안에서만 처리합니다. 서버로 올라가지 않습니다.',
    drop: '.prproj 파일을 여기에 놓거나 눌러서 선택해 주세요',
    dropSub: '여러 파일을 한 번에 넣을 수 있습니다',
    warnTitle: '변환 전에 확인해 주세요',
    warn1: '새 버전에만 있는 효과, 기능, 설정은 사라지거나 오류가 날 수 있습니다. 낮은 버전으로 갈수록 위험이 커집니다.',
    warn2: '원본 파일은 바꾸지 않습니다. 변환한 사본을 새로 저장합니다. 원본은 지우지 말고 보관해 주세요.',
    warn3: '변환한 프로젝트를 연 뒤 시퀀스, 효과, 키프레임, 자막을 직접 확인해 주세요.',
    warn4: 'Adobe가 지원하는 방법이 아닙니다. 중요한 프로젝트는 백업을 먼저 해 주세요.',
    agree: '위 내용을 확인했습니다',
    target: '변환 대상',
    reading: '읽는 중',
    converting: '변환하는 중',
    saved: '저장 버전',
    project: '프로젝트 버전',
    changed: (n) => `버전 번호 ${n.toLocaleString()}곳을 바꿨습니다`,
    nothing: '이미 이 버전에서 열 수 있는 프로젝트입니다. 바꿀 것이 없습니다.',
    notOlder: '이 파일은 고른 버전보다 새 버전에서 저장한 파일이 아닙니다. 더 낮은 버전을 골라 주세요.',
    filled: (n) => `2025가 필요로 하는 기본값 ${n.toLocaleString()}곳을 채웠습니다`,
    risk: { low: '위험 낮음', medium: '위험 보통', high: '위험 높음' },
    riskText: {
      low: '2027에서 추가된 기능만 사라질 수 있습니다.',
      medium: '26.3.2 이후 추가된 기능도 사라질 수 있습니다. 이 버전은 실제 Premiere에서 열어 보지 못했습니다.',
      high: '2026에서 바뀐 저장 형식을 2025 형식으로 되돌립니다. 새 마스크 같은 2026 기능은 꺼지거나 사라지고, 프로젝트에 따라 열리지 않을 수 있습니다.',
    },
    checked: (v) => `Premiere ${v}에서 확인함`,
    unknown: (n) => `고른 버전의 기준표에 없는 항목 ${n}종이 있습니다. 사라지거나 오류가 날 수 있습니다.`,
    newer: '이 도구가 아는 것보다 새 버전에서 저장한 파일입니다. 변환은 하지만 열리지 않을 수 있습니다.',
    download: '변환한 파일 받기',
    again: '다시 받기',
    notPremiere: 'Premiere 프로젝트 파일이 아닙니다.',
    readFail: '파일을 읽지 못했습니다. 손상되었거나 다른 형식일 수 있습니다.',
    details: '바꾼 항목 보기',
    howTitle: '어떻게 바꾸나요',
    how: [
      '.prproj 파일은 gzip으로 압축한 XML입니다. 저장된 항목마다 Version 번호가 있고, Premiere는 자기가 아는 것보다 높은 번호가 있으면 파일을 열지 않습니다.',
      '실제 프로젝트 약 2,300개를 비교해, 버전마다 Premiere가 직접 쓰는 가장 높은 번호를 표로 만들었습니다. 이 도구는 그보다 높은 번호만 그 값으로 낮춥니다.',
      '2027에서 2026으로는 번호 네 가지만 바뀌어서 나머지 내용은 그대로 둡니다. 2026은 기본값과 같은 항목을 저장하지 않기 시작했기 때문에, 2025로 바꿀 때는 2025가 필요로 하는 기본값(트랙 잠금, 오디오 채널 종류 같은 항목)을 다시 채워 넣습니다.',
    ],
    openTitle: '연 뒤에',
    open: 'Premiere가 프로젝트를 변환한다고 묻거나, 일부 기능을 켜지 않고 열지 묻는 창이 나올 수 있습니다. 연 뒤에는 새 이름으로 저장해 주세요.',
    footer: '이 도구는 Adobe와 관계없는 비공식 도구입니다.',
    file: '파일',
    count: '개수',
  },
  en: {
    title: 'Premiere Project Downgrader',
    moved: 'This tool is now also on the LUCAMOTIVE website, where new version tables arrive first.',
    movedLink: 'Open on LUCAMOTIVE',
    lead: 'Makes a project saved in a newer Premiere Pro open in 2026 or 2025.',
    privacy: 'Files are processed in this browser only. Nothing is uploaded.',
    drop: 'Drop .prproj files here, or click to choose',
    dropSub: 'You can add several files at once',
    warnTitle: 'Please read before converting',
    warn1: 'Effects, features and settings that exist only in the newer version may be lost or cause errors. The older the target, the higher the risk.',
    warn2: 'Your original file is not changed. A converted copy is saved. Keep the original.',
    warn3: 'After opening the converted project, check sequences, effects, keyframes and captions.',
    warn4: 'This is not supported by Adobe. Back up important projects first.',
    agree: 'I understand',
    target: 'Target',
    reading: 'Reading',
    converting: 'Converting',
    saved: 'Saved with',
    project: 'Project version',
    changed: (n) => `Changed ${n.toLocaleString()} version numbers`,
    nothing: 'This project already opens in that version. Nothing to change.',
    notOlder: 'This file was not saved by a version newer than the one you chose. Choose an older version.',
    filled: (n) => `Filled ${n.toLocaleString()} default values that 2025 needs`,
    risk: { low: 'Low risk', medium: 'Medium risk', high: 'High risk' },
    riskText: {
      low: 'Only features added in 2027 may be lost.',
      medium: 'Features added after 26.3.2 may be lost too. Not yet checked in a real Premiere of this version.',
      high: 'Turns the 2026 file format back into the 2025 one. 2026 features such as the new masking are turned off or lost, and some projects may not open.',
    },
    checked: (v) => `Checked in Premiere ${v}`,
    unknown: (n) => `${n} item types are not in the reference table of the chosen version. They may be lost or cause errors.`,
    newer: 'This file was saved by a version newer than this tool knows. It will be converted but may not open.',
    download: 'Download converted file',
    again: 'Download again',
    notPremiere: 'This is not a Premiere project file.',
    readFail: 'Could not read the file. It may be damaged or in another format.',
    details: 'Show changed items',
    howTitle: 'How it works',
    how: [
      'A .prproj file is gzip-compressed XML. Every saved item has a Version number, and Premiere refuses a file that contains a number higher than it knows.',
      'From about 2,300 real projects we built, per version, the highest numbers Premiere itself writes. This tool lowers only the numbers above them.',
      'From 2027 to 2026 only four numbers change, so everything else stays as it is. 2026 stopped saving items that hold their default value, so converting to 2025 also puts back the defaults 2025 needs, such as track lock and audio channel type.',
    ],
    openTitle: 'After opening',
    open: 'Premiere may ask to convert the project, or whether to open it without some features. After it opens, save it under a new name.',
    footer: 'Unofficial tool, not affiliated with Adobe.',
    file: 'File',
    count: 'Count',
  },
}[lang];

const TARGET_IDS = Object.keys(TARGETS).sort((a, b) => (TARGETS[b].upTo > TARGETS[a].upTo ? 1 : -1));
let targetId = TARGET_IDS[0];

function fill() {
  document.title = T.title;
  const home = `https://lucamotive.com/${lang === 'ko' ? 'kr' : 'en'}/tools/premiere-project-downgrader/`;
  $('#canonical').href = home;
  $('#movedLink').href = home;
  for (const el of document.querySelectorAll('[data-t]')) {
    const v = T[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  }
  $('#how').replaceChildren(...T.how.map((p) => Object.assign(document.createElement('p'), { textContent: p })));
  const list = $('#targets');
  list.replaceChildren(...TARGET_IDS.map((id) => {
    const t = TARGETS[id];
    const label = el('label', `target-opt risk-${t.risk}`);
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'target', value: id, checked: id === targetId });
    input.addEventListener('change', () => { targetId = id; });
    const body = el('span', 'target-body');
    const top = el('span', 'target-top');
    top.append(el('strong', null, (t.labels && t.labels[lang]) || t.label), el('span', 'badge', T.risk[t.risk]));
    body.append(top, el('span', 'target-text', T.riskText[t.risk]));
    if (t.checkedIn) body.append(el('span', 'target-checked', T.checked(t.checkedIn)));
    label.append(input, body);
    return label;
  }));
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

function outName(name, id) {
  const base = name.replace(/\.prproj$/i, '');
  return `${base}${TARGETS[id].suffix || '_' + id}.prproj`;
}

async function handle(file, auto) {
  const id = targetId;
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
    const { xml: out, report } = downgradeXml(xml, id);

    const meta = el('dl', 'meta');
    const row = (k, v) => meta.append(el('dt', null, k), el('dd', null, v));
    if (info.savedWith) row(T.saved, `Premiere Pro ${info.savedWith}`);
    const pvName = describeProjectVersion(info.projectVersion);
    row(T.project, `${info.projectVersion ?? '?'}${pvName ? ` (${pvName})` : ''} → ${report.afterProjectVersion}`);
    row(T.target, (TARGETS[id].labels && TARGETS[id].labels[lang]) || TARGETS[id].label);
    card.append(meta);

    if (report.changedTotal === 0 && !report.filledTotal) {
      state.textContent = '';
      card.append(el('p', 'note ok', targetsFor(info).includes(id) || !info.savedWith ? T.nothing : T.notOlder));
      card.classList.add('is-ok');
      return;
    }
    if (info.projectVersion > 46) card.append(el('p', 'note warn', T.newer));
    card.append(el('p', 'note ok', T.changed(report.changedTotal)));
    if (report.filledTotal) card.append(el('p', 'note ok', T.filled(report.filledTotal)));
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
    for (const f of report.filled) {
      const tr = el('tr');
      tr.append(el('td', 'mono', `${f.tag} ${f.field}`), el('td', 'mono', '+'), el('td', 'num', f.count.toLocaleString()));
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
    a.download = outName(file.name, id);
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
