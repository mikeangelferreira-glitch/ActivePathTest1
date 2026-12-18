/* ActivePath — modo Treinador (B2B): convites, clientes, planos atribuídos.
   As regras de acesso estão no servidor (RLS + funções em supabase/migrations). */
import {getClient, currentUser} from './cloud.js';

async function sb() {
  const c = await getClient();
  if (!c || !currentUser()) throw new Error('login-required');
  return c;
}
const ok = ({data, error}) => {if (error) throw error; return data};

/* ----- lado do treinador ----- */
export const createInvite = async label => ok(await (await sb()).rpc('create_invite', {p_label:label || null}));
export const clientsOverview = async () => ok(await (await sb()).rpc('coach_clients_overview'));
export const revokeLink = async id => ok(await (await sb()).rpc('revoke_link', {p_link:id}));
export async function clientData(clientId) {
  const c = await sb();
  const rows = ok(await c.from('records').select('kind,id,data,client_updated_at,deleted').eq('user_id', clientId).in('kind', ['session', 'weight', 'plan', 'profile']).eq('deleted', false));
  const by = k => rows.filter(r => r.kind === k).map(r => ({...r.data, id:r.id}));
  return {sessions:by('session').sort((a, b) => new Date(b.d) - new Date(a.d)), weights:by('weight'), plans:by('plan'), profile:by('profile')[0] || {}};
}
export async function assignPlan(clientId, plan, message) {
  const c = await sb();
  return ok(await c.from('coach_assignments').insert({coach_id:currentUser().id, client_id:clientId, plan, message:message || null}).select().single());
}

/* ----- lado do cliente ----- */
export const acceptInvite = async (code, share) => ok(await (await sb()).rpc('accept_invite', {p_code:code.trim().toUpperCase(), p_share:!!share}));
export const setShare = async (id, share) => ok(await (await sb()).rpc('set_share', {p_link:id, p_share:!!share}));
export async function myCoachLinks() {
  const c = await sb();
  return ok(await c.from('coach_clients').select('id,coach_id,status,share_data,created_at,accepted_at,coach_name').eq('client_id', currentUser().id).neq('status', 'revoked'));
}
export async function myAssignments() {
  const c = await sb();
  return ok(await c.from('coach_assignments').select('id,coach_id,plan,message,created_at,seen_at').eq('client_id', currentUser().id).order('created_at', {ascending:false}).limit(20));
}
export const markAssignmentSeen = async id => ok(await (await sb()).rpc('mark_assignment_seen', {p_id:id}));
