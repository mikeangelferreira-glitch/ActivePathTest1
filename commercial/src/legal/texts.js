/* Textos legais (MODELOS — rever com um jurista antes de publicar).
   Os campos entre {chavetas} vêm de CONFIG.legal (variáveis de ambiente). */

export const LEGAL = {
  pt:{
    privacy:`# Política de Privacidade
Versão {privacyVersion}

## 1. Quem somos
O responsável pelo tratamento dos dados é **{entity}**, NIF {nif}, com sede em {address}. Contacto para questões de privacidade: **{dpoEmail}**.

## 2. Que dados tratamos
- **Sem conta (modo local):** os teus dados ficam apenas no teu dispositivo. Não recebemos nada.
- **Conta:** e-mail, nome (opcional) e dados de autenticação.
- **Dados de treino e saúde:** questionário (objetivo, nível, material, limitações físicas), treinos, cargas, repetições, esforço percebido, peso corporal, altura, notas e respostas de segurança. São **dados relativos à saúde** (art. 9.º do RGPD) e só são enviados para a nuvem com o teu **consentimento explícito**.
- **Subscrição:** estado da subscrição e identificador de cliente do processador de pagamentos. Não guardamos dados de cartão.
- **Técnicos:** registos de segurança do servidor (endereço IP, data/hora), mantidos pelo nosso fornecedor de alojamento.

Não usamos publicidade, nem vendemos dados, nem fazemos rastreio entre aplicações.

## 3. Para que usamos e com que fundamento
| Finalidade | Fundamento |
|---|---|
| Criar e gerir a conta, sincronizar entre dispositivos | Execução do contrato (art. 6.º, n.º 1, al. b) |
| Guardar e analisar dados de treino/saúde para gerar e adaptar o plano | Consentimento explícito (art. 9.º, n.º 2, al. a) |
| Partilhar dados com o teu treinador | Consentimento explícito, que podes retirar a qualquer momento |
| Pagamentos e faturação | Execução do contrato e obrigação legal |
| Segurança e prevenção de abuso | Interesse legítimo |
| Comunicações de novidades | Consentimento (opcional) |

## 4. Com quem partilhamos (subcontratantes)
- **Supabase** (base de dados e autenticação; servidores na UE).
- **Stripe** (pagamentos na web).
- **Apple App Store / Google Play** e **RevenueCat** (subscrições nas apps móveis).
- **Apple Health / Health Connect**, apenas se ligares a integração no teu dispositivo.
- O **teu treinador**, só se aceitares o convite e ativares a partilha.

Quando algum fornecedor trata dados fora do Espaço Económico Europeu, usamos as garantias previstas no RGPD (decisão de adequação ou cláusulas contratuais-tipo).

## 5. Durante quanto tempo
Enquanto a conta estiver ativa. Ao apagares a conta, os dados na nuvem são eliminados de imediato; cópias de segurança do fornecedor são substituídas no prazo máximo de 30 dias. Dados de faturação são mantidos pelo prazo legal (10 anos).

## 6. Os teus direitos
Podes, a qualquer momento: aceder aos dados, corrigi-los, **exportá-los** (Perfil › Privacidade › Exportar), **apagar a conta** (Perfil › Privacidade › Apagar conta), retirar consentimentos, opor-te a tratamentos e pedir a limitação. Escreve para {dpoEmail}. Tens também o direito de apresentar queixa à **CNPD** (www.cnpd.pt).

## 7. Idade
A ActivePath destina-se a maiores de 16 anos.

## 8. Segurança
Ligações cifradas (HTTPS), isolamento dos dados por utilizador ao nível da base de dados e acesso mínimo necessário.

## 9. Alterações
Se esta política mudar de forma relevante, avisamos na app e pedimos novo consentimento quando necessário.`,

    terms:`# Termos de Utilização
Versão {termsVersion}

## 1. O serviço
A ActivePath é uma aplicação de planeamento e registo de treino, fornecida por **{entity}** ({address}).

## 2. Não é aconselhamento médico
Os planos e sugestões são informação geral sobre exercício e **não substituem a avaliação de um médico ou profissional de saúde**. Consulta um médico antes de começar se tiveres doenças, lesões, gravidez ou dúvidas. Para de imediato perante dor no peito, tonturas, falta de ar desproporcionada ou dor articular aguda. Usas a app por tua conta e risco, dentro dos limites da lei.

## 3. Conta
És responsável pela confidencialidade das credenciais. Podes usar a app sem conta (os dados ficam só no dispositivo).

## 4. Plano gratuito e Premium
Algumas funcionalidades exigem subscrição Premium ou Treinador. Os preços em vigor são mostrados antes da compra, com IVA incluído.
- As subscrições **renovam automaticamente** no fim de cada período até serem canceladas.
- Podes cancelar a qualquer momento: na web em Perfil › Subscrição; no iPhone/Android nas definições de subscrições da loja. O acesso mantém-se até ao fim do período pago.
- Período experimental: se cancelares antes do fim, não és cobrado.
- **Direito de livre resolução (UE):** tens 14 dias para desistir de uma compra feita na web. Ao pedires acesso imediato ao conteúdo digital, reconheces que esse direito se extingue a partir do início da prestação. Compras nas lojas seguem as regras da Apple/Google.

## 5. Plano Treinador
O treinador é responsável pelos planos que atribui e pelo cumprimento das suas obrigações profissionais e de proteção de dados perante os seus clientes. O cliente decide se partilha os seus dados e pode retirar essa partilha a qualquer momento.

## 6. Utilização aceitável
Não é permitido usar a app para fins ilícitos, tentar aceder a dados de terceiros, nem copiar ou revender o conteúdo (incluindo as animações e a biblioteca de exercícios).

## 7. Responsabilidade
Na medida permitida por lei, não respondemos por danos indiretos nem por lesões resultantes de execução inadequada dos exercícios. Nada nestes termos limita direitos que a lei do consumidor te garante.

## 8. Alterações e lei aplicável
Podemos atualizar estes termos com aviso prévio na app. Aplica-se a lei portuguesa. Em caso de litígio de consumo, podes recorrer a uma entidade de resolução alternativa de litígios (lista em www.consumidor.gov.pt) e ao Livro de Reclamações Eletrónico.`,
  },
  en:{
    privacy:`# Privacy Policy
Version {privacyVersion}

## 1. Who we are
The data controller is **{entity}**, tax ID {nif}, {address}. Privacy contact: **{dpoEmail}**.

## 2. What data we process
- **Without an account (local mode):** your data stays on your device only. We receive nothing.
- **Account:** email, name (optional) and authentication data.
- **Training and health data:** questionnaire (goal, level, equipment, physical limitations), workouts, loads, reps, perceived effort, body weight, height, notes and safety answers. This is **health data** (Art. 9 GDPR) and is only uploaded to the cloud with your **explicit consent**.
- **Subscription:** subscription status and payment processor customer ID. We never store card details.
- **Technical:** server security logs (IP address, timestamp) kept by our hosting provider.

We do not use advertising, sell data or track you across apps.

## 3. Purposes and legal bases
| Purpose | Legal basis |
|---|---|
| Create and manage your account, sync across devices | Performance of contract (Art. 6(1)(b)) |
| Store and analyse training/health data to build and adapt your plan | Explicit consent (Art. 9(2)(a)) |
| Share data with your coach | Explicit consent, which you can withdraw at any time |
| Payments and invoicing | Contract and legal obligation |
| Security and abuse prevention | Legitimate interest |
| Product news | Consent (optional) |

## 4. Who we share with (processors)
- **Supabase** (database and authentication; EU servers).
- **Stripe** (web payments).
- **Apple App Store / Google Play** and **RevenueCat** (mobile subscriptions).
- **Apple Health / Health Connect**, only if you enable the integration on your device.
- **Your coach**, only if you accept their invitation and turn sharing on.

Where a provider processes data outside the EEA, we rely on GDPR safeguards (adequacy decisions or standard contractual clauses).

## 5. Retention
For as long as your account is active. When you delete your account, cloud data is erased immediately; provider backups roll over within 30 days. Invoicing data is kept for the legal period (10 years).

## 6. Your rights
You can access, correct, **export** (Profile › Privacy › Export), **delete your account** (Profile › Privacy › Delete account), withdraw consent, object and request restriction at any time. Contact {dpoEmail}. You may also lodge a complaint with your supervisory authority (in Portugal, the **CNPD**, www.cnpd.pt).

## 7. Age
ActivePath is intended for people aged 16 and over.

## 8. Security
Encrypted connections (HTTPS), per-user data isolation enforced in the database and least-privilege access.

## 9. Changes
If this policy changes materially we will tell you in the app and ask for consent again where required.`,

    terms:`# Terms of Use
Version {termsVersion}

## 1. The service
ActivePath is a training planning and logging app provided by **{entity}** ({address}).

## 2. Not medical advice
Plans and suggestions are general exercise information and **do not replace assessment by a doctor or health professional**. See a doctor before starting if you have medical conditions, injuries, are pregnant or are unsure. Stop immediately if you feel chest pain, dizziness, unusual shortness of breath or sharp joint pain. You use the app at your own risk, within the limits of the law.

## 3. Account
You are responsible for keeping your credentials safe. You can use the app without an account (data stays on your device).

## 4. Free plan and Premium
Some features require a Premium or Coach subscription. Current prices are shown before purchase, including VAT.
- Subscriptions **renew automatically** at the end of each period until cancelled.
- Cancel at any time: on the web in Profile › Subscription; on iPhone/Android in the store's subscription settings. Access continues until the end of the paid period.
- Free trial: cancel before it ends and you will not be charged.
- **EU right of withdrawal:** you have 14 days to withdraw from a web purchase. By requesting immediate access to digital content you acknowledge that this right ends once the service starts. Store purchases follow Apple/Google rules.

## 5. Coach plan
Coaches are responsible for the plans they assign and for their professional and data protection obligations towards their clients. Clients decide whether to share their data and can stop sharing at any time.

## 6. Acceptable use
You may not use the app unlawfully, attempt to access other people's data, or copy or resell the content (including animations and the exercise library).

## 7. Liability
To the extent permitted by law, we are not liable for indirect damages or injuries resulting from improper exercise technique. Nothing in these terms limits your statutory consumer rights.

## 8. Changes and governing law
We may update these terms with prior notice in the app. Portuguese law applies. Consumers may use an alternative dispute resolution body (list at www.consumidor.gov.pt).`,
  },
};
