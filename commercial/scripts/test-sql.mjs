// Testa a migração SQL e as regras de acesso (RLS) numa base PostgreSQL em memória (PGlite).
// Uso: npm run db:test
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite({extensions:{pgcrypto}});
// --- simulação mínima do ambiente Supabase ---
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant usage on schema public to authenticated, anon, service_role;
  alter default privileges in schema public grant all on tables to authenticated, service_role;
  alter default privileges in schema public grant all on sequences to authenticated, service_role;
`);
for (const f of fs.readdirSync('supabase/migrations').sort()) await db.exec(fs.readFileSync('supabase/migrations/' + f, 'utf8'));

const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', C = '00000000-0000-0000-0000-00000000000c';
for (const [id, n] of [[A, 'Treinador Ana'], [B, 'Cliente Bruno'], [C, 'Outro']]) await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, n + '@ex.pt', {name:n}]);
await db.query(`update public.entitlements set tier = 'coach', source = 'manual', max_clients = 2 where user_id = $1`, [A]);

async function as(uid, sql, params = []) {
  await db.exec(`reset role; set request.jwt.claim.sub = '${uid}'; set role authenticated;`);
  try {return await db.query(sql, params)} finally {await db.exec('reset role;')}
}
const fails = async (p, msg) => {let ok = false; try {await p} catch {ok = true} assert.ok(ok, msg)};
let n = 0; const test = async (name, fn) => {await fn(); n++; console.log('✓', name)};

await test('perfil e direitos criados no registo', async () => {
  const r = await as(B, 'select * from public.entitlements');
  assert.equal(r.rows.length, 1); assert.equal(r.rows[0].tier, 'free');
  assert.equal((await as(B, 'select display_name from public.profiles')).rows[0].display_name, 'Cliente Bruno');
});
await test('utilizador não altera o próprio plano pago', async () => {
  await as(B, `update public.entitlements set tier = 'premium'`);
  assert.equal((await db.query(`select tier from public.entitlements where user_id = $1`, [B])).rows[0].tier, 'free');
});
await test('registos isolados por utilizador', async () => {
  await as(B, `insert into public.records (user_id, kind, id, data, client_updated_at) values ($1, 'session', 's1', '{"d":"2027-01-05T10:00:00Z","sets":{}}', 100)`, [B]);
  await as(B, `insert into public.records (user_id, kind, id, data, client_updated_at) values ($1, 'weight', 'w1', '{"d":"2027-01-05","v":80.5}', 100)`, [B]);
  await fails(as(C, `insert into public.records (user_id, kind, id, data, client_updated_at) values ($1, 'session', 'x', '{}', 1)`, [B]), 'C não escreve por B');
  assert.equal((await as(C, 'select * from public.records')).rows.length, 0);
  assert.equal((await as(B, 'select * from public.records')).rows.length, 2);
});
await test('last-write-wins ignora escrita mais antiga', async () => {
  await as(B, `insert into public.records (user_id, kind, id, data, client_updated_at) values ($1, 'session', 's1', '{"old":true}', 50)
    on conflict (user_id, kind, id) do update set data = excluded.data, client_updated_at = excluded.client_updated_at`, [B]);
  assert.equal((await as(B, `select data from public.records where id = 's1'`)).rows[0].data.old, undefined);
  await as(B, `insert into public.records (user_id, kind, id, data, client_updated_at) values ($1, 'session', 's1', '{"d":"2027-01-06T10:00:00Z","new":true}', 200)
    on conflict (user_id, kind, id) do update set data = excluded.data, client_updated_at = excluded.client_updated_at`, [B]);
  assert.equal((await as(B, `select data from public.records where id = 's1'`)).rows[0].data.new, true);
});
let code, link;
await test('só treinadores criam convites', async () => {
  await fails(as(C, `select * from public.create_invite('x')`), 'C não é treinador');
  const r = await as(A, `select * from public.create_invite('Bruno')`);
  code = r.rows[0].invite_code; link = r.rows[0].id;
  assert.match(code, /^[0-9A-F]{8}$/);
});
await test('treinador não vê dados antes da aceitação', async () => {
  assert.equal((await as(A, `select * from public.records where user_id = $1`, [B])).rows.length, 0);
});
await test('cliente aceita convite sem partilhar: treinador continua sem ver dados', async () => {
  await as(B, `select * from public.accept_invite($1, false)`, [code.toLowerCase()]);
  assert.equal((await as(A, `select * from public.records where user_id = $1`, [B])).rows.length, 0);
  const ov = (await as(A, 'select * from public.coach_clients_overview()')).rows[0];
  assert.equal(ov.status, 'active'); assert.equal(ov.sessions_30d, null);
});
await test('com partilha ativa, treinador vê treinos e o resumo', async () => {
  await as(B, `select public.set_share($1, true)`, [link]);
  const rows = (await as(A, `select kind from public.records where user_id = $1`, [B])).rows;
  assert.equal(rows.length, 2);
  const ov = (await as(A, 'select * from public.coach_clients_overview()')).rows[0];
  assert.equal(+ov.last_weight, 80.5);
  assert.equal((await as(C, `select * from public.records where user_id = $1`, [B])).rows.length, 0);
});
await test('treinador atribui plano só a clientes ativos', async () => {
  await as(A, `insert into public.coach_assignments (coach_id, client_id, plan, message) values ($1, $2, '{"workouts":[]}', 'Bom treino')`, [A, B]);
  await fails(as(A, `insert into public.coach_assignments (coach_id, client_id, plan) values ($1, $2, '{}')`, [A, C]), 'C não é cliente');
  assert.equal((await as(B, 'select * from public.coach_assignments')).rows.length, 1);
  await as(B, `select public.mark_assignment_seen(id) from public.coach_assignments`);
  assert.ok((await as(B, 'select seen_at from public.coach_assignments')).rows[0].seen_at);
});
await test('cliente revoga partilha e ligação', async () => {
  await as(B, `select public.revoke_link($1)`, [link]);
  assert.equal((await as(A, `select * from public.records where user_id = $1`, [B])).rows.length, 0);
});
await test('limite de clientes do plano Treinador', async () => {
  await as(A, `select * from public.create_invite('c2')`);
  await as(A, `select * from public.create_invite('c3')`);
  await fails(as(A, `select * from public.create_invite('c4')`), 'limite 2 ativos/pendentes');
});
await test('consentimentos registados', async () => {
  await as(B, `insert into public.consents (user_id, kind, granted, version) values ($1, 'health_data', true, '2027-01')`, [B]);
  assert.ok((await as(B, 'select count(*)::int c from public.consents')).rows[0].c >= 3);
});
await test('apagar conta remove todos os dados (cascata)', async () => {
  await as(B, 'select public.delete_my_account()');
  for (const t of ['records', 'consents', 'entitlements', 'profiles']) {
    const col = t === 'profiles' ? 'id' : 'user_id';
    assert.equal((await db.query(`select count(*)::int c from public.${t} where ${col} = $1`, [B])).rows[0].c, 0, t);
  }
  assert.equal((await db.query(`select count(*)::int c from public.coach_assignments where client_id = $1`, [B])).rows[0].c, 0);
});
console.log(`\n${n} testes SQL/RLS passaram`);
