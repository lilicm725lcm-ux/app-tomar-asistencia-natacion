import { requerirAdmin } from '@/lib/auth';
import { fmtFecha, fmtHora, rangoPeriodo } from '@/lib/fechas';
import { cargarDatosPeriodo, resumenPorAlumno } from '@/lib/estadisticas';
import Mensajes from '@/components/Mensajes';

export default async function Panel({ searchParams }) {
  const sp = await searchParams;
  const { supabase } = await requerirAdmin();
  const ahora = new Date();
  const en7 = new Date(ahora.getTime() + 7 * 86400000).toISOString();

  const { data: proximos } = await supabase.from('horarios_ocupacion')
    .select('*, clase:clases(nombre, estado)').gte('fin', ahora.toISOString()).lt('inicio', en7)
    .neq('estado', 'cancelado').order('inicio');

  // Ultimos 60 dias para alertas de inasistencia
  const desde = new Date(ahora.getTime() - 60 * 86400000);
  const r = rangoPeriodo(desde.toISOString().slice(0, 10), null);
  const datos = await cargarDatosPeriodo(supabase, r.inicio, r.fin);
  const resumen = resumenPorAlumno(datos.inscripciones, datos.alumnos, ahora);
  const alertas = resumen.filter((x) => x.alerta);
  const sinMarcar = datos.horarios.filter((h) => new Date(h.fin) < ahora && h.estado !== 'cancelado'
    && datos.inscripciones.some((i) => i.horario_id === h.id && i.estado === 'inscrito' && i.asistencia === 'pendiente'));
  const canc7 = datos.inscripciones.filter((i) => i.estado === 'cancelado' && new Date(i.cancelado_en) > new Date(ahora.getTime() - 7 * 86400000));

  return (
    <>
      <Mensajes sp={sp} />
      <h1>Panel de control</h1>
      <div className="grid" style={{ marginBottom: '1rem' }}>
        <div className="kpi"><b>{proximos?.length || 0}</b><span>Horarios en los proximos 7 dias</span></div>
        <div className="kpi"><b>{sinMarcar.length}</b><span>Horarios pasados con asistencia sin registrar</span></div>
        <div className="kpi"><b>{alertas.length}</b><span>Alumnos con alerta (ultimos 60 dias)</span></div>
        <div className="kpi"><b>{canc7.length}</b><span>Cancelaciones en los ultimos 7 dias</span></div>
      </div>

      <h2>Proximos horarios</h2>
      <div className="tabla"><table>
        <thead><tr><th>Fecha</th><th>Hora</th><th>Clase</th><th>Inscritos</th><th></th></tr></thead>
        <tbody>
          {(proximos || []).map((h) => (
            <tr key={h.id}>
              <td>{fmtFecha(h.inicio)}</td><td>{fmtHora(h.inicio)} - {fmtHora(h.fin)}</td>
              <td>{h.clase?.nombre} {h.clase?.estado !== 'abierta' && <span className={`etq ${h.clase?.estado}`}>{h.clase?.estado}</span>}</td>
              <td>{h.inscritos} / {h.cupo}</td>
              <td><a href={`/admin/horarios/${h.id}`}>Tomar asistencia</a></td>
            </tr>
          ))}
          {!proximos?.length && <tr><td colSpan={5} className="suave">No hay horarios en los proximos 7 dias.</td></tr>}
        </tbody>
      </table></div>

      {sinMarcar.length > 0 && (<>
        <h2>Pendientes de registrar asistencia</h2>
        <div className="tabla"><table>
          <thead><tr><th>Fecha</th><th>Clase</th><th></th></tr></thead>
          <tbody>{sinMarcar.map((h) => (
            <tr key={h.id}><td>{fmtFecha(h.inicio)} {fmtHora(h.inicio)}</td><td>{h.clase?.nombre}</td><td><a href={`/admin/horarios/${h.id}`}>Registrar</a></td></tr>
          ))}</tbody>
        </table></div>
      </>)}

      <h2>Alumnos que estan faltando</h2>
      <div className="tabla"><table>
        <thead><tr><th>Alumno</th><th>Telefono</th><th>% asistencia</th><th>Faltas seguidas</th><th>Cancel. tardias</th><th>Alerta</th></tr></thead>
        <tbody>
          {alertas.map((a) => (
            <tr key={a.alumno.id}>
              <td>{a.alumno.nombre_completo}</td><td>{a.alumno.telefono || a.alumno.telefono_acudiente || ''}</td>
              <td>{a.porcentaje ?? '-'}{a.porcentaje !== null && '%'}</td><td>{a.faltasConsecutivas}</td>
              <td>{a.cancelacionesTardias}</td><td><span className="etq ausente">{a.alerta}</span></td>
            </tr>
          ))}
          {!alertas.length && <tr><td colSpan={6} className="suave">Sin alertas.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
