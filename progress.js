'use strict';
/* "Progreso" tab: summary, muscles, exercises and past sessions. */
let pview = 'resumen', histEx = '', metric = 'e1', muscleWeek = 0;

function chart(points, opts) {
  if (!points.length) return '';
  const W = 340, H = 160, L = 40, R = 12, T = 14, B = 24;
  const vals = points.map(p => p.v).concat(opts.goal ? [opts.goal] : []);
  let lo = Math.min(...vals), hi = Math.max(...vals); if (hi - lo < 2) { hi += 1; lo -= 1; }
  const t0 = toDate(points[0].d), span = toDate(points[points.length - 1].d) - t0;
  const x = p => span ? L + (toDate(p.d) - t0) / span * (W - L - R) : (L + W - R) / 2;
  const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label) + '">';
  [lo, (lo + hi) / 2, hi].forEach(v => { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="' + (L - 5) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + fmt(Math.round(v * 10) / 10) + '</text>'; });
  if (opts.goal) s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(opts.goal) + '" y2="' + y(opts.goal) + '" stroke="var(--up)" stroke-dasharray="5 4"/><text x="' + (W - R) + '" y="' + (y(opts.goal) - 5) + '" text-anchor="end" font-size="11" fill="var(--up)">meta ' + fmt(opts.goal) + '</text>';
  const pts = points.map(p => x(p) + ',' + y(p.v)).join(' ');
  if (points.length > 1) s += '<polygon fill="var(--accent)" opacity="0.12" points="' + x(points[0]) + ',' + (H - B) + ' ' + pts + ' ' + x(points[points.length - 1]) + ',' + (H - B) + '"/>';
  s += '<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + pts + '"/>';
  points.forEach((p, i) => { s += '<circle cx="' + x(p) + '" cy="' + y(p.v) + '" r="' + (i === points.length - 1 ? 5 : 2.5) + '" fill="var(--accent)"/>'; });
  s += '<text x="' + L + '" y="' + (H - 6) + '" font-size="11" fill="var(--muted)">' + nice(points[0].d) + '</text>';
  if (points.length > 1) s += '<text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + nice(points[points.length - 1].d) + '</text>';
  return s + '</svg>';
}
function bars(items, label) {
  const W = 340, H = 130, B = 22, T = 16, max = Math.max(1, ...items.map(i => i.v)), step = W / items.length;
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">' + items.map((it, i) => {
    const h = it.v / max * (H - B - T), x = i * step + 4;
    return '<rect x="' + x + '" y="' + (H - B - h) + '" width="' + (step - 8) + '" height="' + h + '" rx="3" fill="var(--accent)" opacity="' + (i === items.length - 1 ? 1 : 0.55) + '"/>' +
      (it.v ? '<text x="' + (x + (step - 8) / 2) + '" y="' + (H - B - h - 4) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + esc(it.show) + '</text>' : '') +
      '<text x="' + (x + (step - 8) / 2) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + esc(it.label) + '</text>';
  }).join('') + '</svg>';
}
const tile = (value, label, delta) => '<div class="tile"><b>' + value + '</b><span>' + label + '</span>' + (delta ? '<small>' + delta + '</small>' : '') + '</div>';
const diff = (a, b) => { const d = Math.round(a - b); return d > 0 ? '▲ ' + d : d < 0 ? '▼ ' + -d : 'igual'; };
const kilos = v => v >= 10000 ? fmt(Math.round(v / 100) / 10) + ' t' : Math.round(v) + ' kg';

/* current name of each exercise, or the last one it was logged with */
function exNames() {
  const names = {};
  sessions().forEach(s => Object.entries(s.ex).forEach(([id, e]) => { if (e.type !== 'chk' && done(e.sets).length) names[id] = e.name || id; }));
  days().forEach(d => d.ex.forEach(e => { if (names[e.id]) names[e.id] = e.name; }));
  return names;
}

function calendar() {
  const start = addDays(weekStart(today()), -77), gym = new Set(trained().map(s => s.date));
  let h = '<div class="cal" aria-label="Días entrenados en las últimas 12 semanas">';
  for (let i = 0; i < 84; i++) {
    const d = addDays(start, i), l = S.log[d], other = l && ((l.swim || 0) + (l.cardio || 0)) > 0;
    h += '<i class="' + (gym.has(d) ? 'gym' : other ? 'aer' : '') + (d === today() ? ' hoy' : '') + (d > today() ? ' fut' : '') + '" title="' + nice(d) + '"></i>';
  }
  return h + '</div><p class="note legend"><i class="gym"></i> pesas <i class="aer"></i> natación o cardio · cada columna es una semana</p>';
}

function viewSummary() {
  if (!trained().length) return '<div class="card"><h3>Todavía no hay entrenamientos</h3><p>Anotá tu primera serie en Entrenar. Los reportes se arman solos.</p></div>' + tipsCard();
  const mon = weekStart(today()), w = weekStats(mon), p = weekStats(addDays(mon, -7));
  let h = '<div class="card"><h2>Esta semana</h2><div class="tiles">' +
    tile(w.days + '/' + days().length, 'días de pesas', 'la pasada: ' + p.days) +
    tile(w.sets, 'series', diff(w.sets, p.sets)) +
    tile(kilos(w.volume), 'volumen', 'la pasada: ' + kilos(p.volume)) +
    tile(w.records, 'récords') +
    tile(w.cardio + ' min', 'natación y cardio') +
    tile(streak(), 'semanas seguidas') + '</div><p class="note">La semana va de lunes a domingo. Volumen = kg × repeticiones (con mancuernas cuenta una).</p></div>';
  h += tipsCard();
  const weeks = Array.from({ length: 8 }, (_, i) => weekStats(addDays(mon, -7 * (7 - i))));
  const label = x => toDate(x.monday).getDate() + '/' + (toDate(x.monday).getMonth() + 1);
  h += '<div class="card"><h3>Series por semana</h3>' + bars(weeks.map(x => ({ v: x.sets, show: x.sets, label: label(x) })), 'Series por semana') +
    '<h3>Volumen por semana</h3>' + bars(weeks.map(x => ({ v: x.volume, show: Math.round(x.volume / 100) / 10 + 't', label: label(x) })), 'Volumen por semana') + '</div>';
  h += '<div class="card"><h3>Constancia</h3>' + calendar() + '</div>';
  h += '<div class="card"><h3>Informe para tu entrenador</h3><p class="note">El completo es un archivo con tu rutina, series, medidas y hábitos, para adjuntar en un chat. No lleva fotos. El resumen es texto corto de 4 semanas.</p><p class="row"><button type="button" class="primary" data-fullshare>Compartir completo</button><button type="button" data-fulldown>Descargarlo</button><button type="button" data-report>Copiar resumen</button></p><div id="reportOut"></div></div>';
  return h;
}
function tipsCard() {
  const tips = insights();
  if (!tips.length) return '';
  return '<div class="card"><h2>Lo que veo</h2>' + tips.map(x => '<p class="tip ' + x.kind + '">' + esc(x.text) + '</p>').join('') + '</div>';
}

function viewMuscles() {
  const mon = addDays(weekStart(today()), -7 * muscleWeek), w = weekStats(mon);
  const scale = Math.max(22, ...Object.values(w.muscles));
  let h = '<div class="card"><h2>Series por músculo</h2><p class="row"><button type="button" class="small" data-mweek="1">← Antes</button><strong>' + (muscleWeek === 0 ? 'Esta semana' : muscleWeek === 1 ? 'Semana pasada' : 'Semana del ' + nice(mon)) + '</strong><button type="button" class="small" data-mweek="-1"' + (muscleWeek === 0 ? ' disabled' : '') + '>Después →</button></p>';
  h += Object.entries(w.muscles).map(([k, v]) => {
    const state = v === 0 ? 'nada' : v < 10 ? 'poco' : v <= 20 ? 'en rango' : 'mucho';
    return '<div class="mrow"><span>' + MUSCLES[k] + '</span><b>' + fmt(v) + '</b><div class="mbar"><em style="left:' + 1000 / scale + '%;width:' + 1000 / scale + '%"></em><i class="' + (v >= 10 && v <= 20 ? 'ok' : '') + '" style="width:' + v / scale * 100 + '%"></i></div><small>' + state + '</small></div>';
  }).join('');
  h += '<p class="note">La franja marca 10 a 20 series. El músculo principal cuenta 1 serie y el que ayuda, media. Calentamiento y cardio no cuentan. El músculo de cada ejercicio se cambia en Rutina.</p></div>';
  return h;
}

function viewExercises() {
  const names = exNames(), ids = Object.keys(names);
  if (!ids.length) return '<div class="card"><p>Cuando anotes series, acá vas a ver la evolución y los récords de cada ejercicio.</p></div>';
  if (!ids.includes(histEx)) histEx = ids[0];
  const h1 = exHistory(histEx), hasE1 = h1.some(r => r.e1 > 0), hasW = h1.some(r => r.w > 0);
  const options = [['e1', '1RM estimado', hasE1], ['w', 'Peso máximo', hasW], ['volume', 'Volumen', hasW], ['reps', 'Máx. repeticiones', true]].filter(o => o[2]);
  if (!options.some(o => o[0] === metric)) metric = options[0][0];
  const best = k => Math.max(...h1.map(r => r[k]));
  const first = h1[0], last = h1[h1.length - 1];
  const change = first[metric] ? Math.round((last[metric] - first[metric]) / first[metric] * 100) : null;
  let h = '<div class="card"><h2>Ejercicios</h2><p><select id="histEx" aria-label="Ejercicio">' + ids.map(id => '<option value="' + id + '"' + (id === histEx ? ' selected' : '') + '>' + esc(names[id]) + '</option>').join('') + '</select></p>' +
    '<div class="tiles">' + (hasW ? tile(fmt(best('w')) + ' kg', 'peso récord') : '') + (hasE1 ? tile(fmt(Math.round(best('e1') * 10) / 10) + ' kg', '1RM estimado') : '') + tile(best('reps'), 'máx. repeticiones') + tile(h1.length, 'sesiones') + '</div>' +
    '<p class="chips">' + options.map(o => '<button type="button" class="small" data-metric="' + o[0] + '" aria-pressed="' + (o[0] === metric) + '">' + o[1] + '</button>').join('') + '</p>' +
    chart(h1.map(r => ({ d: r.date, v: Math.round(r[metric] * 10) / 10 })).filter(p => p.v > 0 || metric === 'reps'), { label: names[histEx] }) +
    (change !== null && h1.length > 1 ? '<p class="note">Desde la primera vez: <b class="' + (change > 0 ? 'up' : change < 0 ? 'warn' : '') + '">' + (change > 0 ? '+' : '') + change + ' %</b></p>' : '') +
    '<div class="scroll"><table><tr><th>Fecha</th><th>Series (kg × repeticiones)</th></tr>' +
    h1.slice().reverse().map(r => '<tr><td>' + nice(r.date) + '</td><td>' + r.sets.map(x => fmt(num(x.kg) || 0) + ' × ' + fmt(num(x.reps))).join(' · ') + (r.pain ? ' · <span class="warn">molestia</span>' : '') + '</td></tr>').join('') + '</table></div></div>';
  const rows = ids.map(id => ({ id, h: exHistory(id) })).filter(x => x.h.length);
  h += '<div class="card"><h3>Todos tus récords</h3><div class="scroll"><table><tr><th>Ejercicio</th><th>Mejor serie</th><th>1RM est.</th></tr>' + rows.map(x => {
    const sets = x.h.flatMap(r => r.sets.map(s => ({ kg: num(s.kg) || 0, reps: num(s.reps), e: e1(s) })));
    const top = sets.reduce((a, b) => (b.e > a.e || (b.e === a.e && (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps)))) ? b : a);
    return '<tr><td>' + esc(names[x.id]) + '</td><td>' + fmt(top.kg) + ' × ' + fmt(top.reps) + '</td><td>' + (top.e ? fmt(Math.round(top.e * 10) / 10) : '—') + '</td></tr>';
  }).join('') + '</table></div></div>';
  return h;
}

function viewSessions() {
  const all = sessions().slice().reverse();
  if (!all.length) return '<div class="card"><p>Todavía no hay entrenamientos.</p></div>';
  const names = exNames();
  return all.map(s => {
    const d = dayById(s.day), k = s.date + '_' + s.day, t = sessionTotals(s), min = minutesOf(s), rec = recordsOf(s);
    return '<div class="card"><h3>' + nice(s.date) + ' · ' + esc(d ? d.name : s.dayName) + (s.deload ? ' (descarga)' : '') + '</h3><p class="target">' + t.sets + ' series · ' + kilos(t.volume) + (min ? ' · ' + min + ' min' : '') + (rec.length ? ' · ' + rec.length + ' récord' + (rec.length > 1 ? 's' : '') : '') + '</p>' +
      '<details><summary>Ver detalle</summary>' + Object.entries(s.ex).filter(([, e]) => setCount(e)).map(([id, e]) => '<p class="last"><b>' + esc(names[id] || findEx(id)?.name || e.name) + '</b><br>' + (e.type === 'chk' ? setCount(e) + ' rondas' : done(e.sets).map(x => fmt(num(x.kg) || 0) + ' × ' + fmt(num(x.reps))).join(' · ')) + '</p>').join('') + '</details>' +
      '<p class="row">' + (d ? '<button type="button" class="small" data-open="' + k + '">Editar</button>' : '') + '<button type="button" class="small danger" data-delsession="' + k + '">Borrar</button></p></div>';
  }).join('');
}

function viewProgress() {
  const tabs = [['resumen', 'Resumen'], ['musculos', 'Músculos'], ['ejercicios', 'Ejercicios'], ['sesiones', 'Sesiones']];
  return '<div class="seg">' + tabs.map(([k, l]) => '<button type="button" data-pview="' + k + '" aria-pressed="' + (k === pview) + '">' + l + '</button>').join('') + '</div>' +
    (pview === 'resumen' ? viewSummary() : pview === 'musculos' ? viewMuscles() : pview === 'ejercicios' ? viewExercises() : viewSessions());
}
