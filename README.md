# Control de clases de natacion y asistencia

App web para programar clases y horarios, abrir inscripciones, llevar asistencia y descargar informes en Excel.
Stack: Next.js 15 + Supabase (usuarios y base de datos) + Vercel (publicacion).

## Que hace

**Administrador (entrenador / club)**
- Crea la clase (nombre, nivel, sede, instructor, cupo, horas minimas para cancelar sin penalidad).
- Agrega horarios: uno solo o repetidos por dias de la semana en un rango de fechas.
- Abre la clase para inscripciones, la cierra o la deja en borrador (oculta).
- Toma asistencia por horario: presente, tarde, ausente, excusa, con observacion.
- "Cerrar lista": los que no se marcaron quedan como ausentes.
- Agrega alumnos a mano a un horario, cancela inscripciones o cancela un horario completo con motivo.
- Panel con: horarios de los proximos 7 dias, horarios pasados sin asistencia registrada, alumnos que estan faltando, cancelaciones recientes.
- Informes por periodo y descarga en Excel.

**Alumno**
- Se registra con correo y clave (nombre, documento, telefono).
- Ve las clases abiertas con cupos disponibles y se inscribe al horario.
- Cancela indicando motivo obligatorio. Si cancela dentro del limite de horas, queda como cancelacion tardia.
- Ve su historial de asistencia.

**Control estricto (aplicado en la base de datos, no solo en pantalla)**
- No se puede inscribir sin cupo, en clase cerrada/borrador, en horario pasado ni dos veces.
- Un alumno no puede ver datos de otros alumnos ni marcarse asistencia.
- Un alumno no puede cambiarse el rol a administrador.
- Toda inscripcion, cancelacion y marcacion queda en la bitacora con fecha y usuario.

**Excel** (hojas): Informe, Resumen por alumno, Detalle asistencia, Cancelaciones, Horarios, Base alumnos, Clases, Bitacora.

Criterios usados (ajustables en `lib/estadisticas.js`):
- % asistencia = (presente + tarde) / (presente + tarde + ausente).
- Alerta = 2 o mas faltas seguidas, asistencia menor a 70% o 2 o mas cancelaciones tardias.

## Instalacion paso a paso

### 1. Supabase
1. Crear un proyecto en https://supabase.com
2. SQL Editor > New query > pegar todo `supabase/schema.sql` > Run.
3. Authentication > URL Configuration:
   - Site URL: la URL de Vercel (ej. `https://su-app.vercel.app`)
   - Redirect URLs: agregar `https://su-app.vercel.app/auth/callback` y `http://localhost:3000/auth/callback`
4. Project Settings > API: copiar `Project URL` y la llave `anon public`.

### 2. Vercel
1. https://vercel.com > Add New > Project > importar este repositorio de GitHub.
2. En Environment Variables agregar:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (la URL final de Vercel)
3. Deploy. Si cambia variables despues, haga Redeploy.

### 3. Crear el administrador
1. Entre a la app y registrese con su correo.
2. En Supabase > SQL Editor ejecute:
   ```sql
   update public.perfiles set rol = 'admin' where email = 'SU_CORREO';
   ```
3. Salga y vuelva a ingresar. Desde Alumnos puede nombrar otros administradores.

### Desarrollo local
```bash
cp .env.example .env.local   # completar valores
npm install
npm run dev
```

## Zona horaria
Las horas se manejan en hora de Colombia (America/Bogota, UTC-5).
