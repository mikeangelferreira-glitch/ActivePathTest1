/* ActivePath — integrações nativas (Capacitor) com alternativa web:
   lembretes de treino, Apple Health / Health Connect e partilha. */
import {state} from '../core/store.js';
import {isNative} from './cloud.js';

const platform = () => globalThis.Capacitor?.getPlatform?.() || 'web';

/* ---------- lembretes ---------- */
/** Agenda lembretes semanais nos dias de treino (nativo). Na web só funciona com a app aberta. */
export async function scheduleReminders(plan, {time = '18:00', title, body} = {}) {
  if (!isNative()) {
    if ('Notification' in globalThis && Notification.permission === 'default') await Notification.requestPermission();
    return {web:true, granted:globalThis.Notification?.permission === 'granted'};
  }
  const {LocalNotifications} = await import('@capacitor/local-notifications');
  const perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return {granted:false};
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({notifications:pending.notifications.map(n => ({id:n.id}))});
  const [hour, minute] = time.split(':').map(Number);
  const days = Object.keys(plan?.schedule || {}).map(Number);
  await LocalNotifications.schedule({notifications:days.map(dow => ({
    id:100 + dow, title, body,
    schedule:{on:{weekday:dow + 1, hour, minute}, allowWhileIdle:true}, // weekday: 1 = domingo
  }))});
  return {granted:true, count:days.length};
}
export async function cancelReminders() {
  if (!isNative()) return;
  const {LocalNotifications} = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({notifications:pending.notifications.map(n => ({id:n.id}))});
}
/** Na web, mostra o lembrete do dia se a app estiver aberta e houver treino agendado. */
export function webReminderTick(plan, msg) {
  if (isNative() || !plan || !state.prefs.reminders?.on || globalThis.Notification?.permission !== 'granted') return;
  const now = new Date(), key = 'ap.rem.' + now.toDateString();
  const [h, m] = (state.prefs.reminders.time || '18:00').split(':').map(Number);
  if (!plan.schedule?.[now.getDay()] || localStorage.getItem(key) || now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  localStorage.setItem(key, '1');
  try {new Notification(msg.title, {body:msg.body, icon:'icons/activepath-original-v9-192.png'})} catch {}
}

/* ---------- Apple Health / Health Connect ---------- */
export const healthSupported = () => isNative() && ['ios', 'android'].includes(platform());
async function Health() {return (await import('@capgo/capacitor-health')).Health}

export async function connectHealth() {
  if (!healthSupported()) return {error:'unsupported'};
  const H = await Health();
  const av = await H.isAvailable();
  if (!av.available) return {error:av.reason || 'unavailable'};
  await H.requestAuthorization({read:['weight', 'steps'], write:['weight', 'calories']});
  return {ok:true};
}
/** Escreve um peso corporal no Health. */
export async function healthSaveWeight(kg, date) {
  if (!healthSupported() || !state.prefs.health?.on) return;
  try {const H = await Health(); await H.saveSample({dataType:'weight', value:+kg, startDate:new Date(date + 'T08:00:00').toISOString()})} catch (e) {console.warn(e)}
}
/** Regista a energia ativa estimada do treino (MET ≈ 5 para treino de força moderado). */
export async function healthSaveWorkout(session, bodyKg) {
  if (!healthSupported() || !state.prefs.health?.on || !session.started) return;
  const start = new Date(session.started), end = new Date(session.completedAt || session.d);
  const hours = Math.max(0.1, (end - start) / 36e5);
  const kcal = Math.round(5 * (bodyKg || 75) * hours);
  try {const H = await Health(); await H.saveSample({dataType:'calories', value:kcal, startDate:start.toISOString(), endDate:end.toISOString()})} catch (e) {console.warn(e)}
}
/** Lê os pesos dos últimos 90 dias. */
export async function healthReadWeights() {
  if (!healthSupported()) return [];
  const H = await Health();
  const {samples} = await H.readSamples({dataType:'weight', startDate:new Date(Date.now() - 90 * 864e5).toISOString(), endDate:new Date().toISOString(), limit:200});
  return (samples || []).map(s => ({d:String(s.startDate).slice(0, 10), v:Math.round(+s.value * 10) / 10}));
}

/* ---------- partilha ---------- */
export async function shareImage(canvas, text) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], 'activepath.png', {type:'image/png'});
  if (isNative()) {
    const {Share} = await import('@capacitor/share');
    const dataUrl = canvas.toDataURL('image/png');
    return Share.share({title:'ActivePath', text, url:dataUrl});
  }
  if (navigator.canShare?.({files:[file]})) return navigator.share({files:[file], text});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'activepath.png'; a.click();
  return {downloaded:true};
}
