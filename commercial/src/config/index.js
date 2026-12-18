/* Configuração por variáveis de ambiente (Vite). Ver .env.example e docs/SETUP.md.
   Sem VITE_SUPABASE_URL a app funciona em "modo local" (tudo no dispositivo, sem contas). */
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const CONFIG = {
  appName: env.VITE_APP_NAME || 'ActivePath',
  version: '4.0.0',
  supabaseUrl: env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY || '',
  /** URL pública da app (redirecionamentos de e-mail/OAuth e Stripe). */
  siteUrl: env.VITE_SITE_URL || (globalThis.location ? location.origin + location.pathname.replace(/index\.html$/, '') : ''),
  oauthProviders: (env.VITE_OAUTH_PROVIDERS || 'google,apple').split(',').map(s => s.trim()).filter(Boolean),
  stripeEnabled: env.VITE_STRIPE_ENABLED === 'true',
  revenuecat: {ios: env.VITE_RC_IOS_KEY || '', android: env.VITE_RC_ANDROID_KEY || ''},
  /** Permite desbloquear o Premium localmente para testes (nunca ativar em produção). */
  demoUnlock: env.VITE_DEMO_UNLOCK === 'true' || !!env.DEV,
  legal: {
    entity: env.VITE_LEGAL_ENTITY || '[NOME DA EMPRESA]',
    nif: env.VITE_LEGAL_NIF || '[NIF]',
    address: env.VITE_LEGAL_ADDRESS || '[MORADA]',
    email: env.VITE_SUPPORT_EMAIL || '[EMAIL DE CONTACTO]',
    dpoEmail: env.VITE_DPO_EMAIL || env.VITE_SUPPORT_EMAIL || '[EMAIL RGPD]',
    termsVersion: '2027-01',
    privacyVersion: '2027-01',
  },
};

export const cloudEnabled = () => !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
