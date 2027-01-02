# Sprint — Integridade cadastral e concessão de acessos

## 01/01/2027 — Etapa 1: segurança, estabilidade e comunicação (sem migration; publicação autorizada em 01/01/2027; homologação do proprietário pendente)

### Auditoria que originou a Sprint

A auditoria percorreu cadastro, compra Hotmart, matrícula em Jornada, inscrição em Evento e e-mails de acesso. Encontrou 14 problemas. Dez foram corrigidos nesta etapa; quatro dependem de regra comercial e ficaram para a Etapa 2.

| Nº | Problema | Situação |
|---|---|---|
| F1 | A busca do comprador por e-mail aceitava correspondência aproximada | Corrigido |
| F2 | Reembolso retira acesso que também tem outra origem | Corrigido na Etapa 2 |
| F3 | Nova compra após vencimento ou reembolso não libera o acesso | Corrigido na Etapa 2 |
| F4 | Compra cancelada ou reembolsada podia conceder acesso fora de ordem ou no reprocessamento | Corrigido |
| F5 | Parcelas são tratadas como compras separadas | Aberto: falta identificador oficial (Etapa 2) |
| F6 | "Recebemos sua compra" era enviado para compra não aprovada | Corrigido |
| F7 | Notificação que falhava não era retomada no reenvio | Corrigido |
| F8 | Falhas de gravação eram ignoradas | Corrigido |
| F9 | Rematrícula de aluno com tentativas era recusada | Corrigido |
| F10 | Conta inativa ou bloqueada recebia e-mail de acesso disponível | Corrigido |
| F11 | Aluno sem senha, matriculado pelo Admin, não recebia link para criá-la | Corrigido |
| F12 | Professor sem cadastro de aluno não conseguia receber a compra | Corrigido |
| F13 | Pagamento posterior desfaz cancelamento feito pelo Admin; aviso antigo cancela rematrícula | Corrigido na Etapa 2 |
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
- Rematrícula feita pelo Admin após reembolso mantém a origem Hotmart; um chargeback posterior da mesma compra ainda a cancela (F3 e F13). Corrigido na Etapa 2.
- Os e-mails "Recebemos sua compra" já enviados a compras não aprovadas não foram corrigidos nem retratados.

### Publicação

Autorizada pelo proprietário em 01/01/2027. Não inclui migration, alteração de registros históricos nem envio automático de e-mails: no momento da publicação, nenhuma compra aguardava e-mail.

### Homologação pendente da Etapa 1

1. Matrícula pelo Admin de aluno com senha e de aluno sem senha.
2. Compra de teste de Jornada com conta existente e com conta nova.
3. Cancelamento e rematrícula de aluno de teste com tentativa concluída.
4. Conta bloqueada: compra, pendência no painel, regularização e reprocessamento.
5. Leitura dos quatro e-mails em computador e celular.

## 01/01/2027 — Etapa 2: regras comerciais e financeiras (implementada em 01/01/2027, concorrência corrigida em 02/01/2027; publicação autorizada em 02/01/2027; migration não autorizada; homologação do proprietário pendente)

### Regras aprovadas pelo proprietário

| Situação | Decisão |
|---|---|
| Reembolso com outra origem de acesso | Os demais direitos válidos são preservados |
| Recompra de Jornada vigente | Aguarda análise administrativa |
| Recompra após vencimento, reembolso ou cancelamento financeiro | Renovação automática |
| Nova compra após chargeback | Aguarda análise administrativa |
| Nova compra durante suspensão por atraso | Aguarda análise administrativa |
| Cronograma após renovação | Retoma do ponto em que o aluno parou; progresso e liberações conquistadas são preservados |
| Parcela mensal atrasada | Suspende só o direito financeiro correspondente. **Não atendida para o Parcelado Hotmart** (ver Parcelamento) |
| Regularização da parcela | Restabelece o direito financeiro correspondente |
| Decisão administrativa | Prevalece sobre notificações da Hotmart |

A Sprint não está concluída: o F5 permanece aberto e a homologação do proprietário está pendente.

Princípio: uma conta, um histórico educacional preservado e múltiplos direitos de acesso independentes.

### Arquitetura de direitos

Não foi criada tabela nem coluna.

- **Acesso efetivo:** `student_jornadas` (Jornada) e `simulado_event_participants` (Evento). É o resultado do cálculo, não a origem do direito.
- **Direito de cada compra:** um registro em `hotmart_access_links`, com situação e prazo próprios.
- **Direito administrativo ou gratuito:** origem do próprio registro (`access_origin = 'manual'` na Jornada; `source` diferente de `hotmart` no Evento).
- **Cálculo:** a mudança financeira altera só o direito da compra correspondente. Depois, o acesso é recalculado: permanece enquanto houver um direito válido. O prazo soma só direitos já iniciados e contínuos: um direito futuro estende o acesso se começar antes do fim do atual, e uma lacuna não é preenchida. Sem direito válido, a matrícula é encerrada ou suspensa.
- **Prazo administrativo:** antes de a compra ampliar o prazo, o anterior é gravado em `hotmart_history` (`admin_right_recorded`). É para ele que a matrícula volta se a compra for reembolsada. Para conversões antigas, a prova é o registro `jornada_assigned` em `student_activity_log`. Sem prova, o caso vira pendência `PREVIOUS_ACCESS_REQUIRES_REVIEW`.
- **Restrição administrativa:** matrícula cancelada ou pausada por motivo que não seja da Hotmart, inclusive registros antigos sem motivo. Nenhuma notificação a desfaz.
- **Recompra pendente:** `hotmart_transactions.processing_status` e `processing_error_code`. Notificação repetida ou reprocessamento não a libera.
- **Autorização:** `/api/student/jornadas/[id]` exige matrícula do próprio aluno e recusa acesso cancelado ou pausado; os endpoints administrativos exigem Admin.
- **Persistência:** tudo fica no banco. Nada depende da memória do servidor, do navegador ou do computador, e o acesso é recalculado a partir desses registros.
- **Concorrência:** ver "Operações simultâneas".

### Comportamento por problema

**F2 — Reembolso e outras origens**
- Reembolso, chargeback, atraso ou cancelamento de uma compra não retira o acesso mantido por outra compra ou pelo Admin.
- A compra deixou de converter a matrícula administrativa em Hotmart. A inscrição gratuita em Evento permanece se a compra for reembolsada.
- Atraso ou cancelamento posterior não substitui um reembolso já registrado.

**F3 — Recompra**
- Jornada vigente: pendência `pending_duplicate_purchase`, sem alterar prazo.
- Vencida, reembolsada ou com a compra cancelada: nova vigência a partir da compra, com a duração da Jornada, na mesma matrícula.
- Após chargeback (`PREVIOUS_CHARGEBACK_REQUIRES_REVIEW`) ou com a compra anterior em atraso (`OVERDUE_PURCHASE_REQUIRES_REVIEW`): pendência, sem liberar acesso.
- Itens liberados, tentativas, resultados, anotações e TopCoins não mudam.
- E-mail próprio: `Matrícula renovada — [Jornada]`.
- Evento: inscrição reembolsada é renovada; inscrição paga vigente aguarda análise.

**F13 — Autoridade administrativa**
- Aprovação ou regularização de pagamento registra o direito, mas não reabre matrícula cancelada ou pausada pelo Admin: pendência `ADMIN_RESTRICTION_REQUIRES_REVIEW`, sem e-mail.
- A rematrícula feita pelo Admin é um direito próprio. Aviso posterior da compra antiga não a cancela.
- A reativação pelo painel Hotmart retira só a restrição administrativa; não recupera compra reembolsada.
- Dias somados pelo Admin também acompanham os direitos ativos da matrícula.

**Cronograma na renovação**
- Data alcançada até a interrupção continua alcançada. Interrupção é o vencimento ou o bloqueio, o que ocorreu antes.
- As datas futuras são adiadas pelo tempo sem acesso, e não recontadas desde o início. Exemplo: matrícula de 90 dias, Simulados nos dias 0, 30 e 60, reembolso no dia 5 e nova compra no dia 25. Faltavam 25 e 55 dias; depois da renovação continuam faltando 25 e 55.
- A condição de concluir o Simulado anterior segue a modalidade da Jornada. Nenhuma data passa do limite de liberação.
- As datas de partida ficam em `hotmart_history` (`jornada_renewal_started`): repetir o processamento não adia duas vezes.

### Operações simultâneas

**Bloqueador encontrado em 01/01/2027.** A publicação foi interrompida: duas operações ao mesmo tempo sobre o mesmo acesso podiam deixar um resultado errado que nada corrigia depois.

**Causas**
- Quando o recálculo não mudava nada, a matrícula não era regravada. Outro cálculo, feito com direitos antigos, não percebia a mudança.
- Retirar um direito duplicado ou mudar o prazo não refazia o cálculo.
- Somar dias pelo painel, mudar duração, converter em manual e rematricular gravavam sem conferir se o acesso havia mudado.

**Cenários reproduzidos no código anterior**
- acesso ativo sem direito válido depois de um reembolso;
- uma de duas extensões do Admin perdida;
- decisão do Admin desfeita por um cálculo antigo;
- rematrícula duplicada;
- operação interrompida que o painel não permitia retomar.

**Correção, sem migration**
1. Quem muda um direito grava o direito e só depois recalcula o acesso.
2. O recálculo lê o acesso, lê os direitos e grava sempre, mesmo sem mudança.
3. A gravação só vale se o acesso ainda for o que foi lido. A condição compara `updated_at` e os campos da decisão: situação, origem, prazos e motivo.

**Por que impede a gravação desatualizada:** o PostgreSQL enfileira as gravações da mesma linha e reavalia a condição na vez de cada uma. Quem leu antes encontra outro valor e não grava. Logo, a última gravação sempre leu os direitos depois da última mudança. `updated_at` vem do próprio banco, com precisão de microssegundos, e a leitura termina antes de a gravação começar. Por isso, dois valores não coincidem. As gravações que não usam a condição (situação do e-mail e a função de extensão do banco) ficam cobertas pelos campos comparados.

**Estratégia de conflito:** notificações recarregam e recalculam, até 10 vezes, com espera curta e variável. Esgotado o limite, a operação falha, responde 500 e fica registrada como não concluída. No Admin, a ação é refeita quando o pedido continua válido (somar dias, duração). Nos demais casos é recusada com 409, para o Admin conferir a situação atual.

**Operações protegidas**
- **Hotmart:** compra, renovação, reembolso, cancelamento, chargeback, atraso, regularização, compra duplicada e reprocessamento.
- **Admin:** dias pelo painel Hotmart e pelo cadastro, duração da Jornada, conversão em manual, rematrícula, pausa, cancelamento e reativação.
- **Eventos:** compra, renovação, reembolso, conversão e reativação da participação.

**Interrupção do servidor no meio**
- O reenvio da Hotmart conclui a operação a partir de qualquer ponto.
- Sem reenvio, o Admin conclui pelo botão "Reprocessar", que agora aparece para toda notificação não concluída. Exceção: se o servidor parar antes de registrar a notificação, nada mudou no acesso e só o reenvio a traz.
- Ações do Admin se completam ao serem repetidas. Não há rotina automática nova.

### Parcelamento (F5) — aberto

**Conclusão:** não há identificador comprovado que ligue uma parcela do Parcelado Hotmart à compra original. Nenhuma associação automática foi implementada, e o F5 não está corrigido.

**Onde foi pesquisado:** notificações armazenadas, transações, histórico, logs de erro e documentação oficial, lida por inteiro. A API da Hotmart não foi consultada: não há credencial no ambiente local.

**Dados disponíveis:** cada cobrança tem código próprio, `payment_type = HOTMART_INSTALLMENTS` e data de pedido própria. As datas mensais, o comprador, o produto e o valor coincidem, o que é indício, não prova.

**Dados ausentes:** `recurrence_number`, `subscription.subscriber.code` e `flexPayPlan`. A versão anterior à Etapa 2 descartava esses campos, então não é possível saber se chegaram. Nem todo atraso do mesmo comprador tem ligação comprovada com a matrícula.

**O que a documentação informa:**
- O [webhook de compra](https://developers.hotmart.com/docs/en/2.0.0/webhook/purchase-webhook/) tem campos de recorrência e de assinante, mas não lista `HOTMART_INSTALLMENTS`. `flexPayPlan` é restrito a High Ticket.
- A API [Subscription Transactions](https://developers.hotmart.com/docs/en/v1/subscription/get-subscription-transactions/) cobre parcelamento inteligente e devolve assinante, assinatura e número da recorrência de uma transação. É o caminho mais provável, mas a página não confirma que o Parcelado Hotmart apareça nela.
- No [Parcelado Hotmart](https://help.hotmart.com/pt-br/article/34919334508685/o-que-e-e-como-funciona-o-parcelado-hotmart), a Hotmart não bloqueia o inadimplente; a suspensão é regra do EstudoTOP. O produtor acompanha as parcelas em Minhas vendas.
- No [reembolso pelo comprador](https://help.hotmart.com/pt-br/article/34915300874509/como-comprar-um-produto-pela-hotmart-com-o-parcelado-hotmart), os valores pagos são devolvidos e as demais parcelas canceladas. Isso não prova que toda notificação de reembolso de uma parcela encerre a contratação.

**Proteção implementada:** possível parcela vira pendência `INSTALLMENT_IDENTITY_REQUIRES_REVIEW`. Não renova, não soma prazo, não suspende e não envia e-mail. O painel não oferece reprocessamento, extensão nem estorno, e a rota de extensão também recusa. Transações antigas do mesmo tipo recebem o aviso na leitura, sem gravação.

**Coleta para o diagnóstico:** depois da publicação, `payload_sanitized.billing` guarda número da recorrência, próxima cobrança, código do assinante e os nomes dos campos recebidos.

**Próximo passo:** contato com o suporte da Hotmart previsto para 04/01/2027. Ainda não realizado.

**Para desbloquear, basta um destes:** o conteúdo de uma notificação real de parcela, sem dados pessoais; uma consulta somente leitura à Subscription Transactions em produção; ou resposta formal do suporte.

### Migration não autorizada (fora de `supabase/migrations`)

**O proprietário não autorizou esta alteração em 01/01/2027.** Nenhum SQL de estrutura foi executado, a função em produção não mudou e nenhum arquivo de migration foi criado.

A proposta era substituir a função `extend_hotmart_duplicate_jornada`, usada pelo botão "Estender matrícula":

1. aceitar compra `COMPLETED`, hoje recusada;
2. exigir direito de compra ativo e não vencido, em vez de `access_origin = 'hotmart'`.

Não altera tabelas, colunas, índices, RLS, permissões nem dados. Foi validada em PostgreSQL local isolado. O restante da Etapa 2 não depende dela: sem a mudança, a extensão dessas compras continua recusada, e o Admin pode somar dias pela Jornada.

**Cuidado:** depois de aplicada, o botão passará a aceitar transações que parecem parcelas e somará a duração inteira da Jornada a cada uso. Não usar nelas antes da conclusão do F5.

### Preservado

Inscrição direta em Eventos, pontuação, limites de tentativas, resultados, rankings, TopCoins, papéis, senhas, links de primeiro acesso e regras da Etapa 1.

### Regularizações executadas em 01/01/2027

Três regularizações autorizadas, com conferência individual, simulação desfeita, condições por registro e verificação posterior. Identificadores não ficam neste repositório.

| Regularização | Antes | Depois | Registros |
|---|---|---|---|
| Prazo administrativo encurtado na conversão | Vence em 12/01/2027 | Vence em 13/01/2027, a data registrada na atribuição | 12 |
| Bloqueio residual em matrícula vencida da Jornada de Teste | Motivo de reembolso preenchido | Sem bloqueio; continua vencida em 27/10/2026 | 1 |
| Compras encerradas presas em `pending_destination` | 6 canceladas e 1 com chargeback, pendentes | `blocked_financial`, situação da compra intacta | 7 |

Nenhum outro campo ou registro dessas tabelas mudou, nem cronogramas, vínculos, histórico ou e-mails. As nove matrículas convertidas sem redução não foram alteradas. As compras encerradas não liberam acesso sozinhas se a Hotmart as aprovar depois com o mesmo código.

### Arquivos da Etapa 2

- **Hotmart:** `app/lib/server/hotmart/accessRights.ts` (novo), `processor.ts`, `normalize.ts`, `types.ts`, `email.ts`; `app/api/admin/hotmart/route.ts`; `app/api/admin/hotmart/transactions/[id]/actions/route.ts`; `app/admin/configuracoes/hotmart/page-client.tsx`.
- **Jornadas:** `app/api/admin/jornadas/[id]/route.ts`, `students/route.ts` e `students/[studentId]/route.ts`; `lib/server/jornadaEnrollment.ts`; `app/lib/email/jornadaEmailTemplates.ts`.
- **Testes:** `tests/cadastro-concessao-acessos.spec.ts` (105 casos novos) e `tests/event-registration-states.spec.ts` (passa a carregar o módulo real de direitos; nenhuma expectativa mudou).

### Testes da Etapa 2

- Teste da Sprint: 154 aprovados (49 da Etapa 1, 65 das regras da Etapa 2 e 40 de operações simultâneas e interrupções).
- **Operações simultâneas:** 26 cenários permanentes, cada um em 40 ordens sorteadas e repetíveis. Dos 40 testes novos, 20 reprovam no código anterior à correção.
- **Interrupções:** 10 operações interrompidas após cada acesso ao banco, retomadas por reenvio, pelo painel ou pela repetição da ação.
- **Varredura complementar:** 52 cenários em cerca de 16 mil ordens, sem inconsistência.
- **PostgreSQL 17 local, com conexões independentes e a estrutura das tabelas envolvidas:** mais de 800 execuções dos mesmos cenários sem falha. No código anterior, 9 cenários falharam. Nenhum teste usou produção.
- Regressão consolidada em 02/01/2027, em cópia isolada com somente os arquivos desta entrega: 1.783 aprovados, 1 reprovado e 3 ignorados, com os testes que não concluíram por ambiente ou sobrecarga repetidos e aprovados. Reprovado: `jornada-release-modes.spec.ts:611`, que já falhava no código publicado. Os dois testes que comparam arquivos com o último commit passaram depois do commit.
- Inclui Eventos, Jornadas, primeiro acesso, recuperação e política de senha, cadastro e segurança cadastral. `scripts/test-hotmart-unit.cjs`: aprovado.
- PostgreSQL local isolado, com o schema real e dados fictícios: reembolso, renovação, autoridade do Admin, Evento e rematrícula com o resultado esperado.
- TypeScript, build e `git diff --check`: sem erros. ESLint: nenhum diagnóstico novo; `app/api/admin/jornadas/[id]/route.ts` mantém um erro e um aviso anteriores.
- Homologação visual local, com dados fictícios gerados pelo próprio backend: painel Hotmart (transações, pendências, duplicidade, detalhe e celular), Jornada no Admin e cronograma do aluno antes e depois da renovação. Corrigidos nela o código `blocked_financial` exibido sem tradução e o título que sugeria acesso concedido em compra pendente.
- Não executados: `tests/question-bank`, `tests/import-ai` e `tests/master-registrations/master-registrations.spec.ts`, que dependem de conta e dados reais.

### Limitações e decisões pendentes

- Parcela atrasada do Parcelado Hotmart não suspende o acesso, e reembolso recebido com o código de outra parcela não o retira: ambos ficam sinalizados.
- Compra nova e legítima no Parcelado Hotmart, de quem já comprou o mesmo produto, também vai para análise.
- Recompra pendente não é liberada sozinha quando a primeira compra é reembolsada: ela foi feita antes do reembolso, portanto não é nova compra após reembolso. Decisão pendente: oferecer ao Admin a liberação em um clique. Hoje, o caminho é rematricular.
- Rematrícula feita pelo Admin ainda recria as datas dos itens sem tentativa (regra da Etapa 1). Editar a duração, a data da prova ou os Simulados da Jornada recalcula os itens bloqueados desde o início, inclusive em matrícula renovada.
- Com a prova em até 7 dias, a renovação libera todos os Simulados, como já ocorre nas demais matrículas.
- Direito futuro separado do atual por uma lacuna fica registrado, mas não é aplicado sozinho quando começa.
- Dias somados pelo Admin a matrícula sustentada só por compra terminam com o reembolso dela.
- Mudar a duração da Jornada continua recalculando os prazos e substitui extensões anteriores.
- O Admin pode retomar matrícula suspensa por atraso; um reembolso posterior ainda a encerra.
- O prazo administrativo depende de `hotmart_history` e `student_activity_log`: esses registros não devem ser apagados.
- Se o servidor parar depois de somar dias e antes de responder, repetir a ação soma os dias de novo. Conferir o vencimento antes de repetir.
- Participação em Evento criada pela compra antes da inscrição gratuita continua com origem na compra (regra anterior, não alterada).

### Casos históricos

Central de Comunicação em Massa: entrega separada, tratada depois da estabilização da Etapa 2.

Além das três regularizações acima, nenhum registro real foi alterado, e a publicação não corrige registros antigos. Cada caso restante depende de autorização individual. Categorias:

- compras pendentes que parecem parcelas, de matrículas que vencem em 14/01/2027 e 18/01/2027;
- cobranças em atraso sem ligação com a matrícula;
- matrículas encerradas por reembolso ou chargeback;
- conta com e-mail divergente.

### Homologação da Etapa 2

Usar somente contas e compras de teste.

1. Matricular pelo Admin, comprar a mesma Jornada e reembolsar: o acesso permanece e volta ao prazo administrativo.
2. Comprar Jornada vigente: pendência no painel, prazo inalterado.
3. Comprar após vencimento, reembolso e cancelamento da compra: renovação, cronograma retomado do ponto em que parou e e-mail de matrícula renovada. Comprar após chargeback ou com a anterior em atraso: pendência, sem acesso.
4. Cancelar pelo Admin e receber aprovação: a matrícula continua cancelada e a pendência aparece.
5. Rematricular pelo Admin e receber reembolso da compra antiga: a matrícula continua ativa.
6. Evento: compra sobre inscrição gratuita seguida de reembolso mantém a inscrição.
7. Conferir no painel Hotmart a origem, o direito da compra, a restrição administrativa e o motivo.
8. Ler o e-mail de renovação em computador e celular.
