/* ActivePath — planos (grátis / Premium / Treinador) e pagamentos.
   Web/PWA: Stripe Checkout (Edge Function `stripe-checkout`).
   iOS/Android: compras na loja via RevenueCat (obrigatório pelas regras da App Store/Google Play).
   A fonte de verdade é a tabela `entitlements`, atualizada pelos webhooks no servidor. */
import {state, save, emit} from '../core/store.js';
import {CONFIG, cloudEnabled} from '../config/index.js';
import {FEATURES, TIER_RANK, PRICING, FREE_REGENERATIONS_PER_30D} from '../config/pricing.js';
import {invoke, currentUser, isNative, refreshEntitlement} from './cloud.js';

export const tier = () => {
  const e = state.entitlement || {};
  if (e.until && new Date(e.until) < new Date()) return 'free';
  return e.tier || 'free';
};
export const isPremium = () => TIER_RANK[tier()] >= TIER_RANK.premium;
export const isCoach = () => tier() === 'coach';
export const can = feature => TIER_RANK[tier()] >= TIER_RANK[FEATURES[feature] || 'free'];

/** Plano gratuito: 1 plano novo por 30 dias (o primeiro, no questionário, não conta). */
export function regenerationsLeft() {
  if (can('regenerate')) return Infinity;
  const since = Date.now() - 30 * 864e5;
  const used = (state.meta.regenerations || []).filter(t => t > since).length;
  return Math.max(0, FREE_REGENERATIONS_PER_30D - used);
}
export function noteRegeneration() {
  state.meta.regenerations = [...(state.meta.regenerations || []), Date.now()].slice(-20);
  save();
}

/* ---------- compras ---------- */
let rc = null;
async function revenueCat() {
  if (rc) return rc;
  const key = globalThis.Capacitor?.getPlatform?.() === 'ios' ? CONFIG.revenuecat.ios : CONFIG.revenuecat.android;
  if (!key) throw new Error('store-not-configured');
  const {Purchases} = await import('@revenuecat/purchases-capacitor');
  await Purchases.configure({apiKey:key, appUserID:currentUser()?.id || null});
  rc = Purchases;
  return rc;
}

/** Inicia a compra de um produto (ver PRICING.products). Devolve {redirected|purchased|error}. */
export async function purchase(productKey) {
  const productId = PRICING.products[productKey];
  if (!currentUser()) return {error:'login-required'};
  if (isNative()) {
    try {
      const P = await revenueCat();
      const {current} = await P.getOfferings();
      const pkg = current?.availablePackages?.find(p => p.product?.identifier === productId);
      if (!pkg) return {error:'product-unavailable'};
      await P.purchasePackage({aPackage:pkg});
      // o webhook da RevenueCat atualiza `entitlements`; atualizamos já pelo lado do cliente também
      await new Promise(r => setTimeout(r, 1500));
      await refreshEntitlement();
      return {purchased:true};
    } catch (e) {
      if (e?.userCancelled || e?.code === '1') return {cancelled:true};
      return {error:String(e?.message || e)};
    }
  }
  if (!CONFIG.stripeEnabled || !cloudEnabled()) return {error:'payments-not-configured'};
  try {
    const {url} = await invoke('stripe-checkout', {product:productKey, returnUrl:CONFIG.siteUrl});
    location.href = url;
    return {redirected:true};
  } catch (e) {return {error:String(e?.message || e)}}
}

export async function manageSubscription() {
  if (isNative()) {
    const url = globalThis.Capacitor.getPlatform() === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions';
    const {Browser} = await import('@capacitor/browser');
    return Browser.open({url});
  }
  const {url} = await invoke('stripe-portal', {returnUrl:CONFIG.siteUrl});
  location.href = url;
}

export async function restorePurchases() {
  if (isNative()) {
    try {const P = await revenueCat(); await P.restorePurchases()} catch {}
  }
  return refreshEntitlement();
}

/** Modo de demonstração (só desenvolvimento/testes internos). */
export function demoSetTier(t) {
  if (!CONFIG.demoUnlock) return;
  state.entitlement = {tier:t, source:'demo', until:null, demo:true};
  save(); emit('entitlement');
}
