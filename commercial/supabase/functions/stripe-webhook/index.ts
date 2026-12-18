// Webhook Stripe: mantém a tabela `entitlements` em dia. Configurar no Stripe com os eventos:
// checkout.session.completed, customer.subscription.created|updated|deleted
import {admin, PRODUCTS} from '../_shared/util.ts';

async function verify(req: Request, raw: string) {
  const sig = req.headers.get('stripe-signature') ?? '';
  const parts = Object.fromEntries(sig.split(',').map(p => p.split('=') as [string, string]));
  const t = parts['t'], v1 = sig.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  if (!t || !v1.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(Deno.env.get('STRIPE_WEBHOOK_SECRET')!), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${raw}`));
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');
  return v1.includes(hex);
}

Deno.serve(async req => {
  const raw = await req.text();
  if (!(await verify(req, raw))) return new Response('bad signature', {status: 400});
  const event = JSON.parse(raw);
  const db = admin();
  const obj = event.data.object;
  if (event.type.startsWith('customer.subscription.')) {
    const userId = obj.metadata?.user_id;
    const product = obj.metadata?.product;
    if (!userId) return new Response('no user', {status: 200});
    const p = PRODUCTS[product] ?? {tier: 'premium', maxClients: 0};
    // em versões recentes da API, o fim do período está nos itens da subscrição
    const periodEnd = obj.current_period_end ?? obj.items?.data?.[0]?.current_period_end;
    const active = ['active', 'trialing', 'past_due'].includes(obj.status) && event.type !== 'customer.subscription.deleted';
    await db.from('entitlements').upsert({
      user_id: userId,
      tier: active ? p.tier : 'free',
      source: 'stripe', status: obj.status, product_id: product,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      stripe_customer_id: obj.customer, max_clients: active ? p.maxClients : 0, updated_at: new Date().toISOString(),
    }, {onConflict: 'user_id'});
  }
  return new Response('ok');
});
