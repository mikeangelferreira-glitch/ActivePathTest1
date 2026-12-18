// Webhook RevenueCat (App Store / Google Play). No RevenueCat, definir o cabeçalho Authorization
// com o valor de REVENUECAT_WEBHOOK_SECRET. O app_user_id é o id do utilizador Supabase.
import {admin, STORE_PRODUCTS} from '../_shared/util.ts';

Deno.serve(async req => {
  if (req.headers.get('Authorization') !== 'Bearer ' + Deno.env.get('REVENUECAT_WEBHOOK_SECRET')) return new Response('unauthorized', {status: 401});
  const {event} = await req.json();
  const userId = event?.app_user_id;
  if (!userId || userId.startsWith('$RCAnonymousID')) return new Response('ignored');
  const p = STORE_PRODUCTS[event.product_id] ?? {tier: 'premium', maxClients: 0};
  const grant = ['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE'].includes(event.type);
  const revoke = event.type === 'EXPIRATION';
  if (!grant && !revoke) return new Response('ok'); // CANCELLATION: mantém até expirar
  await admin().from('entitlements').upsert({
    user_id: userId,
    tier: grant ? p.tier : 'free',
    source: event.store === 'APP_STORE' ? 'app_store' : 'play_store',
    status: event.type.toLowerCase(), product_id: event.product_id,
    current_period_end: event.expiration_at_ms ? new Date(event.expiration_at_ms).toISOString() : null,
    max_clients: grant ? p.maxClients : 0, updated_at: new Date().toISOString(),
  }, {onConflict: 'user_id'});
  return new Response('ok');
});
