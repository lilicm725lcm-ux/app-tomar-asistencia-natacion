import { requerirAdmin } from '@/lib/auth';
import { fmtFecha, fmtHora, rangoPeriodo } from '@/lib/fechas';
import { cargarDatosPeriodo, resumenPorAlumno, resumenPorHorario, pct } from '@/lib/estadisticas';

export default async function Informes({ searchParams }) {
  const sp = await searchParams;
  const { supabase } = await requerirAdmin();
  const r = rangoPeriodo(sp?.desde, sp?.hasta);
  const datos = await cargarDatosPeriodo(supabase, r.inicio, r.fin);
  const alumnos = resumenPorAlumno(datos.inscripciones, datos.alumnos).filter((a) => a.inscripciones > 0);
  const horarios = resumenPorHorario(datos.horarios, datos.inscripciones);
  const t = alumnos.reduce((s, a) => ({
    pres: s.pres + a.presentes + a.tardes, aus: s.aus + a.ausencias, canc: s.canc + a.cancelaciones,
    cancT: s.cancT + a.cancelacionesTardias, sin: s.sin + a.sinRegistrar, ins: s.ins + a.inscripciones,
  }), { pres: 0, aus: 0, canc: 0, cancT: 0, sin: 0, ins: 0 });

  return (
    <>
      <h1>Informes de asistencia</h1>
      <form className="panel acciones">
        <div><label>Desde</label><input type="date" name="desde" defaultValue={r.desde} /></div>
        <div><label>Hasta</label><input type="date" name="hasta" defaultValue={r.hasta} /></div>
        <button className="sec" style={{ alignSelf: 'end' }}>Consultar</button>
        <a className="boton" style={{ alignSelf: 'end' }} href={`/api/exportar?desde=${r.desde}&hasta=${r.hasta}`}>Descargar Excel</a>
      </form>

      <div className="grid" style={{ marginBottom: '1rem' }}>
        <div className="kpi"><b>{horarios.filter((h) => h.horario.estado !== 'cancelado').length}</b><span>Horarios en el periodo</span></div>
        <div className="kpi"><b>{t.ins}</b><span>Inscripciones</span></div>
        <div className="kpi"><b>{pct(t.pres, t.pres + t.aus) ?? '-'}%</b><span>Asistencia general</span></div>
        <div className="kpi"><b>{t.aus}</b><span>Ausencias</span></div>
        <div className="kpi"><b>{t.canc}</b><span>Cancelaciones ({t.cancT} tardias)</span></div>
        <div className="kpi"><b>{t.sin}</b><span>Sin registrar</span></div>
      </div>
      <p className="suave">% asistencia = (presentes + tarde) / (presentes + tarde + ausentes). Excusas y registros sin marcar no entran en el calculo.</p>

      <h2>Por alumno</h2>
      <div className="tabla"><table>
        <thead><tr><th>Alumno</th><th>Inscr.</th><th>Asistio</th><th>Tarde</th><th>Ausente</th><th>Excusa</th><th>Cancelo</th><th>Canc. tardia</th><th>%</th><th>Faltas seguidas</th><th>Alerta</th></tr></thead>
        <tbody>
          {alumnos.map((a) => (
            <tr key={a.alumno.id}>
              <td>{a.alumno.nombre_completo}</td><td>{a.inscripciones}</td><td>{a.presentes}</td><td>{a.tardes}</td>
              <td>{a.ausencias}</td><td>{a.excusas}</td><td>{a.cancelaciones}</td><td>{a.cancelacionesTardias}</td>
              <td>{a.porcentaje ?? '-'}</td><td>{a.faltasConsecutivas}</td>
              <td>{a.alerta && <span className="etq ausente">{a.alerta}</span>}</td>
            </tr>
          ))}
          {!alumnos.length && <tr><td colSpan={11} className="suave">Sin datos en el periodo.</td></tr>}
        </tbody>
      </table></div>

      <h2>Por horario</h2>
      <div className="tabla"><table>
        <thead><tr><th>Fecha</th><th>Clase</th><th>Cupo</th><th>Inscritos</th><th>Asistieron</th><th>Ausentes</th><th>Cancelaron</th><th>Sin registrar</th><th>% asist.</th><th></th></tr></thead>
        <tbody>
          {horarios.map((h) => (
            <tr key={h.horario.id}>
              <td>{fmtFecha(h.horario.inicio)} {fmtHora(h.horario.inicio)}</td>
              <td>{h.horario.clase?.nombre}{h.horario.estado === 'cancelado' && <> <span className="etq cancelado">cancelado</span></>}</td>
              <td>{h.horario.cupo}</td><td>{h.inscritos}</td><td>{h.presentes + h.tardes}</td><td>{h.ausentes}</td>
              <td>{h.cancelados}</td><td>{h.sinRegistrar}</td><td>{h.porcentaje ?? '-'}</td>
              <td><a href={`/admin/horarios/${h.horario.id}`}>Ver</a></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
