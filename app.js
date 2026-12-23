/* Гриф: экраны, звук и плеер */
(() => {
'use strict';
const E = window.GE, D = window.GD, $ = s => document.querySelector(s), now = () => performance.now() / 1000;
const h = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const sv = (d, x) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (x || '') + '>' + d + '</svg>';
const IC = {
  today:sv('<path d="M4 11l8-7 8 7v9H4z"/>'), path:sv('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h7"/>'),
  songs:sv('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'), tools:sv('<path d="M4 17a8 8 0 0 1 16 0M12 17l4-6"/>'),
  stat:sv('<path d="M5 20v-7M12 20V5M19 20v-10"/>'), lock:sv('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), ok:sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>', ear:sv('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>'), x:sv('<path d="M6 6l12 12M18 6L6 18"/>'),
  fire:'<svg viewBox="0 0 24 24" fill="#FFC24B"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9z"/></svg>', bolt:'<svg viewBox="0 0 24 24" fill="#19BCFF"><path d="M13 2L5 14h6l-1 8 9-13h-6z"/></svg>',
  plus:sv('<path d="M12 5v14M5 12h14"/>'), aim:sv('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'), metro:sv('<path d="M9 3h6l4 18H5zM12 15l5-8"/>'), grid:sv('<path d="M5 4h14v16H5zM5 9h14M5 14h14M10 4v16M15 4v16"/>'), wave:sv('<path d="M3 12h3l2-6 4 13 3-9 2 2h4"/>')
};
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
const stars = n => '<span class="stars" role="img" aria-label="Звёзд: ' + n + ' из 3">' + [1, 2, 3].map(i => STAR.replace('<svg', '<svg class="' + (i <= n ? 'on' : '') + '"')).join('') + '</span>';

/* ---------- Хранилище: ключ прежний, прогресс первой версии сохраняется ---------- */
const KEY = 'grif-v1', dkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function norm(d) {
  d = d && typeof d === 'object' ? d : {};
  const def = {lessons:{}, days:{}, stat:{}, my:[], sens:6, bpm:80, sig:4, xp:0, lat:0.08, goal:20, cur:1, click:true, phones:false, unlockAll:false, land:false};
  for (const k in def) if (d[k] == null) d[k] = def[k];
  return d;
}
let S; try { S = norm(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = norm(null); }
const fresh = !S.seen && !Object.keys(S.lessons).length;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function day() { const k = dkey(new Date()); return S.days[k] || (S.days[k] = {sec:0, done:[]}); }
const secOf = d => (S.days[dkey(d)] || {}).sec || 0;
function streak() { const d = new Date(); let n = 0; if (secOf(d) < 60) d.setDate(d.getDate() - 1); while (secOf(d) >= 60) { n++; d.setDate(d.getDate() - 1); } return n; }
const starsOf = id => (S.lessons[id] || {}).stars || 0;
const unlocked = i => S.unlockAll || i === 0 || D.FLAT[i - 1].stage !== D.FLAT[i].stage || starsOf(D.FLAT[i - 1].id) >= 2 || starsOf(D.FLAT[i].id) > 0;
const level = () => Math.floor((1 + Math.sqrt(1 + 8 * S.xp / 100)) / 2), xpAt = n => 50 * n * (n - 1);
const nextLesson = () => D.FLAT.find(l => l.stage >= S.cur && starsOf(l.id) < 2) || D.FLAT.find(l => starsOf(l.id) < 3) || D.FLAT[D.FLAT.length - 1];

/* ---------- Звук ---------- */
const A = {ctx:null, out:null, on:false, stream:null, src:null, an:null, buf:new Float32Array(E.BUF), ear:null, bot:null};
async function ctx() {
  if (!A.ctx) {
    A.ctx = new (window.AudioContext || window.webkitAudioContext)({latencyHint:'interactive'});
    A.out = A.ctx.createDynamicsCompressor(); A.out.connect(A.ctx.destination);
  }
  if (A.ctx.state !== 'running') { try { await A.ctx.resume(); } catch (e) {} }
  return A.ctx;
}
function micError(e) {
  if (!window.isSecureContext) return 'Микрофон работает только по ссылке https://. Открой приложение по ней.';
  if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) return 'Нет доступа к микрофону. Разреши его для этого сайта в настройках браузера и обнови страницу.';
  if (e && e.name === 'NotFoundError') return 'Микрофон не найден.';
  return 'Не получилось включить микрофон.';
}
async function micStart() {      // вернёт текст ошибки или ''
  await ctx();
  if (A.on) return '';
  let src = A.bot;
  if (!src) {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nomedia');
      A.stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}});
      src = A.ctx.createMediaStreamSource(A.stream);
    } catch (e) { return micError(e); }
  }
  A.an = A.ctx.createAnalyser(); A.an.fftSize = E.BUF; src.connect(A.an); A.src = src;
  if (!A.ear) A.ear = new E.Ear(A.ctx.sampleRate); else A.ear.clear();
  A.on = true; return '';
}
function micStop() {
  if (A.stream) A.stream.getTracks().forEach(t => t.stop());
  if (A.src && A.an) { try { A.src.disconnect(A.an); } catch (e) {} }
  A.stream = A.src = A.an = null; A.on = false; if (A.ear) A.ear.clear();
}
let lastEar = 0;
function listen(t) {
  if (!A.on || t - lastEar < 0.018) return;
  lastEar = t; A.ear.gate = 0.03 * Math.pow(0.68, S.sens - 1);
  A.an.getFloatTimeDomainData(A.buf); A.ear.push(A.buf, t);
}
function env(node, at, v, len) { const g = A.ctx.createGain(); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); node.connect(g).connect(A.out); node.start(at); node.stop(at + len + 0.02); return node; }
// Щелчок высокий: он вне полосы, где приложение ищет ноты, поэтому не путается с гитарой
function click(at, acc) { const o = A.ctx.createOscillator(); o.frequency.value = acc ? 3400 : 2600; return env(o, at, acc ? 0.5 : 0.28, 0.045); }
const bufs = {};
function noise() { if (!bufs.n) { const b = bufs.n = A.ctx.createBuffer(1, A.ctx.sampleRate / 2, A.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = A.ctx.createBufferSource(); s.buffer = bufs.n; return s; }
function kick(at) { const o = A.ctx.createOscillator(); o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.11); return env(o, at, 0.7, 0.2); }
function hiss(at, f, v, len) { const s = noise(), q = A.ctx.createBiquadFilter(), g = A.ctx.createGain(); q.type = 'highpass'; q.frequency.value = f; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(q).connect(g).connect(A.out); s.start(at); s.stop(at + len + 0.02); return s; }
function pluckBuf(m) {      // Карплус — Стронг с мягкой атакой
  if (bufs[m]) return bufs[m];
  const sr = A.ctx.sampleRate, P = sr / E.m2f(m) - 0.5, N = Math.floor(P), fr = P - N, C = (1 - fr) / (1 + fr), len = Math.floor(sr * 2.2), b = A.ctx.createBuffer(1, len, sr), o = b.getChannelData(0), r = new Float32Array(N);
  let y = 0; for (let i = 0; i < N; i++) { y = 0.5 * y + 0.5 * (Math.random() * 2 - 1); r[i] = y; }
  const dec = Math.pow(0.001, 1 / (E.m2f(m) * 3)); let p = 0, x1 = 0, ap = 0, mx = 0.01;
  for (let i = 0; i < len; i++) { const nx = (p + 1) % N, v = r[p]; o[i] = v; mx = Math.max(mx, Math.abs(v)); const lp = dec * 0.5 * (v + r[nx]), a = C * lp + x1 - C * ap; x1 = lp; ap = a; r[p] = a; p = nx; }
  for (let i = 0; i < len; i++) o[i] *= 0.6 / mx * (i > len - 3000 ? (len - i) / 3000 : 1);
  return (bufs[m] = b);
}
function pluck(m, at, v, dur, to) {
  const s = A.ctx.createBufferSource(), g = A.ctx.createGain(); s.buffer = pluckBuf(m); g.gain.setValueAtTime(v == null ? 0.6 : v, at);
  if (dur) { g.gain.setValueAtTime(v == null ? 0.6 : v, at + dur); g.gain.exponentialRampToValueAtTime(0.001, at + dur + 0.12); }
  s.connect(g).connect(to || A.out); s.start(at); if (dur) s.stop(at + dur + 0.15); return s;
}
function strumSound(ch, dir, at, v, dur, to) { let ms = ch.midis; if (dir === 'U') ms = ms.slice(-4).reverse(); return ms.map((m, i) => pluck(m, at + i * 0.012, (v || 1) * 0.3, dur, to)); }
const soundNote = (n, at, v, dur, to) => n.ch ? strumSound(n.ch, n.dir || 'D', at, v, dur, to) : [pluck(n.midi, at, 0.6 * (v || 1), dur, to)];

/* ---------- Экраны ---------- */
let view = 'today', openStage = null, songTab = 'all';
const TABS = [['today','Сегодня'],['path','Путь'],['songs','Песни'],['tools','Приборы'],['stat','Прогресс']];
$('#tabs').innerHTML = TABS.map(t => '<button class="tab" data-act="tab" data-v="' + t[0] + '">' + IC[t[0]] + t[1] + '</button>').join('');
function show(v) {
  if (v !== view) window.scrollTo(0, 0);
  if (view === 'tuner' && v !== 'tuner') micStop();
  if (view === 'metro' && v !== 'metro') metroStop();
  view = v; render();
}
function render() {
  const tab = {tuner:'tools', metro:'tools', chords:'tools'}[view] || view;
  document.querySelectorAll('.tab').forEach(t => t.dataset.v === tab ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
  $('#chStreak').innerHTML = IC.fire + streak(); $('#chLvl').innerHTML = IC.bolt + 'Ур. ' + level();
  $('#view').innerHTML = V[view](); if (view === 'metro') metroUI();
}
const item = (o) => '<button class="item" data-act="' + o.act + '" data-id="' + h(o.id) + '"' + (o.key ? ' data-key="' + o.key + '"' : '') + '><span class="dot' + (o.done ? ' done' : '') + '"' + (o.c ? ' style="--c:var(' + o.c + ')"' : '') + '>' + (o.done ? IC.ok : o.ic) + '</span><span class="b"><span class="t">' + h(o.t) + '</span><span class="s">' + h(o.s) + '</span></span>' + (o.r || '') + '</button>';
function weak() { return Object.entries(S.stat).filter(([, s]) => s.n >= 5 && s.v < 0.9).sort((a, b) => a[1].v - b[1].v); }
const statName = k => k[0] === 'n' ? (() => { const [s, f] = k.slice(1).split(':').map(Number); return E.ruName(E.OPEN[s] + f) + ' ' + s + '/' + f; })() : k.slice(1).replace('>', ' → ');
function drill() {
  const w = weak(), ch = w.filter(x => x[0][0] !== 'n').slice(0, 2), nt = w.filter(x => x[0][0] === 'n').slice(0, 4);
  if (!w.length) return null;
  const useCh = ch.length && (!nt.length || ch[0][1].v <= nt[0][1].v);
  let notes;
  if (useCh) { const list = [...new Set(ch.flatMap(x => x[0].slice(1).split('>')))]; if (list.length === 1) list.push(list[0] === 'Em' ? 'Am' : 'Em'); notes = D.cyc(list, 16); }
  else { const p = nt.map(x => x[0].slice(1)); if (p.length === 1) p.push('1:0'); const o = []; for (let i = 0; i < 20; i++) o.push(p[(i + Math.floor(i / p.length)) % p.length]); notes = E.seq(o.join(' ')); }
  return {id:'drill', title:'Слабые места', sub:(useCh ? ch : nt).map(x => statName(x[0])).join(', '), kind:'wait', bpm:60, sig:4, notes, chords:!!useCh, drill:true, tip:'Собрано из того, где ты чаще всего ошибаешься. Не торопись, приложение ждёт.'};
}
const riffIdx = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
function plan() {
  const d = day(); if (d.plan && d.pv === 2 && d.planStage === S.cur) return d.plan;
  if (d.plan) d.done = d.done.filter(k => k === 'tune');
  const it = [{key:'tune', kind:'tune'}], ps = D.FLAT.filter(l => starsOf(l.id) >= 2 && l.stage <= S.cur), nx = nextLesson(), last = ps[ps.length - 1];
  if (last) it.push({key:'warm', kind:'lesson', id:last.id, label:'Разминка'});
  it.push({key:'new', kind:'lesson', id:nx.id, label:'Новый урок'});
  if (weak().length) it.push({key:'weak', kind:'drill'});
  it.push({key:'riff', kind:'riff'});
  const lv = S.cur <= 5 ? 1 : S.cur <= 7 ? 2 : 3, sg = D.SONGS.filter(s => s.lvl <= lv);
  it.push({key:'song', kind:'song', id:sg[riffIdx() % sg.length].id});
  d.plan = it; d.pv = 2; d.planStage = S.cur; save(); return it;
}
function markDone(k) { const d = day(); if (k && !d.done.includes(k)) { d.done.push(k); save(); } }
const strsSVG = '<svg class="strs" viewBox="0 0 400 220" preserveAspectRatio="none" fill="none">' + [1,2,3,4,5,6].map(s => '<path d="M0 ' + (s * 31) + 'Q200 ' + (s * 31 + 10 - s * 3) + ' 400 ' + (s * 31) + '" stroke="var(--s' + s + ')" stroke-width="' + (0.6 + s * 0.35) + '"/>').join('') + '</svg>';

const V = {
  today() {
    const d = day(), n = new Date(), hr = n.getHours(), nx = nextLesson(), mn = Math.floor(d.sec / 60), fr = Math.min(1, d.sec / (S.goal * 60)), pl = plan();
    const wk = []; for (let i = 6; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); wk.push('<i class="' + (secOf(x) >= 60 ? 'on ' : '') + (i ? '' : 'now') + '">' + 'ВПВСЧПС'[x.getDay()] + '</i>'); }
    const rows = pl.map(p => {
      const done = d.done.includes(p.key);
      if (p.kind === 'tune') return item({act:'tool', id:'tuner', t:'Настрой гитару', s:'Шесть струн по тюнеру', ic:IC.wave, done, key:p.key});
      if (p.kind === 'drill') { const w = drill(); return item({act:'drill', id:'', t:'Слабые места', s:w ? w.sub : 'Всё подтянуто', ic:IC.aim, c:'--s1', done, key:p.key}); }
      if (p.kind === 'riff') { const r = D.riff(riffIdx()); return item({act:'riff', id:'', t:r.title, s:'Рифф дня, новый каждый день', ic:IC.bolt, done, key:p.key}); }
      if (p.kind === 'song') { const s = D.SONG_BY[p.id]; return item({act:'song', id:s.id, t:s.title, s:'Песня на сегодня', ic:IC.songs, c:'--s5', done, key:p.key}); }
      const l = D.FLAT.find(x => x.id === p.id); return item({act:'lesson', id:l.id, t:l.title, s:p.label + ' · этап ' + l.stage, ic:IC.play, c:'--mint', done, key:p.key});
    }).join('');
    return '<div><div class="lead">' + (hr < 5 ? 'Доброй ночи' : hr < 12 ? 'Доброе утро' : hr < 18 ? 'Добрый день' : 'Добрый вечер') + '</div><h1 class="h1">' + (mn ? 'Продолжаем играть' : 'Бери гитару') + '</h1></div>' +
      '<div class="hero">' + strsSVG + '<span class="sub" style="color:#c9d0d8">Этап ' + nx.stage + ' · ' + h(D.STAGES[nx.stage - 1].title) + '</span><div class="hero-t">' + h(nx.title) + '</div><span class="sub" style="color:#c9d0d8">' + h(nx.sub) + '</span><button class="btn primary" data-act="lesson" data-id="' + nx.id + '" data-key="new">' + IC.play + 'Играть</button></div>' +
      '<div class="card day"><svg class="ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35"/><circle class="v" cx="40" cy="40" r="35" stroke-dasharray="220" stroke-dashoffset="' + 220 * (1 - fr) + '"/><text x="40" y="47" text-anchor="middle">' + mn + '</text></svg><div><b>' + mn + ' из ' + S.goal + ' минут</b><div class="week">' + wk.join('') + '</div></div></div>' +
      '<div class="sec"><div class="h2">План на сегодня</div><div class="list">' + rows + '</div></div>';
  },
  path() {
    if (openStage == null) openStage = nextLesson().stage;
    return '<div><h1 class="h1">Путь</h1><p class="sub">Урок открывается с двух звёзд за предыдущий. Первый урок любого этапа открыт сразу.</p></div>' + D.STAGES.map(st => {
      const got = st.lessons.reduce((a, l) => a + starsOf(l.id), 0), mx = st.lessons.length * 3, op = openStage === st.n; let nextSeen = false;
      return '<div class="stage' + (st.n === S.cur ? ' cur' : '') + '"><button class="stage-h" data-act="stage" data-id="' + st.n + '" aria-expanded="' + op + '"><span class="stage-n">' + st.n + '</span><span style="flex:1;min-width:0"><span class="h2">' + h(st.title) + '</span><span class="sub" style="display:block">' + h(st.sub) + '</span><span class="bar" style="display:block"><i style="width:' + (got / mx * 100) + '%"></i></span></span><span class="lvl">' + got + '/' + mx + '</span></button>' +
        (op ? '<div class="path">' + st.lessons.map(l => { const o = unlocked(D.FLAT.indexOf(l)), n = starsOf(l.id), nx = o && n < 2 && !nextSeen; if (nx) nextSeen = true;
          return '<button class="node' + (n >= 2 ? ' ok' : nx ? ' next' : '') + '" data-act="lesson" data-id="' + l.id + '"' + (o ? '' : ' disabled') + '><span class="k">' + (n >= 2 ? IC.ok : o ? IC.play : IC.lock) + '</span><span class="b"><span class="t">' + h(l.title) + '</span><span class="s">' + h(l.sub) + '</span></span>' + (o ? stars(n) : '') + '</button>'; }).join('') +
          (st.n !== S.cur ? '<button class="btn sm" style="margin:8px 0 4px 2px" data-act="setcur" data-id="' + st.n + '">Заниматься с этого этапа</button>' : '') + '</div>' : '') + '</div>';
    }).join('');
  },
  songs() {
    const best = s => Math.max(...['mel', 'easy', 'full'].map(a => starsOf('song-' + s.id + '-' + a)));
    const LV = ['', 'Легко', 'Средне', 'Сложно'];
    return '<div><h1 class="h1">Песни</h1><p class="sub">Мелодия, простые аккорды или полный бой. Любимую песню добавь сам: вставь текст с аккордами или таб.</p></div>' +
      '<button class="btn primary" data-act="mynew">' + IC.plus + 'Добавить свою песню</button>' +
      (S.my.length ? '<div class="sec"><div class="h2">Мои песни</div><div class="list">' + S.my.map(m => item({act:'my', id:m.id, t:m.title, s:m.type === 'tab' ? 'Таб · ' + m.bpm + ' BPM' : 'Аккорды · ' + m.bpm + ' BPM', ic:IC.songs, c:'--mint', r:stars(starsOf('my-' + m.id))})).join('') + '</div></div>' : '') +
      [1, 2, 3].map(v => '<div class="sec"><div class="h2">' + LV[v] + '</div><div class="list">' + D.SONGS.filter(s => s.lvl === v).map(s => item({act:'song', id:s.id, t:s.title, s:s.by + ' · ' + [...new Set(s.ch.split(' '))].join(' '), ic:s.mel ? IC.songs : IC.wave, c:'--s' + (3 + v), r:stars(best(s))})).join('') + '</div></div>').join('');
  },
  tools() {
    const t = (id, ic, a, b) => '<button class="tool" data-act="tool" data-id="' + id + '">' + ic + '<span><span class="h2">' + a + '</span><span class="sub" style="display:block">' + b + '</span></span></button>';
    return '<h1 class="h1">Приборы</h1><div class="grid2">' + t('tuner', IC.wave, 'Тюнер', 'Строй по микрофону') + t('metro', IC.metro, 'Метроном', '40–200 ударов') + t('chords', IC.grid, 'Аккорды', 'Аппликатуры и проверка') + t('lat', IC.aim, 'Задержка', 'Подстроить под телефон') + '</div>' +
      '<div class="sec"><div class="h2">Все риффы</div><div class="list">' + D.RIFFS.map((r, i) => item({act:'riffn', id:i, t:r[0], s:'Свой рифф, 4 такта', ic:IC.bolt, r:stars(starsOf('riff-' + r[0]))})).join('') + '</div></div>';
  },
  tuner() {
    return '<h1 class="h1">Тюнер</h1><div class="card center"><div class="t-note" id="tNote">–</div><div class="sub" id="tHz">Сыграй открытую струну</div><div class="gauge" id="tG"><b></b><i></i></div><div class="t-state" id="tState"></div><div class="strings">' +
      [6,5,4,3,2,1].map(s => '<button data-act="ref" data-id="' + s + '" id="ts' + s + '" aria-label="Послушать струну ' + s + '">' + 'EBGDAE'[s - 1] + '<small>' + s + '-я</small></button>').join('') + '</div><button class="btn primary" style="width:100%" data-act="tmic" id="tMic">' + (A.on ? 'Выключить микрофон' : 'Включить микрофон') + '</button><div class="err" id="tErr" hidden></div></div><p class="sub">Нажми на струну, чтобы услышать, как она должна звучать. Если перетянул, ослабь ниже нужного и подтяни снизу вверх: так строй держится дольше.</p>';
  },
  metro() {
    return '<h1 class="h1">Метроном</h1><div class="card" style="display:flex;flex-direction:column;gap:22px;padding:24px 16px"><div class="bpm"><button class="round" data-act="bpm" data-id="-5" aria-label="Медленнее">−</button><b id="mV"></b><button class="round" data-act="bpm" data-id="5" aria-label="Быстрее">+</button></div><input type="range" id="mR" min="40" max="200" aria-label="Темп"><div class="seg">' + [2,3,4,6].map(n => '<button data-act="msig" data-id="' + n + '">' + n + '/' + (n === 6 ? 8 : 4) + '</button>').join('') + '</div><div class="beats" id="mB"></div><button class="btn primary" data-act="mgo" id="mGo"></button></div>';
  },
  chords() { return '<div><h1 class="h1">Аккорды</h1><p class="sub">Нажми на аккорд: послушай и проверь себя через микрофон.</p></div><div class="chords">' + Object.keys(E.DICT).map(c => '<button data-act="chord" data-id="' + c + '"><b>' + c + '</b>' + dia(E.chord(c)) + '</button>').join('') + '</div>'; },
  stat() {
    const ds = []; let mx = S.goal * 60, tot = 0; Object.values(S.days).forEach(d => { tot += d.sec || 0; });
    for (let i = 13; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); const s = secOf(x); mx = Math.max(mx, s); ds.push([x, s]); }
    const lv = level(), a = xpAt(lv), b = xpAt(lv + 1), all = Object.values(S.lessons).reduce((q, l) => q + (l.stars || 0), 0), w = weak().slice(0, 6), W = {n:0, v:0}; Object.values(S.stat).forEach(s => { W.n++; W.v += s.v; });
    const three = Object.values(S.lessons).filter(l => l.stars === 3).length, songs = Object.keys(S.lessons).filter(k => /^(song|my)-/.test(k) && starsOf(k) >= 2).length, sk = streak();
    const BD = [['Первый звук','Закончи любой урок',Object.keys(S.lessons).length > 0],['Неделя подряд','7 дней без пропусков',sk >= 7 || S.maxStreak >= 7],['Месяц подряд','30 дней без пропусков',S.maxStreak >= 30],['Без единой ошибки','100% в уроке в темпе',!!S.perfect],['Комбо 50','50 попаданий подряд',(S.combo || 0) >= 50],['Пять песен','Две звезды за пять песен',songs >= 5],['Коллекционер','10 уроков на три звезды',three >= 10],['10 часов','Общее время с гитарой',tot >= 36000]];
    return '<h1 class="h1">Прогресс</h1><div class="card"><div class="sec-h"><span class="h2">Уровень ' + lv + '</span><span class="sub">' + (S.xp - a) + ' / ' + (b - a) + ' опыта</span></div><div class="bar"><i style="width:' + (S.xp - a) / (b - a) * 100 + '%"></i></div></div>' +
      '<div class="stats"><div class="stat"><b>' + (tot >= 3600 ? (tot / 3600).toFixed(1).replace('.', ',') : Math.floor(tot / 60)) + '</b><span>' + (tot >= 3600 ? 'часов всего' : plural(Math.floor(tot / 60), 'минута', 'минуты', 'минут') + ' всего') + '</span></div><div class="stat"><b>' + all + '</b><span>' + plural(all, 'звезда', 'звезды', 'звёзд') + '</span></div><div class="stat"><b>' + (W.n ? Math.round(W.v / W.n * 100) + '%' : '–') + '</b><span>точность</span></div></div>' +
      '<div class="card sec"><div class="h2">Минуты за две недели</div><div class="days">' + ds.map(([x, s]) => '<div title="' + Math.round(s / 60) + ' мин"><i class="' + (s >= 60 ? 'on' : '') + '" style="height:' + Math.max(4, s / mx * 82) + 'px"></i>' + x.getDate() + '</div>').join('') + '</div></div>' +
      '<div class="card sec"><div class="h2">Слабые места</div>' + (w.length ? '<div>' + w.map(([k, s]) => '<div class="weak"><span>' + h(statName(k)) + '</span><span class="bar" style="margin:0"><i style="width:' + s.v * 100 + '%"></i></span><span>' + Math.round(s.v * 100) + '%</span></div>').join('') + '</div><button class="btn primary" data-act="drill">Подтянуть</button>' : '<p class="sub">Появятся после нескольких уроков: какие ноты и смены аккордов получаются хуже остальных.</p>') + '</div>' +
      '<div class="sec"><div class="h2">Награды</div><div class="badges">' + BD.map(x => '<div class="badge' + (x[2] ? ' on' : '') + '">' + x[0] + '<small>' + x[1] + '</small></div>').join('') + '</div></div>';
  }
};
// Схема аккорда
function dia(c) {
  let o = '<svg class="dia" viewBox="0 0 100 112" aria-hidden="true">'; const X = i => 16 + i * 14, Y = f => 20 + f * 21;
  for (let f = 0; f <= 4; f++) o += '<path d="M16 ' + Y(f) + 'H86" stroke="' + (f || c.base > 1 ? '#3b424c' : '#f5f6f7') + '" stroke-width="' + (f || c.base > 1 ? 1.5 : 4) + '"/>';
  for (let i = 0; i < 6; i++) o += '<path d="M' + X(i) + ' 20V104" stroke="#3b424c" stroke-width="1.5"/>';
  if (c.base > 1) o += '<text x="1" y="35" font-size="11" fill="#98a0ab">' + c.base + '</text>';
  const b1 = c.frets.map((f, i) => c.fing[i] === 1 && f > 0 ? i : -1).filter(i => i >= 0);
  if (b1.length > 1 && c.frets[b1[0]] === c.frets[b1[b1.length - 1]]) { const y = Y(c.frets[b1[0]] - c.base + 0.5); o += '<path d="M' + X(b1[0]) + ' ' + y + 'H' + X(b1[b1.length - 1]) + '" stroke="#19BCFF" stroke-width="13" stroke-linecap="round"/>'; }
  c.frets.forEach((f, i) => {
    if (f < 0) o += '<path d="M' + (X(i) - 3) + ' 7l6 6m0-6l-6 6" stroke="#98a0ab" stroke-width="1.6"/>';
    else if (!f) o += '<circle cx="' + X(i) + '" cy="10" r="3.4" fill="none" stroke="#98a0ab" stroke-width="1.6"/>';
    else o += '<circle cx="' + X(i) + '" cy="' + Y(f - c.base + 0.5) + '" r="6.6" fill="#19BCFF"/>' + (c.fing[i] ? '<text x="' + X(i) + '" y="' + (Y(f - c.base + 0.5) + 3.4) + '" font-size="9.5" font-weight="700" text-anchor="middle" fill="#03141d">' + c.fing[i] + '</text>' : '');
  });
  return o + '</svg>';
}

/* ---------- Панели ---------- */
let sheetKind = null;
function sheet(kind, html, cls) { sheetKind = kind; $('#sheetIn').className = 'sheet-in ' + (cls || ''); $('#sheetIn').innerHTML = html; $('#sheet').hidden = false; $('#sheetIn').scrollTop = 0; pushBack(); }
function closeSheet() { if (sheetKind === 'lat') latStop(); $('#sheet').hidden = true; sheetKind = null; }
const head = (t, s) => '<div class="sheet-h"><div><div class="h2" style="font-size:21px">' + h(t) + '</div>' + (s ? '<div class="sub">' + h(s) + '</div>' : '') + '</div><button class="icon-btn" data-act="close" aria-label="Закрыть">' + IC.x + '</button></div>';
function pushBack() { if (!(history.state && history.state.o)) history.pushState({o:1}, ''); }
window.addEventListener('popstate', () => { if (Pl.open) exitPlayer(); else if (sheetKind) { closeSheet(); render(); } else if (['tuner', 'metro', 'chords'].includes(view)) show('tools'); });

/* ---------- Подготовка урока ---------- */
let L = null, O = null, planKey = null;
const barLen = l => l.half ? 2 : l.sig || 4, barsOf = l => Math.max(1, Math.ceil(l.notes.beats / barLen(l) - 0.001));
function openLesson(l, key) {
  if (!l) return;
  if (!L || L.id !== l.id) O = {mode:l.kind === 'tempo' ? 'tempo' : l.kind, speed:1, from:1, to:barsOf(l), loop:false};
  L = l; planKey = key || null; prep();
}
function prep(err) {
  const l = L, tempo = l.kind === 'tempo', n = barsOf(l), cs = [...new Set(l.notes.filter(x => x.ch || x.shape).map(x => x.chord || x.shape))].filter(c => E.isChordName(c)), r = S.lessons[l.id];
  const seg = l.song ? '<div class="seg">' + (D.SONG_BY[l.song].mel ? ['mel', 'easy', 'full'] : ['easy', 'full']).map(a => '<button data-act="arr" data-id="' + a + '" aria-pressed="' + l.id.endsWith('-' + a) + '">' + {mel:'Мелодия', easy:'Аккорды', full:'Бой'}[a] + '</button>').join('') + '</div>' : '';
  sheet('prep', head(l.title, l.sub) + seg + (r || !l.drill ? '<div class="opt" style="min-height:0">' + stars(starsOf(l.id)) + '<span class="sub">' + (r ? 'Рекорд: ' + r.best + (l.kind === 'change' ? ' смен' : '%') : 'Ещё не играл') + '</span></div>' : '') +
    '<p>' + h(l.tip) + '</p>' + (cs.length ? '<div class="dias">' + cs.map(c => '<div>' + h(c) + dia(E.chord(c)) + '</div>').join('') + '</div>' : '') +
    (tempo ? '<div class="seg"><button data-act="mode" data-id="wait" aria-pressed="' + (O.mode === 'wait') + '">Ждёт меня</button><button data-act="mode" data-id="tempo" aria-pressed="' + (O.mode === 'tempo') + '">В темпе</button></div>' : '') +
    (tempo && O.mode === 'tempo' ? '<label class="fld"><span>Скорость: <b id="spV" style="color:var(--fg)">' + spTxt() + '</b></span><input type="range" id="sp" min="40" max="120" step="5" value="' + Math.round(O.speed * 100) + '"></label>' : '') +
    (tempo && n > 2 ? '<label class="opt"><span>Повторять отрывок<small id="lpV">' + lpTxt(n) + '</small></span><input type="checkbox" id="lp"' + (O.loop ? ' checked' : '') + '></label>' + (O.loop ? '<div class="two"><label class="fld">С такта<input type="range" id="lf" min="1" max="' + n + '" value="' + O.from + '"></label><label class="fld">По такт<input type="range" id="lt" min="1" max="' + n + '" value="' + O.to + '"></label></div>' : '') : '') +
    (tempo && O.mode === 'tempo' ? '<label class="opt"><span>Щелчки метронома</span><input type="checkbox" id="ck"' + (S.click ? ' checked' : '') + '></label><label class="opt"><span>Аккомпанемент<small>Барабаны, бас и ' + (l.chords ? 'мелодия' : 'аккорды') + '. Только в наушниках, иначе микрофон услышит их вместо гитары</small></span><input type="checkbox" id="ph"' + (S.phones ? ' checked' : '') + '></label>' : '') +
    (l.mine ? '<div class="row"><button class="btn sm" data-act="myedit" data-id="' + l.mine + '">Изменить</button><button class="btn sm" data-act="mytr" data-id="-1">Тон ниже</button><button class="btn sm" data-act="mytr" data-id="1">Тон выше</button></div>' : '') +
    (err ? '<div class="err">' + h(err) + '</div>' : '') + '<div class="row"><button class="btn" data-act="listen">' + IC.ear + 'Послушать</button><button class="btn primary" data-act="play">' + IC.play + 'Играть</button></div>');
}
const spTxt = () => Math.round(O.speed * 100) + '% · ' + Math.round(L.bpm * O.speed) + ' BPM', lpTxt = n => O.loop ? 'Такты ' + O.from + '–' + O.to + ' из ' + n + '. Чисто сыграл — скорость растёт сама' : 'Для трудного места';
$('#sheetIn').addEventListener('input', e => {
  const t = e.target, v = Number(t.value);
  if (t.id === 'sp') { O.speed = v / 100; $('#spV').textContent = spTxt(); }
  else if (t.id === 'lf') { O.from = v; if (O.to < v) $('#lt').value = O.to = v; $('#lpV').textContent = lpTxt(barsOf(L)); }
  else if (t.id === 'lt') { O.to = v; if (O.from > v) $('#lf').value = O.from = v; $('#lpV').textContent = lpTxt(barsOf(L)); }
  else if (t.id === 'lp') { O.loop = t.checked; if (!O.loop) { O.from = 1; O.to = barsOf(L); } prep(); }
  else if (t.id === 'ck') { S.click = t.checked; save(); }
  else if (t.id === 'ph') { S.phones = t.checked; save(); }
  else if (t.id === 'sens') { S.sens = v; $('#sensV').textContent = v; save(); }
  else if (t.id === 'goal') { S.goal = v; $('#goalV').textContent = v; save(); }
  else if (t.id === 'unl') { S.unlockAll = t.checked; save(); }
  else if (t.id === 'land') { S.land = t.checked; save(); }
  else if (t.id === 'myText') myPreview();
});

/* ---------- Плеер ---------- */
const Pl = {open:false, state:'', notes:[], run:null, ev:[], ei:0, live:[], t0:0, beat:1, view:0, pop:null, offs:0};
async function play(demo) {
  await ctx();
  if (!demo) { const e = await micStart(); if (e) { prep(e); return; } }
  $('#sheet').hidden = true; sheetKind = null;
  Pl.open = true; $('#player').hidden = false; document.body.style.overflow = 'hidden'; pushBack(); wake(true);
  if (S.land && document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches) { try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch (e) {} }
  begin(demo);
}
function begin(demo) {
  const l = L, bl = barLen(l), b0 = (O.from - 1) * bl, b1 = Math.min(O.to * bl, l.notes.beats), mode = demo ? 'demo' : O.mode;
  stopSound();
  Pl.demo = !!demo; Pl.mode = mode; Pl.b0 = b0; Pl.beats = b1 - b0; Pl.beat = 60 / (l.bpm * (mode === 'tempo' || (demo && l.kind === 'tempo') ? O.speed : 1)); Pl.sig = l.sig || 4; Pl.bl = bl;
  Pl.notes = l.notes.filter(n => n.beat >= b0 - 0.001 && n.beat < b1 - 0.001).map(n => Object.assign({}, n, {beat:n.beat - b0}));
  if (!Pl.notes.length) { O.from = 1; O.to = barsOf(l); if (l.notes.length) return begin(demo); return exitPlayer(); }
  Pl.lyr = l.lyr ? l.lyr.filter(x => x.beat >= b0 && x.beat < b1).map(x => ({beat:x.beat - b0, text:x.text})) : null;
  const gap = Pl.notes.slice(1).reduce((a, n, i) => { const g = n.beat - Pl.notes[i].beat; return g > 0.01 ? Math.min(a, g) : a; }, 4); Pl.gap = gap;
  const t = now(); if (A.ear) A.ear.on.used = true;
  Pl.run = new E.Run(Pl.notes, {timed:mode === 'tempo', beat:Pl.beat, lat:S.lat, now:t, change:mode === 'change', log:onJudge});
  Pl.view = mode === 'wait' ? Pl.notes[0].beat : 0; Pl.pop = null; Pl.sec0 = t; Pl.botI = -1;
  if (mode === 'wait') Pl.state = 'run';
  else if (mode === 'change') { Pl.state = 'count'; Pl.t0 = t + 3; Pl.endT = Pl.t0 + 60; Pl.beat = 1; Pl.run.armT = Pl.t0; }
  else roll(0);
  $('#pTitle').textContent = l.title; $('#pSub').textContent = demo ? 'Слушаем' : mode === 'tempo' ? spTxt() + (O.loop ? ' · такты ' + O.from + '–' + O.to : '') : mode === 'wait' ? 'Приложение ждёт тебя' : 'Минута на смены';
  $('#pPause').textContent = demo ? 'Играть' : mode === 'wait' ? 'Подсказать звук' : 'Пауза'; $('#pPause').hidden = mode === 'change';
  $('#pLyr').hidden = !(Pl.lyr && Pl.lyr.length); hud(true);
}
function roll(fromBeat) {      // запуск по часам с такта, где fromBeat; перед ним отсчёт
  const t = now(), c = Pl.demo ? 1 : Pl.sig; Pl.start = fromBeat; Pl.cnt = c;
  Pl.t0 = t + 0.25 + (c - fromBeat) * Pl.beat; Pl.run.t0 = Pl.t0; Pl.run.armT = t + 0.2; Pl.state = Pl.demo ? 'demo' : 'count';
  Pl.off = A.ctx.currentTime - t; Pl.ev = events(fromBeat, c); Pl.ei = 0;
}
function events(from, c) {
  const ev = [], add = (b, f) => { if (b >= from - 0.001) ev.push([b, f]); }, bt = Pl.beat, l = L, band = Pl.demo ? !!l.bars || !!l.mel : S.phones;
  if (!Pl.demo) for (let i = 0; i < c; i++) ev.push([from - c + i, at => click(at, i === 0)]);
  if (!Pl.demo && S.click) for (let b = 0; b < Pl.beats; b++) add(b, at => click(at, b % Pl.bl === 0));
  if (Pl.demo) Pl.notes.forEach(n => add(n.beat, at => soundNote(n, at, 1, Math.max(0.25, n.d * bt * 0.96))));
  if (A.bot && !Pl.demo) Pl.notes.forEach(n => add(n.beat, at => soundNote(n, at + S.lat - 0.02 + (Math.random() - 0.5) * A.botJit, 0.8, Math.max(0.2, n.d * bt), A.bot)));
  if (band) {
    const v = Pl.demo ? 0.5 : 1;
    for (let b = 0; b < Pl.beats; b++) {
      const p = b % Pl.sig;
      add(b, at => [hiss(at, 7000, 0.12 * v, 0.05), p === 0 || (Pl.sig === 4 && p === 2) ? kick(at) : hiss(at, 1800, 0.2 * v, 0.13)]);
      add(b + 0.5, at => hiss(at, 8000, 0.07 * v, 0.04));
    }
    const ch = []; if (l.bars) l.bars.forEach((c, i) => ch.push([i * Pl.bl, Pl.bl, c])); else { let pv = null; l.notes.forEach(n => { if (n.ch && n.chord !== pv) { ch.push([n.beat, Pl.sig, pv = n.chord]); } }); }
    ch.forEach(([b, len, c]) => { const q = E.chord(c); if (!q || b < Pl.b0 || b >= Pl.b0 + Pl.beats) return; let r = q.midis[0]; while (r > 47) r -= 12;
      add(b - Pl.b0, at => { const o = [pluck(r, at, 0.6 * v, len * bt * 0.5)]; if (!l.chords) o.push(...strumSound(q, 'D', at, 0.5 * v, len * bt * 0.9)); return o; });
      if (len >= 4) add(b - Pl.b0 + 2, at => pluck(r, at, 0.5 * v, bt)); });
    if (l.mel) l.mel.forEach(n => { if (n.beat >= Pl.b0 && n.beat < Pl.b0 + Pl.beats) add(n.beat - Pl.b0, at => pluck(n.midi + 12, at, 0.5, n.d * bt * 0.95)); });
  }
  return ev.sort((a, b) => a[0] - b[0]);
}
function pump(t) {
  while (Pl.ei < Pl.ev.length) {
    const at = Pl.t0 + Pl.ev[Pl.ei][0] * Pl.beat; if (at > t + 0.22) break;
    if (at > t - 0.05) Pl.live.push(...[].concat(Pl.ev[Pl.ei][1](Math.max(A.ctx.currentTime, at + Pl.off))));
    Pl.ei++;
  }
  if (Pl.live.length > 160) Pl.live.splice(0, 80);
}
function stopSound() { Pl.live.forEach(s => { try { s.stop(); } catch (e) {} }); Pl.live = []; Pl.ev = []; Pl.ei = 0; }
function stat(k, ok) { const s = S.stat[k] || (S.stat[k] = {n:0, v:0.8}); s.n++; s.v += ((ok ? 1 : 0) - s.v) * (s.n < 8 ? 0.2 : 0.1); }
function onJudge(type, n) {
  const i = Pl.notes.indexOf(n), t = now(), pv = Pl.notes[i - 1], ok = type === 'hit';
  if (n.midi != null) stat('n' + n.s + ':' + n.f, ok); else if (E.isChordName(n.chord)) { stat('c' + n.chord, ok); if (pv && pv.chord !== n.chord && E.isChordName(pv.chord)) stat('x' + pv.chord + '>' + n.chord, ok); }
  if (ok) Pl.pop = {t, s:n.grade === 'perfect' ? 'Точно!' : n.grade === 'early' ? 'Рано' : n.grade === 'late' ? 'Поздно' : 'Есть!', c:n.grade === 'early' || n.grade === 'late' ? '#FFC24B' : '#1DE2B1'};
  else Pl.pop = {t, s:type === 'miss' ? 'Мимо' : n.ch ? 'Другой аккорд' : 'Не та нота', c:'#FF6B5E'};
}
function pause() {
  if (Pl.mode !== 'tempo' || !['run', 'count'].includes(Pl.state)) return;
  Pl.pausedAt = Math.max(0, (now() - Pl.t0) / Pl.beat); Pl.state = 'pause'; stopSound(); $('#pCount').hidden = true; $('#pPause').textContent = 'Дальше';
}
function resume() {
  const b = Math.floor(Pl.pausedAt / Pl.bl) * Pl.bl; Pl.notes.forEach(n => { if (n.beat >= b - 0.001) { n.st = 'pending'; n.fx = n.wrong = 0; } });
  $('#pPause').textContent = 'Пауза'; roll(b);
}
function exitPlayer() { stopSound(); Pl.state = ''; Pl.open = false; $('#player').hidden = true; $('#pCount').hidden = true; document.body.style.overflow = ''; micStop(); wake(false); save(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); render(); if (L) prep(); }
let lock = null;
async function wake(on) { try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (lock) { lock.release(); lock = null; } } catch (e) {} }
function finish() {
  if (Pl.state === 'done') return;
  Pl.state = 'done'; stopSound();
  const l = L, r = Pl.run, hits = r.hits, n = Pl.notes.length, part = O.from > 1 || O.to < barsOf(l), wait = Pl.mode === 'wait', chg = Pl.mode === 'change';
  const acc = chg ? null : wait ? hits / Math.max(1, hits + r.mistakes) : hits / n;
  let st = chg ? l.goals.filter(g => hits >= g).length : acc >= 0.93 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0, note = '';
  if (Pl.mode === 'tempo' && r.off.length >= 8) { const m = [...r.off].sort((a, b) => a - b)[r.off.length >> 1]; S.lat = clamp(S.lat + m * 0.6, 0, 0.35); }
  S.combo = Math.max(S.combo || 0, r.maxCombo); S.xp += hits + st * 15; S.maxStreak = Math.max(S.maxStreak || 0, streak());
  if (O.loop && Pl.mode === 'tempo') {      // отрывок крутится по кругу, чистый проход ускоряет
    const was = O.speed; if (acc >= 0.9 && O.speed < 1) O.speed = Math.min(1, Math.round((O.speed + 0.05) * 100) / 100); else if (acc < 0.6 && O.speed > 0.5) O.speed = Math.round((O.speed - 0.05) * 100) / 100;
    save(); begin(false); Pl.pop = {t:now() + 0.6, s:Math.round(acc * 100) + '%' + (O.speed > was ? ' · быстрее' : O.speed < was ? ' · помедленнее' : ''), c:'#19BCFF'}; return;
  }
  if (part) { st = 0; note = 'Это отрывок. Звёзды дают за весь урок.'; }
  else if (l.kind === 'tempo' && wait) { st = 0; note = 'Ноты выучены. Теперь включай темп: звёзды дают за игру в темпе.'; }
  else if (Pl.mode === 'tempo' && O.speed < 0.7 && st > 1) { st = 1; note = 'Со скорости 70% дают вторую звезду, на полной — третью.'; }
  else if (Pl.mode === 'tempo' && O.speed < 1 && st > 2) { st = 2; note = 'Третья звезда — на полной скорости.'; }
  if (acc === 1 && Pl.mode === 'tempo' && O.speed >= 1 && !part) S.perfect = true;
  const i = D.FLAT.indexOf(l), nx = i >= 0 ? D.FLAT[i + 1] : null, wasLocked = nx && !unlocked(i + 1);
  if (!l.drill && !part && !(l.kind === 'tempo' && wait)) { const q = S.lessons[l.id] || {stars:0, best:0, plays:0}; q.stars = Math.max(q.stars, st); q.best = Math.max(q.best || 0, chg ? hits : Math.round(acc * 100)); q.plays = (q.plays || 0) + 1; S.lessons[l.id] = q; }
  if (i >= 0 && st >= 2 && nx && nx.stage > S.cur && D.FLAT.filter(x => x.stage === l.stage).every(x => starsOf(x.id) >= 2)) S.cur = nx.stage;
  const pk = planKey || (plan().find(p => p.id === l.id) || {}).key; markDone(pk); save();
  const g = {perfect:0, early:0, late:0}; Pl.notes.forEach(x => { if (x.grade in g) g[x.grade]++; });
  if (!note && st < 2 && !l.drill) note = chg ? 'До следующей звезды: ' + ((l.goals[st] || 0) - hits) + '.' : Pl.mode === 'tempo' ? 'Сбавь скорость или поставь «Ждёт меня», потом вернись в темп.' : 'Не спеши: сначала палец, потом звук.';
  if (nx && wasLocked && unlocked(i + 1)) note = 'Открыт урок «' + nx.title + '».';
  if (!note && g.early > g.perfect && g.early > g.late) note = 'Чаще торопишься. Слушай щелчок и чуть подожди.'; else if (!note && g.late > g.perfect && g.late > g.early) note = 'Чаще опаздываешь. Готовь палец заранее.';
  const box = (a, b) => '<div class="stat"><b>' + a + '</b><span>' + b + '</span></div>';
  Pl.open = false; $('#player').hidden = true; document.body.style.overflow = ''; micStop(); wake(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); render();
  sheet('res', stars(st) + '<div class="pct">' + (chg ? hits : Math.round(acc * 100) + '%') + '</div><div class="h2">' + h(l.title) + '</div>' +
    '<div class="stats">' + (Pl.mode === 'tempo' ? box(g.perfect, 'точно в долю') + box(r.maxCombo, 'лучшее комбо') + box(r.points, 'очков') : chg ? box(hits, 'чистых смен') + box((S.lessons[l.id] || {}).best || hits, 'рекорд') + box('+' + (hits + st * 15), 'опыта') : box(hits, l.chords ? 'аккордов' : 'нот') + box(r.mistakes, plural(r.mistakes, 'ошибка', 'ошибки', 'ошибок')) + box('+' + (hits + st * 15), 'опыта')) + '</div>' +
    (note ? '<p class="sub" style="font-size:15px">' + h(note) + '</p>' : '') + (nx && unlocked(i + 1) && st >= 2 ? '<button class="btn primary" data-act="lesson" data-id="' + nx.id + '">Дальше: ' + h(nx.title) + '</button><div class="row"><button class="btn" data-act="play">Ещё раз</button><button class="btn" data-act="close">Готово</button></div>' : '<button class="btn primary" data-act="play">Ещё раз</button><div class="row"><button class="btn" data-act="reprep">Настроить</button><button class="btn" data-act="close">Готово</button></div>'), 'res');
}
function curNote() { return Pl.mode === 'demo' ? Pl.notes.find(n => n.beat + n.d * 0.9 > Pl.view) : Pl.mode === 'tempo' ? Pl.notes.find(n => n.st === 'pending') : Pl.notes[Pl.run.idx]; }
const FING = ['', 'указательный', 'средний', 'безымянный', 'мизинец'], set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function hud() {
  const r = Pl.run, n = curNote(); set('#pPts', Pl.mode === 'change' ? String(r.idx) : String(r.points)); set('#pCombo', r.combo >= 5 ? 'x' + Math.min(4, 1 + Math.floor(r.combo / 10)) + ' · ' + r.combo : '');
  const p = Pl.mode === 'change' ? 1 - (Pl.endT - now()) / 60 : Pl.mode === 'wait' ? r.idx / Pl.notes.length : Pl.view / Pl.beats; $('#pBar').style.width = clamp(p, 0, 1) * 100 + '%';
  if (Pl.mode === 'change') set('#pSub', 'Осталось ' + Math.max(0, Math.min(60, Math.ceil(Pl.endT - now()))) + ' с');
  if (n) {
    if (n.ch) { const k = Pl.notes.slice(Pl.notes.indexOf(n) + 1).find(x => x.chord !== n.chord); set('#pTarget', n.chord + (n.dir ? (n.dir === 'D' ? '  ↓' : '  ↑') : '')); set('#pTargetSub', (n.ch.ru || '') + (k ? ' · дальше ' + k.chord : '')); }
    else { set('#pTarget', E.ruName(n.midi) + ' · ' + n.s + '-я струна'); const fg = n.ch0 ? n.ch0.fing[6 - n.s] : n.f <= 4 ? n.f : 0; set('#pTargetSub', (n.shape ? 'держи ' + n.shape + ' · ' : '') + (n.f ? n.f + '-й лад' + (fg ? ', ' + FING[fg] : '') : 'открытая')); }
  } else { set('#pTarget', 'Готово'); set('#pTargetSub', ''); }
  const e = A.ear; let tx = A.on && e.rms >= e.gate ? 'слушаю' : 'тишина', c = '';
  if (Pl.demo || !A.on) tx = Pl.demo ? '' : 'микрофон выключен';
  else if (e.rms >= e.gate) {
    if (n && n.ch) { if (e.liveOn) { const b = E.chBest(e.live); if (b.score > 0.55) { tx = 'слышу ' + b.name; c = E.chordOK(e.live, n.ch) ? 'good' : Pl.mode === 'tempo' ? '' : 'bad'; } else tx = 'неразборчиво'; } }
    else if (e.stable != null) { tx = 'слышу ' + E.ruName(e.stable); c = n && E.match(e.stable, n.midi) ? 'good' : Pl.mode === 'tempo' ? '' : 'bad'; }
  }
  set('#pHear', tx); if ($('#pHear').className !== c) $('#pHear').className = c;
  $('#pMeter').style.width = (A.on && e ? Math.min(1, Math.sqrt(e.rms / (e.gate * 40))) * 100 : 0) + '%';
  if (Pl.lyr && Pl.lyr.length) { let i = Pl.lyr.length - 1; while (i > 0 && Pl.lyr[i].beat > Pl.view + 0.3) i--; const a = Pl.lyr[i].text, b = (Pl.lyr[i + 1] || {}).text || '', k = a + '|' + b; if (Pl.lk !== k) { Pl.lk = k; $('#pLyr').innerHTML = h(a) + '<span>' + h(b) + '</span>'; } }
}
function frame(t) {
  const r = Pl.run;
  if (Pl.state === 'count' && t >= Pl.t0 + (Pl.mode === 'tempo' ? Pl.start * Pl.beat - 0.15 : 0)) { Pl.state = 'run'; $('#pCount').hidden = true; if (A.ear && Pl.mode === 'change') A.ear.on.used = true; }
  if (Pl.state === 'count') { const k = Pl.mode === 'change' ? Math.ceil(Pl.t0 - t) : Pl.cnt - Math.floor((t - (Pl.t0 + (Pl.start - Pl.cnt) * Pl.beat)) / Pl.beat); $('#pCount').hidden = false; set('#pCount', String(clamp(k, 1, Pl.cnt || 3))); }
  if (Pl.mode === 'tempo' || Pl.mode === 'demo') {
    if (Pl.state !== 'pause') { pump(t); Pl.view = (t - Pl.t0) / Pl.beat; }
    if (A.on && !Pl.demo && Pl.state !== 'pause') r.step(A.ear, t);
    if (Pl.state !== 'pause' && Pl.view > Pl.beats + (Pl.demo ? 0.8 : 0) && t > Pl.t0 + Pl.beats * Pl.beat + (Pl.demo ? 0 : 0.35)) { if (Pl.demo) return exitPlayer(); return finish(); }
  } else {
    const n = Pl.notes[Math.min(r.idx, Pl.notes.length - 1)]; Pl.view += (n.beat - Pl.view) * 0.16;
    if (Pl.state === 'run') {
      if (A.bot && Pl.botI !== r.idx && Pl.notes[r.idx] && t > (Pl.botT || 0)) { Pl.botI = r.idx; Pl.botT = t + 0.45; soundNote(Pl.notes[r.idx], A.ctx.currentTime + 0.1, 0.8, 0.8, A.bot); }
      if (t > (Pl.mute || 0)) r.step(A.ear, t); else r.armT = t;
      if (Pl.mode === 'change' && t > Pl.endT) return finish();
      if (Pl.mode === 'wait' && r.idx >= Pl.notes.length) { if (!Pl.fin) Pl.fin = t; if (t - Pl.fin > 0.6) { Pl.fin = 0; return finish(); } }
    }
  }
  hud(); drawHw(t); drawFb();
}

/* ---------- Дорожка ---------- */
const hw = $('#hw'), hx = hw.getContext('2d'), fb = $('#fb'), fx = fb.getContext('2d'), CS = ['', '#FF6B5E', '#FFC24B', '#1DE2B1', '#19BCFF', '#9D8BFF', '#FF7AC0'];
const CHC = {C:'#FF7AC0', D:'#9D8BFF', E:'#FFC24B', F:'#7FD1FF', G:'#19BCFF', A:'#FF8A5E', B:'#1DE2B1', H:'#1DE2B1'}, chCol = c => CHC[(c || 'C')[0]] || '#19BCFF';
function fit(c, x) { const w = c.clientWidth, H = c.clientHeight, d = Math.min(2.5, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(H * d)) { c.width = Math.round(w * d); c.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, H); return [w, H]; }
function rr(c, x, y, w, H, r) { r = Math.min(r, w / 2, H / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + H, r); c.arcTo(x + w, y + H, x, y + H, r); c.arcTo(x, y + H, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const FN = 'Inter, system-ui, sans-serif';
function drawHw(t) {
  const c = hx, [w, H] = fit(hw, c), top = 54, bot = H - 26, gap = Math.min(58, (bot - top) / 5), y0 = top + ((bot - top) - gap * 5) / 2, y = s => y0 + (s - 1) * gap, X = clamp(w * 0.2, 62, 190);
  const px = clamp(Math.max(w / 5.5, 40 / Pl.gap), 74, 210), cur = Pl.view, bx = b => X + (b - cur) * px;
  let g = c.createLinearGradient(0, H, 0, H * 0.35); g.addColorStop(0, 'rgba(25,188,255,.22)'); g.addColorStop(1, 'rgba(25,188,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, H);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (Pl.mode === 'tempo' || Pl.mode === 'demo') for (let b = Math.max(0, Math.floor(cur - 2)); b <= Pl.beats && bx(b) < w; b++) { const bar = b % Pl.bl === 0; c.fillStyle = bar ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.06)'; c.fillRect(bx(b) - 0.5, y(1) - 14, bar ? 1.5 : 1, gap * 5 + 28); if (bar && b < Pl.beats) { c.fillStyle = '#5d6570'; c.font = '600 11px ' + FN; c.fillText(String(b / Pl.bl + O.from), bx(b) + 9, y(6) + 19); } }
  for (let s = 1; s <= 6; s++) { c.globalAlpha = 0.22; c.fillStyle = CS[s]; c.fillRect(30, y(s) - 2 - s * 0.35, w, 4 + s * 0.7); c.globalAlpha = 0.85; c.fillRect(30, y(s) - 0.4 - s * 0.16, w, 0.8 + s * 0.32); c.globalAlpha = 1; c.font = '700 13px ' + FN; c.fillText('EBGDAE'[s - 1], 16, y(s)); }
  const p = Pl.pop, age = p ? t - p.t : 9, fl = age >= 0 && age < 0.35 ? 1 - age / 0.35 : 0, col = fl ? p.c : '#19BCFF';
  g = c.createLinearGradient(X - 34, 0, X + 34, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.2 + fl * 0.55; c.fillStyle = g; c.fillRect(X - 34, y(1) - 22, 68, gap * 5 + 44); c.globalAlpha = 1; c.fillStyle = fl ? col : '#fff'; rr(c, X - 1.5, y(1) - 22, 3, gap * 5 + 44, 2); c.fill();
  const nh = Math.min(34, gap * 0.8), pr = i => Pl.notes[i - 1];
  for (let i = Pl.notes.length - 1; i >= 0; i--) {
    const n = Pl.notes[i], x = bx(n.beat); if (x > w + 60 || x + n.d * px < -60) continue;
    const hit = n.st === 'hit', q = hit ? clamp((t - n.fx) / 0.45, 0, 1) : 0, miss = n.st === 'miss', wr = n.wrong && t - n.wrong < 0.45, base = n.ch ? chCol(n.chord) : CS[n.s];
    if (hit && q >= 1 && x < X - 30) continue;
    c.globalAlpha = hit ? 1 - q * 0.8 : miss ? 0.35 : 1; const cc = hit ? '#1DE2B1' : wr ? '#FF6B5E' : miss ? '#59616c' : base;
    if (n.ch) {
      const big = !n.dir || !pr(i) || pr(i).chord !== n.chord, W = Math.min(big ? 34 : 24, Math.max(18, Pl.gap * px * 0.72)), f = n.ch.frets; let a = 7, z = 0; f.forEach((v, k) => { if (v >= 0) { a = Math.min(a, 6 - k); z = Math.max(z, 6 - k); } });
      if (n.dir === 'U') z = Math.min(z, 4);
      c.fillStyle = cc; const al = c.globalAlpha; c.globalAlpha = al * (big ? 0.95 : 0.55); rr(c, x - W / 2 - q * 6, y(a) - nh / 2 - q * 6, W + q * 12, (z - a) * gap + nh + q * 12, 11); c.fill(); c.globalAlpha = al;
      c.fillStyle = '#071016';
      if (big) { c.font = '700 ' + Math.min(15, gap * 0.5) + 'px ' + FN; f.forEach((v, k) => { if (v >= 0 && 6 - k <= z) c.fillText(String(v), x, y(6 - k) + 0.5); }); }
      if (!pr(i) || pr(i).chord !== n.chord || !n.dir) { c.fillStyle = miss ? '#98a0ab' : '#fff'; c.font = '700 18px ' + FN; c.fillText(n.chord, x, 16); }
      if (n.dir) { const d = n.dir === 'D' ? 1 : -1, yy = big ? y(6) + 17 : (y(a) + y(z)) / 2, sz = big ? 6 : 8; c.fillStyle = big ? cc : '#071016'; c.beginPath(); c.moveTo(x - sz, yy - d * sz * 0.6); c.lineTo(x + sz, yy - d * sz * 0.6); c.lineTo(x, yy + d * sz * 0.8); c.closePath(); c.fill(); }
    } else {
      const r = nh / 2 + q * 7, len = Math.max(nh, n.d * px - 6);
      if (n.d * px > nh + 4 && !hit) { const al = c.globalAlpha; c.globalAlpha = al * 0.34; c.fillStyle = cc; rr(c, x - nh / 2, y(n.s) - nh * 0.36, len, nh * 0.72, nh); c.fill(); c.globalAlpha = al; }
      c.fillStyle = cc; c.beginPath(); c.arc(x, y(n.s), r, 0, 7); c.fill();
      if (hit) { c.strokeStyle = '#1DE2B1'; c.lineWidth = 2; c.globalAlpha = (1 - q) * 0.8; c.beginPath(); c.arc(x, y(n.s), r + q * 26, 0, 7); c.stroke(); }
      c.fillStyle = '#071016'; c.font = '700 ' + Math.round(nh * 0.56) + 'px ' + FN; c.fillText(String(n.f), x, y(n.s) + 0.5);
      if (n.shape && (!pr(i) || pr(i).shape !== n.shape)) { c.fillStyle = '#fff'; c.font = '700 18px ' + FN; c.fillText(n.shape, x, 16); }
    }
    c.globalAlpha = 1;
  }
  if (p && age >= 0 && age < 0.8) { c.globalAlpha = 1 - age / 0.8; c.fillStyle = p.c; c.font = '700 17px ' + FN; c.textAlign = 'left'; c.fillText(p.s, X + 14, 38 - age * 8); c.globalAlpha = 1; }
}
function drawFb() {
  const c = fx, [w, H] = fit(fb, c), n = curNote(); if (!n || !H) return;
  const ch = n.ch || n.ch0, hi = ch ? Math.max(...ch.frets) : n.f, base = hi > 4 ? Math.max(1, ch ? ch.base : n.f - 1) : 1, L0 = 34, R = w - 10, fw = (R - L0) / 4, T = 10, gp = (H - 28) / 5, y = s => T + (s - 1) * gp;
  c.fillStyle = base > 1 ? '#3b424c' : '#f5f6f7'; c.fillRect(L0 - 3, T - 3, base > 1 ? 2 : 4, gp * 5 + 6); c.fillStyle = '#2b3038'; for (let f = 1; f <= 4; f++) c.fillRect(L0 + f * fw - 1, T - 2, 2, gp * 5 + 4);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '500 11px ' + FN; c.fillStyle = '#6f7782'; for (let f = 0; f < 4; f++) c.fillText(String(base + f), L0 + (f + 0.5) * fw, H - 7);
  for (let s = 1; s <= 6; s++) { const on = ch ? ch.frets[6 - s] >= 0 : n.s === s; c.globalAlpha = on ? 0.95 : 0.25; c.fillStyle = CS[s]; c.fillRect(L0, y(s) - 0.4 - s * 0.14, R - L0, 0.8 + s * 0.28); } c.globalAlpha = 1;
  const col = n.ch ? chCol(n.chord) : null, m = Math.min(4, gp * 0.28), dot = (s, f, fg, k, a) => {
    c.globalAlpha = a; if (f < 0) { c.strokeStyle = '#6f7782'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(16 - m, y(s) - m); c.lineTo(16 + m, y(s) + m); c.moveTo(16 + m, y(s) - m); c.lineTo(16 - m, y(s) + m); c.stroke(); }
    else if (!f) { c.strokeStyle = k; c.lineWidth = 2.2; c.beginPath(); c.arc(16, y(s), m + 1, 0, 7); c.stroke(); }
    else { const x = L0 + (f - base + 0.5) * fw; c.fillStyle = k; c.beginPath(); c.arc(x, y(s), Math.min(11, gp * 0.58), 0, 7); c.fill(); if (fg) { c.fillStyle = '#071016'; c.font = '700 ' + Math.min(12, gp * 0.7) + 'px ' + FN; c.fillText(String(fg), x, y(s) + 0.5); } } c.globalAlpha = 1; };
  if (ch) for (let s = 1; s <= 6; s++) dot(s, ch.frets[6 - s], ch.fing[6 - s], col || CS[s], n.shape && s !== n.s ? 0.4 : 1); else dot(n.s, n.f, n.f <= 4 ? n.f : 0, CS[n.s], 1);
}

/* ---------- Тюнер, метроном, задержка ---------- */
let tC = 0, okS = 0, tuned = new Set();
function tunerFrame(t, dt) {
  const e = A.ear; if (!A.on || e.stable == null || t < (Pl.mute || 0)) return;
  const m = e.stable; let b = 1; for (let s = 2; s <= 6; s++) if (Math.abs(m - E.OPEN[s]) < Math.abs(m - E.OPEN[b])) b = s;
  const near = Math.abs(m - E.OPEN[b]) < 2.5, tg = near ? E.OPEN[b] : Math.round(m), ct = (m - tg) * 100; tC += (clamp(ct, -100, 100) - tC) * 0.3; const ok = Math.abs(tC) <= 5;
  $('#tNote').innerHTML = E.ruName(tg) + '<small>' + E.sci(tg) + '</small>'; set('#tHz', e.f.toFixed(1).replace('.', ',') + ' Гц · ' + (tC > 0 ? '+' : '') + Math.round(tC) + ' центов');
  $('#tG i').style.left = 50 + clamp(tC, -50, 50) * 0.92 + '%'; $('#tG').classList.toggle('ok', ok); set('#tState', ok ? 'Точно' : tC < 0 ? 'Ниже, подтяни' : 'Выше, ослабь'); $('#tState').style.color = ok ? 'var(--hit)' : 'var(--gold)';
  for (let s = 1; s <= 6; s++) $('#ts' + s).classList.toggle('on', near && s === b);
  okS = ok && near ? okS + dt : 0; if (okS > 0.4) { tuned.add(b); $('#ts' + b).classList.add('fin'); if (tuned.size === 6) { markDone('tune'); set('#tHz', 'Все шесть струн настроены'); } }
}
const M = {on:false, tm:0, fl:[]};
function metroUI() { $('#mV').textContent = S.bpm; $('#mR').value = S.bpm; $('#mGo').textContent = M.on ? 'Стоп' : 'Старт'; $('#mB').innerHTML = '<i></i>'.repeat(S.sig); document.querySelectorAll('[data-act=msig]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.id) === S.sig)); $('#mR').oninput = e => { S.bpm = Number(e.target.value); $('#mV').textContent = S.bpm; save(); }; }
function metroStop() { M.on = false; clearInterval(M.tm); }
async function metroGo() {
  if (M.on) { metroStop(); return metroUI(); }
  await ctx(); M.on = true; M.b = 0; M.nx = A.ctx.currentTime + 0.08; M.fl = [];
  M.tm = setInterval(() => { while (M.nx < A.ctx.currentTime + 0.12) { click(M.nx, M.b % S.sig === 0); M.fl.push([M.nx, M.b % S.sig]); M.nx += 60 / S.bpm; M.b++; } }, 25); metroUI();
}
function metroFrame() { if (!M.on || view !== 'metro') return; const t = A.ctx.currentTime; while (M.fl.length > 1 && M.fl[1][0] <= t) M.fl.shift(); const f = M.fl[0], k = f && f[0] <= t && t - f[0] < 0.13 ? f[1] : -1; document.querySelectorAll('#mB i').forEach((e, i) => e.classList.toggle('on', i === k)); }
let Lt = null;
function latSheet(msg) { sheet('lat', head('Задержка', 'Сейчас ' + Math.round(S.lat * 1000) + ' мс') + '<p>' + (msg || 'Телефон слышит гитару чуть позже, чем ты играешь, особенно с Bluetooth. Нажми «Начать» и дёргай любую открытую струну ровно на каждый щелчок, всего 10 раз.') + '</p><div class="center"><div class="t-note" id="latN">–</div></div><div class="err" id="latE" hidden></div><button class="btn primary" data-act="latgo">Начать</button><p class="sub">Дальше приложение подстраивается само после каждого урока в темпе.</p>'); }
function latStop() { if (Lt) { Lt.src.forEach(s => { try { s.stop(); } catch (e) {} }); Lt = null; micStop(); } }
async function latGo() {
  latStop(); const e = await micStart(); if (e) { $('#latE').textContent = e; $('#latE').hidden = false; return; }
  const t = now() + 0.4, o = A.ctx.currentTime - now(), P = 0.8; Lt = {t, P, off:[], id:A.ear.on.id, src:[]}; for (let i = 0; i < 12; i++) { Lt.src.push(click(t + i * P + o, i % 4 === 0)); if (A.bot && i > 1) soundNote({midi:55}, t + i * P + o + 0.12, 0.8, 0.5, A.bot); }
}
function latFrame(t) {
  const e = A.ear; if (e.on.id !== Lt.id) { Lt.id = e.on.id; const k = Math.round((e.on.t - Lt.t - 0.1) / Lt.P), d = e.on.t - Lt.t - k * Lt.P; if (k >= 1 && k < 12 && d > -0.12 && d < 0.4) Lt.off.push(d); }
  set('#latN', String(clamp(Math.floor((t - Lt.t) / Lt.P) + 1, 0, 12)));
  if (t > Lt.t + 12 * Lt.P) { const o = Lt.off.sort((a, b) => a - b), n = o.length; latStop(); if (n < 5) return latSheet('Услышал только ' + n + ' из 10 ударов. Сядь ближе к телефону или прибавь чувствительность в настройках и повтори.'); S.lat = clamp(o[n >> 1], 0, 0.35); save(); latSheet('Готово: задержка ' + Math.round(S.lat * 1000) + ' мс. Теперь ноты засчитываются точнее.'); }
}

/* ---------- Свои песни ---------- */
const PATS = [['D-D-','Два удара вниз'],['DDDD','Четыре вниз'],['D-DUD-DU','Вниз, вниз-вверх'],['D-DU-UDU','Бой с пропуском'],['DUDUDUDU','Вниз-вверх']];
let my = null;
function detect(text) { let tb = []; try { tb = E.parseTab(text); } catch (e) {} const ch = E.parseChords(text); return tb.length >= 3 && tb.length >= ch.length ? {type:'tab', tb} : {type:'chords', ch}; }
function mySheet(m) { my = m; sheet('my', head(m.id ? 'Изменить песню' : 'Своя песня') + '<label class="fld">Название<input id="myName" maxlength="80" value="' + h(m.title) + '"></label><label class="fld">Текст с аккордами или таб<textarea id="myText" spellcheck="false" placeholder="Am          C&#10;Слова первой строки&#10;G           Em&#10;Слова второй строки">' + h(m.text) + '</textarea></label><div class="sub" id="myPrev"></div><div class="two"><label class="fld">Темп, BPM<input id="myBpm" type="number" inputmode="numeric" min="40" max="200" value="' + m.bpm + '"></label><label class="fld" id="myLenW">Аккорд длится<select id="myLen">' + [[2,'Полтакта'],[4,'Такт'],[8,'Два такта']].map(x => '<option value="' + x[0] + '"' + (x[0] === m.len ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label></div><label class="fld" id="myPatW">Бой<select id="myPat">' + PATS.map(x => '<option value="' + x[0] + '"' + (x[0] === m.pat ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label><div class="err" id="myErr" hidden></div><div class="row">' + (m.id ? '<button class="btn danger" data-act="mydel">Удалить</button>' : '') + '<button class="btn primary" data-act="mysave">Сохранить</button></div>'); myPreview(); }
function myPreview() { const d = detect($('#myText').value), tab = d.type === 'tab', u = tab ? [] : [...new Set(d.ch.map(x => x.chord))]; $('#myPrev').textContent = tab ? 'Это таб, нот: ' + d.tb.length : u.length ? 'Нашёл аккордов: ' + d.ch.length + ' (' + u.join(', ') + ')' : 'Вставь текст, где аккорды стоят над строками или в [скобках]. Таб из шести строк тоже подойдёт.'; $('#myLenW').hidden = $('#myPatW').hidden = tab; }
function mySave() {
  const text = $('#myText').value, d = detect(text), n = (d.tb || d.ch).length, er = $('#myErr'); if (!n) { er.textContent = 'Не нашёл ни аккордов, ни таба.'; er.hidden = false; return; }
  const o = {id:my.id || Date.now().toString(36), title:$('#myName').value.trim() || 'Без названия', text, type:d.type, bpm:clamp(Number($('#myBpm').value) || 80, 40, 200), len:Number($('#myLen').value), pat:$('#myPat').value, tr:my.tr || 0};
  const i = S.my.findIndex(x => x.id === o.id); if (i >= 0) S.my[i] = o; else S.my.push(o); save(); render(); L = null; openLesson(myLesson(o));
}
function myLesson(m) {
  const d = detect(m.text), b = {id:'my-' + m.id, mine:m.id, title:m.title, kind:'tempo', bpm:m.bpm, sig:4};
  if (m.type === 'tab' && d.tb) return Object.assign(b, {sub:'Свой таб', notes:d.tb, tip:'Длительности в табах не записаны, поэтому ритм примерный. Удобнее всего учить в режиме «Ждёт меня».'});
  const ls = d.ch.map(x => E.transpose(x.chord, m.tr || 0)), notes = E.strum(ls, m.len === 2 ? m.pat.slice(0, m.pat.length / 2) : m.len === 8 ? m.pat + m.pat : m.pat, m.len);
  return Object.assign(b, {sub:'Своя песня' + (m.tr ? ' · тон ' + (m.tr > 0 ? '+' : '') + m.tr : ''), notes, chords:true, lyr:d.ch.map((x, i) => ({beat:i * m.len, text:x.text})).filter(x => x.text.trim()), tip:'Аккорды сложные? Подвинь тон: часто на полтона-два ниже или выше баррэ пропадают.'});
}

/* ---------- Настройки и первый запуск ---------- */
function settings() {
  sheet('set', head('Настройки') + '<label class="fld"><span>Чувствительность микрофона: <b id="sensV" style="color:var(--fg)">' + S.sens + '</b></span><input type="range" id="sens" min="1" max="10" value="' + S.sens + '"><span>Не слышит тихие ноты — прибавь. Ловит шум комнаты — убавь.</span></label><label class="fld"><span>Цель на день, минут: <b id="goalV" style="color:var(--fg)">' + S.goal + '</b></span><input type="range" id="goal" min="5" max="60" step="5" value="' + S.goal + '"></label><label class="opt"><span>Открыть все уроки</span><input type="checkbox" id="unl"' + (S.unlockAll ? ' checked' : '') + '></label><label class="opt"><span>Играть боком<small>На Android урок сам развернётся на весь экран. На iPhone просто поверни телефон</small></span><input type="checkbox" id="land"' + (S.land ? ' checked' : '') + '></label><div class="row"><button class="btn sm" data-act="exp">Сохранить копию</button><label class="btn sm" style="flex:1;cursor:pointer">Загрузить копию<input type="file" id="imp" accept=".json,application/json" hidden></label></div><button class="btn danger" data-act="reset">Сбросить прогресс</button>');
  $('#imp').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d || typeof d.lessons !== 'object' || typeof d.days !== 'object') throw 0; S = norm(d); save(); closeSheet(); render(); } catch (x) { alert('Это не копия прогресса Грифа.'); } };
}
function hello() { sheet('hello', '<div class="h2" style="font-size:24px">С чего начнём?</div><p class="sub" style="font-size:15px">Положи телефон рядом с гитарой. Играешь — приложение слушает и показывает, попал или нет. Этап можно сменить в любой момент.</p><div class="list">' + [[1,'С нуля','Первые струны и ноты'],[4,'Знаю пару аккордов','Аккорды и чистые смены'],[6,'Уверенно меняю аккорды','Бой, перебор, баррэ']].map(x => item({act:'level', id:x[0], t:x[1], s:x[2], ic:String(x[0])})).join('') + '</div>'); }

/* ---------- Нажатия ---------- */
const songL = (id, a) => D.songLesson(D.SONG_BY[id], a || (D.SONG_BY[id].mel ? 'mel' : 'easy'));
const ACT = {
  tab:e => { const v = e.dataset.v; if (v === 'path') openStage = null; show(v); }, close:() => { closeSheet(); render(); }, lesson:(e, id) => openLesson(D.FLAT.find(l => l.id === id), e.dataset.key), stage:(e, id) => { openStage = openStage === Number(id) ? 0 : Number(id); render(); },
  setcur:(e, id) => { S.cur = Number(id); save(); render(); }, song:(e, id) => openLesson(songL(id), e.dataset.key), arr:(e, id) => { const k = planKey; openLesson(songL(L.song, id), k); }, riff:e => openLesson(D.riff(riffIdx()), e.dataset.key), riffn:(e, id) => openLesson(D.riff(Number(id))), drill:e => { const d = drill(); if (d) { L = null; openLesson(d, e.dataset.key); } },
  tool:(e, id) => { if (id === 'lat') latSheet(); else { tuned.clear(); show(id); } }, chord:(e, id) => { const c = E.chord(id); ctx().then(() => strumSound(c, 'D', A.ctx.currentTime + 0.03)); openLesson({id:'chord-' + id, title:'Аккорд ' + id, sub:c.ru, kind:'wait', bpm:60, sig:4, notes:D.cyc([id], 6), tip:c.tip, chords:true, drill:true}); },
  mode:(e, id) => { O.mode = id; prep(); }, play:() => play(false), listen:() => play(true), reprep:() => prep(),
  ref:async (e, id) => { await ctx(); Pl.mute = now() + 1.6; pluck(E.OPEN[id], A.ctx.currentTime + 0.02, 0.8); }, tmic:async () => { if (A.on) micStop(); else { const x = await micStart(); $('#tErr').hidden = !x; $('#tErr').textContent = x; } $('#tMic').textContent = A.on ? 'Выключить микрофон' : 'Включить микрофон'; },
  bpm:(e, id) => { S.bpm = clamp(S.bpm + Number(id), 40, 200); save(); metroUI(); }, msig:(e, id) => { S.sig = Number(id); M.b = 0; save(); metroUI(); }, mgo:metroGo, latgo:latGo,
  mynew:() => mySheet({title:'', text:'', bpm:80, len:4, pat:'D-DUD-DU'}), my:(e, id) => { L = null; openLesson(myLesson(S.my.find(m => m.id === id))); }, myedit:(e, id) => mySheet(S.my.find(m => m.id === id)), mysave:mySave,
  mydel:e => { if (!e.dataset.sure) { e.dataset.sure = 1; e.textContent = 'Точно удалить?'; return; } S.my = S.my.filter(m => m.id !== my.id); save(); closeSheet(); render(); },
  mytr:(e, id) => { const m = S.my.find(x => x.id === L.mine); m.tr = ((m.tr || 0) + Number(id)) % 12; save(); const o = O; L = myLesson(m); O = o; prep(); },
  level:(e, id) => { S.cur = Number(id); S.seen = true; save(); closeSheet(); render(); },
  exp:() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], {type:'application/json'})); a.download = 'grif-' + dkey(new Date()) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  reset:e => { if (!e.dataset.sure) { e.dataset.sure = 1; e.textContent = 'Точно сбросить? Свои песни останутся'; return; } const m = S.my; S = norm(null); S.my = m; S.seen = true; save(); closeSheet(); render(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && ACT[b.dataset.act]) ACT[b.dataset.act](b, b.dataset.id); else if (e.target.id === 'sheet' && sheetKind !== 'hello' && sheetKind !== 'my') { closeSheet(); render(); } });
$('#btnSet').onclick = settings; $('#pBack').onclick = exitPlayer; $('#pRestart').onclick = () => { $('#pCount').hidden = true; begin(Pl.demo); };
$('#pPause').onclick = () => { if (Pl.demo) { stopSound(); play(false); } else if (Pl.mode === 'wait') { const n = curNote(); if (n) { Pl.mute = now() + 1.1; soundNote(n, A.ctx.currentTime + 0.02, 1, 0.8); } } else if (Pl.state === 'pause') resume(); else pause(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (Pl.open) exitPlayer(); else if (sheetKind && sheetKind !== 'hello') { closeSheet(); render(); } } else if (e.key === ' ' && Pl.open && e.target === document.body) { e.preventDefault(); $('#pPause').click(); } });

/* ---------- Главный цикл ---------- */
let lt = now(), acc = 0;
function loop() {
  requestAnimationFrame(loop);
  const t = now(), dt = Math.min(0.25, t - lt); lt = t; listen(t);
  if (Pl.open && Pl.state) frame(t); else if (view === 'tuner') tunerFrame(t, dt); if (Lt) latFrame(t); metroFrame();
  if (((Pl.open && ['run', 'count', 'demo'].includes(Pl.state)) || (view === 'tuner' && A.on) || M.on) && !document.hidden) { day().sec += dt; if ((acc += dt) > 5) { acc = 0; save(); } }
}
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); pause(); if (Pl.demo && Pl.open) exitPlayer(); } });
// Проверка без гитары: grifBot() — виртуальный гитарист вместо микрофона, grifBot(0.3) — неровный, grifBot(null) — выключить
window.grifBot = async j => { micStop(); await ctx(); if (j === null) { A.bot = null; return 'микрофон'; } A.bot = A.ctx.createGain(); A.botJit = j || 0.03; return 'бот играет'; };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
render(); if (fresh) hello(); requestAnimationFrame(loop);
})();
