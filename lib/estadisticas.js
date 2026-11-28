// Calculos de asistencia compartidos por el panel de informes y el Excel.
// Criterio de % asistencia: (presente + tarde) / (presente + tarde + ausente).
// Las excusas y los registros sin marcar no cuentan en el porcentaje.

const PAGINA = 1000;

export async function traerTodo(consultaFn) {
  let filas = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consultaFn().range(desde, desde + PAGINA - 1);
    if (error) throw new Error(error.message);
    filas = filas.concat(data || []);
    if (!data || data.length < PAGINA) break;
  }
  return filas;
}

export async function cargarDatosPeriodo(supabase, inicio, fin) {
  const inscripciones = await traerTodo(() =>
    supabase
      .from('inscripciones')
      .select('*, horario:horarios!inner(id, inicio, fin, cupo, estado, clase:clases(id, nombre, nivel, sede, instructor)), alumno:perfiles(id, nombre_completo, documento, telefono, email, acudiente, telefono_acudiente, activo)')
      .gte('horario.inicio', inicio)
      .lt('horario.inicio', fin)
      .order('inscrito_en', { ascending: true })
  );
  const horarios = await traerTodo(() =>
    supabase
      .from('horarios')
      .select('*, clase:clases(id, nombre, nivel, sede, instructor)')
      .gte('inicio', inicio)
      .lt('inicio', fin)
      .order('inicio', { ascending: true })
  );
  const alumnos = await traerTodo(() =>
    supabase.from('perfiles').select('*').eq('rol', 'alumno').order('nombre_completo')
  );
  return { inscripciones, horarios, alumnos };
}

export function pct(num, den) {
  return den > 0 ? Math.round((num / den) * 1000) / 10 : null;
}

export function resumenPorAlumno(inscripciones, alumnos, ahora = new Date()) {
  const mapa = new Map();
  for (const a of alumnos) {
    mapa.set(a.id, {
      alumno: a, inscripciones: 0, presentes: 0, tardes: 0, ausencias: 0, excusas: 0,
      sinRegistrar: 0, cancelaciones: 0, cancelacionesTardias: 0, ultimaAsistencia: null,
      faltasConsecutivas: 0, historial: [],
    });
  }
  for (const i of inscripciones) {
    if (!i.alumno) continue;
    if (!mapa.has(i.alumno_id)) mapa.set(i.alumno_id, { ...resumenVacio(), alumno: i.alumno });
    const r = mapa.get(i.alumno_id);
    r.inscripciones++;
    if (i.estado === 'cancelado') {
      r.cancelaciones++;
      if (i.cancelacion_tardia) r.cancelacionesTardias++;
      continue;
    }
    if (i.horario?.estado === 'cancelado') continue;
    const termino = new Date(i.horario.fin) <= ahora;
    if (i.asistencia === 'presente' || i.asistencia === 'tarde') {
      if (i.asistencia === 'presente') r.presentes++; else r.tardes++;
      if (!r.ultimaAsistencia || i.horario.inicio > r.ultimaAsistencia) r.ultimaAsistencia = i.horario.inicio;
    } else if (i.asistencia === 'ausente') r.ausencias++;
    else if (i.asistencia === 'excusa') r.excusas++;
    else if (termino) r.sinRegistrar++;
    if (termino) r.historial.push({ inicio: i.horario.inicio, asistencia: i.asistencia });
  }
  for (const r of mapa.values()) {
    r.historial.sort((a, b) => (a.inicio < b.inicio ? 1 : -1));
    let n = 0;
    for (const h of r.historial) {
      if (h.asistencia === 'ausente') n++;
      else if (h.asistencia === 'pendiente') continue;
      else break;
    }
    r.faltasConsecutivas = n;
    r.porcentaje = pct(r.presentes + r.tardes, r.presentes + r.tardes + r.ausencias);
    r.alerta = alertaDe(r);
  }
  return [...mapa.values()].sort((a, b) =>
    (a.alumno.nombre_completo || '').localeCompare(b.alumno.nombre_completo || '', 'es')
  );
}

function resumenVacio() {
  return { inscripciones: 0, presentes: 0, tardes: 0, ausencias: 0, excusas: 0, sinRegistrar: 0,
    cancelaciones: 0, cancelacionesTardias: 0, ultimaAsistencia: null, faltasConsecutivas: 0, historial: [] };
}

export function alertaDe(r) {
  const avisos = [];
  if (r.faltasConsecutivas >= 2) avisos.push(`${r.faltasConsecutivas} faltas seguidas`);
  if (r.porcentaje !== null && r.porcentaje < 70) avisos.push('asistencia menor al 70%');
  if (r.cancelacionesTardias >= 2) avisos.push(`${r.cancelacionesTardias} cancelaciones tardias`);
  return avisos.join('; ');
}

export function resumenPorHorario(horarios, inscripciones) {
  const porHorario = new Map(horarios.map((h) => [h.id, { horario: h, inscritos: 0, presentes: 0, tardes: 0, ausentes: 0, excusas: 0, sinRegistrar: 0, cancelados: 0 }]));
  for (const i of inscripciones) {
    const r = porHorario.get(i.horario_id);
    if (!r) continue;
    if (i.estado === 'cancelado') { r.cancelados++; continue; }
    r.inscritos++;
    if (i.asistencia === 'presente') r.presentes++;
    else if (i.asistencia === 'tarde') r.tardes++;
    else if (i.asistencia === 'ausente') r.ausentes++;
    else if (i.asistencia === 'excusa') r.excusas++;
    else r.sinRegistrar++;
  }
  return [...porHorario.values()].map((r) => ({
    ...r,
    ocupacion: pct(r.inscritos, r.horario.cupo),
    porcentaje: pct(r.presentes + r.tardes, r.presentes + r.tardes + r.ausentes),
  }));
}
