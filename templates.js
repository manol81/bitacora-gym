'use strict';
/* Starting routines. Everything here can be edited inside the app. */
const TEMPLATES = (() => {
  const KG = 'kg en la máquina', MANC = 'kg por mancuerna', BARRA = 'kg totales con la barra';
  const E = (id, name, sets, lo, hi, rest, step, unit, extra) =>
    Object.assign({ id, name, type: 'kg', sets, lo, hi, rest, step, max: 0, unit, note: '' }, extra || {});
  const D = (id, name, weekday, ex) => ({ id, name, place: 'Gimnasio', weekday, ex });

  const prensa = () => E('prensa', 'Prensa', 3, 10, 15, 150, 10, 'kg en discos');
  const lat = () => E('laterales', 'Elevaciones laterales', 3, 12, 20, 60, 1, MANC);
  const femoral = () => E('curl_femoral', 'Curl femoral', 3, 10, 12, 90, 5, KG);
  const gemelos = () => E('gemelos', 'Gemelos', 4, 10, 15, 75, 5, KG);
  const banca = () => E('banca', 'Press banca', 4, 6, 10, 180, 2.5, BARRA);
  const jalon = () => E('jalon', 'Jalón al pecho', 4, 6, 10, 150, 5, KG);
  const inclinado = () => E('inclinado', 'Press inclinado con mancuernas', 3, 8, 12, 120, 2, MANC);
  const remo = () => E('remo', 'Remo con pecho apoyado', 3, 8, 12, 120, 5, KG);
  const hombro = () => E('press_hombro', 'Press de hombros sentado', 3, 8, 12, 120, 2, MANC);
  const curl = () => E('curl', 'Curl de bíceps', 3, 10, 12, 60, 1, MANC);
  const triceps = () => E('triceps', 'Tríceps en polea', 3, 10, 12, 60, 2.5, KG);
  const sentadilla = () => E('sentadilla', 'Sentadilla', 4, 6, 10, 180, 5, BARRA);
  const rumano = () => E('peso_muerto_rumano', 'Peso muerto rumano', 3, 8, 10, 150, 5, BARRA);
  const plancha = () => ({ id: 'plancha', name: 'Plancha', type: 'chk', sets: 3, lo: 0, hi: 0, rest: 60, step: 0, max: 0, unit: '', note: '20 a 40 segundos por ronda' });

  return {
    cuatro: {
      label: '4 días: torso y piernas',
      days: () => [
        D('d1', 'Piernas A', 'Lun', [sentadilla(), prensa(), femoral(), gemelos(), lat(), plancha()]),
        D('d2', 'Torso A', 'Mié', [banca(), jalon(), inclinado(), remo(), hombro(), curl(), triceps()]),
        D('d3', 'Piernas B', 'Vie', [rumano(), E('bulgara', 'Sentadilla búlgara', 3, 8, 12, 120, 2, MANC, { note: 'Repeticiones por pierna' }), E('hip_thrust', 'Hip thrust', 3, 8, 12, 150, 5, BARRA), femoral(), gemelos(), lat()]),
        D('d4', 'Torso B', 'Sáb', [E('dominadas', 'Dominadas', 4, 5, 10, 150, 2.5, 'kg de lastre (0 = sin peso)', { type: 'pc' }), inclinado(), remo(), hombro(), lat(), curl(), triceps()])
      ]
    },
    tres: {
      label: '3 días: cuerpo completo',
      days: () => [
        D('d1', 'Día A', 'Lun', [sentadilla(), banca(), remo(), lat(), curl(), plancha()]),
        D('d2', 'Día B', 'Mié', [rumano(), hombro(), jalon(), prensa(), triceps(), gemelos()]),
        D('d3', 'Día C', 'Vie', [prensa(), inclinado(), remo(), femoral(), lat(), curl(), triceps()])
      ]
    },
    vacia: {
      label: 'Empezar de cero',
      days: () => [D('d1', 'Día 1', '', [])]
    }
  };
})();
