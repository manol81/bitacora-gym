'use strict';
/* Gym logbook. All data stays in this phone (localStorage); backups are files. */

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const WD = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const toDate = s => { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const nice = s => { const d = toDate(s); return isNaN(d) ? '' : WD[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1); };
const num = v => {
  if (v === null || v === undefined) return null;
  const t = String(v).trim().replace(',', '.'); if (t === '') return null;
  const n = Number(t); return isFinite(n) && n >= 0 ? n : null;
};
const fmt = n => n === null || n === undefined || !isFinite(n) ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
const mmss = s => Math.floor(s / 60) + ':' + pad(s % 60);
const newId = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clamp = (v, lo, hi, def) => { const n = num(v); return n === null ? def : Math.min(hi, Math.max(lo, n)); };

/* ---------- data ---------- */
const KEY = 'gym_bitacora_v1';
const empty = () => ({ v: 1, days: null, sessions: {}, measures: {}, goal: null, notes: '', lastBackup: 0 });

/* Anything read from storage or from a backup file goes through these. */
const txt = (s, max) => String(s ?? '').slice(0, max);
const cleanId = s => String(s ?? '').replace(/[^a-z0-9_-]/gi, '').slice(0, 60);
function cleanEx(e) {
  const type = ['kg', 'pc', 'chk'].includes(e && e.type) ? e.type : 'kg';
  const lo = Math.round(clamp(e.lo, 0, 500, 8));
  return {
    id: cleanId(e.id) || newId('ex'), name: txt(e.name, 80) || 'Ejercicio', type,
    sets: Math.round(clamp(e.sets, 1, 15, 3)), lo, hi: Math.round(clamp(e.hi, lo, 500, Math.max(lo, 12))),
    rest: Math.round(clamp(e.rest, 0, 900, 90)), step: clamp(e.step, 0, 100, 2.5), max: clamp(e.max, 0, 1000, 0),
    unit: txt(e.unit, 60), note: txt(e.note, 200)
  };
}
function cleanDays(days) {
  if (!Array.isArray(days) || !days.length) return null;
  return days.slice(0, 14).map(d => ({
    id: cleanId(d.id) || newId('d'), name: txt(d.name, 40) || 'Día', place: txt(d.place, 40), weekday: txt(d.weekday, 12),
    ex: (Array.isArray(d.ex) ? d.ex : []).slice(0, 40).map(cleanEx)
  }));
}
function cleanSessions(o) {
  const out = {};
  Object.values(o || {}).forEach(s => {
    if (!s || !isDate(s.date) || !cleanId(s.day)) return;
    const day = cleanId(s.day), ex = {};
    Object.entries(s.ex || {}).forEach(([id, e]) => {
      const k = cleanId(id); if (!k || !e) return;
      ex[k] = {
        name: txt(e.name, 80), type: ['kg', 'pc', 'chk'].includes(e.type) ? e.type : 'kg', pain: !!e.pain,
        sets: (Array.isArray(e.sets) ? e.sets : []).slice(0, 30).map(x => ({ kg: num(x && x.kg), reps: num(x && x.reps), done: !!(x && x.done) }))
      };
    });
    out[s.date + '_' + day] = { date: s.date, day, dayName: txt(s.dayName, 40), deload: !!s.deload, ex, updatedAt: Number(s.updatedAt) || 0 };
  });
  return out;
}
function cleanMeasures(o) {
  const out = {};
  Object.entries(o || {}).forEach(([d, m]) => { if (isDate(d) && m) out[d] = { waist: num(m.waist), weight: num(m.weight) }; });
  return out;
}
function clean(o) {
  return {
    v: 1, days: cleanDays(o.days), sessions: cleanSessions(o.sessions), measures: cleanMeasures(o.measures),
    goal: num(o.goal), notes: txt(o.notes, 6000), lastBackup: Number(o.lastBackup) || 0
  };
}

let S = empty(), saveFailed = false, unreadable = false;
(function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { saveFailed = true; }
  if (!raw) return;
  try { S = clean(JSON.parse(raw)); } catch (e) { unreadable = true; }
})();
function save() {
  if (unreadable) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch (e) { saveFailed = true; }
  setStatus();
}
function setStatus() {
  const s = $('status'), bad = saveFailed || unreadable;
  s.textContent = unreadable ? 'No pude leer tus datos guardados' : saveFailed ? 'No se pudo guardar en este teléfono' : navigator.onLine ? 'Guardado en este teléfono' : 'Sin internet, todo funciona';
  s.className = bad ? 'bad' : '';
}
addEventListener('online', setStatus); addEventListener('offline', setStatus);
/* another tab of the app changed the data */
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { S = clean(JSON.parse(e.newValue)); render(); } catch (_) {} } });

/* ---------- sessions and progression ---------- */
const days = () => S.days || [];
const dayById = id => days().find(d => d.id === id);
const color = id => 'var(--c' + (Math.max(0, days().findIndex(d => d.id === id)) % 6) + ')';
const sessions = () => Object.values(S.sessions).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : (x.updatedAt || 0) - (y.updatedAt || 0));
const done = sets => (sets || []).filter(s => s && num(s.reps) > 0);
function lastOf(exId, before) {
  const list = sessions().filter(s => !s.deload && s.date < before && s.ex[exId] && done(s.ex[exId].sets).length);
  const s = list[list.length - 1];
  return s ? { date: s.date, entry: s.ex[exId] } : null;
}
/* Weight for next time, from one logged exercise. */
function advise(ex, entry) {
  if (!entry) return null;
  const sets = done(entry.sets); if (!sets.length) return null;
  const w = Math.max(...sets.map(s => num(s.kg) || 0));
  if (entry.pain) return { kg: w, kind: 'pain', why: 'Marcaste una molestia: no subas. Si sigue, bajá el peso o salteá el ejercicio.' };
  if (!ex.step) return { kg: w, kind: 'hold', why: 'Este ejercicio no sube solo.' };
  const full = sets.filter(s => (num(s.kg) || 0) === w && num(s.reps) >= ex.hi).length >= ex.sets;
  if (full) {
    if (ex.max && w >= ex.max) return { kg: w, kind: 'top', why: 'Llegaste a tu tope de peso: bajá más lento, pausá 2 segundos o sumá una serie.' };
    const n = ex.max ? Math.min(ex.max, w + ex.step) : w + ex.step;
    return { kg: n, kind: 'up', why: 'Sube ' + fmt(n - w) + ' kg porque completaste ' + ex.sets + ' × ' + ex.hi + '.' };
  }
  if (w > 0 && sets.filter(s => num(s.reps) < ex.lo).length >= 2)
    return { kg: Math.max(0, w - ex.step), kind: 'down', why: 'Quedaste debajo de ' + ex.lo + ' repeticiones en varias series: probá con menos.' };
  return { kg: w, kind: 'hold', why: 'Repetí el peso y buscá más repeticiones, hasta ' + ex.sets + ' × ' + ex.hi + '.' };
}

/* ---------- UI state ---------- */
let tab = 'train', date = today(), day = '', histEx = '', editing = null, openedOn = today();
function nextDay() {
  const list = days(); if (!list.length) return '';
  const past = sessions().filter(s => s.date < today() && dayById(s.day));
  if (!past.length) return list[0].id;
  const i = list.findIndex(d => d.id === past[past.length - 1].day);
  return list[(i + 1) % list.length].id;
}
function pickDay() {
  const t = sessions().filter(s => s.date === date && dayById(s.day));
  day = t.length ? t[t.length - 1].day : nextDay();
}
const key = () => date + '_' + day;
const cur = () => S.sessions[key()] || { date, day, dayName: dayById(day)?.name || '', deload: false, ex: {} };
function mutate(fn) {
  const d = JSON.parse(JSON.stringify(cur()));
  fn(d); d.dayName = dayById(day)?.name || d.dayName; d.updatedAt = Date.now();
  S.sessions[key()] = d; save();
}
const entryOf = (d, ex) => { const e = d.ex[ex.id] || (d.ex[ex.id] = { sets: [], pain: false }); e.name = ex.name; e.type = ex.type; return e; };

function weeksSinceDeload() {
  const all = sessions().filter(s => s.date <= date); if (!all.length) return 0;
  let start = all[0].date, after = false, prev = all[0].date;
  all.forEach(s => {
    /* two weeks away also counts as rest */
    if (toDate(s.date) - toDate(prev) > 13 * 864e5) start = s.date;
    if (s.deload) after = true; else if (after) { start = s.date; after = false; }
    prev = s.date;
  });
  if (after) return 0;
  return Math.floor((toDate(date) - toDate(start)) / (7 * 864e5));
}

/* ---------- first run ---------- */
function viewStart() {
  return '<div class="card"><h2>Elegí cómo empezar</h2><p class="note">Después podés cambiar cualquier ejercicio en Rutina.</p>' +
    Object.entries(TEMPLATES).map(([k, t]) => '<p><button type="button" data-template="' + k + '">' + esc(t.label) + '</button></p>').join('') +
    '</div><div class="card"><h3>Ya tengo una copia</h3><p class="note">Cargá el archivo que guardaste antes o que te pasaron.</p><button type="button" class="primary" data-import>Cargar copia</button><p id="imsg" class="note" role="status"></p></div>';
}

/* ---------- train ---------- */
function exCard(ex) {
  const c = cur(), entry = c.ex[ex.id] || { sets: [] };
  if (ex.type === 'chk') {
    return '<section class="card ex" data-ex="' + ex.id + '"><h3>' + esc(ex.name) + '</h3>' + (ex.note ? '<p class="target">' + esc(ex.note) + '</p>' : '') + '<div class="rounds">' +
      Array.from({ length: ex.sets }, (_, i) => '<button type="button" data-round="' + i + '" aria-pressed="' + !!(entry.sets[i] && entry.sets[i].done) + '">Ronda ' + (i + 1) + '</button>').join('') + '</div></section>';
  }
  const deload = c.deload, want = deload ? Math.ceil(ex.sets / 2) : ex.sets, n = Math.max(want, entry.sets.length);
  const prev = lastOf(ex.id, date), adv = prev ? advise(ex, prev.entry) : null;
  let target = null;
  if (adv) target = deload && adv.kind === 'up' ? Math.max(...done(prev.entry.sets).map(s => num(s.kg) || 0)) : adv.kg;
  if (target === null && ex.type === 'pc') target = 0;
  let h = '<section class="card ex" data-ex="' + ex.id + '"><h3>' + esc(ex.name) + '</h3>' +
    '<p class="target">' + want + ' series de ' + ex.lo + ' a ' + ex.hi + ' · descanso ' + mmss(ex.rest) + (ex.note ? ' · ' + esc(ex.note) : '') + '</p>';
  if (adv) {
    const cls = adv.kind === 'up' && !deload ? 'up' : (adv.kind === 'down' || adv.kind === 'pain' ? 'warn' : '');
    const arrow = deload ? '' : adv.kind === 'up' ? '▲ subiste' : adv.kind === 'down' ? '▼ bajá' : adv.kind === 'pain' ? 'sin subir' : 'igual';
    h += '<p class="sugg ' + cls + '"><b>' + fmt(target) + ' kg</b>' + arrow + '</p><p class="why">' + esc(deload ? 'Semana de descarga: mitad de series y lejos del fallo.' : adv.why) + '</p>' +
      '<p class="last">Última vez, ' + nice(prev.date) + ': ' + done(prev.entry.sets).map(s => fmt(num(s.kg) || 0) + ' × ' + fmt(num(s.reps))).join(' · ') + '</p>';
  } else if (ex.type === 'kg') {
    h += '<p class="why">Primera vez: elegí un peso con el que llegues a ' + ex.lo + ' repeticiones y te sobren 2 o 3.</p>';
  }
  h += '<div class="set head"><span></span><span>' + esc(ex.unit || 'kg') + '</span><span></span><span>repeticiones</span></div>';
  for (let i = 0; i < n; i++) {
    const s = entry.sets[i] || {}, has = num(s.kg) !== null;
    const before = prev && done(prev.entry.sets)[i];
    h += '<div class="set"><span>' + (i + 1) + '</span>' +
      '<input type="text" inputmode="decimal" autocomplete="off" id="kg_' + ex.id + '_' + i + '" data-i="' + i + '" data-f="kg" class="' + (has ? '' : 'sug') + '" value="' + fmt(has ? num(s.kg) : target) + '" aria-label="Peso, serie ' + (i + 1) + '"><span>×</span>' +
      '<input type="text" inputmode="numeric" autocomplete="off" id="reps_' + ex.id + '_' + i + '" data-i="' + i + '" data-f="reps" value="' + fmt(num(s.reps)) + '" placeholder="' + esc(before ? before.reps : ex.lo + '–' + ex.hi) + '" aria-label="Repeticiones, serie ' + (i + 1) + '"></div>';
  }
  h += '<p class="next" data-next>' + nextText(ex, entry) + '</p>' +
    '<div class="foot"><label><input type="checkbox" data-pain ' + (entry.pain ? 'checked' : '') + '> Me molestó (no subir)</label>' +
    '<span class="row"><button type="button" class="small" data-editex>Editar</button><button type="button" class="small" data-rest="' + ex.rest + '">Descanso ' + mmss(ex.rest) + '</button></span></div>';
  return h + '</section>';
}
function nextText(ex, entry) {
  if (cur().deload || !entry || ex.type === 'chk') return '';
  if (done(entry.sets).length < ex.sets && !entry.pain) return '';
  const a = advise(ex, entry); if (!a) return '';
  return 'Próxima vez: ' + fmt(a.kg) + ' kg' + (a.kind === 'up' ? ' ▲' : a.kind === 'down' ? ' ▼' : '');
}
function viewTrain() {
  if (!dayById(day)) pickDay();
  const D = dayById(day), sug = nextDay(), c = cur();
  let h = '';
  /* two weeks after the last copy, or after the first workout if there is none */
  if (sessions().length && Date.now() - (S.lastBackup || toDate(sessions()[0].date).getTime()) > 14 * 864e5)
    h += '<div class="banner">Hace rato que no guardás una copia. Si perdés el teléfono, perdés los registros. <button type="button" class="small" data-go="more">Guardar copia</button></div>';
  h += '<div class="row"><label for="date">Fecha</label><input type="date" id="date" value="' + date + '"></div><div class="days">' +
    days().map(d => '<button type="button" class="day" style="--dc:' + color(d.id) + '" data-day="' + d.id + '" aria-pressed="' + (d.id === day) + '">' + esc(d.name) + '<small>' + (d.id === sug ? 'te toca' : esc(d.weekday || ' ')) + '</small></button>').join('') + '</div>' +
    '<h2>' + esc(D.name) + (D.place ? ' · ' + esc(D.place) : '') + '</h2>';
  const w = weeksSinceDeload();
  if (w >= 7 && !c.deload) h += '<div class="banner">Llevás ' + w + ' semanas seguidas. Esta semana conviene hacer descarga.</div>';
  if (!D.ex.length) return h + '<div class="card"><p>Este día todavía no tiene ejercicios.</p><button type="button" class="primary" data-go="routine">Agregar ejercicios</button></div>';
  h += '<label class="check note"><input type="checkbox" id="deload" ' + (c.deload ? 'checked' : '') + '> Hoy es de descarga (mitad de series, no cuenta para subir peso)</label>' +
    '<div style="--dc:' + color(day) + '">' + D.ex.map(exCard).join('') + '</div><p class="note">Todo se guarda solo a medida que escribís.</p>';
  return h;
}

/* ---------- history ---------- */
function chart(points, opts) {
  if (!points.length) return '';
  const W = 340, H = 150, L = 38, R = 12, T = 14, B = 24;
  const vals = points.map(p => p.v).concat(opts.goal ? [opts.goal] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals); if (hi - lo < 2) { hi += 1; lo -= 1; }
  const x = i => points.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (points.length - 1);
  const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label) + '">';
  [lo, hi].forEach(v => { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="' + (L - 5) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + fmt(v) + '</text>'; });
  if (opts.goal) s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(opts.goal) + '" y2="' + y(opts.goal) + '" stroke="var(--up)" stroke-dasharray="5 4"/><text x="' + (W - R) + '" y="' + (y(opts.goal) - 5) + '" text-anchor="end" font-size="11" fill="var(--up)">meta ' + fmt(opts.goal) + '</text>';
  s += '<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + points.map((p, i) => x(i) + ',' + y(p.v)).join(' ') + '"/>';
  points.forEach((p, i) => { s += '<circle cx="' + x(i) + '" cy="' + y(p.v) + '" r="' + (i === points.length - 1 ? 5 : 2.5) + '" fill="var(--accent)"/>'; });
  s += '<text x="' + L + '" y="' + (H - 6) + '" font-size="11" fill="var(--muted)">' + nice(points[0].d) + '</text>';
  if (points.length > 1) s += '<text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + nice(points[points.length - 1].d) + '</text>';
  return s + '</svg>';
}
/* current name of each exercise, or the last one it was logged with */
function exNames() {
  const names = {};
  sessions().forEach(s => Object.entries(s.ex).forEach(([id, e]) => { if (e.type !== 'chk' && done(e.sets).length) names[id] = e.name || id; }));
  days().forEach(d => d.ex.forEach(e => { if (names[e.id]) names[e.id] = e.name; }));
  return names;
}
function viewHist() {
  const all = sessions();
  if (!all.length) return '<div class="card"><h3>Todavía no hay entrenamientos</h3><p>Anotá tu primera serie en Entrenar y aparece acá.</p></div>';
  const names = exNames(), ids = Object.keys(names);
  let h = '';
  if (ids.length) {
    if (!ids.includes(histEx)) histEx = ids[0];
    const rows = all.filter(s => s.ex[histEx] && done(s.ex[histEx].sets).length);
    h += '<div class="card"><h2>Progreso por ejercicio</h2><p><select id="histEx" aria-label="Ejercicio">' +
      ids.map(id => '<option value="' + id + '"' + (id === histEx ? ' selected' : '') + '>' + esc(names[id]) + '</option>').join('') + '</select></p>' +
      chart(rows.map(s => ({ d: s.date, v: Math.max(...done(s.ex[histEx].sets).map(x => num(x.kg) || 0)) })), { label: 'Peso máximo por fecha' }) +
      '<div class="scroll"><table><tr><th>Fecha</th><th>Series (kg × repeticiones)</th></tr>' +
      rows.slice().reverse().map(s => '<tr><td>' + nice(s.date) + '</td><td>' + done(s.ex[histEx].sets).map(x => fmt(num(x.kg) || 0) + ' × ' + fmt(num(x.reps))).join(' · ') + (s.ex[histEx].pain ? ' · <span class="warn">molestia</span>' : '') + '</td></tr>').join('') + '</table></div></div>';
  }
  h += '<div class="card"><h2>Entrenamientos</h2><div class="scroll"><table>' + all.slice().reverse().map(s => {
    const d = dayById(s.day), k = s.date + '_' + s.day;
    return '<tr><td>' + nice(s.date) + '<br>' + esc(d ? d.name : s.dayName) + (s.deload ? ' (descarga)' : '') + '</td><td>' +
      (d ? '<button type="button" class="small" data-open="' + k + '">Abrir</button> ' : '') + '<button type="button" class="small danger" data-delsession="' + k + '">Borrar</button></td></tr>';
  }).join('') + '</table></div></div>';
  return h;
}

/* ---------- body ---------- */
const medidas = () => Object.entries(S.measures).map(([d, m]) => ({ date: d, waist: m.waist, weight: m.weight })).sort((a, b) => a.date < b.date ? -1 : 1);
function viewBody() {
  const m = medidas(), w = m.filter(x => x.waist !== null), k = m.filter(x => x.weight !== null);
  let h = '';
  if (w.length) {
    const first = w[0].waist, now = w[w.length - 1].waist, goal = S.goal;
    h += '<div class="card"><h2>Cintura</h2><p class="big">' + fmt(now) + ' cm</p><p class="note">Empezaste en ' + fmt(first) + ' cm.' +
      (goal ? (now > goal ? ' Faltan ' + fmt(now - goal) + ' cm para llegar a ' + fmt(goal) + '.' : ' Llegaste a tu meta de ' + fmt(goal) + ' cm.') : '') + '</p>' +
      (goal && first > goal ? '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, (first - now) / (first - goal) * 100)) + '%"></i></div>' : '') +
      chart(w.map(x => ({ d: x.date, v: x.waist })), { goal, label: 'Cintura por fecha' }) + '</div>';
  }
  if (k.length) {
    const last = toDate(k[k.length - 1].date), wk = k.filter(x => last - toDate(x.date) < 6.5 * 864e5).map(x => x.weight);
    h += '<div class="card"><h2>Peso</h2><p class="big">' + fmt(Math.round(wk.reduce((a, b) => a + b, 0) / wk.length * 10) / 10) + ' kg</p><p class="note">Promedio de los últimos 7 días anotados.</p>' +
      chart(k.map(x => ({ d: x.date, v: x.weight })), { label: 'Peso por fecha' }) + '</div>';
  }
  h += '<div class="card"><h2>Anotar medidas</h2><form id="mform"><div class="fields"><label>Fecha<input type="date" id="mdate" value="' + today() + '"></label><label>Cintura (cm)<input type="text" inputmode="decimal" id="mwaist" placeholder="al ombligo"></label><label>Peso (kg)<input type="text" inputmode="decimal" id="mweight" placeholder="al levantarte"></label></div><button class="primary" type="submit">Guardar medidas</button> <span id="mmsg" class="note" role="status"></span></form></div>' +
    '<div class="card"><h3>Meta de cintura</h3><p class="row"><input type="text" inputmode="decimal" id="goal" size="5" value="' + fmt(S.goal) + '" aria-label="Meta de cintura en centímetros"> cm (vacío = sin meta)</p></div>';
  if (m.length) h += '<div class="card"><h3>Registros</h3><div class="scroll"><table><tr><th>Fecha</th><th>Cintura</th><th>Peso</th><th></th></tr>' +
    m.slice().reverse().map(x => '<tr><td>' + nice(x.date) + '</td><td>' + fmt(x.waist) + '</td><td>' + fmt(x.weight) + '</td><td><button type="button" class="small danger" data-delmeasure="' + x.date + '">Borrar</button></td></tr>').join('') + '</table></div></div>';
  return h;
}

/* ---------- routine editor ---------- */
const summary = e => e.type === 'chk' ? e.sets + ' rondas' : e.sets + ' × ' + e.lo + '–' + e.hi + ' · ' + mmss(e.rest) + (e.step ? ' · sube ' + fmt(e.step) + ' kg' : '');
function viewRoutine() {
  if (editing) return viewExForm();
  return '<p class="note">Cambiá días y ejercicios. Tu historial no se borra. Si dos ejercicios tienen el mismo nombre, comparten el historial.</p>' +
    days().map((d, i) => '<div class="card" data-d="' + d.id + '" style="border-top:6px solid ' + color(d.id) + '">' +
      '<div class="fields"><label>Nombre del día<input type="text" data-dayfield="name" id="dn_' + d.id + '" value="' + esc(d.name) + '" maxlength="40"></label>' +
      '<label>Cuándo<input type="text" data-dayfield="weekday" id="dw_' + d.id + '" value="' + esc(d.weekday) + '" maxlength="12"></label>' +
      '<label>Dónde<input type="text" data-dayfield="place" id="dp_' + d.id + '" value="' + esc(d.place) + '" maxlength="40"></label></div>' +
      d.ex.map((e, j) => '<div class="line"><span class="grow">' + esc(e.name) + '<small>' + summary(e) + '</small></span>' +
        '<button type="button" class="small" data-up="' + j + '" aria-label="Subir ' + esc(e.name) + '"' + (j === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="small" data-down="' + j + '" aria-label="Bajar ' + esc(e.name) + '"' + (j === d.ex.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="small" data-edit="' + j + '">Editar</button></div>').join('') +
      '<p class="row"><button type="button" class="primary" data-add>Agregar ejercicio</button>' +
      (i > 0 ? '<button type="button" class="small" data-dayup>Mover día antes</button>' : '') +
      (days().length > 1 ? '<button type="button" class="small danger" data-delday>Borrar día</button>' : '') + '</p></div>').join('') +
    (days().length < 14 ? '<p><button type="button" id="addday">Agregar día</button></p>' : '');
}
function viewExForm() {
  const d = dayById(editing.day), e = editing.index === null ? null : d.ex[editing.index];
  const v = e || { name: '', type: 'kg', sets: 3, lo: 8, hi: 12, rest: 90, step: 2.5, max: 0, unit: 'kg', note: '' };
  const field = (id, label, value, mode, wide) => '<label' + (wide ? ' class="wide"' : '') + '>' + label + '<input type="text" id="' + id + '" value="' + esc(value) + '"' + (mode ? ' inputmode="' + mode + '"' : '') + '></label>';
  return '<div class="card"><h2>' + (e ? 'Editar ejercicio' : 'Nuevo ejercicio') + '</h2><p class="note">' + esc(d.name) + '</p><form id="exform"><div class="fields">' +
    field('f_name', 'Nombre', v.name, '', true) +
    '<label class="wide">Qué anotás<select id="f_type"><option value="kg"' + (v.type === 'kg' ? ' selected' : '') + '>Peso y repeticiones</option><option value="pc"' + (v.type === 'pc' ? ' selected' : '') + '>Peso corporal (con lastre opcional)</option><option value="chk"' + (v.type === 'chk' ? ' selected' : '') + '>Solo marcar rondas hechas</option></select></label>' +
    field('f_sets', 'Series o rondas', v.sets, 'numeric') + field('f_rest', 'Descanso (segundos)', v.rest, 'numeric') +
    field('f_lo', 'Repeticiones mínimas', v.lo, 'numeric') + field('f_hi', 'Repeticiones máximas', v.hi, 'numeric') +
    field('f_step', 'Sube de a (kg)', fmt(v.step), 'decimal') + field('f_max', 'Tope de peso (kg)', v.max ? fmt(v.max) : '', 'decimal') +
    field('f_unit', 'Unidad del peso', v.unit, '', true) + field('f_note', 'Nota', v.note, '', true) +
    '</div><p class="note">Sube de a 0 = el peso no sube solo. Tope vacío = sin tope.</p><p id="fmsg" class="note warn" role="alert"></p>' +
    '<p class="row"><button class="primary" type="submit">Guardar ejercicio</button><button type="button" id="cancel">Cancelar</button>' +
    (e ? '<button type="button" class="danger" id="delex">Quitar de este día</button>' : '') + '</p></form></div>';
}
function submitEx() {
  const d = dayById(editing.day), old = editing.index === null ? null : d.ex[editing.index];
  const name = $('f_name').value.trim();
  if (!name) { $('fmsg').textContent = 'Poné un nombre.'; return; }
  const lo = num($('f_lo').value), hi = num($('f_hi').value);
  if (lo !== null && hi !== null && hi < lo) { $('fmsg').textContent = 'Las repeticiones máximas no pueden ser menos que las mínimas.'; return; }
  let id = old && old.id;
  if (!old) {
    /* same name as another exercise: reuse its id so the history is shared */
    const same = days().flatMap(x => x.ex).find(x => x.name.trim().toLowerCase() === name.toLowerCase());
    const logged = Object.entries(exNames()).find(([, n]) => n.trim().toLowerCase() === name.toLowerCase());
    id = same ? same.id : logged ? logged[0] : newId('ex');
    if (d.ex.some(x => x.id === id)) id = newId('ex');
  }
  const ex = cleanEx({ id, name, type: $('f_type').value, sets: $('f_sets').value, lo: $('f_lo').value, hi: $('f_hi').value, rest: $('f_rest').value, step: $('f_step').value || 0, max: $('f_max').value || 0, unit: $('f_unit').value.trim(), note: $('f_note').value.trim() });
  if (old) d.ex[editing.index] = ex; else d.ex.push(ex);
  save(); closeForm();
}
function closeForm() {
  const back = editing.back; editing = null; tab = back; render(); scrollTo(0, 0);
}

/* ---------- more: backup, notes, install ---------- */
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (tab === 'more') render(); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function viewMore() {
  let h = '<div class="card"><h2>Copia de seguridad</h2><p class="note">Tus datos están solo en este teléfono. Guardá una copia cada tanto en Drive o mandátela por WhatsApp.' +
    (S.lastBackup ? ' Última copia: ' + new Date(S.lastBackup).toLocaleDateString('es-AR') + '.' : '') + '</p>' +
    '<p class="row"><button type="button" class="primary" id="share">Compartir copia</button><button type="button" id="download">Descargar copia</button><button type="button" data-import>Cargar copia</button></p><p id="imsg" class="note" role="status"></p>' +
    '<p><button type="button" id="csv">Copiar registros como texto</button></p><div id="csvOut"></div></div>';
  if (!installed()) h += '<div class="card"><h2>Ponerla en el inicio</h2>' +
    (installPrompt ? '<button type="button" class="primary" id="install">Instalar en este teléfono</button>' : '<p>En Android, con Chrome: menú ⋮ y <b>Instalar aplicación</b> o <b>Agregar a pantalla principal</b>.</p><p>En iPhone, con Safari: botón Compartir y <b>Agregar a inicio</b>.</p>') + '</div>';
  h += '<div class="card"><h2>Pasarle la app a un amigo</h2><p class="note">Le llega la app vacía. Tus datos no viajan.</p><button type="button" id="invite">Compartir el link</button><p id="invmsg" class="note" role="status"></p></div>' +
    '<div class="card"><h2>Mis notas</h2><textarea id="notes" rows="12" maxlength="6000" aria-label="Mis notas" placeholder="Comidas, recordatorios, cosas a cuidar">' + esc(S.notes) + '</textarea></div>' +
    '<div class="card"><h2>Cómo sube el peso</h2><ul><li>Completás todas las series en el máximo de repeticiones: la próxima sube un escalón, solo en ese ejercicio.</li><li>No llegás al máximo: se repite el peso.</li><li>Dos series o más por debajo del mínimo: propone bajar.</li><li>Marcás “Me molestó”: no sube.</li><li>Tocás el tope de peso: te pide hacerlo más difícil.</li></ul></div>' +
    '<div class="card"><h3>Borrar todo</h3><p class="note">Borra rutina, registros y medidas de este teléfono.</p><button type="button" class="danger" id="wipe">Borrar todos los datos</button></div>';
  return h;
}
function backupFile(ext, type) {
  const data = JSON.stringify(Object.assign({ app: 'bitacora-gym' }, S), null, 1);
  return new File([data], 'bitacora-copia-' + today() + '.' + ext, { type });
}
function download() {
  const f = backupFile('json', 'application/json'), a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  S.lastBackup = Date.now(); save();
}
async function shareBackup() {
  /* .txt because Android share sheets refuse .json files */
  const f = backupFile('txt', 'text/plain');
  if (!(navigator.canShare && navigator.canShare({ files: [f] }))) { download(); $('imsg').textContent = 'Este teléfono no deja compartirla: la descargué.'; return; }
  try { await navigator.share({ files: [f] }); S.lastBackup = Date.now(); save(); render(); }
  catch (e) { if (e.name !== 'AbortError') { download(); $('imsg').textContent = 'No se pudo compartir: la descargué.'; } }
}
function csv() {
  let t = 'fecha;dia;ejercicio;serie;kg;repeticiones;molestia\n';
  const names = exNames();
  sessions().forEach(s => Object.entries(s.ex).forEach(([id, e]) => {
    if (e.type === 'chk') return;
    done(e.sets).forEach((x, i) => { t += [s.date, dayById(s.day)?.name || s.dayName, names[id] || e.name, i + 1, fmt(num(x.kg) || 0), fmt(num(x.reps)), e.pain ? 'si' : ''].join(';') + '\n'; });
  }));
  medidas().forEach(m => { t += m.date + ';medidas;cintura ' + fmt(m.waist) + ' cm;peso ' + fmt(m.weight) + ' kg\n'; });
  return t;
}
function importText(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { o = null; }
  if (!o || o.app !== 'bitacora-gym') { alert('Ese archivo no es una copia de la bitácora.'); return; }
  const inc = clean(o);
  if ((S.days || Object.keys(S.sessions).length) && !confirm('Se reemplaza tu rutina por la de la copia. Los registros y medidas se suman a los que ya tenés. ¿Seguir?')) return;
  S = {
    v: 1, days: inc.days || S.days, sessions: Object.assign({}, S.sessions, inc.sessions), measures: Object.assign({}, S.measures, inc.measures),
    goal: inc.goal ?? S.goal, notes: inc.notes || S.notes, lastBackup: S.lastBackup
  };
  unreadable = false; save(); day = ''; editing = null; tab = 'train'; render(); scrollTo(0, 0);
}

/* ---------- render and events ---------- */
function render() {
  const v = $('view'), y = scrollY, start = !S.days;
  document.querySelector('nav').hidden = start;
  if (unreadable) v.innerHTML = '<div class="card"><h2>No pude leer tus datos</h2><p>No los voy a pisar. Si tenés una copia, cargala.</p><button type="button" class="primary" data-import>Cargar copia</button></div>';
  else v.innerHTML = start ? viewStart() : tab === 'train' ? viewTrain() : tab === 'hist' ? viewHist() : tab === 'body' ? viewBody() : tab === 'routine' ? viewRoutine() : viewMore();
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  scrollTo(0, y); setStatus();
}
const view = $('view');
function exOf(el) {
  const c = el.closest('[data-ex]'); if (!c) return null;
  return { card: c, ex: dayById(day).ex.find(e => e.id === c.dataset.ex) };
}

view.addEventListener('input', ev => {
  const el = ev.target;
  if (el.id === 'notes') { S.notes = el.value; save(); return; }
  if (el.dataset.dayfield) { const d = dayById(el.closest('[data-d]').dataset.d); d[el.dataset.dayfield] = el.value; save(); return; }
  const x = exOf(el); if (!x || !el.dataset.f) return;
  const { card, ex } = x, i = +el.dataset.i;
  if (el.dataset.f === 'kg') {
    el.classList.remove('sug'); el.dataset.own = '1';
    /* the same weight flows down to the sets not filled yet */
    card.querySelectorAll('input[data-f=kg]').forEach(o => { if (+o.dataset.i > i && !o.dataset.own && !$('reps_' + ex.id + '_' + o.dataset.i).value) o.value = el.value; });
  }
  mutate(d => {
    const entry = entryOf(d, ex);
    card.querySelectorAll('input[data-f=reps]').forEach(r => {
      const j = +r.dataset.i, k = $('kg_' + ex.id + '_' + j), reps = num(r.value), own = !k.classList.contains('sug');
      while (entry.sets.length <= j) entry.sets.push({ kg: null, reps: null });
      entry.sets[j] = { kg: reps !== null || own ? num(k.value) : null, reps };
    });
  });
  card.querySelector('[data-next]').textContent = nextText(ex, cur().ex[ex.id]);
});

view.addEventListener('change', ev => {
  const el = ev.target;
  if (el.id === 'date') { if (isDate(el.value)) { date = el.value; const t = sessions().filter(s => s.date === date && dayById(s.day)); if (t.length) day = t[t.length - 1].day; render(); } return; }
  if (el.id === 'deload') { mutate(d => { d.deload = el.checked; }); render(); return; }
  if (el.id === 'histEx') { histEx = el.value; render(); return; }
  if (el.id === 'goal') { S.goal = num(el.value) || null; save(); render(); return; }
  const x = exOf(el); if (!x) return;
  if (el.hasAttribute('data-pain')) { mutate(d => { entryOf(d, x.ex).pain = el.checked; }); x.card.querySelector('[data-next]').textContent = nextText(x.ex, cur().ex[x.ex.id]); return; }
  if (el.dataset.f === 'reps' && num(el.value) > 0) startRest(x.ex.rest);
});

view.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'exform') { submitEx(); return; }
  const d = $('mdate').value, waist = num($('mwaist').value), weight = num($('mweight').value);
  if (!isDate(d) || (waist === null && weight === null)) { $('mmsg').textContent = 'Poné la fecha y al menos una medida.'; return; }
  const old = S.measures[d] || {};
  S.measures[d] = { waist: waist !== null ? waist : old.waist ?? null, weight: weight !== null ? weight : old.weight ?? null };
  save(); document.activeElement?.blur(); render(); $('mmsg').textContent = 'Guardado.';
});

view.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const data = b.dataset;
  if (data.template) {
    S.days = cleanDays(TEMPLATES[data.template].days()); save(); day = '';
    tab = data.template === 'vacia' ? 'routine' : 'train'; render(); scrollTo(0, 0); persist(); return;
  }
  if (b.hasAttribute('data-import')) { $('file').click(); return; }
  if (data.go) { tab = data.go; render(); scrollTo(0, 0); return; }
  if (data.day) { day = data.day; render(); return; }
  if (data.rest !== undefined) { startRest(+data.rest); return; }
  if (b.hasAttribute('data-editex')) {
    const x = exOf(b), d = dayById(day);
    editing = { day, index: d.ex.indexOf(x.ex), back: 'train' }; tab = 'routine'; render(); scrollTo(0, 0); return;
  }
  if (data.round !== undefined) {
    const x = exOf(b), i = +data.round, on = b.getAttribute('aria-pressed') !== 'true';
    mutate(d => { const e = entryOf(d, x.ex); while (e.sets.length <= i) e.sets.push({ done: false }); e.sets[i] = { done: on }; });
    b.setAttribute('aria-pressed', on); return;
  }
  if (data.open) { const s = S.sessions[data.open]; date = s.date; day = s.day; tab = 'train'; render(); scrollTo(0, 0); return; }
  if (data.delsession) { if (confirm('¿Borrar este entrenamiento?')) { delete S.sessions[data.delsession]; save(); render(); } return; }
  if (data.delmeasure) { if (confirm('¿Borrar esta medida?')) { delete S.measures[data.delmeasure]; save(); render(); } return; }

  /* routine editor */
  const card = b.closest('[data-d]'), d = card && dayById(card.dataset.d);
  if (d) {
    const swap = (list, i, j) => { [list[i], list[j]] = [list[j], list[i]]; };
    if (data.up !== undefined) { swap(d.ex, +data.up, +data.up - 1); save(); render(); return; }
    if (data.down !== undefined) { swap(d.ex, +data.down, +data.down + 1); save(); render(); return; }
    if (data.edit !== undefined || b.hasAttribute('data-add')) { editing = { day: d.id, index: data.edit !== undefined ? +data.edit : null, back: 'routine' }; render(); scrollTo(0, 0); return; }
    if (b.hasAttribute('data-dayup')) { const i = S.days.indexOf(d); swap(S.days, i, i - 1); save(); render(); return; }
    if (b.hasAttribute('data-delday')) { if (confirm('¿Borrar el día “' + d.name + '” de la rutina? El historial se conserva.')) { S.days = S.days.filter(x => x !== d); day = ''; save(); render(); } return; }
  }
  if (b.id === 'addday') { S.days.push({ id: newId('d'), name: 'Día ' + (S.days.length + 1), place: '', weekday: '', ex: [] }); save(); render(); return; }
  if (b.id === 'cancel') { closeForm(); return; }
  if (b.id === 'delex') { if (confirm('¿Quitar este ejercicio del día? El historial se conserva.')) { dayById(editing.day).ex.splice(editing.index, 1); save(); closeForm(); } return; }

  /* more */
  if (b.id === 'download') { download(); $('imsg').textContent = 'Copia descargada.'; return; }
  if (b.id === 'share') { shareBackup(); return; }
  if (b.id === 'install') { installPrompt?.prompt(); installPrompt = null; return; }
  if (b.id === 'invite') {
    const url = location.href.split(/[?#]/)[0];
    const show = () => { $('invmsg').textContent = url; };
    if (navigator.share) navigator.share({ title: 'Bitácora de gimnasio', url }).catch(e => { if (e.name !== 'AbortError') show(); });
    else navigator.clipboard?.writeText(url).then(() => { $('invmsg').textContent = 'Link copiado: ' + url; }, show) ?? show();
    return;
  }
  if (b.id === 'csv') {
    const t = csv(), out = $('csvOut');
    const manual = () => { out.innerHTML = '<p class="note">Seleccioná todo y copiá:</p><textarea id="csvArea" rows="8" readonly></textarea>'; $('csvArea').value = t; $('csvArea').select(); };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { out.textContent = 'Copiado.'; }, manual); else manual();
    return;
  }
  if (b.id === 'wipe') {
    if (confirm('¿Borrar rutina, registros y medidas?') && confirm('No se puede deshacer. ¿Borrar todo?')) {
      S = empty(); unreadable = false; save(); day = ''; editing = null; tab = 'train'; render(); scrollTo(0, 0);
    }
  }
});

document.querySelector('nav').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  editing = null; tab = b.dataset.tab; render(); scrollTo(0, 0);
});
$('file').addEventListener('change', async () => {
  const f = $('file').files[0]; $('file').value = '';
  if (!f) return;
  if (f.size > 4e6) { alert('Ese archivo es demasiado grande para ser una copia.'); return; }
  importText(await f.text()); persist();
});

/* an app left open overnight moves on to the new day */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (openedOn !== today()) { if (date === openedOn) { date = today(); day = ''; } openedOn = today(); if (!editing) render(); }
  paint();
});

/* ---------- rest timer ---------- */
let end = 0, tick = null, lock = null, audio = null;
async function awake(on) {
  try {
    if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { lock = null; }
}
function beep() {
  try {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.5);
  } catch (e) {}
}
function startRest(s) {
  if (!s) return;
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  end = Date.now() + s * 1000; $('timer').hidden = false; clearInterval(tick); tick = setInterval(paint, 250); awake(true); paint();
}
function paint() {
  if (!tick) return;
  const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  $('tleft').textContent = left ? mmss(left) : '¡Dale!';
  if (!left) { clearInterval(tick); tick = null; awake(false); beep(); try { navigator.vibrate?.([250, 120, 250]); } catch (e) {} }
}
$('tplus').onclick = () => startRest(Math.max(0, Math.ceil((end - Date.now()) / 1000)) + 30);
$('tstop').onclick = () => { clearInterval(tick); tick = null; awake(false); $('timer').hidden = true; };

/* ---------- boot ---------- */
const persist = () => { try { navigator.storage?.persist?.(); } catch (e) {} };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
if (S.days) persist();
