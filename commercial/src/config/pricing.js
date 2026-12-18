/* Preços e limites — PROPOSTA a confirmar pelo Mike (ver docs/BUSINESS.md).
   Os valores aqui são apenas apresentados na interface; o preço cobrado é o configurado no
   Stripe / App Store / Google Play. Manter os dois alinhados. */
export const PRICING = {
  currency: 'EUR',
  premium: {monthly: 5.99, yearly: 39.99, trialDays: 7},
  coach: {monthly: 19.99, clients: 20},
  coachPro: {monthly: 39.99, clients: 60},
  /** Identificadores dos produtos (iguais no Stripe e nas lojas via RevenueCat). */
  products: {
    premiumMonthly: 'activepath_premium_monthly',
    premiumYearly: 'activepath_premium_yearly',
    coachMonthly: 'activepath_coach_monthly',
    coachProMonthly: 'activepath_coachpro_monthly',
  },
};

/* Funcionalidades por plano. 'free' < 'premium' < 'coach' (o plano Treinador inclui o Premium). */
export const FEATURES = {
  adaptive: 'premium',        // autorregulação, descargas e regressos após pausa
  checkin: 'premium',         // check-in diário de prontidão
  weeklyReview: 'premium',    // revisão semanal com recomendações
  advancedStats: 'premium',   // 1RM estimado, volume por músculo, comparação de semanas
  regenerate: 'premium',      // gerar planos novos sem limite (grátis: 1 por 30 dias)
  newBlock: 'premium',        // renovar bloco com rotação de exercícios
  health: 'premium',          // Apple Health / Health Connect
  coachDashboard: 'coach',    // gerir clientes e atribuir planos
};
export const FREE_REGENERATIONS_PER_30D = 1;
export const TIER_RANK = {free:0, premium:1, coach:2};
