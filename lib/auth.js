import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function obtenerSesion() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: perfil } = await supabase.from('perfiles').select('*').eq('id', user.id).single();
  return { supabase, user, perfil };
}

export async function requerirAdmin() {
  const sesion = await obtenerSesion();
  if (sesion.perfil?.rol !== 'admin') redirect('/alumno');
  return sesion;
}
