-- Prueba de 021_pro_gracia_cobro.sql (is_pro). Se deshace sola. Resultado esperado: ERROR «TEST_OK …».
do $$
declare u uuid := gen_random_uuid(); ok text := '';
begin
  insert into auth.users(id, email, aud, role) values (u, 'prueba21@test.local', 'authenticated', 'authenticated');
  insert into public.subscriptions(user_id, plan, status, current_period_end) values (u, 'pro', 'active', now() + interval '20 days');
  -- Se prueba la regla interna: is_pro pública ya no responde sin sesión (cerrado en 022)
  if not public._is_pro(u) then raise exception 'fallo: active'; end if;
  update public.subscriptions set status = 'trialing' where user_id = u;
  if not public._is_pro(u) then raise exception 'fallo: trialing'; end if;
  update public.subscriptions set status = 'past_due' where user_id = u;
  if not public._is_pro(u) then raise exception 'fallo: past_due debería seguir Pro'; end if;
  ok := ok || ' gracia';
  update public.subscriptions set status = 'canceled', plan = 'free' where user_id = u;
  if public._is_pro(u) then raise exception 'fallo: canceled'; end if;
  update public.subscriptions set status = 'unpaid', plan = 'free' where user_id = u;
  if public._is_pro(u) then raise exception 'fallo: unpaid'; end if;
  ok := ok || ' bajas';
  update public.subscriptions set status = 'active', plan = 'pro', current_period_end = now() - interval '10 days' where user_id = u;
  if public._is_pro(u) then raise exception 'fallo: periodo vencido hace 10 días'; end if;
  ok := ok || ' vencida';
  update public.subscriptions set status = 'active', plan = 'pro', current_period_end = null, billing_interval = 'lifetime' where user_id = u;
  if not public._is_pro(u) then raise exception 'fallo: founder'; end if;
  ok := ok || ' founder';
  raise exception 'TEST_OK:%', ok;
end $$;
