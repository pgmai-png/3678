-- ─────────────────────────────────────────────────────────────────────────────
-- 3678% · esquema inicial
-- El navegador nunca escribe XP: lo hacen estas funciones (security definer).
-- Todo va en una transacción: o se aplica entero o nada.
-- Pegar en Supabase → SQL Editor → Run.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Día de juego: siempre hora de Madrid, no la del móvil
create or replace function public.hoy() returns date
language sql stable as $$ select (now() at time zone 'Europe/Madrid')::date $$;

-- ─── Tablas ───────────────────────────────────────────────────────────────────
create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique
    check (char_length(username) between 2 and 20 and username ~ '^[A-Za-zÀ-ÿ0-9_. -]+$'),
  color smallint not null default 0 check (color between 0 and 7),
  day_goal smallint not null default 40 check (day_goal between 10 and 200),
  created_at timestamptz not null default now()
);

create table public.areas(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  icon text not null default 'diana' check (icon ~ '^[a-z]{2,12}$'),
  color smallint not null default 0 check (color between 0 and 7),
  goal text not null default '' check (char_length(goal) <= 300),
  context text not null default '' check (char_length(context) <= 400),
  position smallint not null default 0,
  created_at timestamptz not null default now()
);
create index areas_user on public.areas(user_id);

create table public.habits(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  area_id uuid not null references public.areas(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  xp smallint not null check (xp between 5 and 40),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index habits_user on public.habits(user_id);

create table public.missions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  area_id uuid not null references public.areas(id) on delete cascade,
  kind text not null check (kind in ('diaria','semanal','reto')),
  title text not null check (char_length(title) between 1 and 120),
  detail text not null default '' check (char_length(detail) <= 400),
  xp smallint not null check (xp between 5 and 100),
  source text not null default 'manual' check (source in ('ia','manual')),
  status text not null default 'activa' check (status in ('activa','hecha','descartada')),
  expires_on date not null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index missions_user on public.missions(user_id, status);

create table public.entries(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  area_id uuid not null references public.areas(id) on delete cascade,
  day date not null default public.hoy(),
  kind text not null check (kind in ('registro','habito','mision')),
  text text not null default '' check (char_length(text) <= 600),
  xp smallint not null check (xp between 0 and 100),
  feedback text not null default '' check (char_length(feedback) <= 400),
  tip text not null default '' check (char_length(tip) <= 400),
  habit_id uuid references public.habits(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index entries_user_day on public.entries(user_id, day);
-- Un hábito solo puntúa una vez al día, aunque lleguen dos toques a la vez
create unique index entries_habit_day on public.entries(habit_id, day) where habit_id is not null;

create table public.analyses(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index analyses_user on public.analyses(user_id, created_at desc);

create table public.leagues(
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 30),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  owner uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.league_members(
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);
create index league_members_user on public.league_members(user_id);

create table public.punishments(
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  text text not null check (char_length(text) between 2 and 80),
  added_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.spins(
  league_id uuid not null references public.leagues(id) on delete cascade,
  period text not null check (period ~ '^\d{4}-\d{2}$'),
  loser uuid references public.profiles(id) on delete set null,
  result text not null,
  spun_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (league_id, period)
);

create table public.kudos(
  entry_id uuid not null references public.entries(id) on delete cascade,
  from_user uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, from_user)
);

create table public.ai_usage(
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (user_id, day)
);

-- ─── Ayudantes ────────────────────────────────────────────────────────────────
create or replace function public.is_member(p_league uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from league_members where league_id = p_league and user_id = auth.uid())
$$;

create or replace function public.shares_league(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from league_members x join league_members y using (league_id)
                where x.user_id = a and y.user_id = b)
$$;

-- Límites que el cliente no puede saltarse
create or replace function public.trg_area_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and (select count(*) from areas where user_id = new.user_id) >= 12 then
    raise exception 'demasiados_ambitos';
  end if;
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then raise exception 'no_permitido'; end if;
  return new;
end $$;
create trigger area_limit before insert or update on public.areas
  for each row execute function public.trg_area_limit();

create or replace function public.trg_habit_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then raise exception 'no_permitido'; end if;
  if not exists(select 1 from areas where id = new.area_id and user_id = new.user_id) then
    raise exception 'ambito_invalido';
  end if;
  if not new.archived and (select count(*) from habits
      where user_id = new.user_id and not archived and id <> new.id) >= 8 then
    raise exception 'demasiados_habitos';
  end if;
  return new;
end $$;
create trigger habit_check before insert or update on public.habits
  for each row execute function public.trg_habit_check();

create or replace function public.trg_punish_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from punishments where league_id = new.league_id) >= 24 then
    raise exception 'demasiados_castigos';
  end if;
  return new;
end $$;
create trigger punish_limit before insert on public.punishments
  for each row execute function public.trg_punish_limit();

-- ─── Núcleo: dar XP (tope de 250 XP al día por persona) ───────────────────────
create or replace function public._award(
  p_uid uuid, p_area uuid, p_kind text, p_text text, p_xp int,
  p_fb text default '', p_tip text default '', p_habit uuid default null, p_mission uuid default null
) returns public.entries
language plpgsql security definer set search_path = public as $$
declare v_used int; v_xp int; r entries;
begin
  if not exists(select 1 from areas where id = p_area and user_id = p_uid) then
    raise exception 'ambito_invalido';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_uid::text));
  select coalesce(sum(xp), 0) into v_used from entries where user_id = p_uid and day = hoy();
  v_xp := least(greatest(coalesce(p_xp, 0), 0), 100, 250 - v_used);
  if v_xp <= 0 then raise exception 'tope_diario'; end if;
  insert into entries(user_id, area_id, day, kind, text, xp, feedback, tip, habit_id, mission_id)
  values (p_uid, p_area, hoy(), p_kind, left(coalesce(p_text, ''), 600), v_xp,
          left(coalesce(p_fb, ''), 400), left(coalesce(p_tip, ''), 400), p_habit, p_mission)
  returning * into r;
  return r;
end $$;

create or replace function public._add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_source text
) returns public.missions
language plpgsql security definer set search_path = public as $$
declare lo int; hi int; r missions;
begin
  if not exists(select 1 from areas where id = p_area and user_id = p_uid) then
    raise exception 'ambito_invalido';
  end if;
  if p_kind not in ('diaria','semanal','reto') then raise exception 'tipo_invalido'; end if;
  if (select count(*) from missions where user_id = p_uid and status = 'activa' and expires_on >= hoy()) >= 15 then
    raise exception 'demasiadas_misiones';
  end if;
  lo := case p_kind when 'diaria' then 5 when 'semanal' then 20 else 50 end;
  hi := case p_kind when 'diaria' then 20 when 'semanal' then 50 else 100 end;
  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          hoy() + case p_kind when 'diaria' then 0 when 'semanal' then 6 else 29 end)
  returning * into r;
  return r;
end $$;

-- ─── Funciones para la Edge Function de IA (solo service_role) ───────────────
create or replace function public.ai_take(p_uid uuid, p_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into ai_usage(user_id, day, n) values (p_uid, hoy(), 1)
  on conflict (user_id, day) do update set n = ai_usage.n + 1
  returning n into v;
  return v <= p_max;
end $$;

create or replace function public.ia_award(p_uid uuid, p_area uuid, p_text text, p_xp int, p_fb text, p_tip text)
returns public.entries language sql security definer set search_path = public as $$
  select _award(p_uid, p_area, 'registro', p_text, least(greatest(p_xp, 5), 50), p_fb, p_tip, null, null)
$$;

create or replace function public.ia_add_mission(p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int)
returns public.missions language sql security definer set search_path = public as $$
  select _add_mission(p_uid, p_area, p_kind, p_title, p_detail, p_xp, 'ia')
$$;

-- ─── Funciones del cliente ────────────────────────────────────────────────────
create or replace function public.create_profile(p_username text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  insert into profiles(id, username, color)
  values (auth.uid(), trim(p_username), floor(random() * 8)::smallint)
  on conflict (id) do update set username = excluded.username
  returning * into r;
  return r;
end $$;

create or replace function public.update_profile(p_username text, p_color int, p_day_goal int) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  update profiles set username = trim(p_username), color = p_color, day_goal = p_day_goal
  where id = auth.uid() returning * into r;
  if r.id is null then raise exception 'sin_perfil'; end if;
  return r;
end $$;

create or replace function public.toggle_habit(p_habit uuid) returns json
language plpgsql security definer set search_path = public as $$
declare h habits; e entries;
begin
  select * into h from habits where id = p_habit and user_id = auth.uid() and not archived;
  if not found then raise exception 'habito_invalido'; end if;
  select * into e from entries where habit_id = h.id and day = hoy();
  if found then
    delete from entries where id = e.id;
    return json_build_object('done', false, 'xp', e.xp);
  end if;
  e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
  return json_build_object('done', true, 'xp', e.xp, 'entry', e.id);
end $$;

-- Registro sin IA: la XP sale del tiempo dedicado (60 min = 15 XP, máx. 30)
create or replace function public.add_manual_entry(p_area uuid, p_text text, p_minutes int) returns public.entries
language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(p_text, ''))) < 3 then raise exception 'texto_corto'; end if;
  return _award(auth.uid(), p_area, 'registro', trim(p_text),
                least(30, greatest(5, round(least(greatest(p_minutes, 5), 600) / 4.0)))::int, '', '', null, null);
end $$;

create or replace function public.delete_entry(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from entries where id = p_id and user_id = auth.uid() and kind = 'registro' and day = hoy();
  if not found then raise exception 'no_borrable'; end if;
end $$;

create or replace function public.create_mission(p_area uuid, p_kind text, p_title text) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(auth.uid(), p_area, p_kind, p_title, '',
         case p_kind when 'diaria' then 10 when 'semanal' then 30 else 60 end, 'manual')
$$;

create or replace function public.complete_mission(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare m missions; e entries;
begin
  select * into m from missions where id = p_id and user_id = auth.uid() for update;
  if not found or m.status <> 'activa' then raise exception 'mision_invalida'; end if;
  if m.expires_on < hoy() then raise exception 'mision_caducada'; end if;
  e := _award(auth.uid(), m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
  update missions set status = 'hecha', done_at = now() where id = m.id;
  return json_build_object('xp', e.xp);
end $$;

create or replace function public.discard_mission(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update missions set status = 'descartada' where id = p_id and user_id = auth.uid() and status = 'activa'
$$;

create or replace function public.my_days() returns table(day date, xp int)
language sql stable security definer set search_path = public as $$
  select day, sum(xp)::int from entries where user_id = auth.uid() group by day order by day
$$;

-- XP por ámbito (total y últimos 7 días) para niveles y radar
create or replace function public.my_area_xp() returns table(area_id uuid, xp int, xp7 int)
language sql stable security definer set search_path = public as $$
  select area_id, sum(xp)::int, (coalesce(sum(xp) filter (where day >= hoy() - 6), 0))::int
  from entries where user_id = auth.uid() group by area_id
$$;

-- Ligas
create or replace function public.create_league(p_name text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare r leagues;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if (select count(*) from league_members where user_id = auth.uid()) >= 5 then raise exception 'demasiadas_ligas'; end if;
  insert into leagues(name, owner) values (trim(p_name), auth.uid()) returning * into r;
  insert into league_members(league_id, user_id) values (r.id, auth.uid());
  insert into punishments(league_id, text, added_by) values
    (r.id, 'Invita a la cena', auth.uid()),
    (r.id, 'Foto de perfil elegida por el ganador una semana', auth.uid()),
    (r.id, 'Lleva los cafés el lunes', auth.uid()),
    (r.id, '50 flexiones en directo', auth.uid());
  return r;
end $$;

create or replace function public.join_league(p_code text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare r leagues;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select * into r from leagues where code = upper(trim(p_code));
  if not found then raise exception 'codigo_invalido'; end if;
  if exists(select 1 from league_members where league_id = r.id and user_id = auth.uid()) then return r; end if;
  if (select count(*) from league_members where league_id = r.id) >= 8 then raise exception 'liga_llena'; end if;
  if (select count(*) from league_members where user_id = auth.uid()) >= 5 then raise exception 'demasiadas_ligas'; end if;
  insert into league_members(league_id, user_id) values (r.id, auth.uid());
  return r;
end $$;

create or replace function public.leave_league(p_league uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from league_members where league_id = p_league and user_id = auth.uid();
  if not exists(select 1 from league_members where league_id = p_league) then
    delete from leagues where id = p_league;
  else
    update leagues set owner = (select user_id from league_members where league_id = p_league order by joined_at limit 1)
    where id = p_league and (owner is null or owner = auth.uid());
  end if;
end $$;

create or replace function public.league_board(p_league uuid)
returns table(user_id uuid, username text, color smallint, day_goal smallint, joined_at timestamptz, started date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(p_league) then raise exception 'no_miembro'; end if;
  return query
    select p.id, p.username, p.color, p.day_goal, m.joined_at, (p.created_at at time zone 'Europe/Madrid')::date
    from league_members m join profiles p on p.id = m.user_id
    where m.league_id = p_league order by m.joined_at;
end $$;

create or replace function public.league_days(p_league uuid, p_from date)
returns table(user_id uuid, day date, xp int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(p_league) then raise exception 'no_miembro'; end if;
  return query
    select e.user_id, e.day, sum(e.xp)::int
    from entries e join league_members m on m.user_id = e.user_id and m.league_id = p_league
    where e.day >= p_from group by e.user_id, e.day order by e.day;
end $$;

-- Actividad del grupo: de los registros libres no se comparte el texto, solo el ámbito
create or replace function public.league_feed(p_league uuid)
returns table(id uuid, user_id uuid, kind text, title text, area_name text, area_color smallint, area_icon text,
              xp smallint, created_at timestamptz, kudos int, mine boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(p_league) then raise exception 'no_miembro'; end if;
  return query
    select e.id, e.user_id, e.kind,
           case when e.kind = 'registro' then '' else e.text end,
           a.name, a.color, a.icon, e.xp, e.created_at,
           (select count(*)::int from kudos k where k.entry_id = e.id),
           exists(select 1 from kudos k where k.entry_id = e.id and k.from_user = auth.uid())
    from entries e
    join league_members m on m.user_id = e.user_id and m.league_id = p_league
    join areas a on a.id = e.area_id
    where e.day >= hoy() - 6
    order by e.created_at desc limit 40;
end $$;

create or replace function public.give_kudos(p_entry uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select user_id into v_owner from entries where id = p_entry;
  if v_owner is null or v_owner = auth.uid() or not shares_league(v_owner, auth.uid()) then
    raise exception 'no_permitido';
  end if;
  delete from kudos where entry_id = p_entry and from_user = auth.uid();
  if found then return false; end if;
  insert into kudos(entry_id, from_user) values (p_entry, auth.uid());
  return true;
end $$;

-- Ruleta del mes anterior: el servidor decide quién quedó último y qué castigo toca
create or replace function public.spin_punishment(p_league uuid) returns public.spins
language plpgsql security definer set search_path = public as $$
declare
  v_to date := date_trunc('month', hoy())::date - 1;
  v_from date := date_trunc('month', v_to)::date;
  v_period text := to_char(v_to, 'YYYY-MM');
  s spins; v_loser uuid; v_res text;
begin
  if not is_member(p_league) then raise exception 'no_miembro'; end if;
  select * into s from spins where league_id = p_league and period = v_period;
  if found then return s; end if;
  if (select count(*) from league_members where league_id = p_league
      and (joined_at at time zone 'Europe/Madrid')::date <= v_to) < 2 then
    raise exception 'sin_mes_previo';
  end if;
  select m.user_id into v_loser
  from league_members m
  left join entries e on e.user_id = m.user_id and e.day between v_from and v_to
  where m.league_id = p_league and (m.joined_at at time zone 'Europe/Madrid')::date <= v_to
  group by m.user_id, m.joined_at
  order by coalesce(sum(e.xp), 0) asc, m.joined_at desc limit 1;
  select text into v_res from punishments where league_id = p_league order by random() limit 1;
  if v_res is null then raise exception 'sin_castigos'; end if;
  insert into spins(league_id, period, loser, result, spun_by)
  values (p_league, v_period, v_loser, v_res, auth.uid())
  on conflict (league_id, period) do nothing;
  select * into s from spins where league_id = p_league and period = v_period;
  return s;
end $$;

-- RGPD: derecho de supresión. Borra la cuenta y, en cascada, todos sus datos
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare l uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  for l in select league_id from league_members where user_id = auth.uid() loop
    perform leave_league(l);
  end loop;
  delete from auth.users where id = auth.uid();
end $$;

-- ─── Seguridad a nivel de fila ────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.areas enable row level security;
alter table public.habits enable row level security;
alter table public.missions enable row level security;
alter table public.entries enable row level security;
alter table public.analyses enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.punishments enable row level security;
alter table public.spins enable row level security;
alter table public.kudos enable row level security;
alter table public.ai_usage enable row level security;

create policy profiles_own on public.profiles for select to authenticated using (id = auth.uid());

create policy areas_sel on public.areas for select to authenticated using (user_id = auth.uid());
create policy areas_ins on public.areas for insert to authenticated with check (user_id = auth.uid());
create policy areas_upd on public.areas for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy areas_del on public.areas for delete to authenticated using (user_id = auth.uid());

create policy habits_sel on public.habits for select to authenticated using (user_id = auth.uid());
create policy habits_ins on public.habits for insert to authenticated with check (user_id = auth.uid());
create policy habits_upd on public.habits for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy missions_sel on public.missions for select to authenticated using (user_id = auth.uid());
create policy entries_sel on public.entries for select to authenticated using (user_id = auth.uid());
create policy analyses_sel on public.analyses for select to authenticated using (user_id = auth.uid());

create policy leagues_sel on public.leagues for select to authenticated using (public.is_member(id));
create policy lm_sel on public.league_members for select to authenticated using (public.is_member(league_id));

create policy pun_sel on public.punishments for select to authenticated using (public.is_member(league_id));
create policy pun_ins on public.punishments for insert to authenticated
  with check (public.is_member(league_id) and added_by = auth.uid());
create policy pun_del on public.punishments for delete to authenticated using (public.is_member(league_id));

create policy spins_sel on public.spins for select to authenticated using (public.is_member(league_id));
-- kudos y ai_usage: sin políticas → solo accesibles desde funciones

-- ─── Permisos de ejecución ────────────────────────────────────────────────────
revoke execute on all functions in schema public from public, anon;
revoke execute on function public._award, public._add_mission, public.ai_take,
  public.ia_award, public.ia_add_mission, public.trg_area_limit, public.trg_habit_check,
  public.trg_punish_limit from authenticated;
grant execute on function public.ai_take, public.ia_award, public.ia_add_mission to service_role;

commit;
