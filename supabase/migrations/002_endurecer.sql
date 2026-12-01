-- 3678% · ajustes del revisor de seguridad de Supabase
begin;
-- search_path fijo en hoy(): nadie puede redirigir now() con un esquema propio
alter function public.hoy() set search_path = pg_catalog;
-- shares_league solo la usa give_kudos (que corre como propietario): no hace falta exponerla por la API
revoke execute on function public.shares_league(uuid, uuid) from authenticated;
commit;
