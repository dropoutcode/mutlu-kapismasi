-- Supabase'in sağladığı parçaların yerel taklidi (sadece test için)
create schema if not exists auth;

do $$ begin
  create role authenticated;
exception when duplicate_object then null; end $$;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb
);

-- Testte "şu an kim giriş yapmış" bilgisini GUC ile taşıyoruz
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('test.uid', true), '')::uuid;
$$;

create extension if not exists "pgcrypto";
