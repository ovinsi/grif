/* Гриф: музыка, слух и судейство. Без интерфейса, поэтому проверяется автотестом (тесты/test.js). */
(function (root) {
'use strict';

/* ---------- Ноты ---------- */
const OPEN = {1:64, 2:59, 3:55, 4:50, 5:45, 6:40};      // MIDI открытых струн, 1-я самая тонкая
const NN = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const RU = ['До','До♯','Ре','Ре♯','Ми','Фа','Фа♯','Соль','Соль♯','Ля','Ля♯','Си'];
const m2f = m => 440 * Math.pow(2, (m - 69) / 12);
const f2m = f => 69 + 12 * Math.log2(f / 440);
const pc = m => ((Math.round(m) % 12) + 12) % 12;
const ruName = m => RU[pc(m)];
const sci = m => NN[pc(m)] + (Math.floor(Math.round(m) / 12) - 1);
// Совпадение с допуском 55 центов; октаву прощаем, микрофон телефона иногда ловит обертон
function match(m, target) {
  let d = (m - target) % 12;
  if (d > 6) d -= 12; if (d < -6) d += 12;
  return Math.abs(d) < 0.55;
}
// Нота → струна и лад в открытой позиции
function place(m) {
  for (let s = 1; s <= 6; s++) if (m >= OPEN[s]) return {s, f:m - OPEN[s]};
  return null;
}
function parseNote(t) {
  const x = /^([A-G])([#b]?)(\d)$/.exec(t);
  if (!x) return null;
  return NN.indexOf(x[1]) + (x[2] === '#' ? 1 : x[2] === 'b' ? -1 : 0) + (Number(x[3]) + 1) * 12;
}

/* ---------- Аккорды ---------- */
// [лады, пальцы, как взять] — струны от 6-й к 1-й, x не играем
const DICT = {
  Em:['022000','023000','Два пальца на 2-м ладу: средний на 5-й струне, безымянный на 4-й. Бьём все шесть.'],
  E:['022100','023100','Это Em плюс указательный на 1-й лад 3-й струны. Бьём все шесть.'],
  Am:['x02210','x02310','Форма как у E, только на струну ниже. 6-ю струну не задеваем.'],
  A:['x02220','x01230','Три пальца в ряд на 2-м ладу 4-й, 3-й и 2-й струн. Тесно, это нормально.'],
  D:['xx0232','xx0132','Треугольник на трёх тонких струнах. Бьём только с 4-й струны.'],
  C:['x32010','x32010','Лесенка: безымянный 3-й лад 5-й, средний 2-й лад 4-й, указательный 1-й лад 2-й.'],
  G:['320003','210003','Средний 3-й лад 6-й, указательный 2-й лад 5-й, безымянный 3-й лад 1-й.'],
  Dm:['xx0231','xx0231','Как D, но на 1-й струне 1-й лад указательным. Бьём с 4-й струны.'],
  Fmaj7:['xx3210','xx3210','Лёгкая замена F без баррэ: лесенка на 4-й, 3-й и 2-й струнах, 1-я открыта.'],
  F:['133211','134211','Баррэ: указательный зажимает весь 1-й лад. Поверни палец чуть на ребро, ближе к ладовой планке.'],
  Bm:['x24432','x13421','Баррэ на 2-м ладу с 5-й струны, остальные пальцы формой Am.'],
  'F#m':['244222','134111','Баррэ на 2-м ладу, безымянный и мизинец на 4-м ладу 5-й и 4-й струн.'],
  E7:['020100','020100','Это E без безымянного пальца.'],
  A7:['x02020','x02030','Это A без среднего пальца: 3-я струна открыта.'],
  D7:['xx0212','xx0213','Треугольник D, перевёрнутый в другую сторону.'],
  G7:['320001','320001','Как G, но на 1-й струне 1-й лад указательным.'],
  C7:['x32310','x32410','Это C плюс мизинец на 3-м ладу 3-й струны.'],
  B7:['x21202','x21304','Указательный на 1-м ладу 4-й струны, вокруг него три пальца на 2-м ладу.'],
  Am7:['x02010','x02010','Это Am без безымянного пальца.'],
  Em7:['020000','020000','Один палец: средний на 2-м ладу 5-й струны.'],
  Dm7:['xx0211','xx0211','Указательный прижимает сразу две тонкие струны на 1-м ладу.'],
  Cadd9:['x32030','x32040','Как C, но на 2-й струне 3-й лад мизинцем.'],
  E5:['022xxx','013xxx','Квинта, «пауэр-аккорд». Бьём только три толстые струны.'],
  A5:['x022xx','x013xx','Квинта от 5-й струны. Тонкие струны приглуши пальцем.'],
  D5:['xx023x','xx013x','Квинта от 4-й струны.'],
  G5:['355xxx','134xxx','Квинта на 3-м ладу. Эту форму можно двигать по всему грифу.']
};
const RU_ROOT = {C:'до',D:'ре',E:'ми',F:'фа',G:'соль',A:'ля',B:'си'};
const RE_CHORD = /^([A-GH])([#b♯♭]?)(maj7|maj9|maj|min7|min|m7b5|m7|m6|m9|mmaj7|m|dim7|dim|aug|sus2|sus4|sus|add9|add11|6\/9|6|7sus4|7|9|11|13|5|\+|°|M7)?(?:\/([A-GH])([#b♯♭]?))?$/;
function splitChord(name) {
  const x = RE_CHORD.exec(name);
  if (!x) return null;
  let r = NN.indexOf(x[1] === 'H' ? 'B' : x[1]);
  if (x[2] === '#' || x[2] === '♯') r++; if (x[2] === 'b' || x[2] === '♭') r--;
  return {root:(r + 12) % 12, q:x[3] || '', raw:name};
}
const isChordName = s => RE_CHORD.test(s);
function quality(q) {      // всё, что не умеем показать точно, упрощаем до ближайшей формы
  if (/^(m7|min7|m9|m7b5)$/.test(q)) return 'm7';
  if (/^(m|min|m6|mmaj7|dim|dim7|°)$/.test(q)) return 'm';
  if (/^(7|9|11|13|7sus4)$/.test(q)) return '7';
  return '';
}
const E_SH = {'':['022100','134211'], m:['022000','134111'], '7':['020100','131211'], m7:['020000','131111']};
const A_SH = {'':['x02220','x12341'], m:['x02210','x13421'], '7':['x02020','x13141'], m7:['x02010','x13121']};
const cache = {};
function chord(name) {
  if (cache[name]) return cache[name];
  const sp = splitChord(name);
  if (!sp) return null;
  let d = null, key = NN[sp.root] + sp.q;
  if (DICT[key]) d = DICT[key];
  else {
    const q = quality(sp.q); key = NN[sp.root] + q;
    if (DICT[key]) d = DICT[key];
    else {
      const fe = (sp.root - 4 + 12) % 12, fa = (sp.root - 9 + 12) % 12;
      const useE = fe && (!fa || fe <= fa), f = useE ? fe : fa, sh = (useE ? E_SH : A_SH)[q];
      const fr = [...sh[0]].map(c => c === 'x' ? 'x' : String(Number(c) + f));
      d = [fr, sh[1], 'Баррэ на ' + f + '-м ладу с ' + (useE ? '6-й' : '5-й') + ' струны.'];
    }
  }
  const frets = [...d[0]].map(c => c === 'x' ? -1 : Number(c));
  const q = quality(sp.q);
  const acc = sp.raw[1] === '#' || sp.raw[1] === '♯' ? '-диез' : sp.raw[1] === 'b' || sp.raw[1] === '♭' ? '-бемоль' : '';
  const ru = RU_ROOT[sp.raw[0] === 'H' ? 'B' : sp.raw[0]] + acc + (sp.q === '5' ? ', квинта' : q[0] === 'm' ? ' минор' : ' мажор') + (q.includes('7') ? ', септ' : '');
  return (cache[name] = fromFrets(name, frets, [...d[1]].map(c => c === 'x' ? 0 : Number(c)), ru, d[2], sp.q === '5'));
}
function fromFrets(name, frets, fing, ru, tip, power) {
  const midis = frets.map((f, i) => f < 0 ? null : OPEN[6 - i] + f).filter(m => m != null);
  const used = frets.filter(f => f > 0), hi = used.length ? Math.max(...used) : 0;
  const pcs = [...new Set(midis.map(pc))];
  return {name, frets, fing:fing || frets.map(() => 0), ru:ru || '', tip:tip || '', midis, pcs, tpl:template(pcs),
    base:hi > 4 ? Math.min(...used) : 1, bass:6 - frets.findIndex(f => f >= 0), loose:!!power || pcs.length !== 3};
}
function transpose(name, n) {
  if (!n) return name;
  return name.replace(/([A-GH])([#b♯♭]?)/g, (_, l, a) => {
    let r = NN.indexOf(l === 'H' ? 'B' : l) + (a === '#' || a === '♯' ? 1 : a ? -1 : 0);
    return NN[((r + n) % 12 + 12) % 12];
  });
}

/* Шаблоны созвучий: основные ноты плюс слабые обертоны */
function template(pcs) {
  const v = new Float32Array(12);
  pcs.forEach(p => { v[p] += 1; v[(p + 7) % 12] += 0.3; v[(p + 4) % 12] += 0.12; });
  const n = Math.hypot(...v);
  for (let i = 0; i < 12; i++) v[i] /= n;
  return v;
}
const TRI = [];
for (let r = 0; r < 12; r++) {
  TRI.push({name:NN[r], v:template([r, (r + 4) % 12, (r + 7) % 12])});
  TRI.push({name:NN[r] + 'm', v:template([r, (r + 3) % 12, (r + 7) % 12])});
}
function cos(ch, v) {
  let dot = 0, n = 0;
  for (let i = 0; i < 12; i++) { dot += ch[i] * v[i]; n += ch[i] * ch[i]; }
  return n ? dot / Math.sqrt(n) : 0;
}
function chBest(ch) {
  let b = null, bs = -1;
  for (const t of TRI) { const s = cos(ch, t.v); if (s > bs) { bs = s; b = t.name; } }
  return {name:b, score:bs};
}
function chordOK(ch, c) {
  const s = cos(ch, c.tpl), b = chBest(ch);
  return s >= 0.6 && s >= b.score - (c.loose ? 0.12 : 0.02);
}

/* ---------- Слух ---------- */
function makeFFT(N) {
  const rev = new Uint32Array(N), bits = Math.log2(N), cs = new Float32Array(N / 2), sn = new Float32Array(N / 2), win = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    rev[i] = r; win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  }
  for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); }
  const re = new Float32Array(N), im = new Float32Array(N);
  return (buf, end, out) => {       // амплитудный спектр окна, которое кончается на отсчёте end
    const st = end - N;
    for (let i = 0; i < N; i++) { re[rev[i]] = buf[st + i] * win[i]; im[i] = 0; }
    for (let L = 2; L <= N; L <<= 1) {
      const h = L >> 1, step = N / L;
      for (let i = 0; i < N; i += L) for (let j = 0, k = 0; j < h; j++, k += step) {
        const a = i + j, b = a + h, tr = re[b] * cs[k] + im[b] * sn[k], ti = im[b] * cs[k] - re[b] * sn[k];
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
    const o = out || new Float32Array(N / 2), g = 4 / N;
    for (let i = 0; i < N / 2; i++) o[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]) * g;
    return o;
  };
}
const BUF = 8192;
class Ear {
  constructor(sr) {
    this.sr = sr; this.gate = 0.004; this.th = 0.32;
    this.f2 = makeFFT(2048); this.f4 = makeFFT(4096); this.f8 = makeFFT(8192);
    this.b2 = sr / 2048; this.b4 = sr / 4096;
    this.yd = new Float32Array(Math.ceil(sr / 70) + 4);
    this.bins = [];
    const step = sr / 8192;
    for (let k = 1; k * step <= 1300; k++) {
      const f = k * step; if (f < 75) continue;
      const m = f2m(f), r = Math.round(m), w = 1 - 2 * Math.abs(m - r);
      if (w > 0) this.bins.push([k, pc(r), w / Math.max(1, f * 0.0595 / step)]);
    }
    this.clear();
  }
  clear() {
    this.t = 0; this.rms = 0; this.stable = null; this.f = 0; this.mh = []; this.sp = []; this.rh = [];
    this.on = {t:-10, id:0, pre:null, used:true, midi:null};
    this.chroma = new Float32Array(12); this.chromaN = 0; this.live = new Float32Array(12); this.liveOn = false; this.diff = 0; this.now4 = null;
  }
  onset(t, buf) {
    // спектр до удара: окно кончается чуть раньше самой атаки
    const pre = this.f4(buf, BUF - Math.round(this.sr * 0.045));
    this.on = {t, id:this.on.id + 1, pre, used:false, midi:null};
    this.mh.length = 0; this.stable = null; this.chroma.fill(0); this.chromaN = 0; this.diff = 0; this.now4 = null;
  }
  push(buf, t) {      // buf — последние 8192 отсчёта
    this.t = t;
    let r = 0;
    for (let i = BUF - 1024; i < BUF; i++) r += buf[i] * buf[i];
    r = this.rms = Math.sqrt(r / 1024);
    // удар по струне: в спектре резко прибавилась энергия по сравнению с 40–60 мс назад
    const s = this.f2(buf, BUF), h = this.sp, lo = Math.floor(75 / this.b2), hi = Math.ceil(1800 / this.b2);
    let ref = null;
    for (const x of h) if (t - x.t >= 0.035) ref = x.s;
    h.push({t, s}); while (h.length > 9) h.shift();
    if (ref && r > this.gate && t - this.on.t > 0.11) {
      let up = 0, base = 0;
      for (let k = lo; k <= hi; k++) { const d = s[k] - ref[k]; if (d > 0) up += d; base += ref[k]; }
      if (up / (base + this.gate * 2) > this.th) this.onset(t - 0.012, buf);
    }
    if (r < this.gate) { this.stable = null; this.mh.length = 0; this.liveOn = false; return; }
    const age = t - this.on.t;
    if (age < 0.055) return;      // в окне ещё звучит прошлая нота
    this.fr = (this.fr || 0) + 1;
    if (age < 0.45 || this.fr % 4 === 0) {      // спектр аккорда нужен сразу после удара, дальше хватает реже
      const S = this.s8 = this.f8(buf, BUF, this.s8), c = new Float32Array(12);
      for (const [k, p, w] of this.bins) c[p] += w * S[k];
      for (let i = 0; i < 12; i++) this.live[i] = this.live[i] * 0.6 + c[i] * 0.4;
      this.liveOn = true;
      if (age < 0.6) { const w = Math.min(1, age / 0.17); for (let i = 0; i < 12; i++) this.chroma[i] += c[i] * w * w; this.chromaN++; }
    }
    if (age > 0.095 && age < 0.3) this.now4 = this.f4(buf, BUF, this.now4);
    const f = this.yin(buf);
    if (f < 0) { this.stable = null; this.mh.length = 0; return; }
    this.f = f; this.mh.push(f2m(f)); if (this.mh.length > 3) this.mh.shift();
    this.stable = null;
    if (this.mh.length === 3) {
      const q = [...this.mh].sort((a, b) => a - b);
      if (q[2] - q[0] < 0.6) this.stable = q[1];
    }
    if (this.stable == null) return;
    // высота сменилась без явного удара (хаммер, тихий щипок) — это тоже новая нота
    if (this.on.midi == null) this.on.midi = this.stable;
    else if (!match(this.stable, this.on.midi) && age > 0.14) {
      if (++this.diff >= 3) { const m = this.stable; this.onset(t - 0.09, buf); this.on.midi = m; this.stable = m; this.mh = [m, m, m]; }
    } else this.diff = 0;
  }
  // Появилась ли после удара именно эта нота, даже если остальные струны ещё звенят (перебор)
  rose(midi) {
    const a = this.on.pre, b = this.now4;
    if (!a || !b) return false;
    const f0 = m2f(midi); let ok = 0, seen = 0, mx = 0;
    for (let k = 6; k < 1800 / this.b4; k++) mx = Math.max(mx, b[k] - a[k]);
    if (mx < this.gate * 0.4) return false;
    for (let h = 1; h <= 5; h++) {
      const f = f0 * h; if (f < 140 || f > 1700) continue;
      seen++;
      const c = Math.round(f / this.b4), w = Math.max(1, Math.round(f * 0.03 / this.b4));
      let p = c - w; for (let k = c - w; k <= c + w; k++) if (b[k] > b[p]) p = k;
      if (b[p] < b[p - 1] || b[p] < b[p + 1]) continue;
      const d = b[p - 1] - 2 * b[p] + b[p + 1], pk = (p + (d ? 0.5 * (b[p - 1] - b[p + 1]) / d : 0)) * this.b4;
      if (Math.abs(12 * Math.log2(pk / f)) > 0.45) continue;
      const rise = b[p] - Math.max(a[p - 1], a[p], a[p + 1]);
      if (rise > mx * 0.12 && rise > a[p] * 0.35) ok += h <= 2 ? 1.5 : 1;
    }
    return seen > 0 && ok >= 2;
  }
  yin(buf) {      // высота тона, 70–1100 Гц
    const W = 1024, sr = this.sr, off = BUF - 2048, d = this.yd;
    const minT = Math.floor(sr / 1100), maxT = Math.min(Math.floor(sr / 70), 2048 - W - 2);
    d[0] = 1; let run = 0;
    for (let t = 1; t <= maxT + 1; t++) {
      let s = 0;
      for (let i = off; i < off + W; i += 2) { const x = buf[i] - buf[i + t]; s += x * x; }
      run += s; d[t] = run ? s * t / run : 1;
    }
    let tau = -1;
    for (let t = minT; t <= maxT; t++) if (d[t] < 0.12) { while (t + 1 <= maxT && d[t + 1] < d[t]) t++; tau = t; break; }
    if (tau < 0) {
      let b = minT; for (let t = minT; t <= maxT; t++) if (d[t] < d[b]) b = t;
      if (d[b] < 0.25) tau = b; else return -1;
    }
    const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a - 2 * b + c, sh = den ? (a - c) / (2 * den) : 0;
    return sr / (tau + (Math.abs(sh) < 1 ? sh : 0));
  }
}

/* ---------- Судья ---------- */
// timed: ноты приходят по часам. Иначе приложение ждёт правильную ноту.
class Run {
  constructor(notes, o) {
    this.notes = notes; this.timed = !!o.timed; this.beat = o.beat || 1; this.lat = o.lat || 0; this.t0 = o.t0 || 0;
    this.change = !!o.change; this.idx = 0; this.mistakes = 0; this.combo = 0; this.maxCombo = 0; this.points = 0;
    this.armT = o.now || 0; this.prev = null; this.wrongId = -1; this.off = []; this.log = o.log || (() => {});
    notes.forEach(n => { n.st = 'pending'; n.fx = 0; n.wrong = 0; });
  }
  get hits() { return this.notes.reduce((a, n) => a + (n.st === 'hit'), 0); }
  win(n) { return Math.max(0.11, Math.min(n.ch && !n.dir ? 0.28 : 0.22, this.beat * 0.45)); }
  // 1 — верно, -1 — точно не то, 0 — ещё непонятно
  test(n, e) {
    const age = e.t - e.on.t;
    if (n.ch) {
      if (e.chromaN < 2 || age < 0.11) return 0;
      if (this.timed && n.dir) {       // в бое вверх задеваются не все струны, проверяем мягче
        const s = cos(e.chroma, n.ch.tpl), b = chBest(e.chroma).score;
        if (s >= (n.dir === 'U' ? 0.5 : 0.58) && s >= b - (n.dir === 'U' ? 0.22 : 0.12)) return 1;
      } else if (chordOK(e.chroma, n.ch)) return 1;
      return age > (this.timed ? 0.22 : 0.4) ? -1 : 0;
    }
    if (e.stable != null && match(e.stable, n.midi)) return 1;
    if (e.rose(n.midi)) return 1;
    return age > 0.2 && (e.stable != null || n.shape) ? -1 : 0;
  }
  hit(n, now, dt) {
    n.st = 'hit'; n.fx = now; n.dt = dt; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const a = Math.abs(dt || 0); n.grade = !this.timed ? 'ok' : a < 0.06 ? 'perfect' : dt < 0 ? 'early' : 'late';
    this.points += Math.round((!this.timed ? 60 : a < 0.06 ? 100 : a < 0.12 ? 75 : 50) * Math.min(4, 1 + Math.floor(this.combo / 10)));
    this.log('hit', n);
  }
  step(e, now) {
    if (!this.timed) return this.stepWait(e, now);
    const lat = this.lat;
    for (const n of this.notes) if (n.st === 'pending' && now > this.t0 + n.beat * this.beat + this.win(n) + lat + 0.24) {
      n.st = 'miss'; n.fx = now; this.combo = 0; this.log('miss', n);
    }
    if (e.on.used || e.on.t < this.armT) return;
    const tt = e.on.t - lat, c = [];
    for (const n of this.notes) {
      if (n.st !== 'pending') continue;
      const dt = tt - (this.t0 + n.beat * this.beat);
      if (Math.abs(dt) < this.win(n)) c.push([n, dt]);
    }
    if (!c.length) { if (e.t - e.on.t > 0.25) e.on.used = true; return; }
    c.sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
    let bad = 0;
    for (const [n, dt] of c) {
      const r = this.test(n, e);
      if (r > 0) { e.on.used = true; this.off.push(dt); this.hit(n, now, dt); return; }
      if (r < 0) bad++;
    }
    if (bad === c.length) { e.on.used = true; c[0][0].wrong = now; this.log('wrong', c[0][0]); }
  }
  stepWait(e, now) {
    const n = this.notes[this.idx];
    if (!n) return;
    const fresh = e.on.t > this.armT;
    if (n.ch ? !fresh || now - e.on.t > 0.8 : !fresh && (this.prev == null || match(this.prev, n.midi) || e.stable == null || !match(e.stable, n.midi))) return;
    const r = this.test(n, e);
    if (r > 0) { this.prev = n.midi == null ? null : n.midi; this.idx++; this.armT = Math.max(now - 0.03, e.on.t); e.on.used = true; this.hit(n, now, 0); }
    else if (r < 0 && fresh && this.wrongId !== e.on.id && !this.change
      && !(this.prev != null && e.stable != null && match(e.stable, this.prev) && now - e.on.t < 0.35)) {
      this.wrongId = e.on.id; this.mistakes++; this.combo = 0; n.wrong = now; this.log('wrong', n);
    }
  }
}

/* ---------- Нотный текст ---------- */
// "1:0 2:3/2" → струна:лад/длительность; "D4/2" → нота; "-/2" → пауза
function seq(str, shapes) {
  let beat = 0; const out = [];
  str.trim().split(/[\s|]+/).forEach(t => {
    const [a, d0] = t.split('/'), d = d0 ? Number(d0) : 1;
    if (a !== '-') {
      let p;
      if (a.includes(':')) { const [s, f] = a.split(':').map(Number); p = {s, f}; }
      else { const m = parseNote(a); p = m == null ? null : place(m); }
      if (!p || !(p.s >= 1 && p.s <= 6) || !(d > 0)) throw new Error('Не понял ноту: ' + t);
      out.push({s:p.s, f:p.f, midi:OPEN[p.s] + p.f, beat, d});
    }
    beat += d;
  });
  out.beats = beat;
  return out;
}
// Бой: символы схемы делят такт поровну. D вниз, U вверх, - пропуск
function strum(chords, pat, bar) {
  bar = bar || 4; const out = [], st = bar / pat.length;
  chords.forEach((c, b) => [...pat].forEach((x, i) => {
    if (x !== 'D' && x !== 'U') return;
    let k = i + 1; while (k < pat.length && pat[k] === '-') k++;
    out.push({chord:c, ch:chord(c), dir:x, beat:b * bar + i * st, d:(k - i) * st});
  }));
  out.beats = chords.length * bar;
  return out;
}
// Перебор: b — бас аккорда, цифры — струны
function pick(chords, pat, bar) {
  const P = pat.split(' '), st = bar / P.length, out = [];
  chords.forEach((c, b) => { const ch = chord(c); P.forEach((x, i) => {
    let s = x === 'b' ? ch.bass : Number(x); const f = ch.frets[6 - s];
    out.push({s, f:Math.max(0, f), midi:OPEN[s] + Math.max(0, f), beat:b * bar + i * st, d:st, shape:c, ch0:ch});
  }); });
  out.beats = chords.length * bar;
  return out;
}

/* ---------- Свои песни ---------- */
const clean = t => t.replace(/[()|,;:]+/g, ' ').replace(/[xх×]\s?\d+/gi, ' ').trim();
function chordLine(l) {
  const t = clean(l).split(/\s+/).filter(x => x && !/^[-–—.*/]+$/.test(x));
  return t.length > 0 && t.filter(isChordName).length / t.length >= 0.75;
}
// Текст с аккордами над строками или в [скобках] → [{chord, text}]
function parseChords(text) {
  const lines = text.replace(/\r/g, '').replace(/^[^\s:\[]+:/gm, x => ' '.repeat(x.length)).replace(/\t/g, '    ').split('\n'), out = [];
  const german = /(^|[\s[(])H(m|7|m7)?(?=$|[\s\])/])/m.test(text);
  const norm = c => german && /^B(?![b#])/.test(c) ? c.replace(/^B/, 'Bb') : c;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/\[[^\]]+\]/.test(l) && [...l.matchAll(/\[([^\]]+)\]/g)].some(m => isChordName(m[1].trim()))) {
      const parts = l.split(/\[([^\]]+)\]/);
      for (let k = 1; k < parts.length; k += 2) if (isChordName(parts[k].trim())) out.push({chord:norm(parts[k].trim()), text:(k === 1 ? parts[0] : '') + parts[k + 1] + (k + 2 >= parts.length ? ' ' : '')});
      continue;
    }
    if (!chordLine(l)) continue;
    const src = l.replace(/[()|,;]/g, ' '), pos = [...src.matchAll(/\S+/g)].filter(m => isChordName(m[0]));
    const nx = lines[i + 1], lyr = nx && nx.trim() && !chordLine(nx) && !/^\s*[\[(].*[\])]\s*$/.test(nx) ? nx : '';
    pos.forEach((m, k) => {
      const a = k ? m.index : 0, b = k + 1 < pos.length ? pos[k + 1].index : lyr.length;
      out.push({chord:norm(m[0]), text:lyr.trim() ? lyr.slice(a, Math.max(a, b)) + (k + 1 === pos.length ? ' ' : '') : ''});
    });
    if (lyr) i++;
  }
  return out;
}
// Таб из шести строк → ноты. Самый частый шаг между нотами считаем восьмой
function parseTab(text) {
  const rows = text.replace(/\r/g, '').split('\n').map(l => {
    const m = /^\s*(?:[eEBHGDAeа-яА-Я]?[#b]?\d?)?\s*[|:‖]?\s*([-–—\dhpbrx~/\\|() .^sStvV*<>=]{6,})\s*$/.exec(l);
    return m && /[-–—]{2}/.test(m[1]) ? m[1].replace(/[–—]/g, '-') : null;
  });
  const out = []; let base = 0;
  for (let i = 0; i + 5 < rows.length; i++) {
    if (!rows.slice(i, i + 6).every(Boolean)) continue;
    const six = rows.slice(i, i + 6), len = Math.max(...six.map(r => r.length)), cols = [];
    let skip = 0;
    for (let c = 0; c < len; c++) {
      if (six.filter(r => r[c] === '|').length >= 4) { skip++; continue; }
      const ns = [];
      six.forEach((r, k) => {
        if (!/\d/.test(r[c] || '') || (/\d/.test(r[c - 1] || '') && Number(r[c - 1] + r[c]) <= 24)) return;
        const two = r.slice(c, c + 2), f = /^\d\d$/.test(two) && Number(two) <= 24 ? Number(two) : Number(r[c]);
        ns.push({s:k + 1, f});
      });
      if (ns.length) cols.push({c:c - skip, ns});
    }
    if (cols.length) {
      const g = {}; cols.slice(1).forEach((x, k) => { const d = x.c - cols[k].c; g[d] = (g[d] || 0) + 1; });
      const step = Number((Object.entries(g).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] || [2])[0]) || 2;
      let b = base;
      cols.forEach((x, k) => {
        const gap = k + 1 < cols.length ? cols[k + 1].c - x.c : step;
        const d = Math.max(0.25, Math.min(4, Math.round(gap / step * 2) / 4));
        out.push({ns:x.ns, beat:b, d}); b += d;
      });
      base = Math.ceil(b);
    }
    i += 5;
  }
  const notes = out.map(o => {
    if (o.ns.length === 1) { const n = o.ns[0]; return {s:n.s, f:n.f, midi:OPEN[n.s] + n.f, beat:o.beat, d:o.d}; }
    const fr = [-1, -1, -1, -1, -1, -1]; o.ns.forEach(n => { fr[6 - n.s] = n.f; });
    const c = fromFrets('', fr, null, 'созвучие', '', true);
    return {chord:c.pcs.map(p => NN[p]).join('+'), ch:c, beat:o.beat, d:o.d};
  });
  notes.beats = base;
  return notes;
}

root.GE = {OPEN, NN, RU, m2f, f2m, pc, ruName, sci, match, place, parseNote, DICT, chord, isChordName, transpose, cos, chBest, chordOK, Ear, Run, BUF, seq, strum, pick, parseChords, parseTab};
})(typeof globalThis !== 'undefined' ? globalThis : window);
