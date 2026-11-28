-- =====================================================================
-- Control de clases de natacion y asistencia
-- Ejecutar completo en Supabase > SQL Editor (una sola vez).
-- Zona horaria de referencia de la app: America/Bogota
-- =====================================================================

-- ---------- Tipos ----------
do $$ begin
  create type rol_usuario as enum ('admin', 'alumno');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_clase as enum ('borrador', 'abierta', 'cerrada');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_horario as enum ('abierto', 'cerrado', 'cancelado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_inscripcion as enum ('inscrito', 'cancelado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_asistencia as enum ('pendiente', 'presente', 'tarde', 'ausente', 'excusa');
exception when duplicate_object then null; end $$;

-- ---------- Tablas ----------
create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre_completo text not null default '',
  documento text,
  telefono text,
  fecha_nacimiento date,
  acudiente text,
  telefono_acudiente text,
  email text,
  rol rol_usuario not null default 'alumno',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table if not exists public.clases (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  nivel text,
  sede text,
  instructor text,
  cupo_por_defecto int not null default 15 check (cupo_por_defecto > 0),
  horas_limite_cancelacion int not null default 2 check (horas_limite_cancelacion >= 0),
  estado estado_clase not null default 'borrador',
  creado_por uuid references auth.users(id),
  creado_en timestamptz not null default now()
);

create table if not exists public.horarios (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid not null references public.clases(id) on delete cascade,
  inicio timestamptz not null,
  fin timestamptz not null,
  cupo int not null check (cupo > 0),
  estado estado_horario not null default 'abierto',
  motivo_cancelacion text,
  creado_en timestamptz not null default now(),
  check (fin > inicio)
);
create index if not exists horarios_clase_idx on public.horarios(clase_id);
create index if not exists horarios_inicio_idx on public.horarios(inicio);

create table if not exists public.inscripciones (
  id uuid primary key default gen_random_uuid(),
  horario_id uuid not null references public.horarios(id) on delete cascade,
  alumno_id uuid not null references public.perfiles(id) on delete cascade,
  estado estado_inscripcion not null default 'inscrito',
  inscrito_en timestamptz not null default now(),
  cancelado_en timestamptz,
  motivo_cancelacion text,
  cancelacion_tardia boolean not null default false,
  asistencia estado_asistencia not null default 'pendiente',
  asistencia_marcada_en timestamptz,
  asistencia_marcada_por uuid references auth.users(id),
  observaciones text,
  agregado_por_admin boolean not null default false,
  unique (horario_id, alumno_id)
);
create index if not exists inscripciones_alumno_idx on public.inscripciones(alumno_id);

-- Bitacora: deja rastro de cada inscripcion, cancelacion y marcacion
create table if not exists public.bitacora (
  id bigint generated always as identity primary key,
  inscripcion_id uuid references public.inscripciones(id) on delete set null,
  horario_id uuid,
  alumno_id uuid,
  accion text not null,
  detalle text,
  usuario_id uuid,
  creado_en timestamptz not null default now()
);

-- ---------- Funciones auxiliares ----------
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin' and activo);
$$;

-- Crea el perfil automaticamente al registrarse
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre_completo, documento, telefono, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre_completo', ''),
    new.raw_user_meta_data->>'documento',
    new.raw_user_meta_data->>'telefono',
    new.email
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- Impide que un alumno se cambie el rol a si mismo
create or replace function public.proteger_rol()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.rol is distinct from old.rol or new.activo is distinct from old.activo)
     and auth.uid() is not null and not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar rol o estado';
  end if;
  return new;
end $$;

drop trigger if exists perfiles_proteger_rol on public.perfiles;
create trigger perfiles_proteger_rol
  before update on public.perfiles
  for each row execute function public.proteger_rol();

-- ---------- Reglas de negocio (RPC) ----------

-- Inscribirse a un horario
create or replace function public.inscribirse(p_horario_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_h record;
  v_ocupados int;
  v_id uuid;
  v_existente record;
begin
  if v_uid is null then raise exception 'Debe iniciar sesion'; end if;

  if not exists (select 1 from perfiles where id = v_uid and activo) then
    raise exception 'Su usuario esta inactivo. Comuniquese con el club';
  end if;

  select h.*, c.estado as estado_clase into v_h
  from horarios h join clases c on c.id = h.clase_id
  where h.id = p_horario_id
  for update of h;

  if not found then raise exception 'Horario no existe'; end if;
  if v_h.estado_clase <> 'abierta' then raise exception 'La clase no esta abierta a inscripciones'; end if;
  if v_h.estado <> 'abierto' then raise exception 'El horario no esta abierto'; end if;
  if v_h.inicio <= now() then raise exception 'El horario ya inicio o ya paso'; end if;

  select count(*) into v_ocupados from inscripciones
  where horario_id = p_horario_id and estado = 'inscrito';

  select * into v_existente from inscripciones
  where horario_id = p_horario_id and alumno_id = v_uid;

  if found and v_existente.estado = 'inscrito' then
    raise exception 'Ya esta inscrito en este horario';
  end if;

  if v_ocupados >= v_h.cupo then raise exception 'No hay cupos disponibles'; end if;

  if found then
    update inscripciones set
      estado = 'inscrito', inscrito_en = now(), cancelado_en = null,
      motivo_cancelacion = null, cancelacion_tardia = false, asistencia = 'pendiente'
    where id = v_existente.id returning id into v_id;
  else
    insert into inscripciones (horario_id, alumno_id) values (p_horario_id, v_uid)
    returning id into v_id;
  end if;

  insert into bitacora (inscripcion_id, horario_id, alumno_id, accion, usuario_id)
  values (v_id, p_horario_id, v_uid, 'inscripcion', v_uid);
  return v_id;
end $$;

-- Cancelar inscripcion (alumno propio o admin)
create or replace function public.cancelar_inscripcion(p_inscripcion_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_i record;
  v_tardia boolean;
begin
  if v_uid is null then raise exception 'Debe iniciar sesion'; end if;

  select i.*, h.inicio, c.horas_limite_cancelacion into v_i
  from inscripciones i
  join horarios h on h.id = i.horario_id
  join clases c on c.id = h.clase_id
  where i.id = p_inscripcion_id
  for update of i;

  if not found then raise exception 'Inscripcion no existe'; end if;
  if v_i.alumno_id <> v_uid and not es_admin() then raise exception 'No autorizado'; end if;
  if v_i.estado = 'cancelado' then raise exception 'La inscripcion ya estaba cancelada'; end if;
  if v_i.inicio <= now() and not es_admin() then
    raise exception 'No se puede cancelar una clase que ya inicio';
  end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Debe indicar el motivo de la cancelacion'; end if;

  v_tardia := now() > v_i.inicio - make_interval(hours => v_i.horas_limite_cancelacion);

  update inscripciones set
    estado = 'cancelado', cancelado_en = now(), motivo_cancelacion = p_motivo,
    cancelacion_tardia = v_tardia, asistencia = 'pendiente'
  where id = p_inscripcion_id;

  insert into bitacora (inscripcion_id, horario_id, alumno_id, accion, detalle, usuario_id)
  values (p_inscripcion_id, v_i.horario_id, v_i.alumno_id,
          case when v_tardia then 'cancelacion_tardia' else 'cancelacion' end, p_motivo, v_uid);
end $$;

-- Marcar asistencia (solo admin)
create or replace function public.marcar_asistencia(p_inscripcion_id uuid, p_asistencia estado_asistencia, p_observaciones text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_i record;
begin
  if not es_admin() then raise exception 'Solo el administrador marca asistencia'; end if;
  select * into v_i from inscripciones where id = p_inscripcion_id;
  if not found then raise exception 'Inscripcion no existe'; end if;
  if v_i.estado = 'cancelado' then raise exception 'La inscripcion esta cancelada'; end if;

  update inscripciones set
    asistencia = p_asistencia,
    asistencia_marcada_en = now(),
    asistencia_marcada_por = auth.uid(),
    observaciones = coalesce(p_observaciones, observaciones)
  where id = p_inscripcion_id;

  insert into bitacora (inscripcion_id, horario_id, alumno_id, accion, detalle, usuario_id)
  values (p_inscripcion_id, v_i.horario_id, v_i.alumno_id, 'asistencia', p_asistencia::text, auth.uid());
end $$;

-- Agregar alumno a un horario desde administracion (asiste sin inscribirse, o inscripcion asistida)
create or replace function public.agregar_alumno_admin(p_horario_id uuid, p_alumno_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not es_admin() then raise exception 'No autorizado'; end if;
  insert into inscripciones (horario_id, alumno_id, agregado_por_admin)
  values (p_horario_id, p_alumno_id, true)
  on conflict (horario_id, alumno_id) do update set
    estado = 'inscrito', cancelado_en = null, motivo_cancelacion = null,
    cancelacion_tardia = false, agregado_por_admin = true
  returning id into v_id;

  insert into bitacora (inscripcion_id, horario_id, alumno_id, accion, usuario_id)
  values (v_id, p_horario_id, p_alumno_id, 'agregado_por_admin', auth.uid());
  return v_id;
end $$;

-- ---------- Vista de ocupacion ----------
create or replace view public.horarios_ocupacion
with (security_invoker = true) as
select h.*,
  (select count(*) from public.inscripciones i where i.horario_id = h.id and i.estado = 'inscrito')::int as inscritos
from public.horarios h;

-- Conteo publico de cupos (los alumnos no ven inscripciones ajenas)
create or replace function public.cupos_ocupados(p_horario_ids uuid[])
returns table (horario_id uuid, inscritos int)
language sql stable security definer set search_path = public as $$
  select h.id, (select count(*)::int from inscripciones i where i.horario_id = h.id and i.estado = 'inscrito')
  from horarios h where h.id = any(p_horario_ids);
$$;

-- ---------- Seguridad a nivel de filas (RLS) ----------
alter table public.perfiles enable row level security;
alter table public.clases enable row level security;
alter table public.horarios enable row level security;
alter table public.inscripciones enable row level security;
alter table public.bitacora enable row level security;

drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_admin());
drop policy if exists perfiles_update on public.perfiles;
create policy perfiles_update on public.perfiles for update to authenticated
  using (id = auth.uid() or public.es_admin()) with check (id = auth.uid() or public.es_admin());

drop policy if exists clases_select on public.clases;
create policy clases_select on public.clases for select to authenticated
  using (estado <> 'borrador' or public.es_admin());
drop policy if exists clases_admin on public.clases;
create policy clases_admin on public.clases for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists horarios_select on public.horarios;
create policy horarios_select on public.horarios for select to authenticated
  using (public.es_admin() or exists (select 1 from public.clases c where c.id = clase_id and c.estado <> 'borrador'));
drop policy if exists horarios_admin on public.horarios;
create policy horarios_admin on public.horarios for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- Inscripciones: el alumno solo LEE las suyas; toda escritura pasa por las funciones RPC
drop policy if exists inscripciones_select on public.inscripciones;
create policy inscripciones_select on public.inscripciones for select to authenticated
  using (alumno_id = auth.uid() or public.es_admin());
drop policy if exists inscripciones_admin on public.inscripciones;
create policy inscripciones_admin on public.inscripciones for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

drop policy if exists bitacora_select on public.bitacora;
create policy bitacora_select on public.bitacora for select to authenticated
  using (public.es_admin());

-- Permisos de ejecucion
revoke all on function public.marcar_asistencia(uuid, estado_asistencia, text) from public, anon;
revoke all on function public.agregar_alumno_admin(uuid, uuid) from public, anon;
revoke all on function public.inscribirse(uuid) from public, anon;
revoke all on function public.cancelar_inscripcion(uuid, text) from public, anon;
grant execute on function public.marcar_asistencia(uuid, estado_asistencia, text) to authenticated;
grant execute on function public.agregar_alumno_admin(uuid, uuid) to authenticated;
grant execute on function public.inscribirse(uuid) to authenticated;
grant execute on function public.cancelar_inscripcion(uuid, text) to authenticated;
grant execute on function public.cupos_ocupados(uuid[]) to authenticated;

-- =====================================================================
-- PASO FINAL (manual): convertir su usuario en administrador.
-- 1) Registrese en la app con su correo.
-- 2) Ejecute, cambiando el correo:
--    update public.perfiles set rol = 'admin' where email = 'SU_CORREO@dominio.com';
-- =====================================================================
