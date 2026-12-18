# Configuração dos serviços

Sem configuração, a app corre em **modo local** (dados só no dispositivo, sem contas nem pagamentos). Cada serviço abaixo é independente.

## 1. Supabase (contas e nuvem)

1. Criar projeto em supabase.com, região **EU (Frankfurt ou Irlanda)** por causa do RGPD.
2. Aplicar a base de dados: `npx supabase link --project-ref <ref>` e `npx supabase db push` (usa `supabase/migrations`).
3. Authentication → URL Configuration: *Site URL* = URL pública da app; *Redirect URLs* = essa URL + `app.activepath://auth` (apps).
4. Authentication → Providers: ativar Email; opcionalmente Google e Apple (Apple é obrigatório na App Store se houver Google).
5. Copiar `Project URL` e `anon key` para `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). A chave anon é pública; a proteção está nas regras RLS (testadas em `npm run db:test`).
6. Se usar domínio próprio para o Supabase, acrescentá-lo ao `connect-src` da Content-Security-Policy em `index.html`.

## 2. Stripe (pagamentos na web)

1. Criar conta Stripe (empresa ou ENI), ativar Stripe Tax se aplicável.
2. Criar 4 preços recorrentes (EUR): Premium mensal, Premium anual, Treinador mensal, Treinador Pro mensal.
3. Segredos das Edge Functions (`npx supabase secrets set ...`):
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PRICE_PREMIUM_MONTHLY`, `STRIPE_PRICE_PREMIUM_YEARLY`, `STRIPE_PRICE_COACH_MONTHLY`, `STRIPE_PRICE_COACHPRO_MONTHLY`
   - `SITE_URL`, `ALLOWED_ORIGIN`, opcionais `PREMIUM_TRIAL_DAYS` (7), `STRIPE_AUTOMATIC_TAX` (`true`)
4. `npx supabase functions deploy stripe-checkout stripe-portal stripe-webhook`
5. Webhook no Stripe → `https://<ref>.functions.supabase.co/stripe-webhook`, eventos `checkout.session.completed`, `customer.subscription.*`.
6. Ativar o Customer Portal no Stripe. Na app: `VITE_STRIPE_ENABLED=true`.

## 3. RevenueCat (App Store e Google Play)

1. Criar produtos nas lojas com os identificadores de `src/config/pricing.js` (`activepath_premium_monthly`, …).
2. No RevenueCat: projeto, apps iOS/Android, entitlement e *offering* "current" com esses produtos.
3. Chaves públicas → `VITE_RC_IOS_KEY`, `VITE_RC_ANDROID_KEY`.
4. Webhook → `https://<ref>.functions.supabase.co/revenuecat-webhook` com cabeçalho `Authorization: Bearer <segredo>`; o mesmo segredo em `REVENUECAT_WEBHOOK_SECRET`. Deploy: `npx supabase functions deploy revenuecat-webhook`.

## 4. Publicar a versão web

`npm run build` e servir `dist/` (Netlify, Cloudflare Pages, Vercel ou GitHub Pages). Recomenda-se domínio próprio e HTTPS. O CI (`.github/workflows/commercial-ci.yml`) corre testes e build em cada push ao ramo `commercial`.

## 5. Dados legais

Preencher `VITE_LEGAL_*` e `VITE_SUPPORT_EMAIL`, e rever `src/legal/texts.js` com um jurista antes do lançamento.
