-- 010: Seguridad de XP en hábitos, idempotencia de registros IA y «Dar un toque» en Liga

-- 1. Impedir que un cliente modifique la XP de un hábito vía PATCH /habits
create or replace function public.habits_protect_xp() returns trigger language plpgsql as $$
begin
  if new.xp is distinct from old.xp and current_setting('role', true) <> 'service_role' then
    raise exception 'xp_protegida';
  end if;
  return new;
end; $$;

drop trigger if exists trg_habits_protect_xp on public.habits;
create trigger trg_habits_protect_xp before update on public.habits
for each row execute function public.habits_protect_xp();

-- 2. Idempotencia en registros IA (evita doble XP si el cliente reintenta tras timeout)
alter table public.entries add column if not exists req_id text;
create unique index if not exists entries_user_req_idx on public.entries (user_id, req_id) where req_id is not null;

-- 3. «Dar un toque» en Liga (máximo 1 al día por rival y liga)
create table if not exists public.league_nudges (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  day date not null default ((now() at time zone 'Europe/Madrid')::date),
  created_at timestamptz not null default now(),
  constraint league_nudges_no_self check (from_user <> to_user),
  constraint league_nudges_once_per_day unique (league_id, from_user, to_user, day)
);

alter table public.league_nudges enable row level security;

drop policy if exists "league_nudges_select" on public.league_nudges;
create policy "league_nudges_select" on public.league_nudges for select
  using (auth.uid() = to_user or auth.uid() = from_user);

create or replace function public.send_nudge(p_league uuid, p_to uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Europe/Madrid')::date;
begin
  if v_uid is null then raise exception 'sin_sesion'; end if;
  if p_to is null or p_to = v_uid then raise exception 'rival_invalido'; end if;
  if not exists (select 1 from public.league_members where league_id = p_league and user_id = v_uid) then
    raise exception 'no_miembro';
  end if;
  if not exists (select 1 from public.league_members where league_id = p_league and user_id = p_to) then
    raise exception 'rival_fuera';
  end if;
  insert into public.league_nudges (league_id, from_user, to_user, day)
  values (p_league, v_uid, p_to, v_day);
  return true;
exception when unique_violation then
  raise exception 'nudge_hoy';
end; $$;

-- 4. Ruleta de la liga coherente con el tope diario de constancia (100 XP/día)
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
  with daily as (
    select e.user_id, e.day, least(sum(e.xp), 100) as cxp
    from entries e
    where e.day between v_from and v_to
    group by e.user_id, e.day
  )
  select m.user_id into v_loser
  from league_members m
  left join daily d on d.user_id = m.user_id
  where m.league_id = p_league and (m.joined_at at time zone 'Europe/Madrid')::date <= v_to
  group by m.user_id, m.joined_at
  order by coalesce(sum(d.cxp), 0) asc, m.joined_at desc limit 1;
  select text into v_res from punishments where league_id = p_league order by random() limit 1;
  if v_res is null then raise exception 'sin_castigos'; end if;
  insert into spins(league_id, period, loser, result, spun_by)
  values (p_league, v_period, v_loser, v_res, auth.uid())
  on conflict (league_id, period) do nothing;
  select * into s from spins where league_id = p_league and period = v_period;
  return s;
end $$;
