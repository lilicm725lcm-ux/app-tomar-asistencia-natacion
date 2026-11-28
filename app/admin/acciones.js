'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requerirAdmin } from '@/lib/auth';
import { aISO } from '@/lib/fechas';
import { conMensaje } from '@/lib/mensajes';

const txt = (f, k) => String(f.get(k) || '').trim() || null;

function volver(ruta, error, ok) {
  revalidatePath(ruta.split('?')[0]);
  redirect(conMensaje(ruta, error ? 'error' : 'ok', error ? error.message || String(error) : ok));
}

export async function crearClase(f) {
  const { supabase, user } = await requerirAdmin();
  const { data, error } = await supabase.from('clases').insert({
    nombre: txt(f, 'nombre'), descripcion: txt(f, 'descripcion'), nivel: txt(f, 'nivel'),
    sede: txt(f, 'sede'), instructor: txt(f, 'instructor'),
    cupo_por_defecto: Number(f.get('cupo_por_defecto') || 15),
    horas_limite_cancelacion: Number(f.get('horas_limite_cancelacion') || 2),
    estado: 'borrador', creado_por: user.id,
  }).select('id').single();
  if (error) volver('/admin/clases', error);
  redirect(conMensaje(`/admin/clases/${data.id}`, 'ok', 'Clase creada en borrador. Agregue los horarios y luego abrala.'));
}

export async function editarClase(f) {
  const { supabase } = await requerirAdmin();
  const id = f.get('id');
  const { error } = await supabase.from('clases').update({
    nombre: txt(f, 'nombre'), descripcion: txt(f, 'descripcion'), nivel: txt(f, 'nivel'),
    sede: txt(f, 'sede'), instructor: txt(f, 'instructor'),
    cupo_por_defecto: Number(f.get('cupo_por_defecto') || 15),
    horas_limite_cancelacion: Number(f.get('horas_limite_cancelacion') || 2),
  }).eq('id', id);
  volver(`/admin/clases/${id}`, error, 'Clase actualizada');
}

export async function cambiarEstadoClase(f) {
  const { supabase } = await requerirAdmin();
  const id = f.get('id');
  const estado = f.get('estado');
  const { error } = await supabase.from('clases').update({ estado }).eq('id', id);
  const textos = { abierta: 'Clase abierta: los alumnos ya pueden inscribirse', cerrada: 'Clase cerrada a nuevas inscripciones', borrador: 'Clase devuelta a borrador (oculta para alumnos)' };
  volver(`/admin/clases/${id}`, error, textos[estado]);
}

export async function crearHorarios(f) {
  const { supabase } = await requerirAdmin();
  const claseId = f.get('clase_id');
  const ruta = `/admin/clases/${claseId}`;
  const hora = f.get('hora_inicio');
  const duracion = Number(f.get('duracion') || 60);
  const cupo = Number(f.get('cupo'));
  const desde = f.get('fecha_desde');
  const hasta = f.get('fecha_hasta') || desde;
  const dias = f.getAll('dias').map(Number);
  if (!desde || !hora || !cupo) volver(ruta, 'Complete fecha, hora y cupo');
  if (hasta < desde) volver(ruta, 'La fecha final es anterior a la inicial');

  const filas = [];
  const d = new Date(`${desde}T00:00:00Z`);
  const fin = new Date(`${hasta}T00:00:00Z`);
  while (d <= fin) {
    const fecha = d.toISOString().slice(0, 10);
    if (desde === hasta || dias.length === 0 || dias.includes(d.getUTCDay())) {
      const inicio = aISO(fecha, hora);
      filas.push({ clase_id: claseId, inicio, fin: new Date(new Date(inicio).getTime() + duracion * 60000).toISOString(), cupo });
    }
    d.setUTCDate(d.getUTCDate() + 1);
    if (filas.length > 300) volver(ruta, 'Maximo 300 horarios por operacion');
  }
  if (!filas.length) volver(ruta, 'Ningun dia del rango coincide con los dias seleccionados');
  const { error } = await supabase.from('horarios').insert(filas);
  volver(ruta, error, `${filas.length} horario(s) creado(s)`);
}

export async function cambiarEstadoHorario(f) {
  const { supabase } = await requerirAdmin();
  const id = f.get('id');
  const estado = f.get('estado');
  const volverA = f.get('volver') || `/admin/horarios/${id}`;
  const cambios = { estado };
  if (estado === 'cancelado') {
    cambios.motivo_cancelacion = txt(f, 'motivo');
    if (!cambios.motivo_cancelacion) volver(volverA, 'Indique el motivo de la cancelacion del horario');
  }
  const { error } = await supabase.from('horarios').update(cambios).eq('id', id);
  volver(volverA, error, `Horario ${estado}`);
}

export async function eliminarHorario(f) {
  const { supabase } = await requerirAdmin();
  const id = f.get('id');
  const claseId = f.get('clase_id');
  const { count } = await supabase.from('inscripciones').select('id', { count: 'exact', head: true }).eq('horario_id', id);
  if (count > 0) volver(`/admin/clases/${claseId}`, 'El horario tiene inscripciones; cancelelo en vez de eliminarlo para conservar el registro');
  const { error } = await supabase.from('horarios').delete().eq('id', id);
  volver(`/admin/clases/${claseId}`, error, 'Horario eliminado');
}

export async function marcarAsistencia(f) {
  const { supabase } = await requerirAdmin();
  const horarioId = f.get('horario_id');
  const { error } = await supabase.rpc('marcar_asistencia', {
    p_inscripcion_id: f.get('inscripcion_id'),
    p_asistencia: f.get('asistencia'),
    p_observaciones: txt(f, 'observaciones'),
  });
  volver(`/admin/horarios/${horarioId}`, error, 'Asistencia registrada');
}

export async function cerrarLista(f) {
  const { supabase } = await requerirAdmin();
  const horarioId = f.get('horario_id');
  const { data: pendientes, error } = await supabase.from('inscripciones').select('id')
    .eq('horario_id', horarioId).eq('estado', 'inscrito').eq('asistencia', 'pendiente');
  if (error) volver(`/admin/horarios/${horarioId}`, error);
  for (const p of pendientes) {
    const r = await supabase.rpc('marcar_asistencia', { p_inscripcion_id: p.id, p_asistencia: 'ausente', p_observaciones: null });
    if (r.error) volver(`/admin/horarios/${horarioId}`, r.error);
  }
  await supabase.from('horarios').update({ estado: 'cerrado' }).eq('id', horarioId);
  volver(`/admin/horarios/${horarioId}`, null, `Lista cerrada. ${pendientes.length} pendiente(s) marcados como ausentes`);
}

export async function agregarAlumno(f) {
  const { supabase } = await requerirAdmin();
  const horarioId = f.get('horario_id');
  const { error } = await supabase.rpc('agregar_alumno_admin', { p_horario_id: horarioId, p_alumno_id: f.get('alumno_id') });
  volver(`/admin/horarios/${horarioId}`, error, 'Alumno agregado al horario');
}

export async function cancelarComoAdmin(f) {
  const { supabase } = await requerirAdmin();
  const horarioId = f.get('horario_id');
  const { error } = await supabase.rpc('cancelar_inscripcion', { p_inscripcion_id: f.get('inscripcion_id'), p_motivo: txt(f, 'motivo') || '' });
  volver(`/admin/horarios/${horarioId}`, error, 'Inscripcion cancelada');
}

export async function actualizarAlumno(f) {
  const { supabase } = await requerirAdmin();
  const cambios = {};
  if (f.has('activo')) cambios.activo = f.get('activo') === 'true';
  if (f.has('rol')) cambios.rol = f.get('rol');
  const { error } = await supabase.from('perfiles').update(cambios).eq('id', f.get('id'));
  volver('/admin/alumnos', error, 'Usuario actualizado');
}
