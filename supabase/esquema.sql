-- Votación de jugadores. Pegar entero en Supabase > SQL Editor > Run.
-- Antes, crea tu usuario en Authentication > Users. Se puede ejecutar más de una vez sin perder votos.

create schema if not exists votacion;
revoke all on schema votacion from public;

create table if not exists votacion.jugadores (
  id int primary key,
  equipo text not null check (equipo in ('A', 'B')),
  dorsal int not null,
  nombre text not null,
  capitan boolean not null default false,
  x numeric not null,  -- 0 = banda izquierda del equipo, 100 = derecha
  y numeric not null   -- 0 = portería propia, 100 = centro del campo
);
create table if not exists votacion.votantes (
  id uuid primary key,
  actualizado timestamptz not null default now()
);
create table if not exists votacion.votos (
  votante uuid not null references votacion.votantes on delete cascade,
  jugador int not null references votacion.jugadores,
  nota smallint not null check (nota between 1 and 10),
  primary key (votante, jugador)
);
create table if not exists votacion.config (
  id boolean primary key default true check (id),
  abierta boolean not null default true,
  mvp_visible boolean not null default false
);
alter table votacion.config add column if not exists medias_visibles boolean not null default false;
create table if not exists votacion.admins (
  id uuid primary key references auth.users on delete cascade
);

alter table votacion.jugadores enable row level security;
alter table votacion.votantes enable row level security;
alter table votacion.votos enable row level security;
alter table votacion.config enable row level security;
alter table votacion.admins enable row level security;

insert into votacion.config default values on conflict do nothing;

insert into votacion.jugadores (id, equipo, dorsal, nombre, capitan, x, y) values
  (1,  'A', 1,  'Alberto', false, 63, 31),
  (2,  'A', 2,  'Jaime',   false, 50, 50),
  (3,  'A', 3,  'Jorge',   false, 37, 31),
  (4,  'A', 4,  'Lourdes', false, 12, 31),
  (5,  'A', 5,  'Álvaro',  false, 88, 31),
  (6,  'A', 6,  'Andrés',  false, 70, 69),
  (7,  'A', 7,  'Óscar',   false, 30, 69),
  (8,  'A', 8,  'Pablo',   false, 50, 88),
  (9,  'A', 9,  'Marco',   false, 18, 88),
  (10, 'A', 10, 'Raúl',    false, 82, 88),
  (11, 'A', 11, 'Tío',     false, 50, 11),
  (12, 'B', 1,  'Pelos',   false, 50, 11),
  (13, 'B', 2,  'Carlos',  false, 12, 31),
  (14, 'B', 3,  'Jesús',   false, 37, 31),
  (15, 'B', 4,  'Paco',    false, 63, 31),
  (16, 'B', 5,  'Juan',    false, 88, 31),
  (17, 'B', 6,  'Mario',   false, 30, 69),
  (18, 'B', 7,  'Dani',    false, 50, 50),
  (19, 'B', 8,  'Raúl',    false, 70, 69),
  (20, 'B', 9,  'José padre',   true,  18, 88),
  (21, 'B', 10, 'Álvaro',       false, 50, 88),
  (22, 'B', 11, 'Raúl Foplani', false, 82, 88)
on conflict (id) do update set equipo = excluded.equipo, dorsal = excluded.dorsal,
  nombre = excluded.nombre, capitan = excluded.capitan, x = excluded.x, y = excluded.y;

create or replace function votacion.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from votacion.admins where id = auth.uid());
$$;

-- Media más alta; a igualdad, más votos; si sigue el empate, compartido.
create or replace function votacion.mvp() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', jugador, 'media', round(media, 2), 'votos', votos) order by jugador), '[]')
  from (
    select jugador, avg(nota) as media, count(*) as votos,
           rank() over (order by avg(nota) desc, count(*) desc) as puesto
    from votacion.votos group by jugador
  ) t where puesto = 1;
$$;

create or replace function votacion.medias() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(jugador, jsonb_build_object('media', round(media, 2), 'votos', votos)), '{}')
  from (select jugador, avg(nota) as media, count(*) as votos from votacion.votos group by jugador) t;
$$;

create or replace function votacion.jugadores_json() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_agg(to_jsonb(j) order by j.id) from votacion.jugadores j;
$$;

-- Las medias solo salen si el administrador las muestra y, además, ese dispositivo ya ha votado o la votación está cerrada.
-- Con las medias ocultas, el MVP sale sin su media.
create or replace function public.estado(p_votante uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c votacion.config;
  ha_votado boolean;
begin
  select * into c from votacion.config;
  ha_votado := exists (select 1 from votacion.votantes where id = p_votante);
  return jsonb_build_object(
    'abierta', c.abierta,
    'mvp_visible', c.mvp_visible,
    'medias_visibles', c.medias_visibles,
    'ha_votado', ha_votado,
    'votantes', (select count(*) from votacion.votantes),
    'jugadores', votacion.jugadores_json(),
    'mis_notas', (select coalesce(jsonb_object_agg(jugador, nota), '{}') from votacion.votos where votante = p_votante),
    'medias', case when c.medias_visibles and (ha_votado or not c.abierta) then votacion.medias() end,
    'mvp', case when c.mvp_visible then
      case when c.medias_visibles then votacion.mvp()
      else (select coalesce(jsonb_agg(g - 'media'), '[]') from jsonb_array_elements(votacion.mvp()) g) end
    end
  );
end $$;

create or replace function public.votar(p_votante uuid, p_notas jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  esta_abierta boolean;
begin
  select abierta into esta_abierta from votacion.config for share;
  if not esta_abierta then
    raise exception 'La votación está cerrada.';
  end if;
  if p_votante is null or p_notas is null or jsonb_typeof(p_notas) <> 'object' or p_notas = '{}' then
    raise exception 'Puntúa al menos a un jugador.';
  end if;
  if exists (
    select 1 from jsonb_each(p_notas) n
    where not exists (select 1 from votacion.jugadores j where j.id::text = n.key)
       or n.value::text !~ '^([1-9]|10)$'
  ) then
    raise exception 'Hay una nota no válida. Usa números enteros del 1 al 10.';
  end if;

  insert into votacion.votantes (id) values (p_votante)
    on conflict (id) do update set actualizado = now();
  delete from votacion.votos where votante = p_votante;
  insert into votacion.votos (votante, jugador, nota)
    select p_votante, key::int, value::int from jsonb_each_text(p_notas);
  return public.estado(p_votante);
end $$;

create or replace function public.admin_estado() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not votacion.es_admin() then
    raise exception 'Esta cuenta no administra la votación.' using errcode = '42501';
  end if;
  return (select jsonb_build_object(
    'abierta', c.abierta,
    'mvp_visible', c.mvp_visible,
    'medias_visibles', c.medias_visibles,
    'votantes', (select count(*) from votacion.votantes),
    'jugadores', votacion.jugadores_json(),
    'medias', votacion.medias(),
    'mvp', votacion.mvp()
  ) from votacion.config c);
end $$;

-- Un parámetro nulo deja ese ajuste como está.
drop function if exists public.admin_config(boolean, boolean);
create or replace function public.admin_config(p_abierta boolean default null, p_mvp boolean default null, p_medias boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not votacion.es_admin() then
    raise exception 'Esta cuenta no administra la votación.' using errcode = '42501';
  end if;
  update votacion.config set abierta = coalesce(p_abierta, abierta), mvp_visible = coalesce(p_mvp, mvp_visible),
    medias_visibles = coalesce(p_medias, medias_visibles) where id;
  return public.admin_estado();
end $$;

revoke execute on all functions in schema votacion from public;
revoke execute on function public.estado(uuid), public.votar(uuid, jsonb),
  public.admin_estado(), public.admin_config(boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.estado(uuid), public.votar(uuid, jsonb) to anon, authenticated;
grant execute on function public.admin_estado(), public.admin_config(boolean, boolean, boolean) to authenticated;

-- Hace administrador al único usuario del proyecto. Con cero o varios no toca nada.
insert into votacion.admins (id)
  select id from auth.users
  where (select count(*) from auth.users) = 1 and not exists (select 1 from votacion.admins)
on conflict do nothing;

notify pgrst, 'reload schema';

-- Debe salir 1. Si sale 0, crea tu usuario en Authentication > Users y ejecuta esto otra vez.
select count(*) as administradores from votacion.admins;
