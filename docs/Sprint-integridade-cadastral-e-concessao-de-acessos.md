# Sprint — Integridade cadastral e concessão de acessos

## 01/01/2027 — Etapa 1: segurança, estabilidade e comunicação (sem migration; publicação autorizada em 01/01/2027; homologação do proprietário pendente)

### Auditoria que originou a Sprint

A auditoria percorreu cadastro, compra Hotmart, matrícula em Jornada, inscrição em Evento e e-mails de acesso. Encontrou 14 problemas. Dez foram corrigidos nesta etapa; quatro dependem de regra comercial e ficaram para a Etapa 2.

| Nº | Problema | Situação |
|---|---|---|
| F1 | A busca do comprador por e-mail aceitava correspondência aproximada | Corrigido |
| F2 | Reembolso retira acesso que também tem outra origem | Etapa 2 |
| F3 | Nova compra após vencimento ou reembolso não libera o acesso | Etapa 2 |
| F4 | Compra cancelada ou reembolsada podia conceder acesso fora de ordem ou no reprocessamento | Corrigido |
| F5 | Parcelas são tratadas como compras separadas | Etapa 2 |
| F6 | "Recebemos sua compra" era enviado para compra não aprovada | Corrigido |
| F7 | Notificação que falhava não era retomada no reenvio | Corrigido |
| F8 | Falhas de gravação eram ignoradas | Corrigido |
| F9 | Rematrícula de aluno com tentativas era recusada | Corrigido |
| F10 | Conta inativa ou bloqueada recebia e-mail de acesso disponível | Corrigido |
| F11 | Aluno sem senha, matriculado pelo Admin, não recebia link para criá-la | Corrigido |
| F12 | Professor sem cadastro de aluno não conseguia receber a compra | Corrigido |
| F13 | Pagamento posterior desfaz cancelamento feito pelo Admin; aviso antigo cancela rematrícula | Etapa 2 |
| F14 | Reprocessamento que concedia acesso não enviava confirmação | Corrigido |

**Compra com e-mail divergente.** Não houve concessão à pessoa errada. A conta foi criada com o e-mail da compra; uma notificação posterior trouxe o e-mail corrigido, e uma segunda conta foi criada manualmente com ele. Resta decidir o destino da conta original, sem uso.

### Regras vigentes

**Identidade (F1, F12)**
- O comprador é localizado só por igualdade do e-mail normalizado (sem espaços nas pontas e sem diferenciar maiúsculas).
- Compra já vinculada a uma conta com outro e-mail não concede: vira pendência `IDENTITY_REQUIRES_REVIEW`.
- O e-mail de acesso vai sempre para o endereço da conta que recebeu o acesso.
- Professor ativo ganha o cadastro de aluno na mesma identidade, sem mudar papel, senha ou permissões. Administrador e professor inativo não são alterados: a compra vira pendência `ACCOUNT_NOT_ELIGIBLE`.

**Situação financeira (F4, F6)**
- A situação da compra é calculada pelas notificações em `hotmart_webhook_events`, pela data de criação na Hotmart, e não pela ordem de chegada.
- Reembolso e chargeback são definitivos. Entre aprovação e atraso ou cancelamento, vale a notificação mais recente.
- Sem como ordenar, nada é concedido: pendência `FINANCIAL_STATE_REQUIRES_REVIEW`. Compra não aprovada recebe `PURCHASE_NOT_APPROVED`.
- A situação é conferida outra vez depois da concessão, para alcançar reembolso simultâneo.
- "Recebemos sua compra" só sai para compra aprovada com liberação pendente.

**Falhas e retomada (F7, F8)**
- Toda gravação essencial da concessão é conferida. Em falha, o webhook responde 500, marca a notificação como `failed` e a Hotmart reenvia.
- O reenvio retoma do ponto interrompido, sem duplicar conta, matrícula, cronograma, vínculo ou e-mail.
- Notificação concluída responde 200 (`duplicate`). Em processamento, responde 503; após 10 minutos sem conclusão, pode ser retomada.
- Matrícula administrativa sem cronograma é desfeita. Erros do banco não aparecem para o usuário.

**Rematrícula (F9)**
- Matrícula cancelada é reativada. Itens com tentativas ficam como estão, com resultados e TopCoins; os demais são recriados com o novo calendário.

**Conta restrita (F10)**
- Compra de conta inativa ou bloqueada registra o direito, mantém a restrição, não envia e-mail e mostra a pendência `ACCOUNT_RESTRICTED`. Depois da regularização, o reprocessamento ou a recuperação de e-mails, ambos acionados pelo Admin no painel, envia a confirmação.
- Conta bloqueada matriculada pelo Admin: a matrícula é criada, a conta continua bloqueada, nenhum e-mail sai e o Admin é avisado.
- Exceções preservadas: ao matricular, o Admin reativa conta inativa e aprova conta pendente.

**Comunicação (F11, F14)**
- Admin, Hotmart, reprocessamento e reenvio usam o mesmo e-mail de matrícula: `Matrícula confirmada — [Jornada]`, com início, validade, modalidade e cronograma reais.
- Aluno sem senha própria recebe link de primeira senha, válido por 72 horas. Enquanto for válido, o reenvio usa o mesmo link. Aluno com senha é orientado ao login, sem link.
- O link deixa de servir quando a senha é definida por qualquer caminho.
- O reprocessamento que concede envia a confirmação uma única vez.
- Importação de compradores históricos com o e-mail desmarcado continua sem e-mail em todos os caminhos posteriores.

### Preservado

Eventos e seus e-mails, inscrição direta, avisos de liberação de Simulados, tentativas, resultados, rankings, TopCoins, cronogramas, prazos, senhas, papéis, links de primeiro acesso já emitidos e reembolso pelo painel.

### Arquivos

- **Hotmart:** `app/lib/server/hotmart/processor.ts`, `email.ts`, `history.ts`, `buyerReconciliation.ts`; `app/api/webhooks/hotmart/route.ts`; `app/api/admin/hotmart/transactions/[id]/actions/route.ts`; `app/admin/configuracoes/hotmart/page-client.tsx`.
- **Jornadas:** `lib/server/jornadaEnrollment.ts` (novo); `app/lib/email/jornadaEmailTemplates.ts`; `app/api/admin/jornadas/[id]/students/route.ts`; `app/api/admin/students/[id]/resend-jornada-email/route.ts`.
- **Conta e primeiro acesso:** `lib/server/studentAccountService.ts`; `lib/server/eventEnrollment.ts`; `app/api/auth/first-access/route.ts`.
- **Testes:** `tests/cadastro-concessao-acessos.spec.ts` (novo).

### Testes

Dados fictícios, banco em memória, sem rede nem e-mail real.

- Teste novo: 49 aprovados. No código anterior (`85a3890`): 42 reprovados por comportamento, 6 aprovados e 1 interrompido por tempo, sem conclusão.
- Regressão (primeiro acesso, recuperação, cadastro, política de senha, professores, Eventos, Jornadas, Simulados contextuais e `scripts/test-hotmart-unit.cjs`): aprovada, com duas exceções em `tests/jornada-release-modes.spec.ts`:
  - `:611` já falhava antes desta Sprint.
  - `:644` compara com o último commit três arquivos que esta Sprint altera por definição; executado de novo depois do commit, antes do envio ao repositório.
- TypeScript, ESLint dos arquivos alterados, build e `git diff --check`: sem erros.
- Não executados: `tests/question-bank`, `tests/import-ai` e `tests/master-registrations/master-registrations.spec.ts`, que dependem de conta e dados reais.

### Limitações

- Duas notificações simultâneas de um comprador novo: uma conclui; a outra pode responder 500 e é resolvida no reenvio.
- Rematrícula feita pelo Admin após reembolso mantém a origem Hotmart; um chargeback posterior da mesma compra ainda a cancela (F3 e F13).
- Os e-mails "Recebemos sua compra" já enviados a compras não aprovadas não foram corrigidos nem retratados.

### Publicação

Autorizada pelo proprietário em 01/01/2027. Não inclui migration, alteração de registros históricos nem envio automático de e-mails: no momento da publicação, nenhuma compra aguardava e-mail.

### Etapa 2 — decisões comerciais necessárias

Aguarda autorização. Até lá, as compras classificadas como duplicadas que parecem parcelas não são resolvidas, os prazos das matrículas não são estendidos e a conta com divergência de e-mail não é excluída nem fundida.

- **F2:** o que acontece com o acesso quando uma de várias origens é reembolsada.
- **F3:** prazo e cronograma de uma nova compra após vencimento ou reembolso.
- **F5:** como reconhecer parcelas e qual efeito têm no prazo e na suspensão. Há matrículas possivelmente afetadas com vencimento em 14/01/2027 e 18/01/2027.
- **F13:** quando a decisão do Admin prevalece sobre notificações da Hotmart.

### Homologação pendente

1. Matrícula pelo Admin de aluno com senha e de aluno sem senha.
2. Compra de teste de Jornada com conta existente e com conta nova.
3. Cancelamento e rematrícula de aluno de teste com tentativa concluída.
4. Conta bloqueada: compra, pendência no painel, regularização e reprocessamento.
5. Leitura dos quatro e-mails em computador e celular.
