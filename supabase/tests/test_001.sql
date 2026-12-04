-- Prueba funcional de 001_esquema.sql con dos usuarios simulados.
-- Todo ocurre dentro de un bloque que termina con una excepción a propósito: nada queda guardado.
-- Resultado esperado: ERROR «TEST_OK …» con la lista de comprobaciones superadas.
do $$
declare
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid();
  a uuid; hb uuid; m uuid; e uuid; r json; l public.leagues; n int; s int; ok text := '';
begin
  insert into auth.users(id, email, aud, role) values
    (u1, 'prueba1@test.local', 'authenticated', 'authenticated'),
    (u2, 'prueba2@test.local', 'authenticated', 'authenticated');

  -- Usuario 1
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.create_profile('Prueba Uno');
  insert into public.areas(name) values ('Estudios') returning id into a;
  insert into public.habits(area_id, title, xp) values (a, 'Leer', 40) returning id into hb;

  r := public.toggle_habit(hb); if not (r->>'done')::boolean or (r->>'xp')::int <> 40 then raise exception 'fallo: marcar hábito'; end if;
  r := public.toggle_habit(hb); if (r->>'done')::boolean then raise exception 'fallo: desmarcar hábito'; end if;
  r := public.toggle_habit(hb); ok := ok || ' habitos';

  begin perform public._award(u1, a, 'registro', 'trampa', 100); raise exception 'fallo: _award abierto';
  exception when insufficient_privilege then ok := ok || ' award_cerrado'; end;
  begin insert into public.entries(user_id, area_id, kind, xp) values (u1, a, 'registro', 100); raise exception 'fallo: insert directo';
  exception when insufficient_privilege then ok := ok || ' entries_cerradas'; end;
  begin update public.missions set xp = 100; get diagnostics n = row_count; if n > 0 then raise exception 'fallo: update misiones'; end if; ok := ok || ' misiones_cerradas';
  exception when insufficient_privilege then ok := ok || ' misiones_cerradas'; end;

  m := (public.create_mission(a, 'semanal', 'Terminar el tema 6')).id;
  r := public.complete_mission(m); if (r->>'xp')::int <> 30 then raise exception 'fallo: misión xp %', r; end if;
  -- Desde 018, completar otra vez deshace la misión: no da XP dos veces
  r := public.complete_mission(m); if (r->>'done')::boolean then raise exception 'fallo: misión doble %', r; end if;
  r := public.complete_mission(m); ok := ok || ' mision';

  -- Tope diario: 40 + 30 ya dados; registros sin IA de 30 hasta chocar
  -- Cada intento en su propio bloque: un bloque con exception deshace todo lo hecho dentro
  for i in 1..20 loop
    begin perform public.add_manual_entry(a, 'sesión larga de estudio', 600);
    exception when raise_exception then if sqlerrm <> 'tope_diario' then raise; end if; exit; end;
  end loop;
  select coalesce(sum(xp), 0) into s from public.entries where user_id = u1 and day = public.hoy();
  if s <> 250 then raise exception 'fallo: tope diario = %', s; end if;
  ok := ok || ' tope250';

  select xp into s from public.my_area_xp() where area_id = a;
  if s <> 250 then raise exception 'fallo: my_area_xp %', s; end if;
  select count(*) into n from public.my_days(); if n <> 1 then raise exception 'fallo: my_days'; end if;
  ok := ok || ' resumenes';

  l := public.create_league('Liga de prueba');
  select id into e from public.entries where user_id = u1 limit 1;

  -- Usuario 2
  perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform public.create_profile('Prueba Dos');
  select count(*) into n from public.entries where user_id = u1; if n <> 0 then raise exception 'fallo: u2 ve entries de u1'; end if;
  select count(*) into n from public.areas where user_id = u1; if n <> 0 then raise exception 'fallo: u2 ve areas de u1'; end if;
  select count(*) into n from public.profiles where id = u1; if n <> 0 then raise exception 'fallo: u2 ve perfil de u1'; end if;
  ok := ok || ' privacidad';
  begin perform public.league_board(l.id); raise exception 'fallo: board sin ser miembro';
  exception when raise_exception then if sqlerrm <> 'no_miembro' then raise; end if; end;
  perform public.join_league(lower(l.code));
  select count(*) into n from public.league_board(l.id); if n <> 2 then raise exception 'fallo: board %', n; end if;
  select count(*) into n from public.league_feed(l.id) where title = '' and kind = 'registro';
  if n = 0 then raise exception 'fallo: feed sin registros'; end if;
  select count(*) into n from public.league_days(l.id, public.hoy() - 30); if n <> 1 then raise exception 'fallo: league_days %', n; end if;
  if not public.give_kudos(e) then raise exception 'fallo: kudos'; end if;
  if public.give_kudos(e) then raise exception 'fallo: quitar kudos'; end if;
  select count(*) into n from public.punishments where league_id = l.id; if n <> 4 then raise exception 'fallo: castigos %', n; end if;
  begin perform public.spin_punishment(l.id); raise exception 'fallo: ruleta sin mes previo';
  exception when raise_exception then if sqlerrm <> 'sin_mes_previo' then raise; end if; end;
  ok := ok || ' liga';

  perform public.leave_league(l.id);
  select count(*) into n from public.league_members where league_id = l.id; if n <> 0 then raise exception 'fallo: salir de liga'; end if;
  perform public.delete_account();
  ok := ok || ' salir_y_borrar';

  raise exception 'TEST_OK:%', ok;
end $$;
