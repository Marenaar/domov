-- Minimální napodobenina prostředí Supabase pro test schématu v obyčejném Postgresu (CI).
-- auth.uid() a auth.jwt() čtou nastavení request.jwt.claims stejně jako v Supabase.
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.jwt() returns jsonb language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant select on tables to anon, authenticated;
create publication supabase_realtime;
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'martin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'zena@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cizi@example.com');
