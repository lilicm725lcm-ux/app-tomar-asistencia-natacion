'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { conMensaje } from '@/lib/mensajes';

export async function inscribirse(formData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('inscribirse', { p_horario_id: formData.get('horario_id') });
  revalidatePath('/alumno');
  redirect(conMensaje('/alumno', error ? 'error' : 'ok', error ? error.message : 'Inscripcion confirmada'));
}

export async function cancelar(formData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('cancelar_inscripcion', {
    p_inscripcion_id: formData.get('inscripcion_id'),
    p_motivo: String(formData.get('motivo') || '').trim(),
  });
  revalidatePath('/alumno');
  redirect(conMensaje('/alumno', error ? 'error' : 'ok', error ? error.message : 'Inscripcion cancelada'));
}
