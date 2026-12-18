// Cria uma sessão de pagamento Stripe Checkout para o utilizador autenticado.
import {cors, json, userFrom, admin, stripe, PRODUCTS} from '../_shared/util.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  try {
    const user = await userFrom(req);
    if (!user) return json({error: 'auth_required'}, 401);
    const {product, returnUrl} = await req.json();
    const p = PRODUCTS[product];
    const price = p && Deno.env.get(p.envPrice);
    if (!price) return json({error: 'unknown_product'}, 400);
    const db = admin();
    const {data: ent} = await db.from('entitlements').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
    let customer = ent?.stripe_customer_id;
    if (!customer) {
      const c = await stripe('customers', {email: user.email ?? '', 'metadata[user_id]': user.id});
      customer = c.id;
      await db.from('entitlements').upsert({user_id: user.id, stripe_customer_id: customer}, {onConflict: 'user_id'});
    }
    const base = String(returnUrl || Deno.env.get('SITE_URL') || '').split('#')[0];
    const params: Record<string, string> = {
      mode: 'subscription', customer, client_reference_id: user.id,
      'line_items[0][price]': price, 'line_items[0][quantity]': '1',
      success_url: base + '#/billing/success', cancel_url: base + '#/billing/cancel',
      allow_promotion_codes: 'true', 'automatic_tax[enabled]': Deno.env.get('STRIPE_AUTOMATIC_TAX') === 'true' ? 'true' : 'false',
      'subscription_data[metadata][user_id]': user.id, 'subscription_data[metadata][product]': product,
    };
    const trial = Number(Deno.env.get('PREMIUM_TRIAL_DAYS') ?? '7');
    if (p.tier === 'premium' && trial > 0) params['subscription_data[trial_period_days]'] = String(trial);
    const session = await stripe('checkout/sessions', params);
    return json({url: session.url});
  } catch (e) {
    return json({error: String((e as Error).message)}, 500);
  }
});
