'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { conMensaje } from '@/lib/mensajes';

export async function guardarPerfil(formData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const campos = ['nombre_completo', 'documento', 'telefono', 'acudiente', 'telefono_acudiente'];
  const datos = Object.fromEntries(campos.map((c) => [c, String(formData.get(c) || '').trim() || null]));
  datos.nombre_completo = datos.nombre_completo || '';
  datos.fecha_nacimiento = formData.get('fecha_nacimiento') || null;
  const { error } = await supabase.from('perfiles').update(datos).eq('id', user.id);
  redirect(conMensaje('/perfil', error ? 'error' : 'ok', error ? error.message : 'Datos guardados'));
}

export async function cambiarClave(formData) {
  const supabase = await createClient();
  const clave = String(formData.get('clave') || '');
  if (clave.length < 6) redirect(conMensaje('/perfil', 'error', 'La clave debe tener al menos 6 caracteres'));
  const { error } = await supabase.auth.updateUser({ password: clave });
  redirect(conMensaje('/perfil', error ? 'error' : 'ok', error ? error.message : 'Clave actualizada'));
}
