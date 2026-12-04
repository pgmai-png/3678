-- 019: Backfill habits.progress y toggle_habit limpio (1 marca/día en semana/mes)

-- 1. Backfill de habits.progress para retos con freq_unit que aún tienen progress vacío
update public.habits h
set progress = coalesce((
  select case
    when h.freq_unit in ('week', 'month') then
      array_agg(distinct e.day::text order by e.day::text)
    else
      array_agg(e.day::text order by e.day::text, e.created_at)
  end
  from public.entries e
  where e.habit_id = h.id
    and e.user_id = h.user_id
    and e.day <= current_date
    and e.day >= case h.freq_unit
      when 'day' then current_date
      when 'week' then date_trunc('week', current_date)::date
      when 'month' then date_trunc('month', current_date)::date
      else current_date
    end
), '{}')
where h.freq_unit is not null
  and not h.archived
  and coalesce(array_length(h.progress, 1), 0) = 0;

-- 2. Reemplazar toggle_habit: 1 marca por día en retos semanales/mensuales
drop function if exists public.toggle_habit(uuid, int);

create or replace function public.toggle_habit(p_habit uuid, p_delta int default 1)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_h public.habits%rowtype;
  v_today date := current_date;
  v_start date;
  v_target int;
  v_arr text[];
  v_cnt int;
  v_done boolean;
  v_today_marked boolean;
  v_remove boolean;
  v_xp int := 0;
  v_exists boolean;
begin
  if v_uid is null then
    raise exception 'no_auth';
  end if;

  select * into v_h
  from public.habits
  where id = p_habit and user_id = v_uid and not archived;

  if not found then
    raise exception 'habito_invalido';
  end if;

  -- Reto de días fijos (sin freq_unit)
  if v_h.freq_unit is null then
    select exists(
      select 1 from public.entries
      where user_id = v_uid and habit_id = p_habit and day = v_today
    ) into v_exists;

    if p_delta < 0 or v_exists then
      delete from public.entries
      where user_id = v_uid and habit_id = p_habit and day = v_today;

      return jsonb_build_object(
        'ok', true,
        'done', false,
        'count', 0,
        'target', 1,
        'xp', 0,
        'progress', '[]'::jsonb
      );
    else
      insert into public.entries (user_id, skill_id, habit_id, day, xp, note)
      values (v_uid, v_h.skill_id, p_habit, v_today, v_h.xp, v_h.title);

      return jsonb_build_object(
        'ok', true,
        'done', true,
        'count', 1,
        'target', 1,
        'xp', v_h.xp,
        'progress', to_jsonb(array[v_today::text])
      );
    end if;
  end if;

  -- Reto por frecuencia (day / week / month)
  v_target := greatest(1, coalesce(v_h.freq_target, 1));
  v_start := case v_h.freq_unit
    when 'day' then v_today
    when 'week' then date_trunc('week', v_today)::date
    when 'month' then date_trunc('month', v_today)::date
    else v_today
  end;

  if v_h.freq_unit in ('week', 'month') then
    select coalesce(array_agg(distinct d order by d), '{}')
    into v_arr
    from unnest(coalesce(v_h.progress, '{}')) as d
    where d >= v_start::text and d <= v_today::text;
  else
    select coalesce(array_agg(d), '{}')
    into v_arr
    from unnest(coalesce(v_h.progress, '{}')) as d
    where d >= v_start::text and d <= v_today::text;
  end if;

  v_today_marked := (v_today::text = any(v_arr));
  v_cnt := coalesce(array_length(v_arr, 1), 0);

  if v_h.freq_unit in ('week', 'month') then
    v_remove := (p_delta < 0 or v_today_marked);
  else
    v_remove := (p_delta < 0 or v_cnt >= v_target);
  end if;

  if v_remove then
    if v_h.freq_unit in ('week', 'month') then
      v_arr := array_remove(v_arr, v_today::text);
    else
      if v_cnt > 1 then
        v_arr := v_arr[1 : v_cnt - 1];
      else
        v_arr := '{}';
      end if;
    end if;

    update public.habits
    set progress = v_arr
    where id = p_habit and user_id = v_uid;

    v_cnt := coalesce(array_length(v_arr, 1), 0);
    if v_cnt < v_target then
      delete from public.entries
      where user_id = v_uid and habit_id = p_habit and day >= v_start;
    end if;

    return jsonb_build_object(
      'ok', true,
      'done', (v_cnt >= v_target),
      'count', v_cnt,
      'target', v_target,
      'xp', 0,
      'progress', to_jsonb(v_arr)
    );
  end if;

  -- Añadir marca de hoy
  v_arr := array_append(v_arr, v_today::text);

  update public.habits
  set progress = v_arr
  where id = p_habit and user_id = v_uid;

  v_cnt := coalesce(array_length(v_arr, 1), 0);
  v_done := (v_cnt >= v_target);

  if v_done then
    select exists(
      select 1 from public.entries
      where user_id = v_uid and habit_id = p_habit and day >= v_start
    ) into v_exists;

    if not v_exists then
      insert into public.entries (user_id, skill_id, habit_id, day, xp, note)
      values (v_uid, v_h.skill_id, p_habit, v_today, v_h.xp, v_h.title);
      v_xp := v_h.xp;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'done', v_done,
    'count', v_cnt,
    'target', v_target,
    'xp', v_xp,
    'progress', to_jsonb(v_arr)
  );
end;
$$;

grant execute on function public.toggle_habit(uuid, int) to authenticated;
