import { requerirAdmin } from '@/lib/auth';
import Barra from '@/components/Barra';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  const { perfil } = await requerirAdmin();
  return (
    <>
      <Barra nombre={perfil.nombre_completo} enlaces={[
        ['/admin', 'Panel'], ['/admin/clases', 'Clases y horarios'], ['/admin/alumnos', 'Alumnos'],
        ['/admin/informes', 'Informes'], ['/alumno', 'Vista alumno'],
      ]} />
      <main className="contenedor">{children}</main>
    </>
  );
}
