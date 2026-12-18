# Publicação nas lojas (Capacitor)

Requisitos: Node 24+, Android Studio (Android) e Mac com Xcode (iOS).

```bash
npm install
npm run build
npx cap add android      # uma vez
npx cap add ios          # uma vez, num Mac
npm run cap:android      # build + sync + abre o Android Studio
npm run cap:ios          # build + sync + abre o Xcode
```

## Configuração nativa

- **ID da app**: `app.activepath.mobile` (`capacitor.config.json`). Confirmar antes da 1.ª publicação: não pode mudar depois.
- **Ligação de autenticação**: registar o esquema `app.activepath://` (iOS: URL Types; Android: intent-filter na MainActivity) para o retorno do login Google/Apple e links por email.
- **Ícones e ecrã inicial**: `npx @capacitor/assets generate` a partir de `public/icons/activepath-original-v9-512.png`.
- **Notificações**: ícone pequeno `ic_stat_activepath` (Android).
- **Saúde**: iOS ativar a capability HealthKit e textos `NSHealthShareUsageDescription`/`NSHealthUpdateUsageDescription`; Android declarar as permissões do Health Connect (peso, passos, calorias).

## App Store

- Conta Apple Developer (99 USD/ano), de preferência em nome da empresa.
- Subscrições num grupo único (Premium mensal/anual; Treinador à parte).
- "Sign in with Apple" obrigatório se houver login Google.
- Apagar conta dentro da app: já existe (Perfil → Apagar conta).
- Ficha de privacidade: dados de saúde e fitness, email, identificadores; não usados para rastreio.

## Google Play

- Conta de programador (25 USD).
- Formulário "Segurança dos dados" e declaração de apps de saúde.
- Teste fechado com 12+ testadores durante 14 dias (obrigatório para contas pessoais novas).

## Antes de submeter

- `VITE_DEMO_UNLOCK=false` e chaves de produção no `.env.production`.
- Textos legais revistos e URLs públicas da Política de Privacidade e dos Termos.
- Capturas de ecrã PT e EN (6,7" iPhone, 6,5" iPhone, tablet opcional, Android).
