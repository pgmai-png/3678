-- 020: Notificaciones push sociales de Liga (adelantamiento y 1% de rivales)

create table if not exists public.league_push_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  league_id uuid not null references public.leagues(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('overtake', 'met1')),
  day date not null,
  created_at timestamptz not null default now(),
  unique (user_id, league_id, actor_id, kind, day)
);

alter table public.league_push_log enable row level security;

create or replace function public.league_alert_targets(p_actor uuid, p_day date)
returns table (
  user_id uuid,
  league_id uuid,
  league_name text,
  actor_name text,
  actor_month_xp int,
  target_month_xp int,
  target_today_met boolean,
  endpoint text,
  p256dh text,
  auth text
)
language sql
security definer
set search_path = public
as $$
  with mstart as (
    select date_trunc('month', p_day)::date as d
  ),
  actor_prof as (
    select coalesce(username, 'Un rival') as username
    from public.profiles
    where id = p_actor
  ),
  my_leagues as (
    select l.id as league_id, l.name as league_name
    from public.league_members lm
    join public.leagues l on l.id = lm.league_id
    where lm.user_id = p_actor
  ),
  members as (
    select ml.league_id, ml.league_name, lm.user_id, coalesce(p.day_goal, 50) as goal
    from my_leagues ml
    join public.league_members lm on lm.league_id = ml.league_id
    left join public.profiles p on p.id = lm.user_id
  ),
  daily_xp as (
    select
      e.user_id,
      e.day,
      sum(e.xp)::int as raw_xp
    from public.entries e, mstart
    where e.day >= mstart.d
      and e.day <= p_day
      and e.user_id in (select distinct m.user_id from members m)
    group by e.user_id, e.day
  ),
  member_stats as (
    select
      m.league_id,
      m.league_name,
      m.user_id,
      coalesce(sum(least(d.raw_xp, 2 * m.goal)), 0)::int as month_xp,
      coalesce(max(case when d.day = p_day then d.raw_xp else 0 end), 0)::int >= m.goal as today_met
    from members m
    left join daily_xp d on d.user_id = m.user_id
    group by m.league_id, m.league_name, m.user_id, m.goal
  ),
  actor_stats as (
    select league_id, month_xp as actor_month_xp
    from member_stats
    where user_id = p_actor
  )
  select
    ms.user_id,
    ms.league_id,
    ms.league_name,
    ap.username as actor_name,
    ast.actor_month_xp,
    ms.month_xp as target_month_xp,
    ms.today_met as target_today_met,
    ps.endpoint,
    ps.p256dh,
    ps.auth
  from member_stats ms
  join actor_stats ast on ast.league_id = ms.league_id
  join public.push_subs ps on ps.user_id = ms.user_id
  cross join actor_prof ap
  where ms.user_id <> p_actor;
$$;

revoke all on function public.league_alert_targets(uuid, date) from public, anon, authenticated;
grant execute on function public.league_alert_targets(uuid, date) to service_role;
