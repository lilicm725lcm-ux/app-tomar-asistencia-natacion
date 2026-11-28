import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Recibe el enlace de confirmacion de correo / recuperacion de clave
export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const siguiente = url.searchParams.get('next') || '/';
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(siguiente, url.origin));
  }
  return NextResponse.redirect(new URL('/login?error=' + encodeURIComponent('El enlace no es valido o ya vencio'), url.origin));
}
