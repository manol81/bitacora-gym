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
const PROFILE = { height: null, protein: null, kcal: null, kcalAt: 0, sleep: 7, steps: 8000, drinks: 4, cardio: 150 };
const empty = () => ({ v: 1, days: null, sessions: {}, measures: {}, goal: null, notes: '', lastBackup: 0, log: {}, profile: Object.assign({}, PROFILE) });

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
    unit: txt(e.unit, 60), note: txt(e.note, 200), muscle: e.muscle in MUSCLES ? e.muscle : ''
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
        sets: (Array.isArray(e.sets) ? e.sets : []).slice(0, 30).map(x => Object.assign({ kg: num(x && x.kg), reps: num(x && x.reps), done: !!(x && x.done) }, num(x && x.rir) === null ? {} : { rir: Math.min(3, Math.round(num(x.rir))) }))
      };
    });
    out[s.date + '_' + day] = { date: s.date, day, dayName: txt(s.dayName, 40), deload: !!s.deload, ex, updatedAt: Number(s.updatedAt) || 0, startedAt: Number(s.startedAt) || 0, endedAt: Number(s.endedAt) || 0,
      swaps: Object.fromEntries(Object.entries(s.swaps || {}).filter(([k, v]) => cleanId(k) && v).map(([k, v]) => [cleanId(k), cleanEx(v)])) };
  });
  return out;
}
function cleanMeasures(o) {
  const out = {};
  Object.entries(o || {}).forEach(([d, m]) => {
    if (!isDate(d) || !m) return;
    const got = BODY.map(([k]) => [k, num(m[k])]).filter(([, v]) => v !== null);
    if (got.length) out[d] = Object.fromEntries(got);
  });
  return out;
}
function cleanLog(o) {
  const out = {};
  Object.entries(o || {}).forEach(([d, l]) => {
    if (!isDate(d) || !l) return;
    const day = {};
    HABITS.forEach(([k]) => { const v = num(l[k]); if (v !== null) day[k] = v; });
    ['proteinOk', 'creatine'].forEach(k => { if (l[k]) day[k] = true; });
    if (Object.keys(day).length) out[d] = day;
  });
  return out;
}
/* only the values that are present, so that importing does not erase the rest */
function cleanProfile(o) {
  const out = {};
  Object.keys(PROFILE).forEach(k => { const v = num(o && o[k]); if (v !== null) out[k] = v; });
  return out;
}
function clean(o) {
  return {
    v: 1, days: cleanDays(o.days), sessions: cleanSessions(o.sessions), measures: cleanMeasures(o.measures),
    goal: num(o.goal), notes: txt(o.notes, 6000), lastBackup: Number(o.lastBackup) || 0,
    log: cleanLog(o.log), profile: Object.assign({}, PROFILE, cleanProfile(o.profile))
  };
}

let S = empty(), saveFailed = false, unreadable = false;
(function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { saveFailed = true; }
  if (!raw) return;
  try {
    const o = JSON.parse(raw);
    /* one-time safety copy of the data as it was before the reports update */
    if (!o.profile) try { localStorage.setItem(KEY + '_antes', raw); } catch (e) {}
    S = clean(o);
  } catch (e) { unreadable = true; }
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
/* Weights for next time, from one logged exercise. `list` has one weight per set, so a
   rising staircase (40, 50, 55) comes back as a staircase, and `was` is what was lifted.
   rir = repetitions left in the tank at the end of a set (3 means 3 or more). */
function advise(ex, entry) {
  if (!entry) return null;
  const sets = done(entry.sets); if (!sets.length) return null;
  const was = sets.map(s => num(s.kg) || 0), w = Math.max(...was);
  const mixed = was.some(k => k !== w), rising = mixed && was.every((k, i) => !i || k >= was[i - 1]);
  const tops = sets.filter(s => (num(s.kg) || 0) === w);
  const plan = (delta, kind, why) => {
    const list = was.map(k => {
      const n = ex.max && delta > 0 ? Math.min(Math.max(ex.max, k), k + delta) : k + delta;
      return Math.max(0, Math.round(n * 100) / 100);
    });
    return { kg: Math.max(...list), list: mixed ? list : [list[0]], was: mixed ? was : [w], kind, why };
  };
  if (entry.pain) return plan(0, 'pain', 'Marcaste una molestia: no subas. Si sigue, bajá el peso o salteá el ejercicio.');
  if (!ex.step) return plan(0, 'hold', 'Este ejercicio no sube solo.');
  /* equal weights: every prescribed set; staircase: the heaviest ones; anything else: all of them */
  const met = ok => !mixed ? tops.filter(ok).length >= ex.sets : sets.length >= ex.sets && (rising ? tops : sets).every(ok);
  const full = met(s => num(s.reps) >= ex.hi);
  const easy = !full && met(s => num(s.rir) === 3 && num(s.reps) >= ex.lo);
  if (full || easy) {
    if (ex.max && w >= ex.max) return plan(0, 'top', 'Llegaste a tu tope de peso: bajá más lento, pausá 2 segundos o sumá una serie.');
    const delta = ex.max ? Math.min(ex.step, ex.max - w) : ex.step;
    return plan(delta, 'up', 'Sube ' + fmt(delta) + ' kg' + (mixed ? ' en cada serie' : '') +
      (easy ? ' porque te sobraban 3 repeticiones o más.' : !mixed ? ' porque completaste ' + ex.sets + ' × ' + ex.hi + '.' : rising ? ' porque llegaste a ' + ex.hi + ' en la serie más pesada.' : ' porque llegaste a ' + ex.hi + ' en todas.'));
  }
  const short = s => num(s.reps) < ex.lo;
  if (w > 0 && (rising ? tops.every(short) : sets.filter(short).length >= 2))
    return plan(-ex.step, 'down', 'Quedaste debajo de ' + ex.lo + ' repeticiones: probá con menos.');
  return plan(0, 'hold', (!mixed ? 'Repetí el peso y buscá más repeticiones, hasta ' + ex.sets + ' × ' + ex.hi + '.' :
    'Repetí los pesos: suben cuando llegues a ' + ex.hi + ' repeticiones en ' + (rising ? 'la serie más pesada.' : 'todas.')) +
    (sets.filter(s => num(s.rir) === 0).length >= 2 ? ' Estás llegando al fallo: tratá de guardarte 1 o 2.' : ''));
}
const kgText = list => (list.every(k => k === list[0]) ? [list[0]] : list).map(fmt).join(' · ');
/* weight planned for set n (from 0), from the last time */
function planned(ex, n) {
  const prev = lastOf(ex.id, date), adv = prev && advise(ex, prev.entry);
  if (!adv) return ex.type === 'pc' ? 0 : null;
  const list = cur().deload && adv.kind === 'up' ? adv.was : adv.list;
  return list[Math.min(n, list.length - 1)];
}
/* the same, but a change made today on an earlier set carries to the following ones */
function proposedKg(ex, n) {
  const sets = cur().ex[ex.id]?.sets || [];
  if (sets[n] && num(sets[n].kg) !== null) return num(sets[n].kg);
  const base = planned(ex, n);
  for (let j = n - 1; j >= 0; j--) {
    const s = sets[j]; if (!s || !(num(s.reps) > 0) || num(s.kg) === null) continue;
    const from = planned(ex, j);
    return base === null || from === null ? num(s.kg) : Math.max(0, Math.round((num(s.kg) + base - from) * 100) / 100);
  }
  return base;
}

/* ---------- UI state ---------- */
let tab = 'train', date = today(), day = '', editing = null, openedOn = today();
function nextDay() {
  const list = days(); if (!list.length) return '';
  const past = trained().filter(s => s.date < today() && dayById(s.day));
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
  if (!d.startedAt) d.startedAt = d.updatedAt;
  d.endedAt = d.updatedAt;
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
    return '<section class="card ex" data-ex="' + ex.id + '"><h3>' + esc(ex.name) + '</h3>' + (ex.note ? '<p class="target">' + esc(ex.note) + '</p>' : '') + (musclesOf(ex.id, ex.name).length ? '<button type="button" class="small" data-swap="' + ex.id + '">Cambiar</button>' : '') + '<div class="rounds">' +
      Array.from({ length: ex.sets }, (_, i) => '<button type="button" data-round="' + i + '" aria-pressed="' + !!(entry.sets[i] && entry.sets[i].done) + '">Ronda ' + (i + 1) + '</button>').join('') + '</div></section>';
  }
  const deload = c.deload, want = deload ? Math.ceil(ex.sets / 2) : ex.sets, n = Math.max(want, entry.sets.length);
  const prev = lastOf(ex.id, date), adv = prev ? advise(ex, prev.entry) : null;
  let h = '<section class="card ex" data-ex="' + ex.id + '"><h3>' + esc(ex.name) + '</h3>' +
    '<p class="target">' + want + ' series de ' + ex.lo + ' a ' + ex.hi + ' · descanso ' + mmss(ex.rest) + (ex.note ? ' · ' + esc(ex.note) : '') + '</p>' + howTo(ex) + '<p class="warm" data-warm>' + warmText(ex, proposedKg(ex, 0)) + '</p>';
  if (adv) {
    const cls = adv.kind === 'up' && !deload ? 'up' : (adv.kind === 'down' || adv.kind === 'pain' ? 'warn' : '');
    const arrow = deload ? '' : adv.kind === 'up' ? '▲ subiste' : adv.kind === 'down' ? '▼ bajá' : adv.kind === 'pain' ? 'sin subir' : 'igual';
    const weights = kgText(Array.from({ length: want }, (_, i) => planned(ex, i)));
    h += '<p class="sugg ' + cls + (weights.includes('·') ? ' long' : '') + '"><b>' + weights + ' kg</b>' + arrow + '</p><p class="why">' + esc(deload ? 'Semana de descarga: mitad de series y lejos del fallo.' : adv.why) + '</p>' +
      '<p class="last">Última vez, ' + nice(prev.date) + ': ' + done(prev.entry.sets).map(s => fmt(num(s.kg) || 0) + ' × ' + fmt(num(s.reps))).join(' · ') + '</p>';
  } else if (ex.type === 'kg') {
    h += '<p class="why">Primera vez: elegí un peso con el que llegues a ' + ex.lo + ' repeticiones y te sobren 2 o 3.</p>';
  }
  h += '<div class="set head"><span></span><span>' + esc(ex.unit || 'kg') + '</span><span></span><span>repeticiones</span><span title="Repeticiones que te sobraron">sobran</span></div>';
  for (let i = 0; i < n; i++) {
    const s = entry.sets[i] || {}, has = num(s.kg) !== null, rir = num(s.rir);
    const before = prev && done(prev.entry.sets)[i];
    h += '<div class="set"><span>' + (i + 1) + '</span>' +
      '<input type="text" inputmode="decimal" autocomplete="off" id="kg_' + ex.id + '_' + i + '" data-i="' + i + '" data-f="kg" class="' + (has ? '' : 'sug') + '" value="' + fmt(proposedKg(ex, i)) + '" aria-label="Peso, serie ' + (i + 1) + '"><span>×</span>' +
      '<input type="text" inputmode="numeric" autocomplete="off" id="reps_' + ex.id + '_' + i + '" data-i="' + i + '" data-f="reps" value="' + fmt(num(s.reps)) + '" placeholder="' + esc(before ? before.reps : ex.lo + '–' + ex.hi) + '" aria-label="Repeticiones, serie ' + (i + 1) + '">' +
      '<select id="rir_' + ex.id + '_' + i + '" data-i="' + i + '" data-f="rir" aria-label="Repeticiones que sobraron, serie ' + (i + 1) + '">' + ['', 0, 1, 2, 3].map(v => '<option value="' + v + '"' + ((v === '' ? rir === null : rir === v) ? ' selected' : '') + '>' + (v === '' ? '–' : v === 3 ? '3+' : v) + '</option>').join('') + '</select></div>';
  }
  h += '<p class="record" data-record>' + recordText(ex.id) + '</p><p class="next" data-next>' + nextText(ex, entry) + '</p>' +
    '<div class="foot"><label><input type="checkbox" data-pain ' + (entry.pain ? 'checked' : '') + '> Me molestó (no subir)</label>' +
    '<span class="row">' + (dayById(day).ex.includes(ex) ? '<button type="button" class="small" data-editex>Editar</button>' : '') + '<button type="button" class="small" data-swap="' + ex.id + '">Cambiar</button><button type="button" class="small" data-rest="' + ex.rest + '">Descanso ' + mmss(ex.rest) + '</button></span></div>';
  return h + '</section>';
}
function howTo(ex) {
  const p = patternOf(ex.name); if (!p || !p.how) return '';
  const m = musclesOf(ex.id, ex.name);
  return '<details><summary>Cómo se hace</summary>' + (m.length ? '<p class="why">Trabaja: ' + m.map(([k]) => MUSCLES[k].toLowerCase()).join(', ') + '.</p>' : '') +
    '<ul>' + p.how.map(t => '<li>' + t + '</li>').join('') + '</ul>' + (p.avoid ? '<p class="why"><b>Evitá:</b> ' + p.avoid + '</p>' : '') + '</details>';
}
function recordText(id) {
  const s = S.sessions[key()]; if (!s) return '';
  const r = recordsOf(s).find(x => x.id === id);
  return r ? '★ Récord: ' + r.text : '';
}
function todayCard() {
  const s = S.sessions[key()]; if (!s) return '';
  const t = sessionTotals(s); if (!t.exercises) return '';
  const rec = recordsOf(s), min = minutesOf(s);
  const prev = trained().filter(x => x.day === s.day && x.date < s.date).pop(), pv = prev ? sessionTotals(prev).volume : 0;
  return '<h3>Resumen de la sesión</h3><div class="tiles">' + tile(t.exercises, 'ejercicios') + tile(t.sets, 'series') + tile(kilos(t.volume), 'volumen', pv && t.volume ? (t.volume >= pv ? '+' : '') + Math.round((t.volume - pv) / pv * 100) + ' % vs. la anterior' : '') + (min ? tile(min + ' min', 'duración') : '') + '</div>' +
    rec.map(r => '<p class="record">★ ' + esc(r.name) + ': ' + esc(r.text) + '</p>').join('');
}
function nextText(ex, entry) {
  if (cur().deload || !entry || ex.type === 'chk') return '';
  if (done(entry.sets).length < ex.sets && !entry.pain) return '';
  const a = advise(ex, entry); if (!a) return '';
  return 'Próxima vez: ' + kgText(a.list) + ' kg' + (a.kind === 'up' ? ' ▲' : a.kind === 'down' ? ' ▼' : '');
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
  h += '<p><button type="button" class="primary huge" data-gym>▶ Modo gimnasio</button></p>';
  h += '<label class="check note"><input type="checkbox" id="deload" ' + (c.deload ? 'checked' : '') + '> Hoy es de descarga (mitad de series, no cuenta para subir peso)</label>' +
    '<div style="--dc:' + color(day) + '">' + sessionEx().map(exCard).join('') + '</div><div class="card" id="today">' + todayCard() + '</div><p class="note">Todo se guarda solo a medida que escribís.</p>';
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
    '<label class="wide">Músculo principal (para los reportes)<select id="f_muscle"><option value="">Automático, según el nombre</option>' + Object.entries(MUSCLES).map(([k, l]) => '<option value="' + k + '"' + (v.muscle === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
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
  const ex = cleanEx({ id, name, type: $('f_type').value, sets: $('f_sets').value, lo: $('f_lo').value, hi: $('f_hi').value, rest: $('f_rest').value, step: $('f_step').value || 0, max: $('f_max').value || 0, unit: $('f_unit').value.trim(), note: $('f_note').value.trim(), muscle: $('f_muscle').value });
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
  const g = S.profile, pf = (k, label) => '<label>' + label + '<input type="text" inputmode="decimal" id="p_' + k + '" data-profile="' + k + '" value="' + fmt(g[k]) + '" autocomplete="off"></label>';
  let h = '<div class="card"><h2>Mi perfil y metas</h2><div class="fields">' + pf('height', 'Altura (cm)') + pf('protein', 'Proteína por día (g)') + pf('kcal', 'Calorías por día (kcal)') + pf('sleep', 'Horas de sueño') + pf('steps', 'Pasos por día') + pf('cardio', 'Cardio por semana (min)') + pf('drinks', 'Tope de tragos por semana') + '</div></div>';
  h += '<div class="card"><h2>Aviso en el reloj</h2><label class="check"><input type="checkbox" id="aviso" ' + (notifying() ? 'checked' : '') + '> Avisarme con una notificación cuando termina el descanso</label>' +
    '<p><button type="button" id="avisotest">Probar en 10 segundos</button></p><p id="amsg" class="note" role="status"></p>' +
    '<p class="note">Para que llegue al reloj, abrí Garmin Connect y en las notificaciones activá Bitácora (o Chrome, según cómo aparezca).</p></div>';
  h += '<div class="card"><h2>Aprender</h2>' + ARTICLES.map(a => '<details><summary>' + a.t + '</summary>' + a.p.map(t => '<p>' + t + '</p>').join('') + (a.src ? '<p class="why">Fuente: <a href="' + a.src[1] + '" target="_blank" rel="noopener">' + a.src[0] + '</a></p>' : '') + '</details>').join('') + '</div>';
  h += '<div class="card"><h2>Copia de seguridad</h2><p class="note">Tus datos están solo en este teléfono. Guardá una copia cada tanto en Drive o mandátela por WhatsApp.' +
    (S.lastBackup ? ' Última copia: ' + new Date(S.lastBackup).toLocaleDateString('es-AR') + '.' : '') + '</p>' +
    '<p class="row"><button type="button" class="primary" id="share">Compartir copia</button><button type="button" id="download">Descargar copia</button><button type="button" data-import>Cargar copia</button></p><p id="imsg" class="note" role="status"></p>' +
    '<p><button type="button" id="csv">Copiar registros como texto</button></p><div id="csvOut"></div></div>';
  if (!installed()) h += '<div class="card"><h2>Ponerla en el inicio</h2>' +
    (installPrompt ? '<button type="button" class="primary" id="install">Instalar en este teléfono</button>' : '<p>En Android, con Chrome: menú ⋮ y <b>Instalar aplicación</b> o <b>Agregar a pantalla principal</b>.</p><p>En iPhone, con Safari: botón Compartir y <b>Agregar a inicio</b>.</p>') + '</div>';
  h += '<div class="card"><h2>Pasarle la app a un amigo</h2><p class="note">Le llega la app vacía. Tus datos no viajan.</p><button type="button" id="invite">Compartir el link</button><p id="invmsg" class="note" role="status"></p></div>' +
    '<div class="card"><h2>Mis notas</h2><textarea id="notes" rows="12" maxlength="6000" aria-label="Mis notas" placeholder="Comidas, recordatorios, cosas a cuidar">' + esc(S.notes) + '</textarea></div>' +
    '<div class="card"><h2>Cómo sube el peso</h2><ul><li>Mismo peso en todas las series: cuando completás todas en el máximo de repeticiones, la próxima sube un escalón.</li><li>Pesos que van subiendo serie a serie: te repone la misma escalera, y sube entera cuando llegás al máximo en la serie más pesada.</li><li>Si marcás que te sobraron 3 o más en las series que cuentan, sube aunque no hayas llegado al máximo.</li><li>Dos series o más por debajo del mínimo: propone bajar (en escalera, cuando la más pesada queda corta).</li><li>Marcás “Me molestó”: no sube.</li><li>Tocás el tope de peso: te pide hacerlo más difícil.</li></ul></div>' +
    '<div class="card"><h3>Borrar todo</h3><p class="note">Borra rutina, registros y medidas de este teléfono.</p><button type="button" class="danger" id="wipe">Borrar todos los datos</button></div>';
  return h;
}
async function backupFile(ext, type) {
  const data = JSON.stringify(Object.assign({ app: 'bitacora-gym' }, S, { photos: await allPhotos() }));
  return new File([data], 'bitacora-copia-' + today() + '.' + ext, { type });
}
async function download(ready) {
  const f = ready || await backupFile('json', 'application/json'), a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  S.lastBackup = Date.now(); save();
}
async function shareBackup() {
  /* .txt because Android share sheets refuse .json files */
  const f = await backupFile('txt', 'text/plain');
  if (!(navigator.canShare && navigator.canShare({ files: [f] }))) { download(); $('imsg').textContent = 'Este teléfono no deja compartirla: la descargué.'; return; }
  try { await navigator.share({ files: [f] }); S.lastBackup = Date.now(); save(); render(); }
  catch (e) { if (e.name !== 'AbortError') { download(); $('imsg').textContent = 'No se pudo compartir: la descargué.'; } }
}
function saveFile(f) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function sendReport(share) {
  const f = new File([fullReport()], 'informe-entrenamiento-' + today() + '.txt', { type: 'text/plain' }), out = $('reportOut');
  if (share && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  saveFile(f); out.textContent = 'Guardado en Descargas como ' + f.name + '.';
}
function csv() {
  let t = 'fecha;dia;ejercicio;serie;kg;repeticiones;sobraron;molestia\n';
  const names = exNames();
  sessions().forEach(s => Object.entries(s.ex).forEach(([id, e]) => {
    if (e.type === 'chk') return;
    done(e.sets).forEach((x, i) => { t += [s.date, dayById(s.day)?.name || s.dayName, names[id] || e.name, i + 1, fmt(num(x.kg) || 0), fmt(num(x.reps)), fmt(num(x.rir)), e.pain ? 'si' : ''].join(';') + '\n'; });
  }));
  medidas().forEach(m => { t += m.date + ';medidas;' + BODY.filter(([k]) => m[k] !== undefined).map(([k, label]) => label.toLowerCase() + ' ' + fmt(m[k])).join(';') + '\n'; });
  return t;
}
function copyText(t, out) {
  const manual = () => { out.innerHTML = '<p class="note">Seleccioná todo y copiá:</p><textarea id="csvArea" rows="8" readonly></textarea>'; $('csvArea').value = t; $('csvArea').select(); };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { out.textContent = 'Copiado.'; }, manual); else manual();
}
/* combines key by key and, inside each date, field by field */
const mergeDated = (a, b) => { const out = Object.assign({}, a); Object.entries(b).forEach(([d, v]) => { out[d] = Object.assign({}, out[d], v); }); return out; };
async function importText(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { o = null; }
  if (!o || o.app !== 'bitacora-gym') { alert('Ese archivo no es una copia de la bitácora.'); return; }
  const inc = clean(o);
  if ((S.days || Object.keys(S.sessions).length) && !confirm((inc.days ? 'Se reemplaza tu rutina por la de la copia. Los registros y medidas se suman a los que ya tenés.' : 'Se suman las medidas y datos del archivo. Tu rutina no cambia.') + ' ¿Seguir?')) return;
  S = {
    v: 1, days: inc.days || S.days, sessions: Object.assign({}, S.sessions, inc.sessions), measures: mergeDated(S.measures, inc.measures),
    log: mergeDated(S.log, inc.log), profile: Object.assign({}, S.profile, cleanProfile(o.profile)),
    goal: inc.goal ?? S.goal, notes: inc.notes || S.notes, lastBackup: S.lastBackup
  };
  unreadable = false; save();
  let failed = 0;
  for (const p of (Array.isArray(o.photos) ? o.photos.slice(0, 500) : [])) if (validPhoto(p)) { try { await savePhoto(p); } catch (e) { failed++; } }
  if (failed) alert('No pude guardar ' + failed + ' fotos en este teléfono.');
  day = ''; editing = null; tab = 'train'; render(); scrollTo(0, 0);
}

async function setNotify(el) {
  const out = $('amsg');
  try {
    if (el.checked && (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')) {
      el.checked = false; out.textContent = 'Los avisos están bloqueados. Activalos en Ajustes del celular → Aplicaciones → Bitácora (o Chrome) → Notificaciones.';
    }
    localStorage.setItem(AVISO, el.checked ? '1' : '0');
    if (el.checked) out.textContent = 'Avisos activados. Probalos con el botón.';
  } catch (e) { el.checked = false; out.textContent = 'Este navegador no permite avisos.'; }
}

/* ---------- render and events ---------- */
function render() {
  const v = $('view'), y = scrollY, start = !S.days;
  document.body.classList.toggle('gym', !!gym);
  document.querySelector('nav').hidden = start || !!gym;
  if (unreadable) v.innerHTML = '<div class="card"><h2>No pude leer tus datos</h2><p>No los voy a pisar. Si tenés una copia, cargala.</p><button type="button" class="primary" data-import>Cargar copia</button></div>';
  else v.innerHTML = start ? viewStart() : swapping ? viewSwap() : gym ? viewGym() : ({ train: viewTrain, diary: viewDiary, progress: viewProgress, body: viewBody, routine: viewRoutine }[tab] || viewMore)();
  if (!start && tab === 'body') paintPhotos();
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  scrollTo(0, y); setStatus();
}
const view = $('view');
function exOf(el) {
  const c = el.closest('[data-ex]'); if (!c) return null;
  return { card: c, ex: sessionEx().find(e => e.id === c.dataset.ex) };
}

view.addEventListener('input', ev => {
  const el = ev.target;
  if (el.id === 'notes') { S.notes = el.value; save(); return; }
  if (el.dataset.habit && el.type !== 'checkbox') { setHabit(el); return; }
  if (el.dataset.profile) {
    const k = el.dataset.profile, v = num(el.value);
    /* changing an existing calorie target starts the two-week wait of the weekly check */
    if (k === 'kcal' && S.profile.kcal > 1000 && v > 1000 && v !== S.profile.kcal) S.profile.kcalAt = Date.now();
    S.profile[k] = v ?? PROFILE[k]; save(); return;
  }
  if (el.dataset.dayfield) { const d = dayById(el.closest('[data-d]').dataset.d); d[el.dataset.dayfield] = el.value; save(); return; }
  if (el.dataset.gfield) {
    const ex = sessionEx()[gym.i], d = draftFor(ex); d[el.dataset.gfield] = num(el.value);
    if (el.dataset.gfield === 'kg') paintWarm(ex, d.kg);
    return;
  }
  const x = exOf(el); if (!x || !el.dataset.f) return;
  const { card, ex } = x, i = +el.dataset.i;
  if (el.dataset.f === 'kg') {
    el.classList.remove('sug'); el.dataset.own = '1';
    /* the same weight flows down to the sets not filled yet */
    const typed = num(el.value), from = planned(ex, i);
    card.querySelectorAll('input[data-f=kg]').forEach(o => {
      if (+o.dataset.i <= i || o.dataset.own || $('reps_' + ex.id + '_' + o.dataset.i).value) return;
      const to = planned(ex, +o.dataset.i);
      o.value = typed === null || from === null || to === null || to === from ? el.value : fmt(Math.max(0, typed + to - from));
    });
  }
  mutate(d => {
    const entry = entryOf(d, ex);
    card.querySelectorAll('input[data-f=reps]').forEach(r => {
      const j = +r.dataset.i, k = $('kg_' + ex.id + '_' + j), reps = num(r.value), own = !k.classList.contains('sug');
      while (entry.sets.length <= j) entry.sets.push({ kg: null, reps: null });
      const rir = $('rir_' + ex.id + '_' + j).value;
      entry.sets[j] = Object.assign({ kg: reps !== null || own ? num(k.value) : null, reps }, rir === '' ? {} : { rir: Number(rir) });
    });
  });
  refreshCard(card, ex);
});
function refreshCard(card, ex) {
  card.querySelector('[data-next]').textContent = nextText(ex, cur().ex[ex.id]);
  const r = card.querySelector('[data-record]'); if (r) r.textContent = recordText(ex.id);
  const first = $('kg_' + ex.id + '_0'), w = card.querySelector('[data-warm]'); if (first && w) w.textContent = warmText(ex, num(first.value));
  const t = $('today'); if (t) t.innerHTML = todayCard();
}

view.addEventListener('change', ev => {
  const el = ev.target;
  if (el.id === 'date') { if (isDate(el.value)) { date = el.value; const t = sessions().filter(s => s.date === date && dayById(s.day)); if (t.length) day = t[t.length - 1].day; render(); } return; }
  if (el.id === 'aviso') { setNotify(el); return; }
  if (el.id === 'deload') { mutate(d => { d.deload = el.checked; }); render(); return; }
  if (el.id === 'histEx') { histEx = el.value; render(); return; }
  if (el.id === 'ddate') { if (isDate(el.value)) { diaryDate = el.value; render(); } return; }
  if (el.dataset.habit) { setHabit(el); if (el.type === 'checkbox') render(); return; }
  if (el.id === 'photoA') { photoA = el.value; paintPhotos(); return; }
  if (el.id === 'photoB') { photoB = el.value; paintPhotos(); return; }
  if (el.id === 'goal') { S.goal = num(el.value) || null; save(); render(); return; }
  const x = exOf(el); if (!x) return;
  if (el.hasAttribute('data-pain')) { mutate(d => { entryOf(d, x.ex).pain = el.checked; }); if (!gym) refreshCard(x.card, x.ex); return; }
  if (el.dataset.f === 'reps' && num(el.value) > 0) startRest(x.ex.rest, x.ex);
});

view.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'exform') { submitEx(); return; }
  if (ev.target.id === 'mform') submitMeasures();
});

view.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const data = b.dataset;
  if (data.template) {
    S.days = cleanDays(TEMPLATES[data.template].days()); save(); day = '';
    tab = data.template === 'vacia' ? 'routine' : 'train'; render(); scrollTo(0, 0); persist(); return;
  }
  if (b.hasAttribute('data-import')) { $('file').click(); return; }
  if (b.hasAttribute('data-gym')) { enterGym(); return; }
  if (b.hasAttribute('data-gexit')) { history.back(); return; }
  if (b.hasAttribute('data-gdone')) { gymDone(); return; }
  if (b.hasAttribute('data-gundo')) { gymUndo(); return; }
  if (data.gstep) { gymStep(data.gstep, Number(data.dir)); return; }
  if (data.ggo) { gym.i += Number(data.ggo); gym.draft = null; render(); scrollTo(0, 0); return; }
  if (data.swap) { swapping = { id: data.swap }; render(); scrollTo(0, 0); return; }
  if (data.swapmuscle) { swapping.muscle = data.swapmuscle; render(); return; }
  if (data.swapto !== undefined || data.swapalways !== undefined) {
    const always = data.swapalways !== undefined;
    doSwap(data.m, Number(always ? data.swapalways : data.swapto), always);
    if (gym) gym.draft = null;
    render(); scrollTo(0, 0); return;
  }
  if (b.hasAttribute('data-swaprevert')) { revertSwap(); if (gym) gym.draft = null; render(); scrollTo(0, 0); return; }
  if (b.hasAttribute('data-swapcancel')) { swapping = null; render(); scrollTo(0, 0); return; }
  if (data.go) { tab = data.go; render(); scrollTo(0, 0); return; }
  if (data.day) { day = data.day; swapping = null; render(); return; }
  if (data.rest !== undefined) { startRest(+data.rest, exOf(b).ex); return; }
  if (b.hasAttribute('data-editex')) {
    const x = exOf(b), d = dayById(day);
    editing = { day, index: d.ex.indexOf(x.ex), back: 'train' }; tab = 'routine'; render(); scrollTo(0, 0); return;
  }
  if (data.round !== undefined) {
    const x = exOf(b), i = +data.round, on = b.getAttribute('aria-pressed') !== 'true';
    mutate(d => { const e = entryOf(d, x.ex); while (e.sets.length <= i) e.sets.push({ done: false }); e.sets[i] = { done: on }; });
    b.setAttribute('aria-pressed', on); $('today').innerHTML = todayCard(); return;
  }
  if (data.open) { const s = S.sessions[data.open]; date = s.date; day = s.day; tab = 'train'; render(); scrollTo(0, 0); return; }
  if (data.pview) { pview = data.pview; render(); scrollTo(0, 0); return; }
  if (data.mweek) { muscleWeek = Math.max(0, muscleWeek + Number(data.mweek)); render(); return; }
  if (data.metric) { metric = data.metric; render(); return; }
  if (data.bmetric) { bodyMetric = data.bmetric; render(); return; }
  if (b.hasAttribute('data-weigh')) {
    const v = num($('wtoday').value); if (!(v > 20)) return;
    S.measures[today()] = Object.assign({}, S.measures[today()], { weight: v }); save(); document.activeElement?.blur(); render(); return;
  }
  if (data.kcaldone) { if (S.profile.kcal) S.profile.kcal += Number(data.kcaldone); S.profile.kcalAt = Date.now(); save(); render(); return; }
  if (data.grir) {
    const d = draftFor(sessionEx()[gym.i]), v = Number(data.grir); d.rir = d.rir === v ? null : v;
    b.parentElement.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', String(Number(o.dataset.grir) === d.rir)));
    return;
  }
  if (data.pose) { photoPose = data.pose; photoA = photoB = ''; render(); return; }
  if (b.hasAttribute('data-addphoto')) { $('photo').click(); return; }
  if (data.delphoto) { if (confirm('¿Borrar esta foto?')) photoTx('readwrite', s => s.delete(data.delphoto)).then(paintPhotos); return; }
  if (b.hasAttribute('data-report')) { copyText(reportText(), $('reportOut')); return; }
  if (b.hasAttribute('data-fullshare')) { sendReport(true); return; }
  if (b.hasAttribute('data-fulldown')) { sendReport(false); return; }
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
  if (b.id === 'download') { download().then(() => { $('imsg').textContent = 'Copia descargada.'; }); return; }
  if (b.id === 'share') { shareBackup(); return; }
  if (b.id === 'install') { installPrompt?.prompt(); installPrompt = null; return; }
  if (b.id === 'invite') {
    const url = location.href.split(/[?#]/)[0];
    const show = () => { $('invmsg').textContent = url; };
    if (navigator.share) navigator.share({ title: 'Bitácora de gimnasio', url }).catch(e => { if (e.name !== 'AbortError') show(); });
    else navigator.clipboard?.writeText(url).then(() => { $('invmsg').textContent = 'Link copiado: ' + url; }, show) ?? show();
    return;
  }
  if (b.id === 'avisotest') {
    if (!notifying()) { $('amsg').textContent = 'Primero marcá la casilla de arriba y aceptá los avisos.'; return; }
    toWorker({ type: 'rest', token: 'prueba-' + Date.now(), delay: 10000, title: 'Serie 2 de 4 · Prueba', body: 'Si lo ves en el reloj, funciona' });
    $('amsg').textContent = 'Bloqueá el celular ahora. En 10 segundos tiene que vibrar el reloj.'; return;
  }
  if (b.id === 'csv') { copyText(csv(), $('csvOut')); return; }
  if (b.id === 'wipe') {
    if (confirm('¿Borrar rutina, registros y medidas?') && confirm('No se puede deshacer. ¿Borrar todo?')) {
      S = empty(); unreadable = false; save(); day = ''; editing = null; tab = 'train';
      try { localStorage.removeItem(KEY + '_antes'); } catch (e) {}
      photoTx('readwrite', s => s.clear()).catch(() => {}); render(); scrollTo(0, 0);
    }
  }
});

document.querySelector('nav').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  editing = null; swapping = null; tab = b.dataset.tab; render(); scrollTo(0, 0);
});
$('file').addEventListener('change', async () => {
  const f = $('file').files[0]; $('file').value = '';
  if (!f) return;
  if (f.size > 8e7) { alert('Ese archivo es demasiado grande para ser una copia.'); return; }
  await importText(await f.text()); persist();
});

$('photo').addEventListener('change', async () => {
  const f = $('photo').files[0]; $('photo').value = '';
  if (!f) return;
  try { await addPhoto(f); photoB = ''; persist(); } catch (e) { alert('No pude guardar esa foto.'); }
  paintPhotos();
});

/* an app left open overnight moves on to the new day */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (openedOn !== today() && !gym) { if (date === openedOn) { date = today(); day = ''; } if (diaryDate === openedOn) diaryDate = today(); openedOn = today(); if (!editing) render(); }
  if (gym) awake(true);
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
/* ---------- notice at the end of the rest (the watch mirrors phone notifications) ---------- */
const AVISO = 'gym_aviso';
const notifying = () => { try { return localStorage.getItem(AVISO) === '1' && 'Notification' in window && Notification.permission === 'granted'; } catch (e) { return false; } };
const toWorker = msg => navigator.serviceWorker?.ready.then(r => r.active && r.active.postMessage(msg)).catch(() => {});
/* what comes after this rest */
function restMessage(ex) {
  const d = dayById(day);
  if (!ex || !d) return { title: 'Terminó el descanso', body: 'A la serie siguiente' };
  const c = cur(), want = e => e.type !== 'chk' && c.deload ? Math.ceil(e.sets / 2) : e.sets;
  const count = e => c.ex[e.id] ? setCount({ type: e.type, sets: c.ex[e.id].sets }) : 0;
  const line = (e, n) => {
    const input = $('kg_' + e.id + '_' + n);
    const kg = (input && num(input.value)) ?? proposedKg(e, n);
    return (kg ? fmt(kg) + ' kg · ' : '') + e.lo + ' a ' + e.hi + ' repeticiones';
  };
  const n = count(ex);
  if (n < want(ex)) return { title: 'Serie ' + (n + 1) + ' de ' + want(ex) + ' · ' + ex.name, body: line(ex, n) };
  /* first the ones that follow, then any that were skipped */
  const list = sessionEx(), at = list.findIndex(e => e.id === ex.id), next = list.slice(at + 1).concat(list.slice(0, at)).find(e => count(e) < want(e));
  if (!next) return { title: 'Último ejercicio terminado', body: 'Buen trabajo' };
  return { title: 'Sigue: ' + next.name, body: next.type === 'chk' ? next.sets + ' rondas' : want(next) + ' series · ' + line(next, 0) };
}

let restEx = null, restToken = '', restNext = null;
function startRest(s, ex) {
  if (!s) return;
  if (ex !== undefined) restEx = ex;
  restNext = restMessage(restEx); restToken = String(Date.now());
  $('tlabel').textContent = 'Descanso';
  if (notifying()) toWorker(Object.assign({ type: 'rest', token: restToken, delay: s * 1000 }, restNext));
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  end = Date.now() + s * 1000; $('timer').hidden = false; clearInterval(tick); tick = setInterval(paint, 250); awake(true); paint();
}
function paint() {
  if (!tick) return;
  const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  $('tleft').textContent = left ? mmss(left) : '¡Dale!';
  if (!left) {
    clearInterval(tick); tick = null; awake(!!gym); beep(); try { navigator.vibrate?.([250, 120, 250]); } catch (e) {}
    $('tlabel').textContent = restNext.title;
    /* if the phone froze the page and it wakes up late, do not notify again */
    if (notifying() && Date.now() - end < 5000) toWorker(Object.assign({ type: 'rest', token: restToken, delay: 0 }, restNext));
  }
}
$('tplus').onclick = () => startRest(Math.max(0, Math.ceil((end - Date.now()) / 1000)) + 30);
$('tstop').onclick = () => { clearInterval(tick); tick = null; awake(!!gym); $('timer').hidden = true; toWorker({ type: 'cancel' }); };

/* ---------- boot ---------- */
const persist = () => { try { navigator.storage?.persist?.(); } catch (e) {} };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
diaryDate = today();
render();
if (S.days) persist();
