import { createClient } from '@/lib/supabase/server';
import { rangoPeriodo } from '@/lib/fechas';
import { cargarDatosPeriodo, traerTodo } from '@/lib/estadisticas';
import { generarExcel } from '@/lib/excel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('No autenticado', { status: 401 });
  const { data: perfil } = await supabase.from('perfiles').select('rol').eq('id', user.id).single();
  if (perfil?.rol !== 'admin') return new Response('No autorizado', { status: 403 });

  const url = new URL(request.url);
  const r = rangoPeriodo(url.searchParams.get('desde'), url.searchParams.get('hasta'));
  try {
    const datos = await cargarDatosPeriodo(supabase, r.inicio, r.fin);
    const clases = await traerTodo(() => supabase.from('clases').select('*').order('nombre'));
    const bitacora = await traerTodo(() => supabase.from('bitacora').select('*')
      .gte('creado_en', r.inicio).lt('creado_en', r.fin).order('creado_en'));
    const buffer = await generarExcel({ ...datos, clases, bitacora, desde: r.desde, hasta: r.hasta });
    return new Response(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="asistencia_${r.desde}_a_${r.hasta}.xlsx"`,
      },
    });
  } catch (e) {
    return new Response('Error generando el informe: ' + e.message, { status: 500 });
  }
}
