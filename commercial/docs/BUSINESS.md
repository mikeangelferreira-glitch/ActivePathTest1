# Modelo de negócio (proposta para decisão)

## Planos

| Plano | Preço proposto | Inclui |
|---|---|---|
| Grátis | 0 € | Questionário e plano personalizado, treino guiado com animações e voz, registo, gráficos base, recordes, conquistas, HIIT, 1 plano novo por mês, exportação |
| Premium | **5,99 €/mês** ou **39,99 €/ano** (−44%), 7 dias grátis | Adaptação automática (cargas, descargas, regresso), check-in diário, revisão semanal, estatísticas avançadas, planos/blocos ilimitados, Apple Health/Health Connect |
| Treinador | **19,99 €/mês** (até 20 clientes) | Tudo do Premium + painel de clientes, convites, atribuição de planos |
| Treinador Pro | **39,99 €/mês** (até 60 clientes) | Idem, para ginásios e estúdios |

Os valores estão em `src/config/pricing.js` (apresentação) e têm de coincidir com Stripe/lojas (cobrança).

## Racional

- Mercado: apps comparáveis cobram 5–15 €/mês; 5,99 € fica no intervalo pedido (4–8 €) e abaixo dos líderes.
- O plano anual a ~3,33 €/mês aumenta a retenção; o teste de 7 dias aumenta a conversão.
- O plano grátis tem de ser útil por si (aquisição e passa-palavra); o Premium vende a **adaptação**, que é o que diferencia.
- B2B (PTs e ginásios em Portugal): receita previsível, cada treinador traz clientes para o plano grátis/Premium.

## Custos fixos estimados

| Item | Custo |
|---|---|
| Apple Developer | 99 USD/ano |
| Google Play | 25 USD (uma vez) |
| Supabase | 0 € até ~50 000 utilizadores ativos/mês; depois ~25 USD/mês |
| Domínio | ~15 €/ano |
| Stripe | 1,5% + 0,25 € por pagamento UE |
| Lojas | 15% (Small Business Program) sobre subscrições |
| RevenueCat | grátis até 2 500 USD/mês de receita |
| Revisão jurídica (Termos/Privacidade) | a orçamentar |

## Métricas a acompanhar

Ativação (plano criado e 1.º treino), retenção semana 1/4, conversão para teste e para pago, churn mensal, treinos por utilizador ativo.
