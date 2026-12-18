-- ActivePath — esquema inicial (Supabase / PostgreSQL)
-- Princípios: dados mínimos, isolamento por utilizador com RLS, partilha com treinador só com consentimento
-- explícito do cliente, apagamento total da conta (RGPD art. 17.º).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Perfis (nome visível para o treinador). Criado automaticamente no registo.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  locale text not null default 'pt' check (locale in ('pt', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles: ver o próprio" on public.profiles for select using (id = auth.uid());
create policy "profiles: editar o próprio" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, left(coalesce(new.raw_user_meta_data->>'name', ''), 80))
  on conflict (id) do nothing;
  insert into public.entitlements (user_id, tier) values (new.id, 'free') on conflict (user_id) do nothing;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Registos sincronizados (local-first, last-write-wins por registo)
-- kind: session | weight | plan | profile | prefs | checkin
-- ---------------------------------------------------------------------------
create table if not exists public.records (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('session', 'weight', 'plan', 'profile', 'prefs', 'checkin')),
  id text not null check (char_length(id) <= 64),
  data jsonb not null default '{}'::jsonb,
  client_updated_at bigint not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id),
  constraint records_size check (pg_column_size(data) < 400000)
);
create index if not exists records_cursor on public.records (user_id, updated_at);

-- Só aceita a escrita se for mais recente do que a guardada (protege contra relógios/dispositivos atrasados)
create or replace function public.records_lww() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.client_updated_at < old.client_updated_at then
    return null;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists records_lww on public.records;
create trigger records_lww before insert or update on public.records for each row execute function public.records_lww();

alter table public.records enable row level security;
create policy "records: dono lê" on public.records for select using (user_id = auth.uid());
create policy "records: dono insere" on public.records for insert with check (user_id = auth.uid());
create policy "records: dono atualiza" on public.records for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "records: dono apaga" on public.records for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Direitos (plano grátis / premium / treinador). Escrito apenas pelos webhooks (service role).
-- ---------------------------------------------------------------------------
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'premium', 'coach')),
  source text check (source in ('stripe', 'app_store', 'play_store', 'promo', 'manual')),
  status text,
  product_id text,
  current_period_end timestamptz,
  stripe_customer_id text,
  max_clients int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
create policy "entitlements: ver o próprio" on public.entitlements for select using (user_id = auth.uid());

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_coach(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.entitlements e where e.user_id = p_uid and e.tier = 'coach'
    and (e.current_period_end is null or e.current_period_end > now()));
$$;

-- ---------------------------------------------------------------------------
-- Consentimentos (prova de consentimento, RGPD art. 7.º)
-- ---------------------------------------------------------------------------
create table if not exists public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('terms', 'privacy', 'health_data', 'marketing', 'coach_share')),
  granted boolean not null,
  version text,
  created_at timestamptz not null default now()
);
alter table public.consents enable row level security;
create policy "consents: ver os próprios" on public.consents for select using (user_id = auth.uid());
create policy "consents: registar os próprios" on public.consents for insert with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Treinador ↔ cliente
-- ---------------------------------------------------------------------------
create table if not exists public.coach_clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references auth.users(id) on delete cascade,
  invite_code text not null unique,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  share_data boolean not null default false,
  client_label text check (char_length(client_label) <= 80),
  coach_name text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create index if not exists coach_clients_coach on public.coach_clients (coach_id);
create index if not exists coach_clients_client on public.coach_clients (client_id);
alter table public.coach_clients enable row level security;
create policy "coach_clients: partes veem" on public.coach_clients for select using (coach_id = auth.uid() or client_id = auth.uid());
-- sem políticas de insert/update/delete: alterações só pelas funções abaixo

create table if not exists public.coach_assignments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  plan jsonb not null,
  message text check (char_length(message) <= 1000),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  constraint assignment_size check (pg_column_size(plan) < 200000)
);
alter table public.coach_assignments enable row level security;
create policy "assignments: partes veem" on public.coach_assignments for select using (coach_id = auth.uid() or client_id = auth.uid());
create policy "assignments: treinador atribui a cliente ativo" on public.coach_assignments for insert with check (
  coach_id = auth.uid() and public.is_coach() and exists (
    select 1 from public.coach_clients l where l.coach_id = auth.uid() and l.client_id = coach_assignments.client_id and l.status = 'active'));

-- O treinador pode ler os registos de treino do cliente apenas se a ligação estiver ativa E o cliente partilhar dados
create policy "records: treinador lê clientes que partilham" on public.records for select using (
  kind in ('session', 'weight', 'plan', 'profile') and exists (
    select 1 from public.coach_clients l where l.coach_id = auth.uid() and l.client_id = records.user_id
      and l.status = 'active' and l.share_data));

create or replace function public.create_invite(p_label text default null) returns public.coach_clients
language plpgsql security definer set search_path = public as $$
declare r public.coach_clients; v_max int; v_count int;
begin
  if auth.uid() is null or not public.is_coach() then raise exception 'not_coach' using errcode = '42501'; end if;
  select coalesce(max_clients, 0) into v_max from public.entitlements where user_id = auth.uid();
  select count(*) into v_count from public.coach_clients where coach_id = auth.uid() and status <> 'revoked';
  if v_max > 0 and v_count >= v_max then raise exception 'client_limit' using errcode = 'P0001'; end if;
  insert into public.coach_clients (coach_id, invite_code, client_label, coach_name)
  values (auth.uid(), upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)), left(p_label, 80),
          (select display_name from public.profiles where id = auth.uid()))
  returning * into r;
  return r;
end $$;

create or replace function public.accept_invite(p_code text, p_share boolean default false) returns public.coach_clients
language plpgsql security definer set search_path = public as $$
declare r public.coach_clients;
begin
  if auth.uid() is null then raise exception 'auth_required' using errcode = '42501'; end if;
  update public.coach_clients set client_id = auth.uid(), status = 'active', share_data = coalesce(p_share, false), accepted_at = now()
   where invite_code = upper(p_code) and status = 'pending' and coach_id <> auth.uid()
  returning * into r;
  if r.id is null then raise exception 'invalid_code' using errcode = 'P0002'; end if;
  insert into public.consents (user_id, kind, granted, version) values (auth.uid(), 'coach_share', coalesce(p_share, false), r.id::text);
  return r;
end $$;

create or replace function public.set_share(p_link uuid, p_share boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.coach_clients set share_data = p_share where id = p_link and client_id = auth.uid() and status = 'active';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.consents (user_id, kind, granted, version) values (auth.uid(), 'coach_share', p_share, p_link::text);
end $$;

create or replace function public.revoke_link(p_link uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.coach_clients set status = 'revoked', share_data = false
   where id = p_link and (coach_id = auth.uid() or client_id = auth.uid());
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.mark_assignment_seen(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.coach_assignments set seen_at = coalesce(seen_at, now()) where id = p_id and client_id = auth.uid();
$$;

-- Resumo para o painel do treinador (só clientes que partilham dados mostram números)
create or replace function public.coach_clients_overview() returns table (
  link_id uuid, client_id uuid, label text, status text, share_data boolean, invite_code text,
  sessions_30d int, last_session timestamptz, last_weight numeric, accepted_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.id, l.client_id, coalesce(l.client_label, p.display_name), l.status, l.share_data, l.invite_code,
    case when l.share_data then (select count(*)::int from public.records r where r.user_id = l.client_id and r.kind = 'session'
      and not r.deleted and (r.data->>'d')::timestamptz > now() - interval '30 days') end,
    case when l.share_data then (select max((r.data->>'d')::timestamptz) from public.records r where r.user_id = l.client_id and r.kind = 'session' and not r.deleted) end,
    case when l.share_data then (select (r.data->>'v')::numeric from public.records r where r.user_id = l.client_id and r.kind = 'weight'
      and not r.deleted order by r.data->>'d' desc limit 1) end,
    l.accepted_at
  from public.coach_clients l left join public.profiles p on p.id = l.client_id
  where l.coach_id = auth.uid() and l.status <> 'revoked' and public.is_coach()
  order by l.status, l.accepted_at desc nulls last;
$$;

-- ---------------------------------------------------------------------------
-- Apagar a conta (RGPD art. 17.º): remove o utilizador; tudo o resto cai em cascata.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'auth_required' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function public.create_invite(text) from public, anon;
grant execute on function public.create_invite(text) to authenticated;
revoke all on function public.accept_invite(text, boolean) from public, anon;
grant execute on function public.accept_invite(text, boolean) to authenticated;
revoke all on function public.set_share(uuid, boolean) from public, anon;
grant execute on function public.set_share(uuid, boolean) to authenticated;
revoke all on function public.revoke_link(uuid) from public, anon;
grant execute on function public.revoke_link(uuid) to authenticated;
revoke all on function public.mark_assignment_seen(uuid) from public, anon;
grant execute on function public.mark_assignment_seen(uuid) to authenticated;
revoke all on function public.coach_clients_overview() from public, anon;
grant execute on function public.coach_clients_overview() to authenticated;
