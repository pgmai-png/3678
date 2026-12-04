-- OBSOLETA en parte: desde 007 el mínimo diario es fijo (50) y no se puede cambiar.
-- Los días por hábito se prueban ahora en test_022.sql.
-- Prueba de 003_realismo.sql. Se deshace sola (termina con una excepción a propósito).
-- Resultado esperado: ERROR «TEST_OK …».
do $$
declare
  u uuid := gen_random_uuid(); a uuid; hb uuid; r json; n int; g int; ok text := '';
  today_bit int := 1 << (extract(isodow from public.hoy())::int - 1);
begin
  insert into auth.users(id, email, aud, role) values (u, 'prueba3@test.local', 'authenticated', 'authenticated');
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.create_profile('Prueba Tres');
  select count(*) into n from public.goal_changes where user_id = u; if n <> 1 then raise exception 'fallo: historial inicial %', n; end if;

  -- Antes del primer XP, cambiar el mínimo reescribe desde el primer día
  perform public.update_profile('Prueba Tres', 0, 25);
  select goal into g from public.goal_changes where user_id = u and from_day = public.hoy(); if g <> 25 then raise exception 'fallo: mínimo inicial %', g; end if;
  ok := ok || ' minimo_inicial';

  insert into public.areas(name) values ('Cuerpo') returning id into a;
  -- Hábito que NO toca hoy
  insert into public.habits(area_id, title, xp, days) values (a, 'Gimnasio', 20, 127 - today_bit) returning id into hb;
  begin perform public.toggle_habit(hb); raise exception 'fallo: hábito fuera de día';
  exception when raise_exception then if sqlerrm <> 'habito_no_hoy' then raise; end if; end;
  -- Hábito que sí toca hoy
  update public.habits set days = today_bit where id = hb;
  r := public.toggle_habit(hb); if not (r->>'done')::boolean then raise exception 'fallo: hábito de hoy'; end if;
  ok := ok || ' dias_habito';

  -- Con XP, el cambio cuenta desde mañana y hoy sigue igual
  perform public.update_profile('Prueba Tres', 0, 60);
  select goal into g from public.goal_changes where user_id = u and from_day = public.hoy() + 1; if g <> 60 then raise exception 'fallo: mínimo mañana'; end if;
  select goal into g from public.goal_changes where user_id = u and from_day = public.hoy(); if g <> 25 then raise exception 'fallo: hoy reescrito %', g; end if;
  ok := ok || ' minimo_desde_manana';

  perform public.create_league('Liga 3');
  select jsonb_array_length(goals) into n from public.league_board((select id from public.leagues where name = 'Liga 3'));
  if n <> 2 then raise exception 'fallo: goals en board %', n; end if;
  ok := ok || ' board_goals';

  raise exception 'TEST_OK:%', ok;
end $$;
