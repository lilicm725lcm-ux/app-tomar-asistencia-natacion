import { obtenerSesion } from '@/lib/auth';
import { fmtFecha, fmtHora } from '@/lib/fechas';
import { ETIQUETA_ASISTENCIA } from '@/lib/mensajes';
import Barra from '@/components/Barra';
import Mensajes from '@/components/Mensajes';
import { inscribirse, cancelar } from './acciones';

export const dynamic = 'force-dynamic';

export default async function Alumno({ searchParams }) {
  const sp = await searchParams;
  const { supabase, user, perfil } = await obtenerSesion();
  const ahora = new Date().toISOString();

  const { data: clases } = await supabase
    .from('clases')
    .select('*, horarios(*)')
    .eq('estado', 'abierta')
    .gt('horarios.inicio', ahora)
    .eq('horarios.estado', 'abierto')
    .order('nombre');

  const { data: mias } = await supabase
    .from('inscripciones')
    .select('*, horario:horarios(*, clase:clases(nombre, sede, horas_limite_cancelacion))')
    .eq('alumno_id', user.id)
    .order('inscrito_en', { ascending: false });

  const ids = (clases || []).flatMap((c) => c.horarios.map((h) => h.id));
  const { data: cupos } = ids.length ? await supabase.rpc('cupos_ocupados', { p_horario_ids: ids }) : { data: [] };
  const ocupados = new Map((cupos || []).map((c) => [c.horario_id, c.inscritos]));
  const misActivas = new Map((mias || []).filter((i) => i.estado === 'inscrito').map((i) => [i.horario_id, i]));

  const proximas = (mias || []).filter((i) => i.estado === 'inscrito' && i.horario.inicio > ahora)
    .sort((a, b) => (a.horario.inicio < b.horario.inicio ? -1 : 1));
  const historial = (mias || []).filter((i) => !(i.estado === 'inscrito' && i.horario.inicio > ahora))
    .sort((a, b) => (a.horario.inicio < b.horario.inicio ? 1 : -1));

  return (
    <>
      <Barra nombre={perfil?.nombre_completo} enlaces={[
        ...(perfil?.rol === 'admin' ? [['/admin', 'Administracion']] : []),
        ['/alumno', 'Clases'], ['/perfil', 'Mi perfil'],
      ]} />
      <main className="contenedor">
        <Mensajes sp={sp} />
        {!perfil?.activo && <div className="msg error">Su usuario esta inactivo. Comuniquese con el club.</div>}

        <h1>Mis proximas clases</h1>
        {proximas.length === 0 && <p className="suave">No tiene clases programadas.</p>}
        <div className="tarjetas">
          {proximas.map((i) => (
            <div className="panel" key={i.id}>
              <b>{i.horario.clase?.nombre}</b>
              <div>{fmtFecha(i.horario.inicio)} · {fmtHora(i.horario.inicio)} a {fmtHora(i.horario.fin)}</div>
              {i.horario.clase?.sede && <div className="suave">{i.horario.clase.sede}</div>}
              <details style={{ marginTop: '.6rem' }}>
                <summary>Cancelar asistencia</summary>
                <form action={cancelar} style={{ marginTop: '.5rem' }}>
                  <input type="hidden" name="inscripcion_id" value={i.id} />
                  <label>Motivo (obligatorio)</label>
                  <input name="motivo" required maxLength={300} />
                  <p className="suave">Cancelar con menos de {i.horario.clase?.horas_limite_cancelacion} h de anticipacion queda registrado como cancelacion tardia.</p>
                  <button className="peligro chico">Confirmar cancelacion</button>
                </form>
              </details>
            </div>
          ))}
        </div>

        <h2>Clases abiertas para inscripcion</h2>
        {(clases || []).filter((c) => c.horarios.length).length === 0 && <p className="suave">No hay horarios disponibles por ahora.</p>}
        <div className="tarjetas">
          {(clases || []).filter((c) => c.horarios.length).map((c) => (
            <div className="panel" key={c.id}>
              <b>{c.nombre}</b> {c.nivel && <span className="etq">{c.nivel}</span>}
              {c.descripcion && <p className="suave" style={{ margin: '.3rem 0' }}>{c.descripcion}</p>}
              <div className="suave">{[c.sede, c.instructor && `Instructor: ${c.instructor}`].filter(Boolean).join(' · ')}</div>
              {c.horarios.sort((a, b) => (a.inicio < b.inicio ? -1 : 1)).map((h) => {
                const libres = h.cupo - (ocupados.get(h.id) || 0);
                const yo = misActivas.get(h.id);
                return (
                  <div className="fila-horario" key={h.id}>
                    <div>
                      <div>{fmtFecha(h.inicio)}</div>
                      <div className="suave">{fmtHora(h.inicio)} a {fmtHora(h.fin)} · {libres > 0 ? `${libres} cupos` : 'Sin cupos'}</div>
                    </div>
                    {yo ? <span className="etq inscrito">Inscrito</span> : (
                      <form action={inscribirse}>
                        <input type="hidden" name="horario_id" value={h.id} />
                        <button className="chico" disabled={libres <= 0}>Inscribirme</button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <h2>Historial</h2>
        <div className="tabla">
          <table>
            <thead><tr><th>Fecha</th><th>Clase</th><th>Inscripcion</th><th>Asistencia</th><th>Observacion</th></tr></thead>
            <tbody>
              {historial.map((i) => (
                <tr key={i.id}>
                  <td>{fmtFecha(i.horario.inicio)} {fmtHora(i.horario.inicio)}</td>
                  <td>{i.horario.clase?.nombre}</td>
                  <td><span className={`etq ${i.estado}`}>{i.estado === 'cancelado' ? (i.cancelacion_tardia ? 'Cancelada tarde' : 'Cancelada') : 'Inscrito'}</span></td>
                  <td>{i.estado === 'inscrito' ? <span className={`etq ${i.asistencia}`}>{ETIQUETA_ASISTENCIA[i.asistencia]}</span> : '-'}</td>
                  <td className="suave">{i.motivo_cancelacion || i.observaciones || ''}</td>
                </tr>
              ))}
              {historial.length === 0 && <tr><td colSpan={5} className="suave">Sin registros.</td></tr>}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
