import ExcelJS from 'exceljs';
import { fmtFecha, fmtHora, fmtFechaHora } from '@/lib/fechas';
import { ETIQUETA_ASISTENCIA } from '@/lib/mensajes';
import { resumenPorAlumno, resumenPorHorario, pct } from '@/lib/estadisticas';

const AZUL = 'FF0B5C8A';

function hoja(libro, nombre, columnas, filas) {
  const ws = libro.addWorksheet(nombre, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = columnas.map(([header, key, width]) => ({ header, key, width: width || 16 }));
  ws.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
    c.alignment = { vertical: 'middle', wrapText: true };
  });
  ws.getRow(1).height = 30;
  filas.forEach((f) => ws.addRow(f));
  if (filas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas.length } };
  return ws;
}

export async function generarExcel({ inscripciones, horarios, alumnos, clases, bitacora, desde, hasta }) {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'Control de Natacion';
  libro.created = new Date();

  const resAlumnos = resumenPorAlumno(inscripciones, alumnos);
  const resHorarios = resumenPorHorario(horarios, inscripciones);
  const conMov = resAlumnos.filter((a) => a.inscripciones > 0);
  const tot = conMov.reduce((s, a) => {
    s.ins += a.inscripciones; s.pres += a.presentes; s.tarde += a.tardes; s.aus += a.ausencias;
    s.exc += a.excusas; s.sin += a.sinRegistrar; s.canc += a.cancelaciones; s.cancT += a.cancelacionesTardias; return s;
  }, { ins: 0, pres: 0, tarde: 0, aus: 0, exc: 0, sin: 0, canc: 0, cancT: 0 });

  // 1. Informe resumen
  const ws = libro.addWorksheet('Informe');
  ws.columns = [{ width: 46 }, { width: 18 }];
  ws.addRow(['Informe de asistencia - Clases de natacion']).font = { bold: true, size: 14 };
  ws.addRow([`Periodo: ${desde} a ${hasta}`]);
  ws.addRow([`Generado: ${fmtFechaHora(new Date())} (hora Colombia)`]);
  ws.addRow([]);
  [
    ['Horarios programados (no cancelados)', resHorarios.filter((h) => h.horario.estado !== 'cancelado').length],
    ['Horarios cancelados', resHorarios.filter((h) => h.horario.estado === 'cancelado').length],
    ['Alumnos con movimiento en el periodo', conMov.length],
    ['Inscripciones totales', tot.ins],
    ['Asistencias (presente)', tot.pres],
    ['Llegadas tarde', tot.tarde],
    ['Ausencias', tot.aus],
    ['Excusas', tot.exc],
    ['Sin registrar (clase ya paso)', tot.sin],
    ['Cancelaciones', tot.canc],
    ['Cancelaciones tardias', tot.cancT],
    ['% asistencia general', pct(tot.pres + tot.tarde, tot.pres + tot.tarde + tot.aus)],
    ['Alumnos con alerta', conMov.filter((a) => a.alerta).length],
  ].forEach((f) => ws.addRow(f));
  ws.addRow([]);
  ws.addRow(['Criterios']).font = { bold: true };
  ws.addRow(['% asistencia = (presente + tarde) / (presente + tarde + ausente). Excusas y sin registrar no cuentan.']);
  ws.addRow(['Cancelacion tardia = cancelada con menos horas de las definidas en la clase.']);
  ws.addRow(['Alerta = 2 o mas faltas seguidas, asistencia menor a 70% o 2 o mas cancelaciones tardias.']);

  // 2. Resumen por alumno
  hoja(libro, 'Resumen por alumno', [
    ['Alumno', 'n', 30], ['Documento', 'd'], ['Telefono', 't'], ['Correo', 'e', 28], ['Acudiente', 'ac', 24],
    ['Tel. acudiente', 'ta'], ['Activo', 'act', 9], ['Inscripciones', 'i', 12], ['Presente', 'p', 10], ['Tarde', 'ta2', 9],
    ['Ausente', 'a', 10], ['Excusa', 'x', 9], ['Sin registrar', 's', 12], ['Cancelaciones', 'c', 13],
    ['Cancel. tardias', 'ct', 13], ['% asistencia', 'pc', 12], ['Faltas seguidas', 'fs', 12],
    ['Ultima asistencia', 'u', 20], ['Alerta', 'al', 40],
  ], resAlumnos.map((r) => ({
    n: r.alumno.nombre_completo, d: r.alumno.documento, t: r.alumno.telefono, e: r.alumno.email,
    ac: r.alumno.acudiente, ta: r.alumno.telefono_acudiente, act: r.alumno.activo === false ? 'No' : 'Si',
    i: r.inscripciones, p: r.presentes, ta2: r.tardes, a: r.ausencias, x: r.excusas, s: r.sinRegistrar,
    c: r.cancelaciones, ct: r.cancelacionesTardias, pc: r.porcentaje, fs: r.faltasConsecutivas,
    u: r.ultimaAsistencia ? fmtFecha(r.ultimaAsistencia) : '', al: r.alerta,
  })));

  // 3. Detalle (base de datos plana)
  const detalle = [...inscripciones].sort((a, b) => (a.horario.inicio < b.horario.inicio ? -1 : 1));
  hoja(libro, 'Detalle asistencia', [
    ['Fecha', 'f', 18], ['Hora inicio', 'hi', 11], ['Hora fin', 'hf', 11], ['Clase', 'c', 24], ['Nivel', 'nv', 12],
    ['Sede', 'sd', 16], ['Instructor', 'in', 18], ['Estado horario', 'eh', 12], ['Alumno', 'al', 28], ['Documento', 'doc'],
    ['Estado inscripcion', 'ei', 14], ['Asistencia', 'as', 13], ['Inscrito el', 'ie', 22], ['Cancelado el', 'ce', 22],
    ['Cancelacion tardia', 'ct', 12], ['Motivo cancelacion', 'mc', 30], ['Observaciones', 'ob', 30],
    ['Agregado por admin', 'ag', 12], ['Asistencia marcada el', 'am', 22],
  ], detalle.map((i) => ({
    f: fmtFecha(i.horario.inicio), hi: fmtHora(i.horario.inicio), hf: fmtHora(i.horario.fin),
    c: i.horario.clase?.nombre, nv: i.horario.clase?.nivel, sd: i.horario.clase?.sede, in: i.horario.clase?.instructor,
    eh: i.horario.estado, al: i.alumno?.nombre_completo, doc: i.alumno?.documento,
    ei: i.estado, as: i.estado === 'cancelado' ? '' : ETIQUETA_ASISTENCIA[i.asistencia],
    ie: fmtFechaHora(i.inscrito_en), ce: fmtFechaHora(i.cancelado_en),
    ct: i.estado === 'cancelado' ? (i.cancelacion_tardia ? 'Si' : 'No') : '',
    mc: i.motivo_cancelacion, ob: i.observaciones, ag: i.agregado_por_admin ? 'Si' : 'No',
    am: fmtFechaHora(i.asistencia_marcada_en),
  })));

  // 4. Cancelaciones
  hoja(libro, 'Cancelaciones', [
    ['Fecha clase', 'f', 18], ['Hora', 'h', 10], ['Clase', 'c', 24], ['Alumno', 'a', 28], ['Documento', 'd'],
    ['Cancelado el', 'ce', 22], ['Tardia', 't', 9], ['Motivo', 'm', 40],
  ], detalle.filter((i) => i.estado === 'cancelado').map((i) => ({
    f: fmtFecha(i.horario.inicio), h: fmtHora(i.horario.inicio), c: i.horario.clase?.nombre,
    a: i.alumno?.nombre_completo, d: i.alumno?.documento, ce: fmtFechaHora(i.cancelado_en),
    t: i.cancelacion_tardia ? 'Si' : 'No', m: i.motivo_cancelacion,
  })));

  // 5. Horarios
  hoja(libro, 'Horarios', [
    ['Fecha', 'f', 18], ['Hora inicio', 'hi', 11], ['Hora fin', 'hf', 11], ['Clase', 'c', 24], ['Sede', 's', 16],
    ['Estado', 'e', 11], ['Cupo', 'cu', 8], ['Inscritos', 'i', 10], ['% ocupacion', 'o', 11], ['Presente', 'p', 10],
    ['Tarde', 't', 8], ['Ausente', 'a', 9], ['Excusa', 'x', 8], ['Sin registrar', 'sr', 12], ['Cancelaron', 'ca', 11],
    ['% asistencia', 'pa', 12], ['Motivo cancelacion horario', 'mh', 30],
  ], resHorarios.map((r) => ({
    f: fmtFecha(r.horario.inicio), hi: fmtHora(r.horario.inicio), hf: fmtHora(r.horario.fin),
    c: r.horario.clase?.nombre, s: r.horario.clase?.sede, e: r.horario.estado, cu: r.horario.cupo,
    i: r.inscritos, o: r.ocupacion, p: r.presentes, t: r.tardes, a: r.ausentes, x: r.excusas,
    sr: r.sinRegistrar, ca: r.cancelados, pa: r.porcentaje, mh: r.horario.motivo_cancelacion,
  })));

  // 6. Base de alumnos
  hoja(libro, 'Base alumnos', [
    ['Nombre', 'n', 30], ['Documento', 'd'], ['Fecha nacimiento', 'fn', 14], ['Telefono', 't'], ['Correo', 'e', 28],
    ['Acudiente', 'a', 24], ['Tel. acudiente', 'ta'], ['Activo', 'ac', 8], ['Fecha registro', 'r', 18],
  ], alumnos.map((a) => ({
    n: a.nombre_completo, d: a.documento, fn: a.fecha_nacimiento, t: a.telefono, e: a.email,
    a: a.acudiente, ta: a.telefono_acudiente, ac: a.activo ? 'Si' : 'No', r: fmtFecha(a.creado_en),
  })));

  // 7. Clases
  hoja(libro, 'Clases', [
    ['Clase', 'n', 26], ['Nivel', 'nv', 14], ['Sede', 's', 18], ['Instructor', 'i', 20], ['Estado', 'e', 11],
    ['Cupo por defecto', 'c', 12], ['Horas limite cancelacion', 'h', 14], ['Descripcion', 'd', 40],
  ], clases.map((c) => ({
    n: c.nombre, nv: c.nivel, s: c.sede, i: c.instructor, e: c.estado, c: c.cupo_por_defecto,
    h: c.horas_limite_cancelacion, d: c.descripcion,
  })));

  // 8. Bitacora (trazabilidad)
  const nombres = new Map(alumnos.map((a) => [a.id, a.nombre_completo]));
  hoja(libro, 'Bitacora', [
    ['Fecha y hora', 'f', 22], ['Accion', 'a', 20], ['Alumno', 'al', 28], ['Detalle', 'd', 30], ['Realizado por', 'u', 28],
  ], bitacora.map((b) => ({
    f: fmtFechaHora(b.creado_en), a: b.accion, al: nombres.get(b.alumno_id) || b.alumno_id,
    d: b.detalle, u: b.usuario_id === b.alumno_id ? 'El alumno' : (nombres.get(b.usuario_id) || 'Administracion'),
  })));

  return libro.xlsx.writeBuffer();
}
