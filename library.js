'use strict';
/* Exercise knowledge: which muscle each one trains, how to do it, and short articles. */
const MUSCLES = {
  pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps',
  cuadriceps: 'Cuádriceps', isquios: 'Isquiotibiales', gluteos: 'Glúteos', gemelos: 'Gemelos', core: 'Abdomen y core'
};

/* First match wins, so the specific names go before the general ones. */
const PATTERNS = [
  { re: /rotaci[oó]n/, m: '', s: [], how: ['Codo pegado al cuerpo, a 90 grados.', 'Girá el antebrazo hacia afuera despacio, con poco peso.'], avoid: 'Separar el codo del cuerpo.' },
  { re: /bici|el[ií]ptica|cardio|caminata|cinta/, m: '', s: [] },
  { re: /gemelo|pantorrilla|talones/, m: 'gemelos', s: [], how: ['Bajá hasta estirar bien la pantorrilla.', 'Subí lo más alto que puedas y pausá un segundo.'], avoid: 'Rebotar abajo.' },
  { re: /plancha/, m: 'core', s: [], how: ['Codos bajo los hombros, cola apretada.', 'Cuerpo en línea recta, respirando.'], avoid: 'Hundir la cintura. Si se hunde, terminó la serie.' },
  { re: /bird ?dog/, m: 'core', s: ['gluteos'], how: ['En cuatro apoyos, estirá brazo y pierna contrarios.', 'La cadera no gira; pausa de 2 segundos.'], avoid: 'Arquear la espalda al estirar la pierna.' },
  { re: /dead ?bug/, m: 'core', s: [], how: ['Boca arriba, zona lumbar apoyada en el piso.', 'Bajá brazo y pierna contrarios soltando el aire.'], avoid: 'Despegar la cintura del piso.' },
  { re: /pallof/, m: 'core', s: [], how: ['De costado a la polea, manos al pecho.', 'Estirá los brazos sin dejar que el cuerpo gire.'], avoid: 'Rotar el tronco hacia la polea.' },
  { re: /crunch|abdominal|elevaci[oó]n(es)? de piernas/, m: 'core', s: [], how: ['Movimiento corto y controlado.', 'Soltá el aire al contraer.'], avoid: 'Tirar con el cuello o con impulso.' },
  { re: /curl (femoral|de isquio|nordico|nórdico)|femoral|isquio/, m: 'isquios', s: [], how: ['Cadera pegada al apoyo.', 'Flexioná a fondo y bajá en 2 o 3 segundos.'], avoid: 'Levantar la cadera para ayudarte.' },
  { re: /extensi[oó]n de cadera|hiperextensi/, m: 'gluteos', s: ['isquios'], how: ['El movimiento sale de la cadera, con la espalda neutra.', 'Subí hasta quedar en línea, no más.'], avoid: 'Arquear la zona lumbar arriba.' },
  { re: /extensi[oó]n(es)? de (cu[aá]driceps|pierna|rodilla)|sill[oó]n de cu[aá]driceps/, m: 'cuadriceps', s: [], how: ['Rodilla alineada con el eje de la máquina.', 'Extendé del todo y bajá lento.'], avoid: 'Patear con impulso.' },
  { re: /peso muerto rumano|rumano|buenos d[ií]as/, m: 'isquios', s: ['gluteos'], how: ['Cadera hacia atrás, rodillas apenas flexionadas.', 'La barra o mancuernas rozan las piernas.', 'Bajá hasta donde la espalda siga recta.'], avoid: 'Redondear la espalda para llegar más abajo.' },
  { re: /peso muerto/, m: 'isquios', s: ['gluteos', 'espalda'], how: ['Barra pegada al cuerpo, pecho arriba.', 'Empujá el piso con las piernas.'], avoid: 'Redondear la espalda.' },
  { re: /hip thrust|puente de gl[uú]teo/, m: 'gluteos', s: ['isquios'], how: ['Espalda alta en el banco, mentón hacia el pecho.', 'Subí hasta alinear hombros, cadera y rodillas y apretá.'], avoid: 'Arquear la zona lumbar para subir más.' },
  { re: /b[uú]lgara|zancada|estocada|step|subida al banco/, m: 'cuadriceps', s: ['gluteos'], how: ['Pie de adelante entero apoyado.', 'Bajá recto, tronco apenas inclinado.'], avoid: 'Que la rodilla se vaya hacia adentro.' },
  { re: /hack|prensa/, m: 'cuadriceps', s: ['gluteos'], how: ['Espalda y cola apoyadas todo el recorrido.', 'Bajá controlado hasta donde la cola no se despegue.', 'Empujá con todo el pie sin trabar las rodillas.'], avoid: 'Bajar tanto que se redondee la zona lumbar.' },
  { re: /sentadilla|squat|goblet/, m: 'cuadriceps', s: ['gluteos'], how: ['Aire adentro y abdomen firme antes de bajar.', 'Rodillas en la dirección de los pies.'], avoid: 'Perder la curva natural de la espalda abajo.' },
  { re: /aducc|aductor/, m: 'gluteos', s: [], how: ['Movimiento lento en todo el recorrido.'], avoid: 'Usar impulso.' },
  { re: /abducc|abductor|patada de gl/, m: 'gluteos', s: [], how: ['Abrí controlado y pausá un segundo.'], avoid: 'Usar impulso.' },
  { re: /face ?pull/, m: 'hombros', s: ['espalda'], how: ['Soga a la altura de la cara.', 'Tirá separando las manos, codos altos.'], avoid: 'Echar el cuerpo atrás para mover más peso.' },
  { re: /p[aá]jaro|posterior|reverse|invertid/, m: 'hombros', s: ['espalda'], how: ['Pecho apoyado, codos apenas flexionados.', 'Abrí hasta la línea de los hombros.'], avoid: 'Encoger los hombros.' },
  { re: /lateral|frontal|vuelo/, m: 'hombros', s: [], how: ['Codos apenas flexionados, subí hasta la altura del hombro.', 'Bajá en 2 o 3 segundos.'], avoid: 'Balancear el cuerpo.' },
  { re: /militar|press (de )?hombro|arnold/, m: 'hombros', s: ['triceps'], how: ['Con respaldo y abdomen firme.', 'Bajá hasta la altura del mentón u orejas y empujá arriba.'], avoid: 'Arquear la espalda contra el respaldo.' },
  { re: /franc[eé]s|tr[ií]ceps|rompecr/, m: 'triceps', s: [], how: ['Codos quietos; se mueve solo el antebrazo.', 'Extendé del todo y volvé hasta estirar.'], avoid: 'Abrir los codos.' },
  { re: /curl/, m: 'biceps', s: [], how: ['Codos quietos al costado del cuerpo.', 'Subí sin balanceo y bajá hasta estirar.'], avoid: 'Ayudarte con la cadera.' },
  { re: /remo/, m: 'espalda', s: ['biceps'], how: ['Pecho apoyado o espalda firme.', 'Llevá los codos atrás y juntá las escápulas.', 'Volvé estirando del todo.'], avoid: 'Tirar con impulso del tronco.' },
  { re: /jal[oó]n|dominada|pull ?over|pulldown/, m: 'espalda', s: ['biceps'], how: ['Arrancá bajando las escápulas.', 'Codos hacia las costillas, pecho arriba.', 'Arriba, brazos estirados.'], avoid: 'Recortar el recorrido o balancearte.' },
  { re: /encogimiento|trapecio/, m: 'espalda', s: [], how: ['Subí los hombros recto y pausá.'], avoid: 'Rotar los hombros.' },
  { re: /fondos|paralelas/, m: 'pecho', s: ['triceps', 'hombros'], how: ['Hombros lejos de las orejas.', 'Bajá hasta 90 grados de codo.'], avoid: 'Bajar tanto que moleste el hombro.' },
  { re: /apertura|peck|mariposa|cruce de polea/, m: 'pecho', s: [], how: ['Codos apenas flexionados y fijos.', 'Estirá el pecho sin pasarte y juntá apretando.'], avoid: 'Estirar más allá de lo cómodo para el hombro.' },
  { re: /flexi[oó]n|lagartija|push ?up/, m: 'pecho', s: ['triceps', 'hombros'], how: ['Cuerpo en línea, codos a 45 grados.', 'Pecho cerca del piso.'], avoid: 'Hundir la cintura.' },
  { re: /press|banca|pecho/, m: 'pecho', s: ['triceps', 'hombros'], how: ['Escápulas juntas y apoyadas, pies firmes.', 'Bajá al pecho controlado, codos a 45 a 70 grados.', 'Empujá sin despegar la cola del banco.'], avoid: 'Rebotar la barra en el pecho.' }
];
function patternOf(name) {
  const n = String(name || '').toLowerCase();
  return PATTERNS.find(p => p.re.test(n)) || null;
}

const ARTICLES = [
  { t: 'Cómo crece el músculo', p: ['Crece cuando lo entrenás cerca de su límite, comés suficiente proteína y descansás. Las tres cosas; con dos no alcanza.', 'El cambio es lento: se mide en meses. Mirá la tendencia, no el día.'] },
  { t: 'Cuántas series por semana', p: ['Más series dan más crecimiento, con rendimientos cada vez menores. Como guía, 10 a 20 series por músculo por semana. Bajando grasa, 8 a 16 es razonable.', 'El ejercicio directo cuenta 1 serie; el músculo que ayuda (tríceps en un press) cuenta media.'], src: ['Metarregresión de volumen y frecuencia', 'https://sportrxiv.org/index.php/server/preprint/view/460'] },
  { t: 'Qué tan cerca del fallo', p: ['Terminá cada serie pudiendo hacer 1 o 2 repeticiones más, con buena técnica. Las series fáciles casi no cuentan.', 'En ejercicios de aislamiento podés llegar al fallo en la última serie. En sentadilla, prensa o peso muerto, no hace falta.'], src: ['Cercanía al fallo e hipertrofia', 'https://rke.abertay.ac.uk/en/publications/exploring-the-dose-response-relationship-between-estimated-resist/'] },
  { t: 'Descanso entre series', p: ['Descansar más de 60 segundos ayuda un poco. En ejercicios grandes, 2 a 3 minutos; en chicos, 60 a 90 segundos.'], src: ['Metaanálisis de descansos', 'https://pubmed.ncbi.nlm.nih.gov/39205815/'] },
  { t: 'Proteína', p: ['Alrededor de 1,6 g por kg de peso por día consigue casi todo el beneficio. Bajando grasa conviene ir un poco más arriba.', 'Repartila en 3 o 4 comidas.'], src: ['Proteína y masa muscular', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'] },
  { t: 'Bajar grasa sin perder músculo', p: ['Comé un poco menos de lo que gastás, mantené las pesas pesadas y la proteína alta.', 'Un ritmo de 0,25 a 0,5 kg por semana cuida el músculo. La cintura dice más que la balanza.', 'Sumar cardio ayuda con la cintura: 150 minutos por semana o más.'], src: ['Cardio y cintura', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11672165/'] },
  { t: 'Creatina', p: ['Monohidrato, 3 a 5 g por día, a cualquier hora, sin fase de carga. Suele subir algo de peso por agua.', 'Si tenés un problema renal, consultalo antes. Puede subir la creatinina en los análisis.'], src: ['Posición de la ISSN', 'https://pubmed.ncbi.nlm.nih.gov/28615996/'] },
  { t: 'Sueño y alcohol', p: ['Dormí 7 a 9 horas. Una sola noche sin dormir bajó un 18 % la síntesis muscular en un estudio chico.', 'En otro, unos 12 tragos después de entrenar la bajaron cerca de un 24 %, aun comiendo proteína.'], src: ['Sueño y síntesis muscular', 'https://pubmed.ncbi.nlm.nih.gov/33400856/'] },
  { t: 'Semana de descarga', p: ['Cada 7 u 8 semanas, o si todo pesa más y duelen las articulaciones: mitad de series y lejos del fallo durante una semana. Es una práctica para manejar el cansancio, no una regla probada.'] },
  { t: 'Si un ejercicio se estanca', p: ['Primero revisá sueño, comida y técnica.', 'Si en 3 sesiones no subís nada: bajá el peso un 10 % y volvé a construir, o cambiá a una variante parecida durante unas semanas.'] },
  { t: 'El 1RM estimado', p: ['Es el peso que podrías levantar una vez, calculado desde tu serie (fórmula de Epley: peso × (1 + repeticiones / 30)). Sirve para comparar sesiones con distintas repeticiones.', 'Es una estimación y pierde precisión en series largas, por eso solo se calcula hasta 15 repeticiones. No hace falta que pruebes un máximo.'] },
  { t: 'Sobre tu balanza de grasa', p: ['Las balanzas de casa estiman grasa y músculo con un error importante. Usalas en las mismas condiciones (al levantarte, en ayunas) y mirá la tendencia de varios meses.'], src: ['Estudio de balanzas hogareñas', 'https://pubmed.ncbi.nlm.nih.gov/20054195/'] }
];
