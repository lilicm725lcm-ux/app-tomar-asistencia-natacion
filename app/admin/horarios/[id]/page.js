import { notFound } from 'next/navigation';
import { requerirAdmin } from '@/lib/auth';
import { fmtFecha, fmtHora, fmtFechaHora } from '@/lib/fechas';
import { ETIQUETA_ASISTENCIA, ETIQUETA_HORARIO } from '@/lib/mensajes';
import Mensajes from '@/components/Mensajes';
import { marcarAsistencia, cerrarLista, agregarAlumno, cancelarComoAdmin, cambiarEstadoHorario } from '../../acciones';

const OPCIONES = ['presente', 'tarde', 'ausente', 'excusa'];

export default async function Horario({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requerirAdmin();
  const { data: h } = await supabase.from('horarios').select('*, clase:clases(*)').eq('id', id).single();
  if (!h) notFound();
  const { data: lista } = await supabase.from('inscripciones')
    .select('*, alumno:perfiles(id, nombre_completo, documento, telefono, telefono_acudiente)')
    .eq('horario_id', id).order('inscrito_en');
  const { data: alumnos } = await supabase.from('perfiles').select('id, nombre_completo, documento')
    .eq('activo', true).order('nombre_completo');

  const activos = (lista || []).filter((i) => i.estado === 'inscrito')
    .sort((a, b) => (a.alumno?.nombre_completo || '').localeCompare(b.alumno?.nombre_completo || '', 'es'));
  const cancelados = (lista || []).filter((i) => i.estado === 'cancelado');
  const yaEnLista = new Set(activos.map((i) => i.alumno_id));
  const cuenta = (e) => activos.filter((i) => i.asistencia === e).length;

  return (
    <>
      <Mensajes sp={sp} />
      <p><a href={`/admin/clases/${h.clase_id}`}>Volver a {h.clase?.nombre}</a></p>
      <h1>{h.clase?.nombre} · {fmtFecha(h.inicio)} {fmtHora(h.inicio)} <span className={`etq ${h.estado}`}>{ETIQUETA_HORARIO[h.estado]}</span></h1>
      {h.estado === 'cancelado' && <div className="msg error">Horario cancelado. Motivo: {h.motivo_cancelacion}</div>}

      <div className="grid" style={{ marginBottom: '1rem' }}>
        <div className="kpi"><b>{activos.length} / {h.cupo}</b><span>Inscritos</span></div>
        <div className="kpi"><b>{cuenta('presente') + cuenta('tarde')}</b><span>Asistieron ({cuenta('tarde')} tarde)</span></div>
        <div className="kpi"><b>{cuenta('ausente')}</b><span>Ausentes</span></div>
        <div className="kpi"><b>{cuenta('pendiente')}</b><span>Sin registrar</span></div>
        <div className="kpi"><b>{cancelados.length}</b><span>Cancelaron ({cancelados.filter((c) => c.cancelacion_tardia).length} tarde)</span></div>
      </div>

      <h2>Lista de asistencia</h2>
      <div className="tabla"><table>
        <thead><tr><th>Alumno</th><th>Documento</th><th>Telefono</th><th>Estado</th><th>Marcar</th><th></th></tr></thead>
        <tbody>
          {activos.map((i) => (
            <tr key={i.id}>
              <td>{i.alumno?.nombre_completo}{i.agregado_por_admin && <div className="suave">Agregado por administracion</div>}</td>
              <td>{i.alumno?.documento}</td>
              <td>{i.alumno?.telefono || i.alumno?.telefono_acudiente}</td>
              <td><span className={`etq ${i.asistencia}`}>{ETIQUETA_ASISTENCIA[i.asistencia]}</span>{i.observaciones && <div className="suave">{i.observaciones}</div>}</td>
              <td>
                <form action={marcarAsistencia} className="acciones">
                  <input type="hidden" name="inscripcion_id" value={i.id} />
                  <input type="hidden" name="horario_id" value={id} />
                  {OPCIONES.map((o) => (
                    <button key={o} name="asistencia" value={o} className={`chico ${i.asistencia === o ? '' : 'sec'}`}>{ETIQUETA_ASISTENCIA[o]}</button>
                  ))}
                  <input name="observaciones" placeholder="Observacion" style={{ maxWidth: 180, padding: '.25rem .4rem' }} />
                </form>
              </td>
              <td>
                <details>
                  <summary className="suave">Cancelar</summary>
                  <form action={cancelarComoAdmin} style={{ marginTop: '.4rem' }}>
                    <input type="hidden" name="inscripcion_id" value={i.id} />
                    <input type="hidden" name="horario_id" value={id} />
                    <input name="motivo" required placeholder="Motivo" />
                    <button className="peligro chico" style={{ marginTop: '.3rem' }}>Cancelar inscripcion</button>
                  </form>
                </details>
              </td>
            </tr>
          ))}
          {!activos.length && <tr><td colSpan={6} className="suave">No hay alumnos inscritos.</td></tr>}
        </tbody>
      </table></div>

      <div className="panel acciones" style={{ marginTop: '1rem' }}>
        <form action={agregarAlumno} className="acciones">
          <input type="hidden" name="horario_id" value={id} />
          <select name="alumno_id" required style={{ maxWidth: 320 }}>
            <option value="">Agregar alumno a la lista...</option>
            {(alumnos || []).filter((a) => !yaEnLista.has(a.id)).map((a) => (
              <option key={a.id} value={a.id}>{a.nombre_completo}{a.documento ? ` (${a.documento})` : ''}</option>
            ))}
          </select>
          <button className="sec">Agregar</button>
        </form>
        {cuenta('pendiente') > 0 && (
          <form action={cerrarLista}>
            <input type="hidden" name="horario_id" value={id} />
            <button>Cerrar lista (pendientes quedan como ausentes)</button>
          </form>
        )}
      </div>

      {h.estado !== 'cancelado' && (
        <details className="panel">
          <summary><b>Cancelar este horario</b></summary>
          <form action={cambiarEstadoHorario} style={{ marginTop: '.75rem' }}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="estado" value="cancelado" />
            <label>Motivo (queda en el informe)</label>
            <input name="motivo" required />
            <button className="peligro" style={{ marginTop: '.5rem' }}>Cancelar horario</button>
          </form>
        </details>
      )}

      <h2>Cancelaciones</h2>
      <div className="tabla"><table>
        <thead><tr><th>Alumno</th><th>Cancelo el</th><th>Tipo</th><th>Motivo</th></tr></thead>
        <tbody>
          {cancelados.map((i) => (
            <tr key={i.id}>
              <td>{i.alumno?.nombre_completo}</td><td>{fmtFechaHora(i.cancelado_en)}</td>
              <td><span className={`etq ${i.cancelacion_tardia ? 'ausente' : 'tarde'}`}>{i.cancelacion_tardia ? 'Tardia' : 'A tiempo'}</span></td>
              <td>{i.motivo_cancelacion}</td>
            </tr>
          ))}
          {!cancelados.length && <tr><td colSpan={4} className="suave">Nadie ha cancelado.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
