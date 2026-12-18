// Abre o portal de cliente Stripe (gerir/cancelar subscrição, faturas).
import {cors, json, userFrom, admin, stripe} from '../_shared/util.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  const user = await userFrom(req);
  if (!user) return json({error: 'auth_required'}, 401);
  const {returnUrl} = await req.json().catch(() => ({}));
  const {data} = await admin().from('entitlements').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
  if (!data?.stripe_customer_id) return json({error: 'no_customer'}, 404);
  const s = await stripe('billing_portal/sessions', {customer: data.stripe_customer_id, return_url: returnUrl || Deno.env.get('SITE_URL') || ''});
  return json({url: s.url});
});
