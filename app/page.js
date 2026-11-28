import { redirect } from 'next/navigation';
import { obtenerSesion } from '@/lib/auth';

export default async function Inicio() {
  const { perfil } = await obtenerSesion();
  redirect(perfil?.rol === 'admin' ? '/admin' : '/alumno');
}
