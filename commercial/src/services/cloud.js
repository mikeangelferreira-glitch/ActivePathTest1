/* ActivePath — nuvem (Supabase): autenticação, sincronização, consentimentos e conta.
   Tudo é opcional: sem configuração a app funciona em modo local. */
import {CONFIG, cloudEnabled} from '../config/index.js';
import {state, save, emit, dirtyRecords, mergeRemote, markAllDirty, SINGLETONS} from '../core/store.js';
import {debounce} from '../core/util.js';

let client = null;
let session = null;
let syncing = false;
const authListeners = new Set();

export const isNative = () => !!globalThis.Capacitor?.isNativePlatform?.();
export const currentUser = () => session?.user || null;
export const onAuth = fn => {authListeners.add(fn); return () => authListeners.delete(fn)};

export async function getClient() {
  if (!cloudEnabled()) return null;
  if (client) return client;
  const {createClient} = await import('@supabase/supabase-js');
  client = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
    auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:'pkce'},
  });
  return client;
}

export async function initCloud() {
  const sb = await getClient();
  if (!sb) return null;
  const {data} = await sb.auth.getSession();
  session = data.session;
  sb.auth.onAuthStateChange((event, s) => {
    const before = session?.user?.id;
    session = s;
    authListeners.forEach(fn => fn(event, s));
    if (s && s.user.id !== before) afterLogin().catch(console.error);
  });
  if (session) afterLogin().catch(console.error);
  return session;
}

/* ---------- autenticação ---------- */
const redirectTo = () => isNative() ? 'app.activepath://auth' : CONFIG.siteUrl;

export async function signUp(email, password, name) {
  const sb = await getClient();
  return sb.auth.signUp({email, password, options:{emailRedirectTo:redirectTo(), data:{name}}});
}
export async function signIn(email, password) {
  const sb = await getClient();
  return sb.auth.signInWithPassword({email, password});
}
export async function magicLink(email) {
  const sb = await getClient();
  return sb.auth.signInWithOtp({email, options:{emailRedirectTo:redirectTo()}});
}
export async function oauth(provider) {
  const sb = await getClient();
  if (isNative()) {
    const {data, error} = await sb.auth.signInWithOAuth({provider, options:{redirectTo:redirectTo(), skipBrowserRedirect:true}});
    if (error) return {error};
    const {Browser} = await import('@capacitor/browser');
    await Browser.open({url:data.url});
    return {data};
  }
  return sb.auth.signInWithOAuth({provider, options:{redirectTo:redirectTo()}});
}
/** Deep link de regresso (app nativa): troca o código PKCE por sessão. */
export async function handleDeepLink(url) {
  const sb = await getClient();
  if (!sb || !url) return;
  const code = new URL(url).searchParams.get('code');
  if (code) await sb.auth.exchangeCodeForSession(code);
  try {(await import('@capacitor/browser')).Browser.close()} catch {}
}
export async function resetPassword(email) {
  const sb = await getClient();
  return sb.auth.resetPasswordForEmail(email, {redirectTo:redirectTo()});
}
export async function updatePassword(password) {
  const sb = await getClient();
  return sb.auth.updateUser({password});
}
export async function signOut() {
  const sb = await getClient();
  await sb?.auth.signOut();
  session = null;
  state.meta.userId = null; state.meta.lastPull = null; state.entitlement = {tier:'free', source:null, until:null, demo:false};
  save(); emit('auth');
}

/* ---------- após login: ligar dados locais à conta ---------- */
async function afterLogin() {
  const uid = session.user.id;
  if (state.meta.userId && state.meta.userId !== uid) {
    // dados locais de outra conta: a interface pede ao utilizador para decidir (views/account.js)
    emit('account-conflict');
    return;
  }
  if (!state.meta.userId) {state.meta.userId = uid; markAllDirty(); save()}
  await recordConsents();
  await sync();
  await refreshEntitlement();
  emit('auth');
}

export async function adoptAccountWipingLocal(wipe) {
  const uid = session?.user?.id;
  if (!uid) return;
  if (wipe) {
    const {resetLocal} = await import('../core/store.js');
    resetLocal();
  }
  state.meta.userId = uid; state.meta.lastPull = null; markAllDirty(); save();
  await afterLogin();
}

/* ---------- sincronização (last-write-wins por registo) ---------- */
export const scheduleSync = debounce(() => {sync().catch(() => {})}, 2500);

export async function sync() {
  const sb = await getClient();
  if (!sb || !session || syncing || state.meta.userId !== session.user.id) return {skipped:true};
  if (!state.consent.health) return {skipped:'consent'}; // sem consentimento de dados de saúde não enviamos registos
  syncing = true; emit('sync-start');
  try {
    const uid = session.user.id;
    // 1) enviar alterações locais
    const dirty = dirtyRecords();
    for (let i = 0; i < dirty.length; i += 200) {
      const batch = dirty.slice(i, i + 200).map(({kind, id, rec}) => {
        const {u, del, ...data} = rec;
        return {user_id:uid, kind, id:String(id), data:del ? {} : data, client_updated_at:u || Date.now(), deleted:!!del};
      });
      const {error} = await sb.from('records').upsert(batch, {onConflict:'user_id,kind,id'});
      if (error) throw error;
      dirty.slice(i, i + 200).forEach(({kind, id}) => delete state.meta.dirty[kind + ':' + id]);
    }
    // 2) receber alterações remotas desde o último cursor
    let cursor = state.meta.lastPull || '1970-01-01T00:00:00Z', got = 0, changed = 0;
    for (let page = 0; page < 50; page++) {
      const {data, error} = await sb.from('records').select('kind,id,data,client_updated_at,deleted,updated_at')
        .eq('user_id', uid).gt('updated_at', cursor).order('updated_at', {ascending:true}).limit(500);
      if (error) throw error;
      if (!data.length) break;
      changed += mergeRemote(data);
      cursor = data.at(-1).updated_at; got += data.length;
      if (data.length < 500) break;
    }
    state.meta.lastPull = cursor;
    state.meta.lastSync = new Date().toISOString();
    save();
    emit(changed ? 'sync-changed' : 'sync-done');
    return {pushed:dirty.length, pulled:got, changed};
  } catch (e) {
    console.warn('sync', e);
    emit('sync-error');
    return {error:e};
  } finally {syncing = false}
}

/* ---------- consentimentos (registo para auditoria RGPD) ---------- */
async function recordConsents() {
  const sb = await getClient();
  const c = state.consent;
  if (!sb || !session || !c.at || c.sentAt === c.at) return;
  const rows = [
    {kind:'terms', granted:!!c.terms, version:c.terms || null},
    {kind:'privacy', granted:!!c.privacy, version:c.privacy || null},
    {kind:'health_data', granted:!!c.health, version:CONFIG.legal.privacyVersion},
    {kind:'marketing', granted:!!c.marketing, version:CONFIG.legal.privacyVersion},
  ].map(r => ({...r, user_id:session.user.id}));
  const {error} = await sb.from('consents').insert(rows);
  if (!error) {c.sentAt = c.at; save()}
}
export async function updateConsent(patch) {
  Object.assign(state.consent, patch, {at:new Date().toISOString()});
  save();
  await recordConsents().catch(() => {});
}

/* ---------- direitos RGPD ---------- */
/** Apaga a conta e todos os dados na nuvem (art. 17.º). Os dados locais são apagados a seguir. */
export async function deleteAccount() {
  const sb = await getClient();
  if (!sb || !session) return {error:new Error('no-session')};
  const {error} = await sb.rpc('delete_my_account');
  if (error) return {error};
  await sb.auth.signOut().catch(() => {});
  session = null;
  return {ok:true};
}
/** Exporta tudo o que está na nuvem (portabilidade, art. 20.º). */
export async function exportCloud() {
  const sb = await getClient();
  if (!sb || !session) return null;
  const uid = session.user.id;
  const [records, consents, ent, links] = await Promise.all([
    sb.from('records').select('*').eq('user_id', uid),
    sb.from('consents').select('*').eq('user_id', uid),
    sb.from('entitlements').select('*').eq('user_id', uid),
    sb.from('coach_clients').select('*'),
  ]);
  return {user:{id:uid, email:session.user.email, created_at:session.user.created_at}, records:records.data, consents:consents.data, entitlements:ent.data, coach_links:links.data, exportedAt:new Date().toISOString()};
}

/* ---------- direito de acesso a planos e subscrição ---------- */
export async function refreshEntitlement() {
  const sb = await getClient();
  if (!sb || !session) return state.entitlement;
  const {data} = await sb.from('entitlements').select('tier,source,status,current_period_end').eq('user_id', session.user.id).maybeSingle();
  if (data) {
    const active = !data.current_period_end || new Date(data.current_period_end) > new Date();
    state.entitlement = {tier:active ? data.tier : 'free', source:data.source, until:data.current_period_end, demo:false};
    save(); emit('entitlement');
  }
  return state.entitlement;
}

export async function invoke(fn, body) {
  const sb = await getClient();
  if (!sb) throw new Error('cloud-disabled');
  const {data, error} = await sb.functions.invoke(fn, {body});
  if (error) throw error;
  return data;
}

export {SINGLETONS};
