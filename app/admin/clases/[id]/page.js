import { notFound } from 'next/navigation';
import { requerirAdmin } from '@/lib/auth';
import { fmtFecha, fmtHora, fechaLocal } from '@/lib/fechas';
import { ETIQUETA_CLASE, ETIQUETA_HORARIO } from '@/lib/mensajes';
import Mensajes from '@/components/Mensajes';
import { editarClase, cambiarEstadoClase, crearHorarios, eliminarHorario, cambiarEstadoHorario } from '../../acciones';

const DIAS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mie'], [4, 'Jue'], [5, 'Vie'], [6, 'Sab'], [0, 'Dom']];

export default async function Clase({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requerirAdmin();
  const { data: c } = await supabase.from('clases').select('*').eq('id', id).single();
  if (!c) notFound();
  const { data: horarios } = await supabase.from('horarios_ocupacion').select('*').eq('clase_id', id).order('inicio');
  const ahora = new Date().toISOString();
  const futuros = (horarios || []).filter((h) => h.fin >= ahora);
  const pasados = (horarios || []).filter((h) => h.fin < ahora).reverse();
  const ruta = `/admin/clases/${id}`;

  const fila = (h) => (
    <tr key={h.id}>
      <td>{fmtFecha(h.inicio)}</td><td>{fmtHora(h.inicio)} - {fmtHora(h.fin)}</td>
      <td>{h.inscritos} / {h.cupo}</td>
      <td><span className={`etq ${h.estado}`}>{ETIQUETA_HORARIO[h.estado]}</span></td>
      <td className="acciones">
        <a href={`/admin/horarios/${h.id}`}>Asistencia</a>
        {h.estado === 'abierto' && h.fin >= ahora && (
          <form action={cambiarEstadoHorario}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="estado" value="cerrado" /><input type="hidden" name="volver" value={ruta} /><button className="sec chico">Cerrar cupos</button></form>
        )}
        {h.estado === 'cerrado' && h.fin >= ahora && (
          <form action={cambiarEstadoHorario}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="estado" value="abierto" /><input type="hidden" name="volver" value={ruta} /><button className="sec chico">Reabrir</button></form>
        )}
        {h.inscritos === 0 && (
          <form action={eliminarHorario}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="clase_id" value={id} /><button className="peligro chico">Eliminar</button></form>
        )}
      </td>
    </tr>
  );

  return (
    <>
      <Mensajes sp={sp} />
      <p><a href="/admin/clases">Volver a clases</a></p>
      <h1>{c.nombre} <span className={`etq ${c.estado}`}>{ETIQUETA_CLASE[c.estado]}</span></h1>

      <div className="panel acciones">
        <span>Estado de la clase:</span>
        {c.estado !== 'abierta' && <form action={cambiarEstadoClase}><input type="hidden" name="id" value={id} /><input type="hidden" name="estado" value="abierta" /><button>Abrir inscripciones</button></form>}
        {c.estado === 'abierta' && <form action={cambiarEstadoClase}><input type="hidden" name="id" value={id} /><input type="hidden" name="estado" value="cerrada" /><button className="sec">Cerrar inscripciones</button></form>}
        {c.estado !== 'borrador' && <form action={cambiarEstadoClase}><input type="hidden" name="id" value={id} /><input type="hidden" name="estado" value="borrador" /><button className="sec">Pasar a borrador</button></form>}
        <span className="suave">Borrador: no la ven los alumnos. Abierta: pueden inscribirse. Cerrada: visible, sin nuevas inscripciones.</span>
      </div>

      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Agregar horarios</h2>
        <form action={crearHorarios}>
          <input type="hidden" name="clase_id" value={id} />
          <div className="campos">
            <div><label>Fecha inicial</label><input type="date" name="fecha_desde" required defaultValue={fechaLocal()} /></div>
            <div><label>Fecha final (para repetir)</label><input type="date" name="fecha_hasta" /></div>
            <div><label>Hora de inicio</label><input type="time" name="hora_inicio" required /></div>
            <div><label>Duracion (minutos)</label><input type="number" name="duracion" min="15" defaultValue="60" required /></div>
            <div><label>Cupo</label><input type="number" name="cupo" min="1" defaultValue={c.cupo_por_defecto} required /></div>
          </div>
          <label>Dias de la semana (si indica fecha final)</label>
          <div className="dias" style={{ marginBottom: '.75rem' }}>
            {DIAS.map(([n, t]) => <label key={n}><input type="checkbox" name="dias" value={n} /> {t}</label>)}
          </div>
          <button>Crear horarios</button>
        </form>
      </div>

      <h2>Horarios proximos</h2>
      <div className="tabla"><table>
        <thead><tr><th>Fecha</th><th>Hora</th><th>Inscritos</th><th>Estado</th><th></th></tr></thead>
        <tbody>{futuros.map(fila)}{!futuros.length && <tr><td colSpan={5} className="suave">Sin horarios proximos.</td></tr>}</tbody>
      </table></div>

      {pasados.length > 0 && (<>
        <h2>Horarios realizados</h2>
        <div className="tabla"><table>
          <thead><tr><th>Fecha</th><th>Hora</th><th>Inscritos</th><th>Estado</th><th></th></tr></thead>
          <tbody>{pasados.map(fila)}</tbody>
        </table></div>
      </>)}

      <details className="panel" style={{ marginTop: '1rem' }}>
        <summary><b>Editar datos de la clase</b></summary>
        <form action={editarClase} style={{ marginTop: '1rem' }}>
          <input type="hidden" name="id" value={id} />
          <div className="campos">
            <div><label>Nombre</label><input name="nombre" required defaultValue={c.nombre} /></div>
            <div><label>Nivel</label><input name="nivel" defaultValue={c.nivel || ''} /></div>
            <div><label>Sede</label><input name="sede" defaultValue={c.sede || ''} /></div>
            <div><label>Instructor</label><input name="instructor" defaultValue={c.instructor || ''} /></div>
            <div><label>Cupo por defecto</label><input name="cupo_por_defecto" type="number" min="1" defaultValue={c.cupo_por_defecto} /></div>
            <div><label>Horas limite cancelacion</label><input name="horas_limite_cancelacion" type="number" min="0" defaultValue={c.horas_limite_cancelacion} /></div>
          </div>
          <div style={{ marginBottom: '.75rem' }}><label>Descripcion</label><textarea name="descripcion" rows={2} defaultValue={c.descripcion || ''} /></div>
          <button>Guardar</button>
        </form>
      </details>
    </>
  );
}
