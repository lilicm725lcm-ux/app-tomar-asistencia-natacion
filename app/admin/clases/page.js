import { requerirAdmin } from '@/lib/auth';
import { ETIQUETA_CLASE } from '@/lib/mensajes';
import Mensajes from '@/components/Mensajes';
import { crearClase } from '../acciones';

export default async function Clases({ searchParams }) {
  const sp = await searchParams;
  const { supabase } = await requerirAdmin();
  const { data: clases } = await supabase.from('clases').select('*, horarios(count)').order('creado_en', { ascending: false });
  return (
    <>
      <Mensajes sp={sp} />
      <h1>Clases</h1>
      <details className="panel" open={!clases?.length}>
        <summary><b>Programar nueva clase</b></summary>
        <form action={crearClase} style={{ marginTop: '1rem' }}>
          <div className="campos">
            <div><label>Nombre</label><input name="nombre" required placeholder="Ej: Iniciacion infantil" /></div>
            <div><label>Nivel</label><input name="nivel" /></div>
            <div><label>Sede / piscina</label><input name="sede" /></div>
            <div><label>Instructor</label><input name="instructor" /></div>
            <div><label>Cupo por horario</label><input name="cupo_por_defecto" type="number" min="1" defaultValue="15" required /></div>
            <div><label>Horas minimas para cancelar sin penalidad</label><input name="horas_limite_cancelacion" type="number" min="0" defaultValue="2" required /></div>
          </div>
          <div style={{ marginBottom: '.75rem' }}><label>Descripcion</label><textarea name="descripcion" rows={2} /></div>
          <button>Crear clase</button>
        </form>
      </details>
      <div className="tabla"><table>
        <thead><tr><th>Clase</th><th>Nivel</th><th>Sede</th><th>Instructor</th><th>Horarios</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          {(clases || []).map((c) => (
            <tr key={c.id}>
              <td>{c.nombre}</td><td>{c.nivel}</td><td>{c.sede}</td><td>{c.instructor}</td>
              <td>{c.horarios?.[0]?.count ?? 0}</td>
              <td><span className={`etq ${c.estado}`}>{ETIQUETA_CLASE[c.estado]}</span></td>
              <td><a href={`/admin/clases/${c.id}`}>Gestionar</a></td>
            </tr>
          ))}
          {!clases?.length && <tr><td colSpan={7} className="suave">Aun no hay clases.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
