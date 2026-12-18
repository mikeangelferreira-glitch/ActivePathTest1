# ActivePath — versão comercial (v4)

*Your path. Your pace. Your progress.*

App de treino com planos personalizados e adaptativos. Web/PWA e apps iOS/Android (Capacitor), com contas, sincronização na nuvem, freemium/Premium e modo Treinador.

> A app pessoal (v3) continua na raiz do ramo `main` e no GitHub Pages. Esta pasta vive no ramo `commercial` e não lhe toca.

## O que tem

| Área | Resumo |
|---|---|
| Questionário inicial | Objetivo, nível, local/material, dias, duração, limitações (joelhos, lombar, ombros, pulsos), triagem de segurança (tipo PAR-Q) → plano gerado (`src/engine/planner.js`) |
| Biblioteca | ~53 exercícios com animação própria, técnica PT/EN, alternativas, progressões e regressões |
| Treino guiado | Aquecimento, registo de séries, pausas com voz/bipes, trocas, isometrias, HIIT final, retorno à calma, resumo, recordes, partilha |
| Adaptação (Premium) | Progressão de cargas, descargas planeadas e por fadiga, check-in diário, regresso após pausa, revisão semanal (`src/engine/adaptive.js`) |
| Evolução | Gráficos por exercício (carga, 1RM estimado, volume), recordes, peso corporal, músculos, comparação de semanas, conquistas |
| Conta e nuvem | Supabase (email/palavra-passe, link mágico, Google/Apple), sincronização local-first com "last write wins" |
| RGPD | Consentimento explícito para dados de saúde, exportação JSON/CSV, apagar conta, registo de consentimentos, textos legais modelo |
| Pagamentos | Stripe (web) + RevenueCat (App Store/Google Play), webhooks atualizam `entitlements` |
| Treinador (B2B) | Convites por código, partilha opcional de dados pelo cliente, painel de clientes, atribuição de planos |
| Idiomas | Português (PT) e inglês |

## Comandos

```bash
npm install
npm run dev        # http://localhost:5173 (modo local: sem contas, Premium desbloqueável para testes)
npm test           # testes do motor de planos, adaptação, estatísticas e traduções
npm run db:test    # testa o SQL e as regras de segurança (RLS) numa Postgres embutida
npm run build      # gera dist/ (PWA)
npm run anim:preview  # imagens das animações em /tmp/anims
```

Configuração de serviços: [docs/SETUP.md](docs/SETUP.md) · Modelo de negócio e preços: [docs/BUSINESS.md](docs/BUSINESS.md) · Lojas: [docs/STORE-RELEASE.md](docs/STORE-RELEASE.md) · Privacidade: [docs/GDPR.md](docs/GDPR.md)

## Estrutura

```
src/
  main.js, app.js        arranque e navegação
  core/                  estado local, interface, áudio, utilitários
  engine/                planner (gerador), adaptive (progressão), stats
  data/exercises.js      biblioteca de exercícios
  rig/                   motor de animação SVG
  services/              cloud (Supabase), billing, coach, native (Capacitor)
  views/                 ecrãs
  i18n/                  pt.js, en.js
  legal/                 modelos de Termos e Privacidade (rever com jurista)
supabase/                migrações SQL + Edge Functions (Stripe, RevenueCat)
tests/                   vitest
```
