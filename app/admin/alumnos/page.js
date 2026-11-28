import { requerirAdmin } from '@/lib/auth';
import { fmtFecha } from '@/lib/fechas';
import Mensajes from '@/components/Mensajes';
import { actualizarAlumno } from '../acciones';

export default async function Alumnos({ searchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requerirAdmin();
  const q = (sp?.q || '').trim();
  let consulta = supabase.from('perfiles').select('*').order('nombre_completo');
  if (q) consulta = consulta.or(`nombre_completo.ilike.%${q.replace(/[%,()]/g, '')}%,documento.ilike.%${q.replace(/[%,()]/g, '')}%`);
  const { data: personas } = await consulta;
  return (
    <>
      <Mensajes sp={sp} />
      <h1>Alumnos y usuarios</h1>
      <p className="suave">Los alumnos se registran solos desde la pantalla de ingreso. Aqui puede desactivarlos o asignar el rol de administrador.</p>
      <form className="acciones" style={{ marginBottom: '1rem' }}>
        <input name="q" defaultValue={q} placeholder="Buscar por nombre o documento" style={{ maxWidth: 320 }} />
        <button className="sec">Buscar</button>
      </form>
      <div className="tabla"><table>
        <thead><tr><th>Nombre</th><th>Documento</th><th>Telefono</th><th>Correo</th><th>Acudiente</th><th>Registro</th><th>Rol</th><th>Estado</th></tr></thead>
        <tbody>
          {(personas || []).map((p) => (
            <tr key={p.id}>
              <td>{p.nombre_completo}</td><td>{p.documento}</td><td>{p.telefono}</td><td>{p.email}</td>
              <td>{p.acudiente}{p.telefono_acudiente && <div className="suave">{p.telefono_acudiente}</div>}</td>
              <td>{fmtFecha(p.creado_en)}</td>
              <td>
                {p.id === user.id ? <span className="etq">admin (usted)</span> : (
                  <form action={actualizarAlumno} className="acciones">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="rol" value={p.rol === 'admin' ? 'alumno' : 'admin'} />
                    <span className="etq">{p.rol}</span>
                    <button className="sec chico">{p.rol === 'admin' ? 'Quitar admin' : 'Hacer admin'}</button>
                  </form>
                )}
              </td>
              <td>
                {p.id !== user.id && (
                  <form action={actualizarAlumno} className="acciones">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="activo" value={p.activo ? 'false' : 'true'} />
                    <span className={`etq ${p.activo ? 'abierto' : 'cancelado'}`}>{p.activo ? 'Activo' : 'Inactivo'}</span>
                    <button className="sec chico">{p.activo ? 'Desactivar' : 'Activar'}</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
