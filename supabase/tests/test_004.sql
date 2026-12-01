-- Prueba de 004_recordatorio.sql. Se deshace sola. Resultado esperado: ERROR «TEST_OK …».
do $$
declare
  u uuid := gen_random_uuid(); a uuid; n int; h int := 21; ok text := '';
begin
  select count(*) into n from cron.job where jobname = '3678-recordatorio' and active; if n <> 1 then raise exception 'fallo: reloj'; end if;
  ok := ok || ' reloj';
  insert into auth.users(id, email, aud, role) values (u, 'prueba4@test.local', 'authenticated', 'authenticated');
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.create_profile('Prueba Cuatro');
  insert into public.areas(name) values ('Estudios') returning id into a;

  perform public.save_push('https://push.example/abc', 'clave-p256dh', 'clave-auth');
  perform public.save_push('https://push.example/abc', 'clave-p256dh', 'clave-auth'); -- repetida: no duplica
  select count(*) into n from public.push_subs where user_id = u; if n <> 1 then raise exception 'fallo: suscripciones %', n; end if;
  begin perform 1 from public.app_secrets; raise exception 'fallo: app_secrets legible';
  exception when insufficient_privilege then ok := ok || ' secretos_cerrados'; end;
  begin perform public.reminder_targets(h); raise exception 'fallo: reminder_targets abierto';
  exception when insufficient_privilege then ok := ok || ' targets_cerrado'; end;
  perform public.set_reminder(true, h);
  ok := ok || ' suscripcion';

  -- Como el servidor (service_role) para consultar a quién avisar
  perform set_config('role', 'service_role', true);
  select count(*) into n from public.reminder_targets(h) where user_id = u; if n <> 1 then raise exception 'fallo: debería avisar'; end if;
  select count(*) into n from public.reminder_targets(h - 1) where user_id = u; if n <> 0 then raise exception 'fallo: hora equivocada'; end if;
  perform public._award(u, a, 'registro', 'sesión completa', 50);
  select count(*) into n from public.reminder_targets(h) where user_id = u; if n <> 0 then raise exception 'fallo: avisa tras cumplir'; end if;
  ok := ok || ' a_quien_avisar';

  raise exception 'TEST_OK:%', ok;
end $$;
