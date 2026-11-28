'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function Login() {
  const [modo, setModo] = useState('ingresar');
  const [msg, setMsg] = useState(null);
  const [cargando, setCargando] = useState(false);
  const supabase = createClient();
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '');

  async function enviar(e) {
    e.preventDefault();
    setMsg(null); setCargando(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email')).trim();
    const password = String(f.get('password') || '');
    try {
      if (modo === 'ingresar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.href = '/';
        return;
      }
      if (modo === 'registro') {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: `${sitio}/auth/callback`,
            data: {
              nombre_completo: String(f.get('nombre')).trim(),
              documento: String(f.get('documento')).trim(),
              telefono: String(f.get('telefono')).trim(),
            },
          },
        });
        if (error) throw error;
        if (data.session) { window.location.href = '/'; return; }
        setMsg({ tipo: 'ok', texto: 'Registro creado. Revise su correo y confirme la cuenta para ingresar.' });
      }
      if (modo === 'recuperar') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${sitio}/auth/callback?next=/perfil` });
        if (error) throw error;
        setMsg({ tipo: 'ok', texto: 'Si el correo esta registrado, le llegara un enlace para cambiar la clave.' });
      }
    } catch (err) {
      setMsg({ tipo: 'error', texto: traducir(err.message) });
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="login">
      <div className="panel">
        <h1>Control de Natacion</h1>
        <div className="pestanas">
          <button type="button" className={modo === 'ingresar' ? '' : 'sec'} onClick={() => setModo('ingresar')}>Ingresar</button>
          <button type="button" className={modo === 'registro' ? '' : 'sec'} onClick={() => setModo('registro')}>Registrarme</button>
        </div>
        {msg && <div className={`msg ${msg.tipo}`}>{msg.texto}</div>}
        <form onSubmit={enviar}>
          {modo === 'registro' && (
            <>
              <div style={{ marginBottom: '.75rem' }}><label>Nombre completo del alumno</label><input name="nombre" required /></div>
              <div className="campos">
                <div><label>Documento</label><input name="documento" required /></div>
                <div><label>Telefono</label><input name="telefono" required /></div>
              </div>
            </>
          )}
          <div style={{ marginBottom: '.75rem' }}><label>Correo</label><input name="email" type="email" required autoComplete="email" /></div>
          {modo !== 'recuperar' && (
            <div style={{ marginBottom: '1rem' }}><label>Clave</label><input name="password" type="password" minLength={6} required autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} /></div>
          )}
          <button disabled={cargando} style={{ width: '100%' }}>
            {cargando ? 'Procesando...' : modo === 'ingresar' ? 'Ingresar' : modo === 'registro' ? 'Crear cuenta' : 'Enviar enlace'}
          </button>
        </form>
        <p className="suave" style={{ marginTop: '1rem' }}>
          {modo === 'recuperar'
            ? <a href="#" onClick={(e) => { e.preventDefault(); setModo('ingresar'); }}>Volver a ingresar</a>
            : <a href="#" onClick={(e) => { e.preventDefault(); setModo('recuperar'); }}>Olvide mi clave</a>}
        </p>
      </div>
    </main>
  );
}

function traducir(m = '') {
  if (m.includes('Invalid login credentials')) return 'Correo o clave incorrectos.';
  if (m.includes('Email not confirmed')) return 'Debe confirmar su correo antes de ingresar.';
  if (m.includes('already registered')) return 'Ese correo ya tiene una cuenta.';
  if (m.includes('Password should be')) return 'La clave debe tener al menos 6 caracteres.';
  return m;
}
