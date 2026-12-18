# Privacidade e RGPD — o que está implementado

Os dados de treino podem revelar informação de saúde (art. 9.º RGPD), por isso:

| Requisito | Implementação |
|---|---|
| Base legal para dados de saúde | Consentimento explícito e separado no onboarding ("Guardar os meus dados de treino na nuvem"). Sem ele, nada é enviado para a nuvem (`services/cloud.js` → `sync`) |
| Registo do consentimento | Tabela `consents` com tipo, versão do texto e data |
| Retirar consentimento | Perfil → Privacidade; a sincronização para de imediato |
| Acesso e portabilidade (arts. 15.º e 20.º) | Exportação JSON e CSV no Perfil |
| Apagamento (art. 17.º) | Perfil → Apagar conta (`delete_my_account`, apaga tudo em cascata) |
| Minimização | Só o necessário; peso/altura opcionais; sem rastreio publicitário |
| Segurança | RLS em todas as tabelas (testado), chaves secretas só nas Edge Functions, CSP estrita, sem cache de API no service worker |
| Partilha com treinador | Só com aceitação do cliente e revogável a qualquer momento |
| Idade mínima | 16 anos (confirmação no onboarding) |
| Localização dos dados | Projeto Supabase na UE |

## Falta (fora do código)

- Identificar o responsável pelo tratamento (empresa, NIF, morada, contacto) e, se aplicável, encarregado de proteção de dados.
- Revisão jurídica de `src/legal/texts.js`.
- Registo das atividades de tratamento e avaliação de impacto (AIPD), recomendada para dados de saúde em escala.
- Acordos de subcontratação (DPA) com Supabase, Stripe e RevenueCat.
