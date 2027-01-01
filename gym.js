'use strict';
/* Gym mode (one set per screen), exercise swap and warm-up sets. */
let gym = null, swapping = null;

/* ---------- the exercises of the session on screen, with today's swaps ---------- */
function sessionList() {
  const d = dayById(day); if (!d) return [];
  const swaps = cur().swaps || {};
  return d.ex.map(e => ({ orig: e, ex: swaps[e.id] || e }));
}
const sessionEx = () => sessionList().map(x => x.ex);
const entrySets = ex => cur().ex[ex.id]?.sets || [];
const wantSets = ex => ex.type !== 'chk' && cur().deload ? Math.ceil(ex.sets / 2) : ex.sets;
const isDone = ex => setCount({ type: ex.type, sets: entrySets(ex) }) >= wantSets(ex);

/* ---------- warm-up ---------- */
const COMPOUND = /press(?! franc)|remo|jal[oó]n|sentadilla|squat|hack|prensa|hip thrust|peso muerto|rumano|militar|b[uú]lgara|zancada/;
const isCompound = e => e.type === 'kg' && COMPOUND.test(e.name.toLowerCase()) && !/gemelo|pallof/i.test(e.name);
/* three rising sets before the first big exercise of a muscle, one before the next ones.
   With a rising staircase the first sets already warm up: one light set is enough. */
function warmup(ex, kg) {
  if (!(kg > 0) || !isCompound(ex)) return [];
  const list = sessionEx(), muscle = e => musclesOf(e.id, e.name)[0]?.[0];
  const first = !list.slice(0, list.findIndex(e => e.id === ex.id)).some(e => isCompound(e) && muscle(e) === muscle(ex));
  const step = ex.step || 2.5, out = [], low = planned(ex, 0), stairs = low !== null && planned(ex, wantSets(ex) - 1) > low;
  (stairs ? (first ? [[0.6, 8]] : []) : first ? [[0.5, 8], [0.7, 5], [0.85, 3]] : [[0.7, 5]]).forEach(([part, reps]) => {
    const w = Math.round(kg * part / step) * step;
    if (w > 0 && w < kg && !out.some(x => x.w === w)) out.push({ w, reps });
  });
  return out;
}
function warmText(ex, kg) {
  const w = warmup(ex, kg);
  return w.length ? 'Calentamiento: ' + w.map(x => fmt(x.w) + ' kg × ' + x.reps).join(' · ') + '. No cuentan como series.' : '';
}

/* ---------- swap ---------- */
const MANC_ = 'kg por mancuerna', BARRA_ = 'kg totales con la barra', MAQ = 'kg en la máquina', DISCO = 'kg en discos';
/* name, reps min, reps max, rest, step, unit, type, loads the lower back */
const ALTS = {
  pecho: [['Press banca', 6, 10, 180, 2.5, BARRA_], ['Press banca con mancuernas', 8, 12, 120, 2, MANC_], ['Press inclinado con mancuernas', 8, 12, 120, 2, MANC_], ['Press de pecho en máquina', 8, 12, 120, 5, MAQ], ['Aperturas en máquina', 10, 15, 75, 5, MAQ], ['Aperturas con mancuernas', 10, 15, 75, 1, MANC_], ['Flexiones', 8, 20, 90, 2.5, 'kg de lastre', 'pc'], ['Fondos en paralelas', 6, 12, 120, 2.5, 'kg de lastre', 'pc']],
  espalda: [['Jalón al pecho', 8, 12, 120, 5, MAQ], ['Dominadas', 5, 10, 150, 2.5, 'kg de lastre', 'pc'], ['Remo con pecho apoyado', 8, 12, 120, 5, MAQ], ['Remo en polea sentado', 8, 12, 120, 5, MAQ], ['Remo en máquina', 8, 12, 120, 5, MAQ], ['Remo con mancuerna a una mano', 8, 12, 90, 2, MANC_], ['Pullover en polea', 10, 15, 75, 2.5, MAQ]],
  hombros: [['Press de hombros con respaldo', 8, 12, 120, 2, MANC_], ['Press de hombros en máquina', 8, 12, 120, 5, MAQ], ['Press militar sentado', 8, 12, 120, 2.5, BARRA_], ['Elevaciones laterales', 12, 20, 60, 1, MANC_], ['Elevaciones laterales en polea', 12, 20, 60, 2.5, MAQ], ['Pájaros con pecho apoyado', 15, 20, 60, 1, MANC_], ['Face pull', 12, 15, 60, 2.5, MAQ]],
  biceps: [['Curl con barra', 8, 12, 75, 2.5, BARRA_], ['Curl con mancuernas', 8, 12, 75, 1, MANC_], ['Curl inclinado', 10, 12, 60, 1, MANC_], ['Curl martillo', 10, 12, 60, 1, MANC_], ['Curl en polea', 10, 15, 60, 2.5, MAQ]],
  triceps: [['Tríceps en polea', 10, 15, 60, 2.5, MAQ], ['Tríceps sobre la cabeza en polea', 10, 15, 60, 2.5, MAQ], ['Press francés', 8, 12, 90, 2.5, BARRA_], ['Tríceps en banco', 8, 15, 75, 2.5, 'kg de lastre', 'pc']],
  cuadriceps: [['Prensa 45°', 10, 15, 150, 10, DISCO], ['Hack squat', 8, 12, 150, 5, DISCO], ['Sentadilla goblet', 10, 15, 120, 2, 'kg de la mancuerna', 'kg', true], ['Sentadilla búlgara', 8, 12, 120, 2, MANC_], ['Zancadas', 8, 12, 120, 2, MANC_], ['Subida al banco', 8, 12, 90, 2, MANC_], ['Extensión de cuádriceps', 12, 15, 90, 5, MAQ]],
  isquios: [['Curl femoral sentado', 10, 12, 90, 5, MAQ], ['Curl femoral acostado', 10, 15, 90, 5, MAQ], ['Peso muerto rumano con mancuernas', 8, 12, 120, 2, MANC_, 'kg', true], ['Curl nórdico', 4, 8, 150, 2.5, 'kg de lastre', 'pc']],
  gluteos: [['Hip thrust', 8, 12, 150, 5, BARRA_], ['Puente de glúteos', 12, 20, 90, 5, BARRA_], ['Extensión de cadera en banco 45°', 12, 15, 90, 2.5, 'kg extra', 'pc'], ['Abducción en máquina', 12, 20, 60, 5, MAQ], ['Patada de glúteo en polea', 12, 15, 60, 2.5, MAQ]],
  gemelos: [['Gemelos sentado', 12, 15, 75, 5, DISCO], ['Gemelos en prensa', 10, 15, 90, 10, DISCO], ['Gemelos de pie', 8, 12, 90, 5, MAQ, 'kg', true], ['Gemelos a una pierna', 10, 20, 60, 2.5, 'kg de lastre', 'pc']],
  core: [['Plancha', 0, 0, 60, 0, '', 'chk'], ['Plancha lateral', 0, 0, 60, 0, '', 'chk'], ['Dead bug', 0, 0, 60, 0, '', 'chk'], ['Bird dog', 0, 0, 60, 0, '', 'chk'], ['Pallof press', 10, 12, 60, 2.5, MAQ]]
};
/* same name as something already known: same id, so the history continues */
function idFor(name) {
  const n = name.trim().toLowerCase();
  const inRoutine = days().flatMap(d => d.ex).find(e => e.name.trim().toLowerCase() === n);
  const logged = Object.entries(exNames()).find(([, x]) => x.trim().toLowerCase() === n);
  return inRoutine ? inRoutine.id : logged ? logged[0] : newId('ex');
}
function doSwap(muscle, index, always) {
  const item = sessionList().find(x => x.ex.id === swapping.id), a = ALTS[muscle]?.[index];
  if (!item || !a) return;
  const d = dayById(day), [name, lo, hi, rest, step, unit, type] = a, orig = item.orig;
  let id = idFor(name);
  if (d.ex.some(e => e !== orig && e.id === id) || sessionEx().some(e => e.id === id)) id = newId('ex');
  const ex = cleanEx({ id, name, type: type || 'kg', sets: item.ex.sets, lo, hi, rest, step, max: 0, unit, note: '', muscle });
  if (always) {
    d.ex[d.ex.indexOf(orig)] = ex;
    if (cur().swaps?.[orig.id]) mutate(s => { delete s.swaps[orig.id]; });
    save();
  } else mutate(s => { s.swaps = s.swaps || {}; s.swaps[orig.id] = ex; });
  swapping = null;
}
function revertSwap() {
  const item = sessionList().find(x => x.ex.id === swapping.id);
  if (item) mutate(s => { if (s.swaps) delete s.swaps[item.orig.id]; });
  swapping = null;
}
function viewSwap() {
  const item = sessionList().find(x => x.ex.id === swapping.id);
  if (!item) { swapping = null; return gym ? viewGym() : viewTrain(); }
  const muscle = swapping.muscle || musclesOf(item.ex.id, item.ex.name)[0]?.[0] || 'pecho';
  const used = sessionEx().map(e => e.name.trim().toLowerCase());
  return '<div class="card"><h2>Cambiar ' + esc(item.ex.name) + '</h2><p class="note">Elegí por cuál. <b>Hoy</b> es solo para esta sesión; <b>Siempre</b> cambia tu rutina. Lo que ya anotaste se conserva.</p>' +
    '<p class="chips">' + Object.entries(MUSCLES).map(([k, l]) => '<button type="button" class="small" data-swapmuscle="' + k + '" aria-pressed="' + (k === muscle) + '">' + l + '</button>').join('') + '</p>' +
    ALTS[muscle].map((a, i) => used.includes(a[0].toLowerCase()) ? '' : '<div class="line"><span class="grow">' + esc(a[0]) + (a[7] ? '<small class="warn">Exige la zona lumbar</small>' : '') + '</span><button type="button" class="small" data-swapto="' + i + '" data-m="' + muscle + '">Hoy</button><button type="button" class="small" data-swapalways="' + i + '" data-m="' + muscle + '">Siempre</button></div>').join('') +
    '<p class="row">' + (item.ex !== item.orig ? '<button type="button" data-swaprevert>Volver a ' + esc(item.orig.name) + '</button>' : '') + '<button type="button" data-swapcancel>Cancelar</button></p></div>';
}

/* ---------- gym mode ---------- */
function nextPending(from) {
  const list = sessionEx();
  for (let k = 1; k <= list.length; k++) { const i = (from + k) % list.length; if (!isDone(list[i])) return i; }
  return -1;
}
function enterGym() {
  if (!sessionEx().length) return;
  const first = sessionEx().findIndex(e => !isDone(e));
  gym = { i: Math.max(0, first), draft: null };
  history.pushState({ gym: true }, '');
  awake(true); render(); scrollTo(0, 0);
}
function leaveGym() {
  gym = null; swapping = null;
  if (!tick) awake(false);
  render(); scrollTo(0, 0);
}
/* first set without repetitions */
function setIndex(ex) {
  const sets = entrySets(ex); let n = 0;
  while (sets[n] && (ex.type === 'chk' ? sets[n].done : num(sets[n].reps) > 0)) n++;
  return n;
}
function draftFor(ex) {
  const n = setIndex(ex), key = ex.id + ':' + n;
  if (gym.draft?.key === key) return gym.draft;
  const prev = lastOf(ex.id, date), adv = prev && advise(ex, prev.entry), sets = entrySets(ex);
  const last = done(sets).pop(), before = prev && done(prev.entry.sets)[n];
  const reps = adv && adv.kind !== 'up' && before ? num(before.reps) : last ? num(last.reps) : ex.lo;
  return (gym.draft = { key, kg: proposedKg(ex, n), reps, rir: null });
}
function stepper(field, label, value, mode) {
  return '<div class="stepper"><span>' + esc(label) + '</span><button type="button" data-gstep="' + field + '" data-dir="-1" aria-label="Bajar ' + esc(label) + '">−</button>' +
    '<input type="text" inputmode="' + mode + '" id="g_' + field + '" data-gfield="' + field + '" value="' + fmt(value) + '" autocomplete="off" aria-label="' + esc(label) + '">' +
    '<button type="button" data-gstep="' + field + '" data-dir="1" aria-label="Subir ' + esc(label) + '">+</button></div>';
}
function viewGym() {
  const list = sessionEx();
  if (!list.length) { gym = null; return viewTrain(); }
  gym.i = Math.min(gym.i, list.length - 1);
  const ex = list[gym.i], n = setIndex(ex), want = wantSets(ex), complete = isDone(ex), allDone = list.every(isDone);
  const chk = ex.type === 'chk', entry = cur().ex[ex.id] || { sets: [] };
  let h = '<div class="gymbar"><button type="button" class="small" data-gexit>✕ Salir</button><span>Ejercicio ' + (gym.i + 1) + ' de ' + list.length + '</span></div>';
  if (allDone) h += '<div class="card"><h2>Entrenamiento completo</h2>' + todayCard() + '<p><button type="button" class="primary" data-gexit>Terminar</button></p></div>';
  h += '<div class="card ex" data-ex="' + ex.id + '" style="--dc:' + color(day) + '"><h2>' + esc(ex.name) + '</h2>' +
    '<p class="dots" aria-hidden="true">' + Array.from({ length: Math.max(want, n) }, (_, k) => '<i class="' + (k < n ? 'on' : '') + '"></i>').join('') + '</p>';
  if (complete) {
    h += '<p class="big">Hecho ✓</p>' + (chk ? '' : '<p class="last">' + done(entry.sets).map(s => fmt(num(s.kg) || 0) + ' × ' + fmt(num(s.reps))).join(' · ') + '</p>') +
      '<p class="record">' + recordText(ex.id) + '</p>';
  } else {
    h += '<p class="big">' + (chk ? 'Ronda ' : 'Serie ') + (n + 1) + ' de ' + want + '</p>';
    if (chk) h += (ex.note ? '<p class="target">' + esc(ex.note) + '</p>' : '') + '<button type="button" class="primary huge" data-gdone>Ronda hecha</button>';
    else {
      const d = draftFor(ex), prev = lastOf(ex.id, date), adv = prev && advise(ex, prev.entry);
      const plan = Array.from({ length: want }, (_, k) => planned(ex, k));
      h += '<p class="target">' + ex.lo + ' a ' + ex.hi + ' repeticiones · descanso ' + mmss(ex.rest) + (ex.note ? ' · ' + esc(ex.note) : '') + '</p>' +
        (plan.some(k => k !== plan[0]) ? '<p class="target">Escalera de hoy: ' + kgText(plan) + ' kg</p>' : '') +
        (n === 0 ? '<p class="warm" data-warm>' + warmText(ex, d.kg) + '</p>' : '') +
        (adv ? '<p class="why">' + esc(cur().deload ? 'Semana de descarga: lejos del fallo.' : adv.why) + '</p>' : '<p class="why">Primera vez: elegí un peso que te deje 2 o 3 repeticiones de sobra.</p>') +
        stepper('kg', ex.unit || 'kg', d.kg, 'decimal') + stepper('reps', 'repeticiones', d.reps, 'numeric') +
        '<p class="rirq">¿Cuántas más te salían? <small>Lo ideal: 1 o 2</small></p><div class="rir">' + [0, 1, 2, 3].map(v => '<button type="button" data-grir="' + v + '" aria-pressed="' + (d.rir === v) + '">' + (v === 3 ? '3+' : v) + '</button>').join('') + '</div>' +
        '<button type="button" class="primary huge" data-gdone>Serie hecha</button><p id="gmsg" class="note warn" role="alert"></p>' +
        (prev ? '<p class="last">Última vez, ' + nice(prev.date) + ': ' + done(prev.entry.sets).map(s => fmt(num(s.kg) || 0) + ' × ' + fmt(num(s.reps))).join(' · ') + '</p>' : '');
    }
  }
  h += '<p class="row">' + (n > 0 ? '<button type="button" class="small" data-gundo>Deshacer última</button>' : '') +
    (musclesOf(ex.id, ex.name).length ? '<button type="button" class="small" data-swap="' + ex.id + '">Cambiar ejercicio</button>' : '') +
    '<button type="button" class="small" data-rest="' + ex.rest + '">Descanso ' + mmss(ex.rest) + '</button></p>' +
    (chk ? '' : '<label class="check"><input type="checkbox" data-pain ' + (entry.pain ? 'checked' : '') + '> Me molestó (no subir)</label>') + howTo(ex) + '</div>';
  h += '<p class="gymbar"><button type="button" data-ggo="-1"' + (gym.i === 0 ? ' disabled' : '') + '>← Anterior</button><button type="button" data-ggo="1"' + (gym.i === list.length - 1 ? ' disabled' : '') + '>Siguiente →</button></p>';
  return h;
}
function gymDone() {
  const ex = sessionEx()[gym.i], n = setIndex(ex), chk = ex.type === 'chk';
  let kg = null, reps = null;
  const rir = chk ? null : draftFor(ex).rir;
  if (!chk) {
    kg = num($('g_kg').value); reps = num($('g_reps').value);
    if (!(reps > 0)) { $('gmsg').textContent = 'Poné cuántas repeticiones hiciste.'; return; }
    if (kg === null) { if (ex.type === 'pc') kg = 0; else { $('gmsg').textContent = 'Poné el peso.'; return; } }
  }
  mutate(d => {
    const e = entryOf(d, ex);
    while (e.sets.length < n) e.sets.push(chk ? { done: false } : { kg: null, reps: null });
    e.sets[n] = chk ? { done: true } : Object.assign({ kg, reps }, rir === null ? {} : { rir });
  });
  gym.draft = null;
  if (!chk) startRest(ex.rest, ex);
  /* last set: move on by itself */
  if (isDone(ex)) { const i = nextPending(gym.i); if (i >= 0) { gym.i = i; scrollTo(0, 0); } }
  render();
}
function gymUndo() {
  const ex = sessionEx()[gym.i], n = setIndex(ex) - 1;
  if (n < 0) return;
  const was = entrySets(ex)[n];
  mutate(d => { const e = entryOf(d, ex); e.sets[n] = ex.type === 'chk' ? { done: false } : { kg: e.sets[n].kg, reps: null }; });
  /* the values of the removed set stay on screen, ready to correct */
  gym.draft = ex.type === 'chk' ? null : { key: ex.id + ':' + n, kg: num(was.kg), reps: num(was.reps), rir: num(was.rir) };
  render();
}
function gymStep(field, dir) {
  const ex = sessionEx()[gym.i], d = draftFor(ex), step = field === 'kg' ? (ex.step || 2.5) : 1;
  d[field] = Math.max(0, Math.round(((num($('g_' + field).value) || 0) + dir * step) * 100) / 100);
  $('g_' + field).value = fmt(d[field]);
  if (field === 'kg') paintWarm(ex, d.kg);
}
function paintWarm(ex, kg) { const w = $('view').querySelector('[data-warm]'); if (w) w.textContent = warmText(ex, kg); }
addEventListener('popstate', () => { if (gym) leaveGym(); });
