'use strict';
/* "Diario" (daily habits) and "Cuerpo" (measures and progress photos). */
/* key, label, unit, group (scale or tape), how to measure */
const BODY = [
  ['weight', 'Peso', 'kg', 'balanza'], ['fat', 'Grasa', '%', 'balanza'], ['muscle', 'Músculo esquelético', 'kg', 'balanza'], ['visceral', 'Grasa visceral', '', 'balanza'],
  ['neck', 'Cuello', 'cm', 'cinta', 'Debajo de la nuez, mirando al frente.'],
  ['shoulders', 'Hombros', 'cm', 'cinta', 'Por la parte más ancha, rodeando los deltoides, brazos relajados. Ayuda que mida otra persona.'],
  ['chest', 'Pecho', 'cm', 'cinta', 'A la altura de los pezones, después de soltar el aire normalmente.'],
  ['arm', 'Brazo der.', 'cm', 'cinta', 'Bíceps contraído, en la parte más gruesa.'],
  ['arm_l', 'Brazo izq.', 'cm', 'cinta', 'Igual que el derecho.'],
  ['forearm', 'Antebrazo', 'cm', 'cinta', 'Parte más gruesa, con el brazo extendido y el puño cerrado.'],
  ['waist', 'Cintura', 'cm', 'cinta', 'A la altura del ombligo, sin meter la panza.'],
  ['hip', 'Cadera', 'cm', 'cinta', 'Por la parte más ancha de los glúteos, pies juntos.'],
  ['thigh', 'Muslo der.', 'cm', 'cinta', 'A mitad de camino entre la ingle y la rodilla, de pie y relajado.'],
  ['thigh_l', 'Muslo izq.', 'cm', 'cinta', 'Igual que el derecho.'],
  ['calf', 'Pantorrilla der.', 'cm', 'cinta', 'Parte más gruesa, de pie con el peso en las dos piernas.'],
  ['calf_l', 'Pantorrilla izq.', 'cm', 'cinta', 'Igual que la derecha.']
];
const HABITS = [
  ['sleep', 'Sueño (horas)', 'decimal'], ['steps', 'Pasos', 'numeric'], ['cardio', 'Cardio (minutos)', 'numeric'],
  ['swim', 'Natación (minutos)', 'numeric'], ['drinks', 'Tragos de alcohol', 'numeric'], ['protein', 'Proteína (gramos)', 'numeric'],
  ['energy', 'Energía (1 a 5)', 'numeric'], ['pain', 'Dolor o molestia (0 a 10)', 'numeric']
];
let diaryDate = '', bodyMetric = 'waist', photoA = '', photoB = '', photoPose = 'frente';
const medidas = () => Object.entries(S.measures).map(([d, m]) => Object.assign({ date: d }, m)).sort((a, b) => a.date < b.date ? -1 : 1);

/* ---------- diary ---------- */
const proteinOk = l => !!(l && (l.proteinOk || (l.protein && S.profile.protein && l.protein >= S.profile.protein * 0.9)));
function viewDiary() {
  const l = S.log[diaryDate] || {}, g = S.profile;
  let h = '<div class="row"><label for="ddate">Día</label><input type="date" id="ddate" value="' + diaryDate + '"></div>' +
    '<div class="card"><h2>Cómo fue el día</h2><div class="fields">' +
    HABITS.map(([k, label, mode]) => '<label>' + label + '<input type="text" inputmode="' + mode + '" id="h_' + k + '" data-habit="' + k + '" value="' + fmt(l[k]) + '" autocomplete="off"></label>').join('') + '</div>' +
    '<label class="check"><input type="checkbox" id="h_proteinOk" data-habit="proteinOk" ' + (l.proteinOk ? 'checked' : '') + '> Llegué a mi proteína' + (g.protein ? ' (' + g.protein + ' g)' : '') + '</label>' +
    '<label class="check"><input type="checkbox" id="h_creatine" data-habit="creatine" ' + (l.creatine ? 'checked' : '') + '> Tomé creatina</label>' +
    '<p class="note">Completá solo lo que quieras. Se guarda solo.</p></div>';
  const list = Array.from({ length: 7 }, (_, i) => addDays(diaryDate, i - 6));
  const row = (label, f) => '<tr><th>' + label + '</th>' + list.map(d => '<td>' + f(S.log[d] || {}) + '</td>').join('') + '</tr>';
  h += '<div class="card"><h3>Los últimos 7 días</h3><div class="scroll"><table class="week"><tr><th></th>' + list.map(d => '<th>' + WD[toDate(d).getDay()] + '</th>').join('') + '</tr>' +
    row('Sueño', x => fmt(x.sleep)) + row('Pasos', x => x.steps ? fmt(Math.round(x.steps / 100) / 10) + 'k' : '') + row('Cardio', x => (x.cardio || 0) + (x.swim || 0) || '') +
    row('Tragos', x => fmt(x.drinks)) + row('Prot.', x => proteinOk(x) ? '✓' : '') + row('Creat.', x => x.creatine ? '✓' : '') + row('Dolor', x => fmt(x.pain)) + '</table></div></div>';
  const month = Object.entries(S.log).filter(([d]) => d > addDays(today(), -28)).map(([, v]) => v);
  if (month.length) {
    const vals = k => month.map(x => x[k]).filter(v => v !== null && v !== undefined);
    const mean = (k, r) => vals(k).length ? fmt(Math.round(avg(vals(k)) * r) / r) : '—';
    h += '<div class="card"><h3>Promedios de 4 semanas</h3><div class="tiles">' +
      tile(mean('sleep', 10), 'horas de sueño', 'meta ' + fmt(g.sleep)) + tile(mean('steps', 1), 'pasos', 'meta ' + g.steps) +
      tile(month.filter(proteinOk).length, 'días con proteína', 'de ' + month.length + ' anotados') + tile(month.filter(x => x.creatine).length, 'días con creatina') +
      tile(mean('energy', 10), 'energía') + tile(mean('pain', 10), 'dolor') + '</div></div>';
  }
  return h;
}
function setHabit(el) {
  const k = el.dataset.habit, l = S.log[diaryDate] || {};
  if (el.type === 'checkbox') l[k] = el.checked; else l[k] = num(el.value);
  if (Object.values(l).some(v => v !== null && v !== false && v !== undefined)) S.log[diaryDate] = l; else delete S.log[diaryDate];
  save();
}

/* ---------- weekly check: weight and waist decide whether to touch the calories ---------- */
function checkIn() {
  const t = today(), g = S.profile, weight = series('weight'), waist = series('waist');
  const mean = (a, b) => avg(weight.filter(x => x.d > addDays(t, -a) && x.d <= addDays(t, -b)).map(x => x.v));
  const r = { week: mean(7, 0), before: mean(14, 7), rate: null, waist: null, dWaist: null, delta: 0, kind: 'info', ready: false, notes: [], text: '' };
  const recent = weight.filter(x => x.d > addDays(t, -29)), last = recent[recent.length - 1];
  if (last && last.d >= addDays(t, -10) && recent.length >= 4) r.rate = trend(recent, 28);
  const end = waist[waist.length - 1];
  if (end && end.d >= addDays(t, -21)) {
    r.waist = end.v;
    const days = x => (toDate(end.d) - toDate(x.d)) / 864e5;
    /* compare with the measurement closest to four weeks earlier */
    const ref = waist.filter(x => days(x) >= 14 && days(x) <= 49).sort((a, b) => Math.abs(days(a) - 28) - Math.abs(days(b) - 28))[0];
    if (ref) r.dWaist = Math.round((end.v - ref.v) * 10) / 10;
  }
  if (r.rate === null || r.dWaist === null) {
    r.text = 'Para saber si conviene cambiar las calorías necesito ' + [r.rate === null ? 'tu peso al levantarte 2 o 3 veces por semana durante 2 semanas' : '', r.dWaist === null ? 'la cintura medida dos veces, con 2 semanas de diferencia' : ''].filter(Boolean).join(' y ') + '.';
    return r;
  }
  r.ready = true;
  const pct = r.rate / last.v * 100, kilo = fmt(Math.abs(Math.round(r.rate * 100) / 100)), cutting = S.goal && r.waist > S.goal;
  const say = (kind, delta, text) => { r.kind = kind; r.delta = delta; r.text = text; };
  const since = g.kcalAt ? Math.floor((Date.now() - g.kcalAt) / 864e5) : null;
  if (since !== null && since < 14) say('info', 0, 'Cambiaste las calorías hace ' + since + (since === 1 ? ' día' : ' días') + ': esperá a cumplir 14 antes de tocarlas de nuevo.');
  else if (pct < -0.8) say('warn', 200, 'Bajás rápido (' + kilo + ' kg por semana) y así se pierde músculo.');
  else if (cutting) {
    if (r.dWaist <= -0.5) say('good', 0, 'La cintura bajó ' + fmt(-r.dWaist) + ' cm: vas bien, no cambies nada.');
    else if (r.dWaist >= 1 || pct > 0.25) say('warn', -200, 'El peso o la cintura están subiendo.');
    else if (pct <= -0.2) say('good', 0, 'El peso baja a buen ritmo. La cintura suele tardar un poco más: no cambies nada.');
    else if ((toDate(last.d) - toDate(recent[0].d)) / 864e5 >= 20) say('warn', -200, 'Peso y cintura sin cambios hace 3 semanas.');
    else say('info', 0, 'Todavía es pronto para decidir: seguí igual una semana más.');
  } else {
    if (r.dWaist >= 1.5 || pct > 0.5) say('warn', -150, 'Estás subiendo rápido: buena parte sería grasa.');
    else if (pct < 0.05) say('warn', 150, 'El peso no sube, y para ganar músculo suele hacer falta comer un poco más.');
    else say('good', 0, 'Subís a un ritmo parejo: no cambies nada.');
  }
  if (r.delta) {
    const floor = Math.round(last.v * 22 / 50) * 50;
    if (r.delta < 0 && g.kcal && g.kcal + r.delta < floor) { r.delta = 0; r.text += ' Ya estás en pocas calorías: no bajes más, sumá pasos o cardio y consultalo con un nutricionista.'; }
    else r.text += g.kcal ? ' Probá pasar de ' + g.kcal + ' a ' + (g.kcal + r.delta) + ' kcal por día.' : ' Probá con unas ' + Math.abs(r.delta) + ' kcal ' + (r.delta > 0 ? 'más' : 'menos') + ' por día.';
  }
  /* things that explain a stall better than the calorie number */
  const log = Object.entries(S.log).filter(([d]) => d > addDays(t, -14)).map(([, v]) => v);
  const sleep = log.map(x => x.sleep).filter(v => v !== null && v !== undefined);
  if (sleep.length >= 4 && avg(sleep) < g.sleep - 0.5) r.notes.push('Dormiste ' + fmt(Math.round(avg(sleep) * 10) / 10) + ' h de promedio: eso frena el progreso.');
  const food = log.filter(x => x.proteinOk || x.protein);
  if (food.length >= 5 && food.filter(proteinOk).length < food.length * 0.6) r.notes.push('Llegaste a la proteína ' + food.filter(proteinOk).length + ' de ' + food.length + ' días anotados.');
  const drinks = Object.entries(S.log).filter(([d]) => d > addDays(t, -7)).reduce((a, [, v]) => a + (v.drinks || 0), 0);
  if (drinks > g.drinks) r.notes.push('En 7 días tomaste ' + fmt(drinks) + ' tragos; tu tope es ' + fmt(g.drinks) + '.');
  return r;
}
function checkCard() {
  const c = checkIn(), now = (S.measures[today()] || {}).weight, sign = v => (v > 0 ? '+' : '') + fmt(Math.round(v * 100) / 100);
  let tiles = '';
  if (c.week !== null) tiles += tile(fmt(Math.round(c.week * 10) / 10) + ' kg', 'peso, promedio de 7 días', c.before === null ? '' : sign(Math.round((c.week - c.before) * 10) / 10) + ' kg vs. la anterior');
  if (c.rate !== null) tiles += tile(sign(c.rate) + ' kg', 'por semana', 'tendencia de 4 semanas');
  if (c.waist !== null) tiles += tile(fmt(c.waist) + ' cm', 'cintura', c.dWaist === null ? '' : sign(c.dWaist) + ' cm');
  return '<div class="card"><h2>Chequeo semanal</h2>' + (tiles ? '<div class="tiles">' + tiles + '</div>' : '') +
    '<p class="tip ' + c.kind + '">' + esc(c.text) + '</p>' + c.notes.map(n => '<p class="tip warn">' + esc(n) + '</p>').join('') +
    (c.delta ? '<p><button type="button" data-kcaldone="' + c.delta + '">Ya apliqué el cambio</button></p>' : '') +
    '<p class="row"><label for="wtoday">Peso de hoy (kg)</label><input type="text" inputmode="decimal" id="wtoday" size="6" autocomplete="off" value="' + fmt(now) + '"><button type="button" class="primary" data-weigh>Guardar peso</button></p>' +
    '<p class="note">Pesate al levantarte, después del baño y sin desayunar. Un día suelto no dice nada: cuenta el promedio. La cinta puede variar 1 cm de una medición a otra. Es una guía general, no reemplaza a un nutricionista.</p></div>';
}

/* ---------- body ---------- */
function viewBody() {
  const m = medidas(), has = BODY.filter(([k]) => series(k).length), h_ = S.profile.height;
  let h = checkCard();
  const latest = k => { const s = series(k); return s.length ? s[s.length - 1].v : null; };
  const change = (k, unit) => { const s = series(k); if (s.length < 2) return ''; const d = Math.round((s[s.length - 1].v - s[0].v) * 10) / 10; return (d > 0 ? '+' : '') + fmt(d) + ' ' + unit + ' desde ' + nice(s[0].d); };
  if (has.length) {
    const weight = latest('weight'), waist = latest('waist'), fat = latest('fat');
    h += '<div class="card"><h2>Hoy estás así</h2><div class="tiles">' + has.filter(x => x[3] === 'balanza' || x[0] === 'waist').map(([k, label, unit]) => tile(fmt(latest(k)) + (unit ? ' ' + unit : ''), label.toLowerCase(), change(k, unit))).join('');
    if (weight && h_) h += tile(fmt(Math.round(weight / (h_ / 100) ** 2 * 10) / 10), 'IMC');
    if (waist && h_) h += tile(fmt(Math.round(waist / h_ * 100) / 100), 'cintura / altura', 'ideal: menos de 0,5');
    if (weight && fat) h += tile(fmt(Math.round(weight * fat / 100 * 10) / 10) + ' kg', 'masa grasa') + tile(fmt(Math.round(weight * (100 - fat) / 100 * 10) / 10) + ' kg', 'masa magra');
    h += '</div>' + (fat || latest('muscle') ? '<p class="note">Grasa y músculo de balanza casera son aproximados: mirá la tendencia de meses.</p>' : '') + '</div>';
    if (!has.some(([k]) => k === bodyMetric)) bodyMetric = has[0][0];
    const wt = trend(series('weight'), 28);
    h += '<div class="card"><h2>Evolución</h2><p class="chips">' + has.map(([k, label]) => '<button type="button" class="small" data-bmetric="' + k + '" aria-pressed="' + (k === bodyMetric) + '">' + label + '</button>').join('') + '</p>' +
      chart(series(bodyMetric), { goal: bodyMetric === 'waist' ? S.goal : null, label: 'Evolución de medidas' }) +
      (bodyMetric === 'weight' && wt !== null ? '<p class="note">Tendencia: ' + (wt > 0 ? '+' : '') + fmt(Math.round(wt * 100) / 100) + ' kg por semana.</p>' : '') +
      (bodyMetric === 'waist' && S.goal && waist ? '<p class="note">' + (waist > S.goal ? 'Faltan ' + fmt(waist - S.goal) + ' cm para tu meta de ' + fmt(S.goal) + '.' : 'Llegaste a tu meta de ' + fmt(S.goal) + ' cm.') + '</p>' : '') + '</div>';
    const tape = has.filter(x => x[3] === 'cinta');
    if (tape.length) h += '<div class="card"><h3>Medidas con cinta</h3><div class="scroll"><table><tr><th></th><th>Primera</th><th>Última</th><th>Cambio</th></tr>' +
      tape.map(([k, label]) => {
        const v = series(k), d = Math.round((v[v.length - 1].v - v[0].v) * 10) / 10;
        return '<tr><th>' + label + '</th><td>' + fmt(v[0].v) + '</td><td>' + fmt(v[v.length - 1].v) + '</td><td>' + (v.length < 2 ? '—' : (d > 0 ? '+' : '') + fmt(d) + ' cm') + '</td></tr>';
      }).join('') + '</table></div></div>';
  }
  const field = ([k, label, unit]) => { const last = latest(k); return '<label>' + label + (unit ? ' (' + unit + ')' : '') + '<input type="text" inputmode="decimal" id="m_' + k + '" autocomplete="off"' + (last === null ? '' : ' placeholder="antes ' + fmt(last) + '"') + '></label>'; };
  h += '<div class="card"><h2>Anotar medidas</h2><form id="mform"><div class="fields"><label class="wide">Fecha<input type="date" id="mdate" value="' + today() + '"></label></div>' +
    '<h3>Con cinta métrica</h3><div class="fields">' + BODY.filter(x => x[3] === 'cinta').map(field).join('') + '</div>' +
    '<h3>De la balanza</h3><div class="fields">' + BODY.filter(x => x[3] === 'balanza').map(field).join('') + '</div>' +
    '<details><summary>Cómo medirte</summary><p>A la mañana, en ayunas, antes de entrenar y siempre igual. La cinta apoyada en la piel, sin apretar. Cada 2 a 4 semanas alcanza.</p><ul>' +
    BODY.filter(x => x[4]).map(x => '<li><b>' + x[1] + ':</b> ' + x[4] + '</li>').join('') + '</ul></details>' +
    '<p class="note">Completá las que tengas.</p><button class="primary" type="submit">Guardar medidas</button> <span id="mmsg" class="note" role="status"></span></form></div>';
  h += '<div class="card"><h3>Meta de cintura</h3><p class="row"><input type="text" inputmode="decimal" id="goal" size="5" value="' + fmt(S.goal) + '" aria-label="Meta de cintura en centímetros"> cm (vacío = sin meta)</p></div>';
  h += '<div class="card" id="photos"><h2>Fotos de progreso</h2><p class="note">Quedan solo en este teléfono. Una vez por mes, misma luz, misma distancia y relajado.</p>' +
    '<p class="chips">' + ['frente', 'perfil', 'espalda'].map(p => '<button type="button" class="small" data-pose="' + p + '" aria-pressed="' + (p === photoPose) + '">' + p[0].toUpperCase() + p.slice(1) + '</button>').join('') + '</p>' +
    '<p><button type="button" class="primary" data-addphoto>Agregar foto de ' + photoPose + '</button></p><div id="photoView"></div></div>';
  if (m.length) h += '<div class="card"><h3>Registros</h3><div class="scroll"><table><tr><th>Fecha</th><th>Medidas</th><th></th></tr>' +
    m.slice().reverse().map(x => '<tr><td>' + nice(x.date) + '<br>' + x.date.slice(0, 4) + '</td><td>' + BODY.filter(([k]) => x[k] !== null && x[k] !== undefined).map(([k, label, unit]) => label.toLowerCase() + ' ' + fmt(x[k]) + (unit ? ' ' + unit : '')).join(' · ') + '</td><td><button type="button" class="small danger" data-delmeasure="' + x.date + '">Borrar</button></td></tr>').join('') + '</table></div></div>';
  return h;
}
function submitMeasures() {
  const d = $('mdate').value, got = BODY.map(([k]) => [k, num($('m_' + k).value)]).filter(([, v]) => v !== null);
  if (!isDate(d) || !got.length) { $('mmsg').textContent = 'Poné la fecha y al menos una medida.'; return; }
  S.measures[d] = Object.assign({}, S.measures[d], Object.fromEntries(got));
  save(); document.activeElement?.blur(); render(); $('mmsg').textContent = 'Guardado.';
}

/* ---------- photos (IndexedDB: too big for localStorage) ---------- */
let photoDb = null;
function openPhotos() {
  if (!photoDb) photoDb = new Promise((ok, fail) => {
    const r = indexedDB.open('gym_fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => { photoDb = null; fail(r.error); };
  });
  return photoDb;
}
async function photoTx(mode, work) {
  const db = await openPhotos();
  return new Promise((ok, fail) => {
    const t = db.transaction('photos', mode), req = work(t.objectStore('photos'));
    t.oncomplete = () => ok(req && req.result); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error);
  });
}
const allPhotos = async () => { try { return (await photoTx('readonly', s => s.getAll())) || []; } catch (e) { return []; } };
const validPhoto = p => p && isDate(p.date) && ['frente', 'perfil', 'espalda'].includes(p.pose) && typeof p.data === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.data) && p.data.length < 2e6;
const savePhoto = p => photoTx('readwrite', s => s.put({ id: cleanId(p.id) || newId('ph'), date: p.date, pose: p.pose, data: p.data }));

async function addPhoto(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  await savePhoto({ date: today(), pose: photoPose, data: c.toDataURL('image/jpeg', 0.82) });
}
async function paintPhotos() {
  const box = $('photoView'); if (!box) return;
  const list = (await allPhotos()).filter(p => p.pose === photoPose).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  if (!document.body.contains(box)) return;
  if (!list.length) { box.innerHTML = '<p class="note">Todavía no hay fotos de ' + photoPose + '.</p>'; return; }
  const ids = list.map(p => p.id);
  if (!ids.includes(photoA)) photoA = ids[0];
  if (!ids.includes(photoB)) photoB = ids[ids.length - 1];
  const side = (which, id, label) => {
    const p = list.find(x => x.id === id);
    return '<figure><figcaption>' + label + ' <select id="photo' + which + '" aria-label="Foto ' + label + '">' + list.map(x => '<option value="' + x.id + '"' + (x.id === id ? ' selected' : '') + '>' + nice(x.date) + ' ' + x.date.slice(0, 4) + '</option>').join('') + '</select></figcaption><img alt="Foto del ' + nice(p.date) + '" src="' + p.data + '"><button type="button" class="small danger" data-delphoto="' + p.id + '">Borrar</button></figure>';
  };
  box.innerHTML = '<div class="compare">' + side('A', photoA, 'Antes') + (list.length > 1 ? side('B', photoB, 'Después') : '') + '</div>';
}
