import { obtenerSesion } from '@/lib/auth';
import Barra from '@/components/Barra';
import Mensajes from '@/components/Mensajes';
import { guardarPerfil, cambiarClave } from './acciones';

export const dynamic = 'force-dynamic';

export default async function Perfil({ searchParams }) {
  const sp = await searchParams;
  const { perfil, user } = await obtenerSesion();
  const p = perfil || {};
  return (
    <>
      <Barra nombre={p.nombre_completo} enlaces={[
        ...(p.rol === 'admin' ? [['/admin', 'Administracion']] : []),
        ['/alumno', 'Clases'], ['/perfil', 'Mi perfil'],
      ]} />
      <main className="contenedor">
        <Mensajes sp={sp} />
        <h1>Mi perfil</h1>
        <form action={guardarPerfil} className="panel">
          <p className="suave">Correo: {user.email}</p>
          <div className="campos">
            <div><label>Nombre completo</label><input name="nombre_completo" defaultValue={p.nombre_completo} required /></div>
            <div><label>Documento</label><input name="documento" defaultValue={p.documento || ''} /></div>
            <div><label>Telefono</label><input name="telefono" defaultValue={p.telefono || ''} /></div>
            <div><label>Fecha de nacimiento</label><input type="date" name="fecha_nacimiento" defaultValue={p.fecha_nacimiento || ''} /></div>
            <div><label>Acudiente (si es menor de edad)</label><input name="acudiente" defaultValue={p.acudiente || ''} /></div>
            <div><label>Telefono del acudiente</label><input name="telefono_acudiente" defaultValue={p.telefono_acudiente || ''} /></div>
          </div>
          <button>Guardar datos</button>
        </form>
        <form action={cambiarClave} className="panel">
          <h2 style={{ marginTop: 0 }}>Cambiar clave</h2>
          <div className="campos"><div><label>Nueva clave</label><input type="password" name="clave" minLength={6} required /></div></div>
          <button className="sec">Actualizar clave</button>
        </form>
      </main>
    </>
  );
}
