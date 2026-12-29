'use strict';
/* "Diario" (daily habits) and "Cuerpo" (measures and progress photos). */
const BODY = [
  ['weight', 'Peso', 'kg'], ['waist', 'Cintura', 'cm'], ['fat', 'Grasa', '%'], ['muscle', 'Músculo esquelético', 'kg'],
  ['visceral', 'Grasa visceral', ''], ['chest', 'Pecho', 'cm'], ['arm', 'Brazo', 'cm'], ['thigh', 'Muslo', 'cm'], ['hip', 'Cadera', 'cm']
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

/* ---------- body ---------- */
function viewBody() {
  const m = medidas(), has = BODY.filter(([k]) => series(k).length), h_ = S.profile.height;
  let h = '';
  const latest = k => { const s = series(k); return s.length ? s[s.length - 1].v : null; };
  const change = (k, unit) => { const s = series(k); if (s.length < 2) return ''; const d = Math.round((s[s.length - 1].v - s[0].v) * 10) / 10; return (d > 0 ? '+' : '') + fmt(d) + ' ' + unit + ' desde ' + nice(s[0].d); };
  if (has.length) {
    const weight = latest('weight'), waist = latest('waist'), fat = latest('fat');
    h += '<div class="card"><h2>Hoy estás así</h2><div class="tiles">' + has.map(([k, label, unit]) => tile(fmt(latest(k)) + (unit ? ' ' + unit : ''), label.toLowerCase(), change(k, unit))).join('');
    if (weight && h_) h += tile(fmt(Math.round(weight / (h_ / 100) ** 2 * 10) / 10), 'IMC');
    if (waist && h_) h += tile(fmt(Math.round(waist / h_ * 100) / 100), 'cintura / altura', 'ideal: menos de 0,5');
    if (weight && fat) h += tile(fmt(Math.round(weight * fat / 100 * 10) / 10) + ' kg', 'masa grasa') + tile(fmt(Math.round(weight * (100 - fat) / 100 * 10) / 10) + ' kg', 'masa magra');
    h += '</div>' + (fat || latest('muscle') ? '<p class="note">Grasa y músculo de balanza casera son aproximados: mirá la tendencia de meses.</p>' : '') + '</div>';
    if (!has.some(([k]) => k === bodyMetric)) bodyMetric = has[0][0];
    const wt = trend(series('weight'), 35);
    h += '<div class="card"><h2>Evolución</h2><p class="chips">' + has.map(([k, label]) => '<button type="button" class="small" data-bmetric="' + k + '" aria-pressed="' + (k === bodyMetric) + '">' + label + '</button>').join('') + '</p>' +
      chart(series(bodyMetric), { goal: bodyMetric === 'waist' ? S.goal : null, label: 'Evolución de medidas' }) +
      (bodyMetric === 'weight' && wt !== null ? '<p class="note">Tendencia: ' + (wt > 0 ? '+' : '') + fmt(Math.round(wt * 100) / 100) + ' kg por semana.</p>' : '') +
      (bodyMetric === 'waist' && S.goal && waist ? '<p class="note">' + (waist > S.goal ? 'Faltan ' + fmt(waist - S.goal) + ' cm para tu meta de ' + fmt(S.goal) + '.' : 'Llegaste a tu meta de ' + fmt(S.goal) + ' cm.') + '</p>' : '') + '</div>';
  }
  h += '<div class="card"><h2>Anotar medidas</h2><form id="mform"><div class="fields"><label class="wide">Fecha<input type="date" id="mdate" value="' + today() + '"></label>' +
    BODY.map(([k, label, unit]) => '<label>' + label + (unit ? ' (' + unit + ')' : '') + '<input type="text" inputmode="decimal" id="m_' + k + '" autocomplete="off"></label>').join('') +
    '</div><p class="note">Completá las que tengas. Cintura a la altura del ombligo; peso al levantarte.</p><button class="primary" type="submit">Guardar medidas</button> <span id="mmsg" class="note" role="status"></span></form></div>';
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
