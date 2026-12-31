'use strict';
/* Calculations only: no page code here. Uses S, helpers and library.js. */
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const weekStart = s => addDays(s, -((toDate(s).getDay() + 6) % 7));
const between = (d, a, b) => d >= a && d <= b;
const avg = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
const sum = list => list.reduce((a, b) => a + b, 0);
const e1 = s => { const w = num(s.kg) || 0, r = num(s.reps) || 0; return w > 0 && r > 0 && r <= 15 ? (r === 1 ? w : w * (1 + r / 30)) : 0; };

const findEx = id => { for (const d of days()) { const e = d.ex.find(x => x.id === id); if (e) return e; } return null; };
function musclesOf(id, name) {
  const ex = findEx(id), p = patternOf(ex ? ex.name : name);
  const main = ex && ex.muscle ? ex.muscle : p ? p.m : '';
  if (!main) return [];
  const second = p && p.m === main ? p.s : [];
  return [[main, 1], ...second.map(m => [m, 0.5])];
}
const setCount = e => e.type === 'chk' ? (e.sets || []).filter(x => x && x.done).length : done(e.sets).length;
const volumeOf = e => e.type === 'chk' ? 0 : sum(done(e.sets).map(x => (num(x.kg) || 0) * num(x.reps)));
/* warm-ups and cardio do not count as training sets */
function sessionTotals(s) {
  let sets = 0, volume = 0, reps = 0, exercises = 0;
  Object.entries(s.ex).forEach(([id, e]) => {
    const n = setCount(e); if (!n) return;
    exercises++;
    if (musclesOf(id, e.name).length) sets += n;
    volume += volumeOf(e);
    if (e.type !== 'chk') reps += sum(done(e.sets).map(x => num(x.reps)));
  });
  return { sets, volume, reps, exercises };
}
const trained = () => sessions().filter(s => Object.values(s.ex).some(e => setCount(e) > 0));
function minutesOf(s) {
  if (!s.startedAt || !s.endedAt) return null;
  const min = Math.round((s.endedAt - s.startedAt) / 60000);
  const d = new Date(s.startedAt), same = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) === s.date;
  return same && min >= 5 && min <= 240 ? min : null;
}

/* one row per session in which this exercise was done */
function exHistory(id) {
  return trained().filter(s => s.ex[id] && done(s.ex[id].sets).length).map(s => {
    const sets = done(s.ex[id].sets);
    return {
      date: s.date, day: s.day, sets, pain: !!s.ex[id].pain, deload: s.deload,
      w: Math.max(...sets.map(x => num(x.kg) || 0)),
      e1: Math.max(...sets.map(e1)),
      reps: Math.max(...sets.map(x => num(x.reps))),
      volume: volumeOf(s.ex[id])
    };
  });
}
/* records set on a given session compared with everything before it */
function recordsOf(s) {
  const out = [];
  Object.entries(s.ex).forEach(([id, e]) => {
    if (e.type === 'chk' || !done(e.sets).length) return;
    const all = exHistory(id), before = all.filter(r => r.date < s.date), now = all.find(r => r.date === s.date && r.day === s.day);
    if (!before.length || !now) return;
    const top = k => Math.max(...before.map(r => r[k]));
    const name = findEx(id)?.name || e.name;
    if (now.w > top('w') && now.w > 0) out.push({ id, name, text: 'peso máximo ' + fmt(now.w) + ' kg' });
    else if (now.e1 > top('e1') + 0.05 && top('e1') > 0) out.push({ id, name, text: '1RM estimado ' + fmt(Math.round(now.e1 * 10) / 10) + ' kg' });
    else if (now.w === 0 && top('w') === 0 && now.reps > top('reps')) out.push({ id, name, text: now.reps + ' repeticiones' });
  });
  return out;
}

function weekStats(monday) {
  const end = addDays(monday, 6);
  const list = trained().filter(s => between(s.date, monday, end));
  const muscles = Object.fromEntries(Object.keys(MUSCLES).map(k => [k, 0]));
  let sets = 0, volume = 0, records = 0;
  list.forEach(s => {
    const t = sessionTotals(s); sets += t.sets; volume += t.volume; records += recordsOf(s).length;
    Object.entries(s.ex).forEach(([id, e]) => musclesOf(id, e.name).forEach(([m, k]) => { if (m in muscles) muscles[m] += setCount(e) * k; }));
  });
  const logs = Object.entries(S.log).filter(([d]) => between(d, monday, end)).map(([, v]) => v);
  const vals = k => logs.map(l => l[k]).filter(v => v !== null && v !== undefined);
  return {
    monday, end, sessions: list.length, days: new Set(list.map(s => s.date)).size, sets, volume, records, muscles,
    cardio: sum(vals('cardio')) + sum(vals('swim')), swim: sum(vals('swim')),
    sleep: avg(vals('sleep')), steps: avg(vals('steps')), drinks: vals('drinks').length ? sum(vals('drinks')) : null,
    proteinDays: logs.filter(l => l.proteinOk).length, creatineDays: logs.filter(l => l.creatine).length, logged: logs.length
  };
}

/* change per week, by least squares; needs 3 points spread over 14 days */
function trend(points, windowDays) {
  if (!points.length) return null;
  const from = addDays(points[points.length - 1].d, -windowDays), p = points.filter(x => x.d >= from);
  if (p.length < 3) return null;
  const xs = p.map(x => (toDate(x.d) - toDate(p[0].d)) / 864e5);
  if (xs[xs.length - 1] < 14) return null;
  const mx = avg(xs), my = avg(p.map(x => x.v));
  const den = sum(xs.map(x => (x - mx) ** 2));
  return den ? sum(xs.map((x, i) => (x - mx) * (p[i].v - my))) / den * 7 : null;
}
const series = k => Object.entries(S.measures).filter(([, m]) => m[k] !== null && m[k] !== undefined).map(([d, m]) => ({ d, v: m[k] })).sort((a, b) => a.d < b.d ? -1 : 1);

/* consecutive weeks with enough gym sessions; the running week only adds */
function streak() {
  const need = Math.min(3, Math.max(1, days().length));
  let monday = weekStart(today()), n = 0;
  if (weekStats(monday).days >= need) n++;
  for (;;) {
    monday = addDays(monday, -7);
    if (weekStats(monday).days < need) return n;
    n++;
  }
}

/* what a coach would point out; only speaks when there is enough data */
function insights() {
  const out = [], add = (kind, text) => out.push({ kind, text });
  const all = trained(), t = today(), thisMon = weekStart(t), last = weekStats(addDays(thisMon, -7)), now = weekStats(thisMon), g = S.profile;
  const goalDays = days().length;

  if (now.records) add('good', 'Esta semana: ' + now.records + (now.records === 1 ? ' récord nuevo.' : ' récords nuevos.'));
  if (last.sessions) {
    if (last.days >= goalDays) add('good', 'La semana pasada completaste ' + last.days + ' días de ' + goalDays + '.');
    else add('info', 'La semana pasada hiciste ' + last.days + ' de ' + goalDays + ' días de pesas.');
    const low = Object.entries(last.muscles).filter(([k, v]) => k !== 'core' && k !== 'gemelos' && v < 8).map(([k, v]) => MUSCLES[k].toLowerCase() + ' (' + fmt(v) + ')');
    if (low.length && last.days >= goalDays) add('warn', 'Pocas series la semana pasada en ' + low.join(', ') + '. Apuntá a 10 o más.');
    const high = Object.entries(last.muscles).filter(([, v]) => v > 22).map(([k]) => MUSCLES[k].toLowerCase());
    if (high.length) add('warn', 'Más de 22 series en ' + high.join(', ') + '. Si cuesta recuperar, recortá.');
  }

  /* stalls and repeated discomfort */
  const ids = new Set(all.flatMap(s => Object.keys(s.ex)));
  ids.forEach(id => {
    const h = exHistory(id).filter(r => !r.deload), ex = findEx(id);
    if (!ex || h.length < 4) return;
    const recent = h.slice(-3), older = h.slice(0, -3);
    const score = r => r.e1 || r.w * 1000 + r.reps;
    if (Math.max(...recent.map(score)) <= Math.max(...older.map(score)) && recent[2].date >= addDays(t, -30))
      add('warn', ex.name + ': 3 sesiones sin mejorar. Revisá sueño y comida, o bajá un 10 % y volvé a subir.');
  });
  ids.forEach(id => {
    const h = exHistory(id).filter(r => r.date >= addDays(t, -42));
    if (h.filter(r => r.pain).length >= 2) add('warn', (findEx(id)?.name || id) + ': marcaste molestia 2 veces o más. Cambiá la variante y consultalo.');
  });

  /* body */
  const weight = series('weight'), waist = series('waist'), wt = trend(weight, 35), cutting = S.goal && waist.length && waist[waist.length - 1].v > S.goal;
  if (wt !== null && weight[weight.length - 1].d >= addDays(t, -10)) {
    const pct = wt / weight[weight.length - 1].v * 100;
    if (pct < -0.8) add('warn', 'Estás bajando ' + fmt(Math.abs(Math.round(wt * 100) / 100)) + ' kg por semana. Es rápido: sumá unas 200 kcal.');
    else if (cutting && pct <= -0.2) add('good', 'El peso baja a buen ritmo: ' + fmt(Math.abs(Math.round(wt * 100) / 100)) + ' kg por semana.');
    else if (cutting && pct > -0.1) {
      const wa = trend(waist, 35);
      if (wa !== null && wa < -0.1) add('good', 'El peso casi no cambia y la cintura baja. Buena señal: no toques nada.');
      else add('warn', 'Peso sin cambios hace 3 semanas o más. Revisá porciones y tragos, o restá 200 kcal.');
    }
  }
  if (cutting && waist.length > 1) {
    const first = waist[0], end = waist[waist.length - 1], weeks = (toDate(end.d) - toDate(first.d)) / (7 * 864e5);
    const rate = weeks >= 4 ? (first.v - end.v) / weeks : 0;
    if (rate > 0.05) add('info', 'A este ritmo llegarías a ' + fmt(S.goal) + ' cm en unas ' + Math.ceil((end.v - S.goal) / rate) + ' semanas (estimación).');
  }
  if (!waist.length || waist[waist.length - 1].d < addDays(t, -16)) add('info', 'Medite la cintura en Cuerpo: hace más de dos semanas de la última.');

  /* habits of the last 7 days */
  const recent = Object.entries(S.log).filter(([d]) => d > addDays(t, -7)).map(([, v]) => v);
  const vals = k => recent.map(l => l[k]).filter(v => v !== null && v !== undefined);
  if (vals('sleep').length >= 3 && avg(vals('sleep')) < g.sleep) add('warn', 'Dormiste ' + fmt(Math.round(avg(vals('sleep')) * 10) / 10) + ' h de promedio. Tu meta son ' + fmt(g.sleep) + '.');
  if (vals('steps').length >= 3 && avg(vals('steps')) < g.steps * 0.85) add('info', 'Promedio de ' + Math.round(avg(vals('steps'))) + ' pasos. Tu meta son ' + g.steps + '.');
  if (now.drinks !== null && now.drinks > g.drinks) add('warn', 'Vas ' + fmt(now.drinks) + ' tragos esta semana; tu tope es ' + fmt(g.drinks) + '.');
  if (last.logged >= 3 && last.cardio < g.cardio) add('info', 'La semana pasada: ' + last.cardio + ' minutos de cardio de ' + g.cardio + '.');

  if (all.length && weeksSinceDeload() >= 7) add('info', 'Llevás muchas semanas seguidas: considerá una de descarga.');
  return out;
}

function reportText() {
  const t = today(), from = addDays(weekStart(t), -21), l = [];
  l.push('INFORME de las últimas 4 semanas (hasta ' + t + ')');
  for (let i = 3; i >= 0; i--) {
    const w = weekStats(addDays(weekStart(t), -7 * i));
    l.push('Semana del ' + nice(w.monday) + ': ' + w.days + (w.days === 1 ? ' día, ' : ' días, ') + w.sets + ' series, ' + Math.round(w.volume) + ' kg de volumen, cardio ' + w.cardio + ' min' +
      (w.sleep ? ', sueño ' + fmt(Math.round(w.sleep * 10) / 10) + ' h' : '') + (w.drinks !== null ? ', tragos ' + fmt(w.drinks) : ''));
  }
  l.push('', 'Series por músculo (semana pasada):');
  Object.entries(weekStats(addDays(weekStart(t), -7)).muscles).forEach(([k, v]) => l.push('- ' + MUSCLES[k] + ': ' + fmt(v)));
  l.push('', 'Ejercicios (primera → última vez en el período):');
  const names = exNames();
  Object.keys(names).forEach(id => {
    const h = exHistory(id).filter(r => r.date >= from); if (!h.length) return;
    const a = h[0], b = h[h.length - 1];
    const show = r => r.sets.map(x => fmt(num(x.kg) || 0) + '×' + fmt(num(x.reps))).join(' ');
    l.push('- ' + names[id] + ': ' + show(a) + (h.length > 1 ? ' → ' + show(b) : '') + (h.some(r => r.pain) ? ' (molestia)' : ''));
  });
  const m = medidas().filter(x => x.date >= addDays(t, -120));
  if (m.length) {
    l.push('', 'Medidas:');
    m.forEach(x => l.push('- ' + x.date + ': ' + BODY.filter(([k]) => x[k] !== null && x[k] !== undefined).map(([k, label]) => label.toLowerCase() + ' ' + fmt(x[k])).join(', ')));
  }
  const tips = insights();
  if (tips.length) { l.push('', 'Observaciones:'); tips.forEach(x => l.push('- ' + x.text)); }
  return l.join('\n');
}

/* Everything a coach needs to review the progress, as one text file. Photos are left out. */
function fullReport() {
  const t = today(), from = addDays(weekStart(t), -77), g = S.profile, l = [];
  const n = v => v === null || v === undefined ? '—' : fmt(v);
  l.push('INFORME COMPLETO DE ENTRENAMIENTO · ' + t, '');
  l.push('PERFIL Y METAS', '- Altura ' + n(g.height) + ' cm · proteína ' + n(g.protein) + ' g/día · sueño ' + n(g.sleep) + ' h · pasos ' + n(g.steps) + ' · cardio ' + n(g.cardio) + ' min/semana · tope ' + n(g.drinks) + ' tragos/semana' + (S.goal ? ' · meta de cintura ' + fmt(S.goal) + ' cm' : ''));
  if (S.notes) l.push('', 'NOTAS', S.notes);
  l.push('', 'RUTINA ACTUAL');
  days().forEach(d => {
    l.push([d.weekday, d.name, d.place].filter(Boolean).join(' · '));
    d.ex.forEach(e => l.push('  - ' + e.name + ': ' + (e.type === 'chk' ? e.sets + (e.sets === 1 ? ' ronda' : ' rondas') : e.sets + ' × ' + e.lo + '-' + e.hi + ', descanso ' + mmss(e.rest) + (e.unit ? ', ' + e.unit : '') + (e.max ? ', tope ' + fmt(e.max) : '')) + (e.note ? ' · ' + e.note : '')));
  });
  const names = exNames(), list = trained().filter(s => s.date >= from);
  l.push('', 'SESIONES (últimas 12 semanas; cada serie es kg×repeticiones)');
  list.forEach(s => {
    const min = minutesOf(s);
    l.push(s.date + ' · ' + (dayById(s.day)?.name || s.dayName) + (s.deload ? ' · descarga' : '') + (min ? ' · ' + min + ' min' : ''));
    Object.entries(s.ex).forEach(([id, e]) => {
      if (!setCount(e)) return;
      l.push('  - ' + (names[id] || e.name) + ': ' + (e.type === 'chk' ? setCount(e) + (setCount(e) === 1 ? ' ronda' : ' rondas') : done(e.sets).map(x => fmt(num(x.kg) || 0) + '×' + fmt(num(x.reps))).join(' ')) + (e.pain ? ' · MOLESTIA' : ''));
    });
  });
  if (!list.length) l.push('(sin sesiones anotadas)');
  l.push('', 'MEJOR MARCA DE CADA EJERCICIO (desde el principio)');
  Object.keys(names).forEach(id => {
    const h = exHistory(id); if (!h.length) return;
    let best = null;
    h.forEach(r => done(r.sets).forEach(x => { const kg = num(x.kg) || 0, reps = num(x.reps); if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = { kg, reps, date: r.date }; }));
    if (best) l.push('- ' + names[id] + ': ' + fmt(best.kg) + '×' + fmt(best.reps) + ' (' + best.date + '), ' + h.length + (h.length === 1 ? ' sesión' : ' sesiones') + ' desde ' + h[0].date);
  });
  l.push('', 'MEDIDAS');
  medidas().forEach(x => l.push('- ' + x.date + ': ' + BODY.filter(([k]) => x[k] !== null && x[k] !== undefined).map(([k, label, unit]) => label.toLowerCase() + ' ' + fmt(x[k]) + (unit ? ' ' + unit : '')).join(', ')));
  if (!medidas().length) l.push('(sin medidas anotadas)');
  l.push('', 'DIARIO (últimas 8 semanas)');
  const diary = Object.entries(S.log).filter(([d]) => d > addDays(t, -56)).sort((a, b) => a[0] < b[0] ? -1 : 1);
  diary.forEach(([d, x]) => {
    const got = HABITS.filter(([k]) => x[k] !== null && x[k] !== undefined).map(([k, label]) => label.split(' (')[0].toLowerCase() + ' ' + fmt(x[k]));
    if (x.proteinOk) got.push('llegó a la proteína');
    if (x.creatine) got.push('creatina');
    if (got.length) l.push('- ' + d + ': ' + got.join(', '));
  });
  if (!diary.length) l.push('(sin días anotados)');
  const tips = insights();
  if (tips.length) { l.push('', 'OBSERVACIONES DE LA APP'); tips.forEach(x => l.push('- ' + x.text)); }
  return l.join('\n');
}
