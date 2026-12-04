-- =====================================================================
-- Peticiones Granada10 · esquema de base de datos (Supabase / Postgres)
-- Pegar entero en Supabase → SQL Editor → Run. Se puede volver a ejecutar
-- sin perder datos.
-- =====================================================================

-- Peticiones de canciones -------------------------------------------------
create table if not exists public.peticiones (
  id          bigint generated always as identity primary key,
  night_id    date        not null,             -- día en que empieza la noche
  device_id   uuid,                              -- móvil anónimo; se borra a los 30 días
  song_key    text        not null,             -- misma canción aunque cambie el id de Deezer
  track_id    text        not null,
  title       text        not null,
  artist      text        not null,
  cover       text        not null default '',
  duration    int         not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists peticiones_noche_cancion on public.peticiones (night_id, song_key);
create index if not exists peticiones_noche_movil  on public.peticiones (night_id, device_id, created_at desc);
create index if not exists peticiones_para_anonimizar on public.peticiones (created_at) where device_id is not null;
-- Un móvil no puede pedir la misma canción dos veces en una noche.
create unique index if not exists peticiones_una_por_cancion on public.peticiones (night_id, device_id, song_key);

-- Lista negra -------------------------------------------------------------
create table if not exists public.lista_negra (
  id          bigint generated always as identity primary key,
  tipo        text not null check (tipo in ('cancion', 'artista')),
  valor       text not null,                     -- song_key o nombre de artista en minúsculas
  etiqueta    text not null,                     -- lo que se ve en la página de ajustes
  created_at  timestamptz not null default now(),
  unique (tipo, valor)
);

-- Nadie entra a las tablas directamente: solo el servidor, con la clave secreta.
alter table public.peticiones  enable row level security;
alter table public.lista_negra enable row level security;
revoke all on public.peticiones, public.lista_negra from anon, authenticated;

-- Estado de un móvil en la noche -----------------------------------------
create or replace function public.estado_dispositivo(p_night date, p_device uuid, p_now timestamptz, p_cooldown_seconds int)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'cooldown_ends_at',
      (select case when max(created_at) + make_interval(secs => p_cooldown_seconds) > p_now
                   then max(created_at) + make_interval(secs => p_cooldown_seconds) end
         from peticiones where night_id = p_night and device_id = p_device),
    'requested',
      coalesce((select json_agg(song_key) from peticiones where night_id = p_night and device_id = p_device), '[]'::json)
  );
$$;

-- Guardar una petición comprobando la espera y las repetidas, todo de una vez.
create or replace function public.pedir_cancion(
  p_night date, p_device uuid, p_now timestamptz, p_cooldown_seconds int,
  p_song_key text, p_track_id text, p_title text, p_artist text, p_cover text, p_duration int
) returns json language plpgsql security definer set search_path = public as $$
declare
  v_last timestamptz;
  v_ends timestamptz;
begin
  -- Una petición a la vez por móvil (evita saltarse la espera pulsando dos veces).
  perform pg_advisory_xact_lock(hashtextextended(p_device::text, 0));

  if exists (select 1 from peticiones where night_id = p_night and device_id = p_device and song_key = p_song_key) then
    select max(created_at) + make_interval(secs => p_cooldown_seconds) into v_ends
      from peticiones where night_id = p_night and device_id = p_device;
    return json_build_object('ok', false, 'reason', 'duplicate',
                             'cooldown_ends_at', case when v_ends > p_now then v_ends end);
  end if;

  select max(created_at) into v_last from peticiones where night_id = p_night and device_id = p_device;
  if v_last is not null and v_last + make_interval(secs => p_cooldown_seconds) > p_now then
    return json_build_object('ok', false, 'reason', 'cooldown',
                             'cooldown_ends_at', v_last + make_interval(secs => p_cooldown_seconds));
  end if;

  insert into peticiones (night_id, device_id, song_key, track_id, title, artist, cover, duration, created_at)
  values (p_night, p_device, p_song_key, p_track_id, p_title, p_artist, p_cover, p_duration, p_now);

  -- Privacidad: los móviles de hace más de 30 días dejan de estar ligados a sus peticiones.
  update peticiones set device_id = null
   where device_id is not null and created_at < p_now - interval '30 days';

  return json_build_object('ok', true, 'cooldown_ends_at', p_now + make_interval(secs => p_cooldown_seconds));
end;
$$;

-- Ranking de una noche --------------------------------------------------------
create or replace function public.ranking_noche(p_night date, p_limit int)
returns table (song_key text, track_id text, title text, artist text, cover text, duration int, count bigint)
language sql stable security definer set search_path = public as $$
  select p.song_key,
         (array_agg(p.track_id order by p.created_at))[1],
         (array_agg(p.title    order by p.created_at))[1],
         (array_agg(p.artist   order by p.created_at))[1],
         (array_agg(p.cover    order by p.created_at))[1],
         (array_agg(p.duration order by p.created_at))[1],
         count(*)
    from peticiones p
   where p.night_id = p_night
   group by p.song_key
   order by count(*) desc, min(p.created_at)
   limit p_limit;
$$;

-- Actividad de la noche para la vista DJ ------------------------------------
create or replace function public.actividad_noche(p_night date, p_recent int)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'total',        (select count(*) from peticiones where night_id = p_night),
    'devices',      (select count(distinct device_id) from peticiones where night_id = p_night),
    'recent',       coalesce((select json_agg(r) from (
                       select track_id, song_key, title, artist, cover, duration, created_at
                         from peticiones where night_id = p_night
                        order by created_at desc limit p_recent) r), '[]'::json)
  );
$$;

-- Estadísticas entre dos fechas ------------------------------------------------
create or replace function public.estadisticas(p_desde date, p_hasta date, p_top int)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'total', (select count(*) from peticiones where night_id between p_desde and p_hasta),
    'nights', coalesce((select json_agg(n order by n.night_id desc) from (
        select night_id, count(*) as total, count(distinct device_id) as devices
          from peticiones where night_id between p_desde and p_hasta
         group by night_id) n), '[]'::json),
    'top', coalesce((select json_agg(t) from (
        select song_key,
               (array_agg(track_id order by created_at))[1] as track_id,
               (array_agg(title    order by created_at))[1] as title,
               (array_agg(artist   order by created_at))[1] as artist,
               (array_agg(cover    order by created_at))[1] as cover,
               (array_agg(duration order by created_at))[1] as duration,
               count(*) as count,
               count(distinct night_id) as nights
          from peticiones where night_id between p_desde and p_hasta
         group by song_key
         order by count(*) desc, min(created_at)
         limit p_top) t), '[]'::json)
  );
$$;

-- Solo el servidor (clave secreta) puede usar estas funciones.
revoke execute on function public.estado_dispositivo(date, uuid, timestamptz, int) from public, anon, authenticated;
revoke execute on function public.pedir_cancion(date, uuid, timestamptz, int, text, text, text, text, text, int) from public, anon, authenticated;
revoke execute on function public.ranking_noche(date, int) from public, anon, authenticated;
revoke execute on function public.actividad_noche(date, int) from public, anon, authenticated;
revoke execute on function public.estadisticas(date, date, int) from public, anon, authenticated;
grant execute on function public.estado_dispositivo(date, uuid, timestamptz, int) to service_role;
grant execute on function public.pedir_cancion(date, uuid, timestamptz, int, text, text, text, text, text, int) to service_role;
grant execute on function public.ranking_noche(date, int) to service_role;
grant execute on function public.actividad_noche(date, int) to service_role;
grant execute on function public.estadisticas(date, date, int) to service_role;
grant select, insert, delete on public.lista_negra to service_role;
grant usage on all sequences in schema public to service_role;
