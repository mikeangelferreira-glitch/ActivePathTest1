// Utilitários partilhados pelas Edge Functions (Deno).
import {createClient} from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...cors, 'Content-Type': 'application/json'}});

/** Cliente com privilégios de serviço (ignora RLS) — usar só no servidor. */
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});

/** Utilizador autenticado a partir do JWT do pedido. */
export async function userFrom(req: Request) {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: {headers: {Authorization: req.headers.get('Authorization') ?? ''}}, auth: {persistSession: false},
  });
  const {data} = await sb.auth.getUser();
  return data.user;
}

/** Produtos → nível e limite de clientes (manter alinhado com src/config/pricing.js). */
export const PRODUCTS: Record<string, {tier: 'premium' | 'coach'; maxClients: number; envPrice: string}> = {
  premiumMonthly: {tier: 'premium', maxClients: 0, envPrice: 'STRIPE_PRICE_PREMIUM_MONTHLY'},
  premiumYearly: {tier: 'premium', maxClients: 0, envPrice: 'STRIPE_PRICE_PREMIUM_YEARLY'},
  coachMonthly: {tier: 'coach', maxClients: 20, envPrice: 'STRIPE_PRICE_COACH_MONTHLY'},
  coachProMonthly: {tier: 'coach', maxClients: 60, envPrice: 'STRIPE_PRICE_COACHPRO_MONTHLY'},
};
export const STORE_PRODUCTS: Record<string, {tier: 'premium' | 'coach'; maxClients: number}> = {
  activepath_premium_monthly: {tier: 'premium', maxClients: 0},
  activepath_premium_yearly: {tier: 'premium', maxClients: 0},
  activepath_coach_monthly: {tier: 'coach', maxClients: 20},
  activepath_coachpro_monthly: {tier: 'coach', maxClients: 60},
};

/** Chamada à API REST do Stripe (sem SDK). */
export async function stripe(path: string, params: Record<string, string> = {}, method = 'POST') {
  const body = new URLSearchParams(params);
  const res = await fetch('https://api.stripe.com/v1/' + path + (method === 'GET' ? '?' + body : ''), {
    method,
    headers: {Authorization: 'Bearer ' + Deno.env.get('STRIPE_SECRET_KEY'), 'Content-Type': 'application/x-www-form-urlencoded'},
    body: method === 'GET' ? undefined : body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message ?? 'stripe_error');
  return data;
}
