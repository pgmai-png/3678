-- Prueba de 022_auditoria_seguridad.sql: cada bloque intenta un abuso y debe fallar.
-- Se deshace sola. Resultado esperado: ERROR «TEST_OK …».
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  a uuid; a2 uuid; hb uuid; hw uuid; r jsonb; n int; i int; l public.leagues; ok text := '';
  bit_today int := 1 << (extract(isodow from public.hoy())::int - 1);
begin
  -- «anon» no puede ejecutar nada en public
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
  where s.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'EXECUTE');
  if n <> 0 then raise exception 'fallo: % funciones ejecutables por anon', n; end if;
  ok := ok || ' anon_cerrado';

  insert into auth.users(id, email, aud, role) values
    (u, 'aud1@test.local', 'authenticated', 'authenticated'), (v, 'aud2@test.local', 'authenticated', 'authenticated');
  -- v es Pro (lo escribe el servidor, no el usuario)
  insert into public.profiles(id, username) values (v, 'Auditor Pro');
  insert into public.subscriptions(user_id, plan, status, current_period_end) values (v, 'pro', 'active', now() + interval '30 days');

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.create_profile('Auditor Free');

  -- is_pro sobre otro usuario no revela nada
  if public.is_pro(v) then raise exception 'fallo: is_pro revela a otro usuario'; end if;
  ok := ok || ' is_pro_privado';

  -- Un Free no puede ponerse Pro ni comodines extra escribiendo en tablas
  begin insert into public.subscriptions(user_id, plan, status) values (u, 'pro', 'active'); raise exception 'fallo: se autoasigna Pro';
  exception when insufficient_privilege then null; end;
  begin update public.profiles set bonus_freezes = 50 where id = u; get diagnostics n = row_count; if n > 0 then raise exception 'fallo: comodines'; end if;
  exception when insufficient_privilege then null; end;
  ok := ok || ' pro_no_autoasignable';

  -- Límite Free de habilidades (4) aplicado por el servidor
  for i in 1..4 loop insert into public.areas(name) values ('A' || i); end loop;
  begin insert into public.areas(name) values ('A5'); raise exception 'fallo: 5ª habilidad en Free';
  exception when raise_exception then if sqlerrm <> 'limite_free_ambitos' then raise; end if; end;
  select id into a from public.areas where user_id = u order by created_at limit 1;
  ok := ok || ' limite_ambitos';

  -- Límite Free de retos (5) y no se puede reactivar uno archivado para pasarse
  for i in 1..5 loop insert into public.habits(area_id, title, xp) values (a, 'R' || i, 5); end loop;
  begin insert into public.habits(area_id, title, xp) values (a, 'R6', 5); raise exception 'fallo: 6º reto en Free';
  exception when raise_exception then if sqlerrm <> 'limite_free_retos' then raise; end if; end;
  update public.habits set archived = true where user_id = u and title = 'R5';
  insert into public.habits(area_id, title, xp) values (a, 'R6', 5);
  begin update public.habits set archived = false where user_id = u and title = 'R5'; raise exception 'fallo: reactivar para pasarse';
  exception when raise_exception then if sqlerrm <> 'limite_free_retos' then raise; end if; end;
  ok := ok || ' limite_retos';

  -- Límite Free de ligas (1)
  l := public.create_league('Liga Free');
  begin perform public.create_league('Segunda'); raise exception 'fallo: 2ª liga en Free';
  exception when raise_exception then if sqlerrm <> 'limite_free_ligas' then raise; end if; end;
  ok := ok || ' limite_ligas';

  -- Probar códigos a lo bruto: tras 15 fallos en una hora, bloqueado
  for i in 1..15 loop
    if public.join_league('ZZ' || lpad(i::text, 4, '0')) is not null then raise exception 'fallo: código falso aceptado'; end if;
  end loop;
  begin perform public.join_league('ZZ9999'); raise exception 'fallo: sin freno a fuerza bruta';
  exception when raise_exception then if sqlerrm <> 'demasiados_intentos' then raise; end if; end;
  ok := ok || ' freno_codigos';

  -- toggle_habit funciona (antes fallaba) y respeta los días y el tope diario
  update public.habits set archived = true where user_id = u;
  insert into public.habits(area_id, title, xp, days) values (a, 'Hoy no', 40, 127 - bit_today) returning id into hb;
  begin perform public.toggle_habit(hb, 1); raise exception 'fallo: marca fuera de su día';
  exception when raise_exception then if sqlerrm <> 'habito_no_hoy' then raise; end if; end;
  update public.habits set days = 127 where id = hb;
  r := public.toggle_habit(hb, 1);
  if not (r->>'done')::boolean or (r->>'xp')::int <> 40 then raise exception 'fallo: toggle diario %', r; end if;
  select count(*) into n from public.entries where habit_id = hb and day = public.hoy() and kind = 'habito'; if n <> 1 then raise exception 'fallo: entrada %', n; end if;
  r := public.toggle_habit(hb, 1);
  if (r->>'done')::boolean then raise exception 'fallo: desmarcar'; end if;
  ok := ok || ' toggle_diario';

  -- Reto semanal de 3: XP solo al completar, 1 marca por día
  insert into public.habits(area_id, title, xp, freq_unit, freq_target) values (a, 'Semanal', 30, 'week', 3) returning id into hw;
  r := public.toggle_habit(hw, 1);
  if (r->>'xp')::int <> 0 or (r->>'count')::int <> 1 then raise exception 'fallo: semanal 1ª marca %', r; end if;
  r := public.toggle_habit(hw, 1);
  if (r->>'count')::int <> 0 then raise exception 'fallo: segunda marca el mismo día debería quitarla %', r; end if;
  ok := ok || ' toggle_semanal';

  -- Analítica: sin inserción directa y con tamaño acotado
  begin insert into public.events(user_id, name, props) values (u, 'spam', '{}'); raise exception 'fallo: insert directo en events';
  exception when insufficient_privilege then null; end;
  perform public.track_event('grande', jsonb_build_object('x', repeat('a', 5000)));
  select count(*) into n from public.events where user_id = u and name = 'grande'; if n <> 0 then raise exception 'fallo: evento enorme guardado'; end if;
  ok := ok || ' analitica';

  -- No se puede borrar la cuenta con una suscripción viva (seguiría cobrando)
  perform set_config('role', 'postgres', true);
  insert into public.subscriptions(user_id, plan, status, subscription_id, current_period_end) values (u, 'pro', 'active', 'sub_prueba', now() + interval '30 days');
  perform set_config('role', 'authenticated', true);
  begin perform public.delete_account(); raise exception 'fallo: borrado con suscripción viva';
  exception when raise_exception then if sqlerrm <> 'suscripcion_activa' then raise; end if; end;
  ok := ok || ' borrado_seguro';

  -- Con suscripción, el límite sube a Pro
  insert into public.areas(name) values ('A5');
  ok := ok || ' pro_desbloquea';

  raise exception 'TEST_OK:%', ok;
end $$;
