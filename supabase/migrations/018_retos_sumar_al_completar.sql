-- 018: Retos flexibles suman XP solo al completar todos los días/veces requeridos del periodo
begin;

alter table public.habits
  add column if not exists progress text[] not null default '{}';

drop function if exists public.toggle_habit(uuid, int);
create or replace function public.toggle_habit(p_habit uuid, p_delta int default 1) returns json
language plpgsql security definer set search_path = public as $$
declare
  h habits; e entries;
  v_today date := hoy();
  v_start text;
  v_arr text[];
  v_cnt int := 0;
  v_target int := 1;
  v_xp int := 0;
begin
  select * into h from habits where id = p_habit and user_id = auth.uid() and not archived for update;
  if not found then raise exception 'habito_invalido'; end if;

  -- Caso 1: días fijos de la semana (1/1 ese día)
  if h.freq_unit is null then
    select * into e from entries where habit_id = h.id and day = v_today order by created_at desc limit 1;
    if found then
      delete from entries where id = e.id;
      return json_build_object('done', false, 'xp', 0, 'removed', e.xp, 'count', 0, 'target', 1);
    end if;
    if (h.days & (1 << (extract(isodow from v_today)::int - 1))) = 0 then
      raise exception 'habito_no_hoy';
    end if;
    e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
    return json_build_object('done', true, 'xp', e.xp, 'entry', e.id, 'count', 1, 'target', 1);
  end if;

  -- Caso 2: X veces por día / semana / mes → se marca cada día/vez y suma XP al completar el objetivo
  v_target := coalesce(h.freq_target, h.weekly_target, 1);
  v_start := (case h.freq_unit
    when 'day' then v_today
    when 'week' then date_trunc('week', v_today)::date
    else date_trunc('month', v_today)::date
  end)::text;

  select coalesce(array_agg(d order by d), '{}') into v_arr
  from unnest(h.progress) as d
  where d >= v_start;

  v_cnt := coalesce(array_length(v_arr, 1), 0);

  if p_delta < 0 or v_cnt >= v_target then
    if v_cnt <= 0 then
      return json_build_object('done', false, 'xp', 0, 'removed', 0, 'count', 0, 'target', v_target);
    end if;
    v_arr := case when v_cnt = 1 then '{}'::text[] else v_arr[1:v_cnt - 1] end;
    v_cnt := v_cnt - 1;
    update habits set progress = v_arr where id = h.id;
    select coalesce(sum(xp), 0)::int into v_xp from entries
    where habit_id = h.id and user_id = auth.uid() and day >= v_start::date;
    if v_xp > 0 then
      delete from entries where habit_id = h.id and user_id = auth.uid() and day >= v_start::date;
    end if;
    return json_build_object('done', false, 'xp', 0, 'removed', v_xp, 'count', v_cnt, 'target', v_target);
  end if;

  v_arr := array_append(v_arr, v_today::text);
  v_cnt := v_cnt + 1;
  update habits set progress = v_arr where id = h.id;

  if v_cnt >= v_target then
    if not exists(select 1 from entries where habit_id = h.id and user_id = auth.uid() and day >= v_start::date) then
      e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
      v_xp := e.xp;
    end if;
    return json_build_object('done', true, 'xp', v_xp, 'entry', e.id, 'count', v_cnt, 'target', v_target);
  end if;

  return json_build_object('done', false, 'xp', 0, 'count', v_cnt, 'target', v_target);
end $$;

revoke execute on function public.toggle_habit(uuid, int) from public, anon;
grant execute on function public.toggle_habit(uuid, int) to authenticated;

commit;
