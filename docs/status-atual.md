# STATUS DO PROJETO — EstudoTOP Simulados

## 01/01/2027 — Integridade cadastral e concessão de acessos, Etapa 2 (implementada em 01/01/2027, concorrência corrigida em 02/01/2027; publicação autorizada em 02/01/2027; migration não autorizada; homologação do proprietário pendente)

- **Entrega:** reembolso preserva outras origens de acesso; recompra após vencimento, reembolso ou cancelamento da compra renova e retoma o cronograma; recompra vigente, após chargeback ou durante atraso aguarda análise; pagamento não desfaz decisão do Admin.
- **Operações simultâneas:** a publicação foi interrompida em 01/01/2027 porque duas operações ao mesmo tempo podiam deixar um acesso errado de forma permanente. Corrigido em 02/01/2027 em Jornadas, Eventos e ações do Admin, sem migration.
- **F5 aberto:** reconhecimento automático das parcelas do Parcelado Hotmart. Falta o conteúdo de uma notificação real de parcela. Até lá, essas cobranças ficam em análise, e o atraso não suspende o acesso. Contato com o suporte da Hotmart previsto para 04/01/2027.
- **Migration não autorizada:** ajuste da função do botão "Estender matrícula". Nada foi executado.
- **Prazo a observar:** matrículas ligadas às transações que parecem parcelas vencem em 14/01/2027 e 18/01/2027. Regularização individual, mediante autorização.
- **Banco:** três regularizações autorizadas executadas em 01/01/2027 (12 prazos, 1 bloqueio residual e 7 pendências encerradas). Nenhum outro dado alterado.
- **À parte:** a Central de Comunicação em Massa é outra entrega, tratada depois da estabilização da Etapa 2.

Regras, testes, limitações e homologação: `docs/Sprint-integridade-cadastral-e-concessao-de-acessos.md`, Etapa 2.

## 01/01/2027 — Integridade cadastral e concessão de acessos, Etapa 1 (sem migration; publicação autorizada em 01/01/2027; homologação do proprietário pendente)

- **Entrega:** corrigidos 10 dos 14 problemas da auditoria: identidade exata do comprador, compra não aprovada sem acesso, retomada de notificações que falharam, rematrícula com histórico, contas restritas sem anúncio de acesso, professor comprador e e-mail único de matrícula em Jornada.
- **Reservado para a Etapa 2:** reembolso com mais de uma origem de acesso, nova compra após vencimento ou reembolso, parcelas e precedência da decisão do Admin.
- **Prazo a observar:** matrículas possivelmente afetadas pela questão das parcelas vencem em 14/01/2027 e 18/01/2027.
- **Banco:** nenhuma migration e nenhum dado real alterado.

Regras, testes, limitações e roteiro de homologação: `docs/Sprint-integridade-cadastral-e-concessao-de-acessos.md`.

## 31/12/2026 — Primeiro acesso, inscrição em Eventos e recuperação de senha (sem migration; publicação autorizada em 01/01/2027; homologação do proprietário pendente)

- **Causas:** (1) `/primeiro-acesso` lia o token em `window.location` durante a navegação interna, quando o endereço ainda era o do Evento, e enviava o token do Evento; (2) a recuperação de senha exigia `students.approved_at`, que contas criadas por compra Hotmart nunca recebem.
- **Anterior a 31/12:** o primeiro defeito foi reproduzido nos deployments de 28/12 (`135047e`) e de 31/12 (`1e9a80c`). A página não mudava desde 14/07/2026.
- **Entrega:** token lido por `useSearchParams()`; recuperação liberada para conta ativa criada por compra Hotmart comprovada; recusas de primeiro acesso registradas em `security_event_logs`; inscrição e definição de senha deixam de aprovar, desbloquear ou reativar conta existente, com validação no servidor; recuperação concluída encerra a troca obrigatória da senha temporária.
- **Regra substituída em 01/01/2027:** a de 03/09/2026, pela qual a recuperação nunca modificava `must_change_password` (`docs/Sprint-cadastro-alunos.md`).
- **Banco:** Nenhuma migration foi criada ou alterada nesta Sprint. Nenhum dado de conta foi modificado.
- **Validação:** TypeScript, ESLint, build e `git diff --check` sem erros. `tests/first-access`: 98 aprovados. A mesma suíte sobre `1e9a80c`: 64 falhas e 34 aprovados. Regressão focal: 208 aprovados, mais `scripts/test-hotmart-unit.cjs`.
- **Suítes excluídas da execução local, agora executadas:** `tests/password-policy` (12) e `tests/student-account-integrity` (14), aprovadas com configuração temporária, credenciais fictícias e rede externa bloqueada. Nenhuma delas usa banco; `playwright.config.ts` não mudou.
- **Pendências:** homologação do proprietário com contas de teste.
- **Deploy:** automático pela Vercel a partir do push. O resultado fica no status do commit no GitHub e no relatório de fechamento; este registro, anterior ao push, não o comprova.
- **Rollback:** promover na Vercel o deployment de `1e9a80c` ou reverter o commit; não envolve banco. Exige autorização.
- **Detalhes:** `docs/Sprint-cadastro-alunos.md`, 31/12/2026.

## 31/12/2026 — Fechamento das Sprints de 30 e 31/12/2026 (commits e push único para `main` autorizados)

- **Escopo:** as nove entregas descritas abaixo, sobre a base `135047e`: seleção e criação de questões no Simulado; preview do Evento e Coruja animada; Central e gerenciamento de Eventos; contato individual; lembretes e histórico; inscrições e Hotmart.
- **Migrations:** nenhuma migration foi criada ou alterada nesta Sprint. Sem mudança em dependências, variáveis de ambiente, `vercel.json`, assets, RLS ou grants. As tabelas usadas já existiam.
- **Validação integrada:** TypeScript, build e `git diff --check` sem erros. ESLint sem erro novo por arquivo e regra (56 nos arquivos alterados, contra 69 na base). Suíte local completa: 1.459 aprovados, 3 desativados e 2 falhas conhecidas.
- **Falhas conhecidas:**
  - `tests/jornada-release-modes.spec.ts:611`: teste desatualizado. Compara a API do aluno com o HEAD esperando a ausência de campos que passaram a existir nele com o commit `271b689`. Não é regressão e não foi alterado.
  - `tests/question-presentation-mode.spec.ts:1664`: depende da working tree. Lista arquivos pendentes no Git e só passa com ela limpa.
- **Não executado:** as suítes que dependem de banco ou servidor (cadastros, Banco de Questões, importação por IA, política de senha e integridade de contas), para não gerar dados reais. Colagem real no PowerPoint segue desativada por padrão.
- **Homologação funcional pendente (proprietário):** nenhuma das entregas foi homologada por completo no ambiente autenticado. Conferir: seleção e criação de questões; preview como aluno e saída; Central e gerenciamento de Eventos; contato individual e lembretes, com destinatários autorizados; página pública encerrada, "Já sou participante" e cadastro com Evento encerrado; prévia da reconciliação Hotmart.
- **Limitações aceitas:**
  - o WhatsApp Web não permite reutilizar a mesma guia (isolamento do navegador, COOP);
  - confirmar um envio por WhatsApp é declaração do operador, sem garantia de entrega ou leitura; no e-mail, "aceito" é do provedor;
  - o histórico de lembretes por WhatsApp depende da retenção de `security_event_logs`;
  - a lista de destinos para vincular produto Hotmart ainda usa o status gravado (`docs/Sprint-integracao-hotmart.md`, 31/12/2026);
  - o preview ainda difere da execução real nos pontos listados em `docs/Sprint-simulados.md`, 30/12/2026.
- **Deploy:** automático pela Vercel a partir do push. O resultado fica no status do commit no GitHub (contexto "Vercel") e no relatório de fechamento; este registro, anterior ao push, não o comprova.
- **Resultado do deploy (registrado depois do push):** commit `1e9a80c`, status Vercel "Deployment has completed" às 09:13 (Brasília), ambiente Production. O domínio oficial serve o mesmo build, com JavaScript idêntico em 13 páginas comparadas, e as páginas públicas responderam 200.
- **Risco considerado:** publicação com Evento em andamento. Rotas do aluno, correção, cronômetro e regras de liberação não mudaram; em `/meus-simulados/[id]`, a única alteração é a palavra `export`.
- **Rollback:** promover na Vercel o deployment de `135047e` ou reverter os commits; não envolve banco. Exige autorização.

## 31/12/2026 — Divergências nas inscrições dos Eventos (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** a Hotmart respeita o término por horário, na concessão e na prévia da reconciliação de compradores; o cadastro iniciado por um Evento que encerra não vira cadastro comum sem escolha do usuário; a página pública encerrada mostra o aviso e "Já sou participante", que só valida vínculo existente.
- **Banco:** nenhuma mudança.
- **Validação:** TypeScript, ESLint e build sem erros; testes novos aprovados; regressão relacionada com uma falha antiga e alheia (`jornada-release-modes.spec.ts`, comparação com o HEAD). Dados fictícios; nenhuma inscrição, compra ou mensagem real.
- **Pendências:** homologação do proprietário.
- **Rollback:** reverter os arquivos da entrega; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 31/12/2026.

## 31/12/2026 — Histórico individual de lembretes do Evento (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** a lista de participantes mostra o último lembrete e abre o histórico por canal. No WhatsApp, "Confirmar envio e avançar" registra o envio; conversa aberta não conta. Os dois canais deixam de fora, por padrão, quem recebeu lembrete nas últimas 24 horas (6 h, 48 h ou desde o primeiro, à escolha).
- **Consolidação:** o WhatsApp deixou de exigir e-mail cadastrado; o avanço entre conversas passou a ser manual por padrão, com opção automática de 10, 15, 20 ou 30 segundos; o envio mostra a situação de cada participante. Emojis conferidos no destino real. Reutilizar a guia do WhatsApp segue impossível, com as medições registradas.
- **Banco:** nenhuma mudança. O e-mail usa as tabelas de lembrete já existentes; o WhatsApp usa `security_event_logs`, que não pode ser apagada sem perder esse histórico.
- **Validação:** TypeScript, ESLint e build sem erros; regressão local sem falha nova (duas falhas antigas, alheias). Dados fictícios; nenhum e-mail ou mensagem real enviado.
- **Pendências:** homologação do proprietário.
- **Rollback:** reverter os arquivos da entrega; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 31/12/2026.

## 31/12/2026 — Lembretes do Evento por WhatsApp ou e-mail (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** "Enviar lembrete" abre a escolha do canal. O WhatsApp é individual e assistido: abre uma conversa preenchida por vez e o Admin envia cada mensagem. O e-mail continua com a mesma confirmação, conteúdo, destinatários e intervalo de 6 horas.
- **Correção após a homologação do envio real:** emojis chegavam como U+FFFD por causa do redirecionamento do `wa.me`; o link agora vai direto ao WhatsApp Web (computador) ou a `api.whatsapp.com` (celular), também no contato individual. Reutilizar a mesma guia não é possível: a política de segurança do WhatsApp impede.
- **Banco:** nenhuma mudança; preparar o WhatsApp é somente leitura e cada abertura usa a auditoria já existente.
- **Validação:** TypeScript, ESLint e build sem erros; testes novos aprovados; bloqueio real de pop-up verificado no Chromium com `wa.me` interceptado. Nenhum e-mail ou mensagem real enviado.
- **Pendências:** homologação do proprietário, com participantes autorizados.
- **Rollback:** reverter os arquivos da entrega; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 31/12/2026.

## 31/12/2026 — Gerenciamento individual do Evento em Dark Premium (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** `/admin/eventos/[id]` ganhou cabeçalho com barra de ações, indicadores que funcionam como filtros e painéis de participantes e de inclusão.
- **Preservado:** APIs, ações por status, formulários de edição e reabertura, contato individual e a tela do professor.
- **Pendências:** homologação visual do proprietário.
- **Rollback:** reverter `app/admin/eventos/[id]/page-client.tsx`, a prop `tab` de `EventParticipantContacts.tsx` e o bloco `.et-event-detail` de `app/globals.css`; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 31/12/2026.

## 30/12/2026 — Central administrativa de Eventos redesenhada em Dark Premium (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** `/admin/eventos` ganhou indicadores por status que funcionam como filtros, pesquisa, seletor de status, ordenação, destaque do próximo evento, visualização em cards ou lista e estados de carregamento, vazio e erro.
- **Preservado:** API, rotas, status, fuso, contagem de participantes, link de cadastro e formulário de criação.
- **Pendências:** homologação visual e funcional do proprietário.
- **Rollback:** reverter `app/admin/eventos/page-client.tsx`, o bloco final de `app/globals.css` e os arquivos novos; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 30/12/2026.

## 30/12/2026 — Preview com a Coruja animada e saída para a tela de origem (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** o preview reutiliza o `OwlHelpFlyingPrompt` do aluno, após 10 segundos na questão; o card lateral foi removido; "Sair do preview" volta ao Evento ou ao editor, conforme a origem.
- **Execução real:** inalterada; o arquivo recebeu somente a palavra `export`.
- **Pendências:** homologação do proprietário.
- **Rollback:** reverter os três arquivos da entrega; não envolve banco.
- **Detalhes:** `docs/Sprint-simulados.md`, 30/12/2026.

## 30/12/2026 — Preview do Evento ilegível para o administrador: corrigido (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Causa raiz:** `/professor/eventos/[id]/preview` não constava em `isFocusRoute` do `AppShell` e recebia o tema Dark Premium administrativo.
- **Correção:** uma linha em `app/components/AppShell.tsx`. Limitada ao preview administrativo; a execução dos alunos reais não era afetada.
- **Pendências:** homologação do proprietário.
- **Rollback:** remover a linha; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 30/12/2026.

## 30/12/2026 — Seleção e criação de questões do Simulado unificadas com o Banco (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** filtros e tags compartilhados, vinculadas fora da lista, "Adicionar ao Simulado" por questão, modais dark de modelo e criação manual com o editor padrão.
- **Base:** `main` em `135047e`, com a Sprint de contato com participantes ainda sem commit, preservada.
- **"Usar como modelo":** regra única, a do Banco de Questões, em Banco, Revisar, Criador Manual e Simulado (autorizada em 30/12/2026).
- **Pendências:** homologação do proprietário.
- **Rollback:** reverter os arquivos da entrega; não envolve banco.
- **Detalhes e validação:** `docs/Sprint-simulados.md`, 30/12/2026.

## 30/12/2026 — Contato individual com participantes de Eventos (sem migration; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Entrega:** Admin e professor vinculado contatam participantes, um a um, por WhatsApp ou e-mail, com as abas Inscritos, Concluintes, Não realizaram e Não concluíram.
- **Base:** `main` em `135047e`, worktree limpa.
- **Validação:** TypeScript e build aprovados; ESLint sem erros; 616 testes aprovados e 1 falha preexistente (`jornada-release-modes` 611). Nenhum e-mail real enviado e nenhum dado remoto alterado.
- **Pendências:** homologação visual e funcional do proprietário; envio real controlado.
- **Rollback:** reverter os arquivos da entrega; não envolve banco.
- **Detalhes:** `docs/Sprint-evento-de-simulado.md`, 30/12/2026.

## 28/12/2026 — Integridade do feedback: Ajuda da Coruja e saídas da tela (sem migration; commit e push em `main` autorizados, com deploy automático da Vercel)

- **Base:** `main` em `636d4a4`, worktree limpa.
- **Coruja:** o feedback consultava o Simulado em vez da configuração efetiva da tentativa. Agora usa o `settings_snapshot`.
- **Saídas da tela:** a aba Comportamento somava dois contadores da mesma ocorrência. A contagem oficial é `focus_violation_count`. O mecanismo antifraude permanece intacto.
- **Histórico:** 15 tentativas com informação incorreta sobre a Coruja e 66 com saídas em dobro passam a aparecer corretas, sem alteração dos registros.
- **Arquivos:** `app/api/student/simulados/[id]/resultado/route.ts`, `app/meus-simulados/[id]/resultado/page-client.tsx`, `tests/result-feedback-integrity.spec.ts` (novo).
- **Validação:** `npx tsc --noEmit` e `npm run build` aprovados; ESLint sem erros nos arquivos alterados. Spec nova 70/70 (35 casos em Chrome e Edge). Suíte local no Chrome: 1228 aprovados, 2 desativados e 5 falhas. Quatro se repetem no HEAD limpo (`jornada-release-modes` 611 e 644, `print-slide-copy` T14, `question-presentation-mode` F8); a quinta é a auditoria de `git status` de `question-presentation-mode` (1664), que só passa sem alterações pendentes. Specs que exigem banco de testes não foram executados.
- **Rollback:** restaurar na Vercel o deployment de `636d4a4` ou reverter o commit; não envolve banco.
- **Decisões:** as 11 tentativas de 17/07/2026 sem registro da Coruja não serão alteradas (limitação documentada).
- **Pendências:** homologação com aluno autenticado; testes físicos de ALT+TAB, troca de guia e minimização; em Sprint futura, tratar a rota antiga `POST /api/student/simulados/[id]/attempts/[attemptId]`.
- **Detalhes:** `docs/Sprint-resultados.md`, 28/12/2026.

## 23/12/2026 — Botão "Excluir definitivamente" sem POST nem aviso (sem migration; integrado em 28/12/2026, com commit e push em `main` autorizados e deploy automático da Vercel)

- **Bug real (produção, já no commit `636d4a4`):** no modal "Excluir aluno e todo o histórico", o clique final não gerava `POST /api/admin/students/[id]/hard-delete` (Network vazio; só o `DELETE` 409 esperado) e o Admin não percebia nenhum aviso. O próprio Admin confirmou depois que **não estava digitando a senha**.
- **Causa raiz (`app/admin/alunos/[id]/page-client.tsx`, `handleHardDelete` e campo `#hard-delete-password-input`), reproduzida no Chromium com o componente real:** (1) com a senha vazia, o handler retornava antes do request (correto) e exibia "Informe sua senha de administrador para confirmar.", mas essa mensagem era renderizada no topo do modal, que tem rolagem própria, longe do botão e sem foco no campo, e por isso passava despercebida. (2) O campo de senha era controlado (`value={hardDeletePassword}`): uma senha preenchida pelo navegador sem `onChange` era **apagada pelo React** no re-render causado ao digitar `EXCLUIR` (medido: 31 caracteres → 0). Assim, a leitura por `ref` introduzida em `636d4a4` não tinha valor para ler.
- **Correção (somente frontend):** campo de senha não controlado (o `ref` lê o valor real no envio, e o re-render não o apaga mais); com senha ausente, o campo recebe foco; a mensagem de erro (`role="alert"`) fica imediatamente acima dos botões, também para erros do servidor. O botão continua habilitado por `EXCLUIR` (e desabilitado durante o loading); a senha é validada no handler. Helper, contrato `{ password, confirmation }`, backend e regras de exclusão não foram alterados.
- **Testes:** `tests/student-hard-delete-ui.spec.ts` (novo, 6 casos, componente real em React 19 + CSS do build, viewport 1280×600): senha digitada → exatamente 1 POST com o contrato real e redirecionamento; autofill (estado vazio, DOM preenchido) → valor preservado e enviado; senha ausente → nenhum request, aviso visível junto ao botão, foco no campo, sem loading; confirmação errada → botão desabilitado; loading/duplo clique → 1 POST, 500 devolve o botão; 403 → erro visível e nova tentativa. Contra o `page-client.tsx` do `HEAD`, 4 dos 6 falham (autofill apagado; aviso sem `role="alert"`/fora da posição junto aos botões). Suíte ampliada 139/139 (inclui `student-hard-delete.spec.ts` 26/26). TypeScript, build e `git diff --check` aprovados; ESLint igual ao `HEAD`.
- **Integração (28/12/2026):** a correção estava pendente somente no desktop. Foi preservada sem alteração de código e integrada por fast-forward sobre `bf19edd` (feedback da Coruja e saídas da tela, já no GitHub, sem arquivos de código em comum). Revalidação sobre essa base: TypeScript e build aprovados; ESLint com os mesmos diagnósticos do `HEAD`; suíte local com 1237 aprovados, 2 desativados e 2 falhas alheias à correção: `jornada-release-modes` 611 (compara com um `HEAD` anterior à própria funcionalidade, já commitada) e `question-presentation-mode` 1664 (audita o `git status`; aprovado após o commit, com a worktree limpa).
- **Pendências:** homologação autenticada em navegador real; specs que exigem banco de testes não foram executados. Nenhuma exclusão real foi feita.

## 23/12/2026 — Correção da exclusão definitiva e reset total de aluno (sem migration; commit e push em `main` autorizados; sem deploy manual)

- **Finalidade:** a exclusão definitiva pode ser usada como reset total de um aluno puro de teste, removendo sua conta operacional e seus dados acadêmicos pessoais para permitir novo cadastro posterior com o mesmo e-mail (e novamente os e-mails normais de cadastro/onboarding). A desativação continua sendo a ação correta quando se deseja preservar conta e histórico. Registros comerciais Hotmart permanecem protegidos e podem impedir o reset total. Identidades com papel profissional compartilhado não têm Auth/Profile removidos ao excluir somente a condição de aluno.

- **Base:** `main` em `271b689` (local = `origin/main`), worktree limpa no início.
- **Sintoma:** no modal "Excluir aluno e todo o histórico", após senha + `EXCLUIR` + "Excluir definitivamente", a tela ficava parada, sem concluir e sem feedback.
- **Diagnóstico factual (logs Supabase de 23/12/2026, 11:10–11:12 UTC, somente leitura):** duas execuções do DELETE comum (11:10:15 e 11:11:00) responderam corretamente 409 `STUDENT_HAS_HISTORY` para um aluno puro com 1 Jornada, 2 tentativas e 1 TopCoin; entre elas houve recarga da página (11:10:50). O `POST /hard-delete` **não gerou nenhuma chamada ao Supabase**: nenhuma leitura do aluno, nenhuma verificação de senha (`signInWithPassword`), nenhum evento em `security_event_logs`, nenhum `system_error_logs`. Toda chamada de `requireAdmin` na janela é seguida pelo polling de badges. A requisição de exclusão total nunca chegou ao handler: o travamento estava no cliente. A hipótese "o frontend repete o mesmo DELETE e recebe 409 de novo" foi **descartada** pelo código (rota dedicada já existia) e pelos logs; a rota funcionou em produção até 15/10/2026.
- **Defeitos de cliente corrigidos** (cada um produz exatamente "fica parado sem feedback"; sem acesso ao navegador do Admin nem aos logs da Vercel não foi possível provar qual deles ocorreu): (1) o botão final ficava **desabilitado em silêncio** enquanto o estado React da senha estivesse vazio, o que acontece quando o gerenciador de senhas preenche o campo sem disparar `onChange`; agora habilita com `EXCLUIR`, lê o valor real do input e explica quando falta a senha. (2) A chamada **não tinha tempo limite**, e durante o loading Cancelar e X ficam desabilitados; agora há limite de 60 s cobrindo sessão, envio e leitura, resposta sem JSON tratada e mensagens por status. O `finally` sempre encerra o loading.
- **Bug latente de backend encontrado no schema real:** `hotmart_transactions`/`hotmart_access_links`/`hotmart_history` referenciam `students`, `student_jornadas` e `simulado_event_participants` com `RESTRICT`. A rotina antiga limpava o histórico e só então falhava na FK, deixando a exclusão parcial. Agora há bloqueio prévio com 409 `STUDENT_HAS_COMMERCIAL_RECORDS`, sem apagar nada, seguindo a mesma regra da exclusão de Jornada com Hotmart.
- **Professor + aluno:** "Excluir aluno" de identidade com papel profissional remove somente histórico + `students`; Auth, `profiles` e `professors` são preservados (antes: 403, sem remover nada). Admin continua 403 sempre.
- **Regra única** em `lib/server/studentDeletion.ts`, usada pelas duas rotas. Limpeza acadêmica ampliada (`simulado_results`, `simulado_event_reminder_recipients`, `student_notifications` explícitos) e limpeza de `student_registration_attempts` do e-mail, para que o e-mail fique reutilizável. Senha errada passa de 401 para 403.
- **Arquivos:** `lib/server/studentDeletion.ts` (novo), `app/api/admin/students/[id]/hard-delete/route.ts`, `app/api/admin/students/[id]/route.ts`, `app/admin/alunos/[id]/page-client.tsx`, `app/admin/alunos/[id]/studentDeletionRequest.ts` (novo), `tests/student-hard-delete.spec.ts` (novo).
- **Validação:** `tests/student-hard-delete.spec.ts` 26/26, com Supabase em memória que impõe as FKs reais (um teste de mutação invertendo a ordem Jornada/tentativa derrubou 10 casos). Regressões relacionadas 158/159; a falha é o teste de UI de `/cadastro`, que exige servidor rodando. Suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`): 1145 passaram e 40 falharam por ambiente (git `dubious ownership` dentro dos testes e build exigido). Reexecutadas as 7 suítes com `safe.directory` só por variável de ambiente: 215 passaram, 2 falharam. Uma é a auditoria de `git status` do Modo Apresentação, que reprova qualquer diff no worktree. A outra é `jornada-release-modes.spec.ts:611`, comparação com o `HEAD` já desatualizada em rota não alterada. TypeScript e build aprovados. ESLint igual ao `HEAD`: 5 diagnósticos preexistentes em `page-client.tsx` e 0 nos arquivos novos ou rotas.
- **Pendências:** homologação autenticada em navegador real; decisão de produto/jurídica sobre exclusão de aluno com registros Hotmart (hoje bloqueada; exigiria anonimização ou migration de FK); o texto do modal ainda promete remoção do Auth também no caso professor + aluno (o backend preserva a identidade e devolve mensagem própria).

## 03/12/2026 - Modalidades de liberação dos Simulados da Jornada (migration APLICADA em produção às 19h28 de Brasília; commit e push em main autorizados; homologação em produção pendente)

- **Base:** `main` em `f884104` (local = `origin/main` = produção). O diagnóstico anterior foi revalidado nesse commit.
- **Entrega:** configuração por Jornada `jornadas.release_mode` com três modalidades:
  - **Por cronograma** (`schedule_only`): libera na data programada, sem exigir a conclusão do anterior.
  - **Progressiva** (`schedule_and_previous`): data programada **e** anterior concluído. É a regra anterior, preservada sem alteração e com as exceções existentes.
  - **Progressiva com acesso integral** (`schedule_and_previous_full_release`): progressiva até a data programada do último Simulado da matrícula individual; nessa data, o `release-job` libera todos os ainda bloqueados, sem exigir acesso do aluno nem tentativa.
- **Padrões:** Jornadas existentes ficam em Progressiva (default do banco). Novas Jornadas começam em Progressiva com acesso integral (interface e API). A duplicação copia a modalidade da origem.
- **Troca de modalidade com alunos matriculados:** o salvamento devolve uma prévia com dados reais (modalidade atual e nova, matrículas ativas, Simulados que se tornam elegíveis, e-mails possíveis), sem gravar nada. A coluna só é gravada após "Confirmar alteração". As liberações decorrentes acontecem na próxima execução do `release-job`. Nada é recolhido, e tentativas, resultados e datas programadas não mudam.
- **Migration:** `supabase/migrations/20261203150000_add_jornada_release_mode.sql` (nova; **aplicada em produção em 03/12/2026**, ver "Aplicação controlada da migration" abaixo). Coluna `not null default 'schedule_and_previous'` e constraint `jornadas_release_mode_check` com os três valores. Não escreve em cronogramas, tentativas ou resultados.
- **Arquivos de código:** `app/admin/jornadas/utils.ts`, `types.ts`, `ReleaseModeCards.tsx` (novo), `nova/page-client.tsx`, `[id]/editar/page.tsx` e `page-client.tsx`, `[id]/page.tsx` e `page-client.tsx`; APIs `app/api/admin/jornadas/route.ts`, `[id]/route.ts`, `duplicate/route.ts`, `release-job/route.ts` e `app/api/student/jornadas/[id]/route.ts`; área do aluno `app/minhas-jornadas/[id]/page-client.tsx`.
- **Testes:** `tests/jornada-release-modes.spec.ts` e `tests/jornada-release-modes-ui.spec.ts` (novos). Os carregadores de `tests/jornada-admin-create.spec.ts` e `tests/student-journey-access.spec.ts` foram ajustados para resolver `utils.ts`, sem mudar asserções.
- **Documentação:** este arquivo; `docs/INDICE_FUNCOES_SISTEMA.md` (seção nova no topo; a regra mista passa a ser identificada como Progressiva); `docs/Sprint-jornadas.md` (seção 11 com as modalidades, nota na seção 12 e registro da Sprint). A regra "OU" foi marcada como substituída, preservando o registro histórico, em `docs/simulados-arquitetura-mestre.md`, `docs/projeto-estudotop-simulados-prompt.md` e `docs/sprint-b-jornadas-admin.md`.
- **Validação concluída:**
  - Testes das modalidades: 42/42 (inclui a equivalência com o `release-job` e a API do aluno de `f884104`).
  - Interface: 19/19 (telas reais de criação e edição de 1920 a 375 px, teclado, contraste AA, persistência e modal de confirmação).
  - Migration num PostgreSQL isolado (PGlite): 11/11.
  - Suíte local completa (1144 testes): 1140 aprovados, 2 desativados (colagem real no PowerPoint) e 2 falhas não atribuíveis a esta Sprint:
    - a auditoria de `git status` em `question-presentation-mode.spec.ts:1664`, que lista só os arquivos pendentes desta Sprint e passa com a árvore limpa;
    - `event-representative-attempt.spec.ts:141`, que chama `grep` e falhou porque a suíte rodou no PowerShell sem `grep` no PATH; reexecutado no Git Bash, passou 11/11.
  - TypeScript, build de produção (após o último ajuste) e `git diff --check` aprovados.
  - ESLint: 28 erros nos arquivos alterados, os mesmos 28 do `HEAD` (comparação arquivo a arquivo); 0 nos arquivos novos.
- **Publicação (não autorizada nesta etapa):** aplicar a migration **antes** de publicar o código, que lê a coluna. O código anterior continua funcionando com a coluna aplicada.
- **Pendências separadas (fora do escopo, não corrigidas):** a liberação manual ("Liberar agora") não verifica se a matrícula está ativa ou vencida, e a atualização não condiciona `status = locked` (`app/api/admin/student-jornadas/[studentJornadaId]/simulados/[studentJornadaSimuladoId]/route.ts`, linhas 255-264).
- **Pendente:** homologação visual autenticada; aplicação da migration e publicação, mediante autorização do proprietário.
- **Conferência pré-publicação:** feita em modo somente leitura. As inconsistências de comunicação encontradas foram corrigidas no ajuste final abaixo, com autorização do proprietário. Ficaram registradas, sem alteração:
  - Na liberação integral, sai um e-mail por Simulado liberado. No primeiro e-mail da execução, a tabela do cronograma ainda mostra como "Aguardando liberação" os demais Simulados, liberados segundos depois.
  - Falha de envio não é reenviada automaticamente; o reenvio manual existe.
  - Não há teste dedicado para falha parcial do envio.
  - Melhoria futura: comunicação consolidada quando vários Simulados são liberados juntos.
- **Ajuste final das instruções para o aluno (03/12/2026; só textos; nenhuma regra, cronograma, tentativa, resultado ou migration alterados):**
  - Nomes padronizados no admin e no aluno: Liberação por cronograma, Liberação progressiva e Liberação progressiva com acesso integral.
  - Textos aprovados por modalidade aplicados em:
    - quadro abaixo dos cards, "Como funciona", introdução e resumo da aba Dados;
    - cards bloqueados, modal de atraso e etapa 4 do modal explicativo (`StudentJourneyExplainerModal`);
    - descrição substituta da lista de Jornadas.
  - No acesso integral, o texto segue o estado real dos Simulados:
    - antes da data: progressão, com a data da liberação integral em destaque;
    - data atingida com Simulados ainda bloqueados: próxima rotina, sem exigir o anterior;
    - tudo liberado: "Todos os Simulados da sua Jornada estão liberados…".
  - Datas passadas corrigidas no card Atrasado e na recusa da API do Simulado: formato dd/mm/aaaa e a condição real. A lógica, o código 403 e as permissões não mudaram.
  - Arquivos:
    - `app/admin/jornadas/utils.ts` (rótulos) e `app/admin/jornadas/[id]/page-client.tsx` (linha "Modalidade");
    - `app/minhas-jornadas/[id]/page-client.tsx` e `app/minhas-jornadas/page-client.tsx`;
    - `app/components/StudentJourneyExplainerModal.tsx`;
    - `app/api/student/jornadas/[id]/route.ts` (`reference_date`) e `app/api/student/jornadas/route.ts` (`release_mode` na lista, que passa a depender da coluna);
    - `app/api/student/simulados/[id]/route.ts` (somente a mensagem).
  - Testes:
    - `tests/jornada-release-modes-student.spec.ts` (novo, 21);
    - rótulos atualizados em `tests/jornada-release-modes.spec.ts` e `tests/jornada-release-modes-ui.spec.ts`, mais o campo novo `reference_date`, sem mudar as verificações.
  - Validação:
    - suítes pertinentes 97/97 (21 novos, 42 de regras, 19 da interface admin, 13 de acesso à Jornada e 2 de criação);
    - TypeScript e build após o último ajuste aprovados;
    - ESLint igual ao `HEAD` (32 = 32 nos arquivos alterados, 0 nos novos);
    - `git diff --check` aprovado.
  - Conteúdos personalizados preservados. Ao trocar a modalidade, o administrador deve revisar manualmente boas-vindas, descrição, destaques e orientações. Exemplo: a mensagem da Jornada "PCMG - Missão Distintivo" descreve a regra progressiva e não foi alterada.
  - `/meus-simulados` corrigida no último ajuste de consistência (autorizado):
    - `lockedReleaseCondition` em `app/admin/jornadas/utils.ts`;
    - `release_condition` e `full_release_at` em `GET /api/student/simulados`, lidos só de Simulados de Jornada bloqueados;
    - texto na caixa de data de `app/meus-simulados/page-client.tsx`.
    - Eventos e Simulados liberados não mudaram. Os demais campos da API são idênticos aos do `HEAD`.
    - Testes: 9 novos em `tests/jornada-release-modes-student.spec.ts` (agora 30).
    - Validação: suíte completa de regressão no Git Bash (local, 1174 testes) com 1171 aprovados, 2 desativados (colagem real no PowerPoint) e 1 falha, a auditoria de `git status` de `question-presentation-mode.spec.ts:1664`, que lista só os arquivos pendentes desta Sprint e passa depois do commit. `event-representative-attempt` passou no Git Bash. TypeScript e build depois do último ajuste de código aprovados; ESLint igual ao `HEAD` (37 = 37 nos arquivos alterados, 0 nos novos); `git diff --check` aprovado.
  - O código continua **local e não publicado**: sem commit, push ou deploy. A migration foi aplicada depois, como descrito abaixo.
- **Aplicação controlada da migration (03/12/2026, 22h28 UTC / 19h28 em Brasília; autorizada pelo proprietário):**
  - **Antes:**
    - políticas de Migrations, Deploy e Backup/Restore consultadas;
    - projeto `estudotop-simulados` (`uphqihoqzwqjzmsimaug`), status `ACTIVE_HEALTHY`, PostgreSQL 17.6;
    - backup: não verificável pelas ferramentas do agente, **confirmado pelo proprietário** antes da aplicação;
    - SQL revalidado: SHA-256 `21fb14a2…e989`, sem DROP, DELETE, UPDATE, TRUNCATE ou INSERT;
    - coluna e constraint inexistentes;
    - código publicado (`f884104`) não referencia a coluna.
  - **Estado registrado antes e depois (iguais):**
    - 6 Jornadas e 79 matrículas, das quais 54 ativas e válidas;
    - 233 itens de cronograma: 112 bloqueados, 60 disponíveis e 61 concluídos;
    - 264 tentativas e 230 resultados;
    - hash do cronograma `3774f6b2…6244` e hash das Jornadas `16fc0d80…be8a`;
    - maior `updated_at` das Jornadas: 15/10/2026, inalterado.
  - **Aplicação:** somente esta migration, via `apply_migration` do Supabase, com o conteúdo exato do arquivo. Registrada no histórico como `20261203222838_add_jornada_release_mode`. Nenhuma outra migration foi executada.
  - **Depois:**
    - coluna `text not null default 'schedule_and_previous'`, constraint `jornadas_release_mode_check` com os três valores e comentário presentes;
    - as 6 Jornadas em `schedule_and_previous` (Liberação progressiva); nenhuma modalidade foi alterada manualmente;
    - site publicado: `/login` responde 200; `release-job` e `/api/student/jornadas` sem credencial respondem 401.
  - **"Jornada não encontrada":** no código local desta Sprint, o salvamento da edição de Jornada (`PATCH /api/admin/jornadas/[id]`) lê `release_mode`. Sem a coluna, a consulta falhava e a rota respondia 404 com essa mensagem. Portanto, num teste do código local contra o banco de produção, a ausência da coluna explica o erro, que deve desaparecer agora. O código publicado (`f884104`) não lê a coluna, então um erro visto no site publicado teria outra causa.
  - **Rollback, se necessário (nunca automático):** o código publicado funciona com a coluna. Remover a coluna só depois de reverter qualquer código que a leia.
  - **Pendente naquele momento:** homologação manual do proprietário; commit, push e deploy do código, mediante autorização.
- **Encerramento da Sprint (03/12/2026):**
  - **Homologação manual:** o proprietário confirmou que o salvamento da Jornada voltou a funcionar após a migration, resolvendo o erro "Jornada não encontrada" do código local.
  - **Commit e push:** em `main`, autorizados pelo proprietário. A publicação ocorre pelo deploy automático da Vercel. A homologação em produção do código desta Sprint fica pendente até a conferência após o deploy.
  - **Modalidades gravadas (leitura em 03/12/2026, após a homologação):**
    - "PCMG - Missão Distintivo": `schedule_and_previous_full_release` (Liberação progressiva com acesso integral), alterada pelo administrador às 22h29 UTC, com auditoria `release_mode_from`/`release_mode_to`. Ela tem 54 matrículas ativas e a última data programada é 23/02/2027, então nenhuma liberação integral é imediata.
    - As outras 5 Jornadas continuam em `schedule_and_previous`, sem alteração (`updated_at` antigos).
    - Matrículas, cronogramas, tentativas e resultados com as mesmas contagens.
  - **Versão da migration:** o arquivo local é `20261203150000_add_jornada_release_mode.sql`; o histórico do Supabase registrou `20261203222838_add_jornada_release_mode`, porque `apply_migration` usa o horário da aplicação. O efeito no banco é idêntico. Não compromete migrations futuras:
    - o histórico já divergia antes: 19 registros remotos contra 60 arquivos locais, já que o projeto aplica migrations pontualmente, sem `supabase db push`;
    - novas migrations terão horários posteriores;
    - o SQL é idempotente (`if not exists` e constraint condicionada), então uma reaplicação acidental não altera nada.
    - Se o projeto passar a usar `supabase db push`, será preciso reconciliar o histórico inteiro (`supabase migration repair`), o que não é específico desta migration. Nada foi renomeado, editado, reaplicado ou reconciliado.
  - **Pendências futuras (fora do escopo):**
    - a mensagem de boas-vindas da "PCMG - Missão Distintivo" descreve só a regra progressiva e não menciona a liberação integral; revisão manual do administrador;
    - fragilidades da liberação manual ("Liberar agora" sem checar matrícula ativa ou vencida e sem condicionar `status = locked`);
    - e-mail consolidado para liberações simultâneas;
    - homologação em produção após o deploy.

## 03/12/2026 - Encerramento da Sprint Modo Print (commit e push em main)

- **Homologação:** o proprietário homologou a captura, o botão único "Captura para slide" e a colagem efetiva no PowerPoint. Isso supre a colagem automatizada não reexecutada na etapa de unificação (abaixo).
- **Versionamento:** código, testes e documentação das duas entradas abaixo reunidos em um único commit, enviado para `origin/main`. O push dispara o deploy automático da Vercel (Production Branch `main`); nenhum deploy manual, migration ou alteração no banco.
- **Validação final:** TypeScript, ESLint, build, `git diff --check` e `tests/print-slide-copy.spec.ts` reexecutados antes do commit; a auditoria de `git status` em `question-presentation-mode.spec.ts:1664` reexecutada após o commit, com a árvore limpa.
- **Pendente:** conferência em produção (HTTPS, sessão autenticada e imagens do Storage).

## 03/12/2026 - Modo Print: botão único "Captura para slide" (unificação visual; homologada; versionada no encerramento acima)

- **Contexto:** a captura e cópia para o PowerPoint foi homologada pessoalmente pelo proprietário. Esta etapa só reorganiza a barra.
- **Mudança:**
  - O botão de cópia virou **"Captura para slide"**, na posição original à esquerda de "Lista contínua", com ícone de câmera, fundo `#FFF1E4`, borda `#EA914B` e texto `#B04E0B` (contraste AA).
  - Tem altura, padding e texto idênticos aos demais botões.
  - O botão redundante ao lado de "Imprimir" foi removido.
  - No modo slide captura e copia, sem recarregar. Na Lista contínua o primeiro clique só volta ao slide, sem copiar.
- **Arquivos desta etapa:** `app/simulados/[id]/print/PrintToolbar.tsx`; testes em `tests/print-slide-copy.spec.ts` atualizados (nome, posição, aparência, transições e responsividade); os três documentos. Motor de captura (`PrintSlideCopy.ts`, `question-image-capture.tsx`), `PrintSlideFrame`, `PrintSlideScaler` e a fonte Aptos inalterados nesta etapa.
- **Validação:** `tests/print-slide-copy.spec.ts` 27/27 no Chromium com a área de transferência real (2 de colagem real ficam desativados por padrão). TypeScript, ESLint, build e `git diff --check` aprovados. Suíte local completa: 1080 aprovados, 2 desativados (colagem real) e 1 falha, a auditoria de `git status` em `question-presentation-mode.spec.ts:1664`, que lista só os 4 arquivos pendentes desta tarefa e passa com a árvore limpa.
- **Colagem real no PowerPoint nesta etapa: não executada.** A área de transferência do Windows estava bloqueada durante os testes: nenhum processo conseguia abri-la, nem uma leitura direta pelo PowerShell, em 5 tentativas seguidas, e havia um PowerPoint aberto pelo usuário. A mesma colagem real passou 2/2 (Chrome e Edge) antes desta etapa, com o motor de captura idêntico. Reexecutar com `PRINT_PASTE_REAL=1` quando a área de transferência estiver livre.

## 03/12/2026 - Modo Print: "Copiar questão" envia o slide para a área de transferência (implementado e testado; botão depois unificado em "Captura para slide"; versionado no encerramento acima)

- **Problema:** no Modo Print, o clique não colocava a imagem da questão na área de transferência e nada era colado no PowerPoint.
- **Causa:**
  - A barra não tinha ação de cópia: "Captura para slide" é o seletor de modo (link que recarrega a página).
  - A implementação anterior de cópia não foi localizada nas fontes disponíveis.
  - Além disso, o html2canvas 1.4.1 aborta com as cores `lab()`/`oklch()` do Tailwind 4, o que impedia qualquer captura do slide.
- **Correção:**
  - Botão "Copiar questão" ao lado de "Imprimir", sobre o motor de captura do Modo Apresentação.
  - Cores convertidas para `rgb` só na cópia desenhada.
  - Questão com rolagem copiada inteira, ou aviso claro se não couber de forma legível.
  - Flash e toast "Questão copiada! Ctrl + V no PowerPoint." só após a confirmação.
  - Fonte Aptos do slide restaurada (aprovada em 21/06).
- **Arquivos:** `app/simulados/[id]/print/PrintToolbar.tsx`, `app/simulados/[id]/print/page.tsx` (só a fonte), `app/questoes/[id]/preview/question-image-capture.tsx` (exportações e escrita centralizada; comportamento do Modo Apresentação inalterado). **Novos:** `app/simulados/[id]/print/PrintSlideCopy.ts` e `tests/print-slide-copy.spec.ts`. **Documentação:** este arquivo, `docs/INDICE_FUNCOES_SISTEMA.md` e `docs/Sprint-simulados.md`.
- **Validação:**
  - `tests/print-slide-copy.spec.ts`: 23/23 no Chromium, com a área de transferência real.
  - Colagem real (`PRINT_PASTE_REAL=1`): 2/2. Chrome e Edge instalados, com janela, colocaram a imagem na área de transferência do Windows (4176×2349 px no teste) e o Ctrl+V no PowerPoint (via COM) inseriu uma imagem 16:9.
  - Modo Apresentação e Raio-X: 92/93. A única falha é a auditoria de `git status` em `question-presentation-mode.spec.ts:1664`, que lista só os 4 arquivos pendentes desta tarefa; o teste não foi alterado e passa com a árvore limpa.
  - TypeScript aprovado. ESLint sem erros (2 avisos `<img>` preexistentes em `page.tsx`). Build aprovado. Suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`, sem a colagem real): 1076/1077, com a mesma única falha de auditoria de `git status`.
- **Pendente (não homologado):** conferência pelo proprietário com sessão autenticada e dados reais (imagens do Storage), e HTTPS de produção após deploy autorizado.
- **Estado:** somente local, na `main` (HEAD `98fb2e9`). Sem commit, push, deploy, migration ou alteração no banco.

## 21/11/2026 - Catálogo de Tópicos: paginação do catálogo global + etapa complementar (commit e push em main; homologação visual autenticada pendente)

O Gerenciamento de Tópicos (`/topicos`) passou a receber todos os tópicos. Antes, o assunto Google Search mostrava 10 dos seus 16 tópicos; os 6 ausentes ("Uso do Operador…" e "Utilização de Múltiplos Operadores") apareciam apenas nas sugestões do campo Tópicos Avaliados.

- **Causa raiz (auditoria somente leitura, 21/11/2026):** quatro pontos liam a tabela `topics` inteira em uma consulta única. O PostgREST corta a resposta em 1.000 linhas, sem erro. O banco tem 1.081 tópicos, e os 81 últimos em ordem alfabética, em 17 escopos, não chegavam às telas. Os registros estavam corretos e associados ao assunto certo.
- **Telas e endpoint afetados:** Gerenciamento de Tópicos; filtro de Tópico do Banco de Questões; filtro de Tópico da Revisão; GET global `/api/admin/topics`, usado pelo modal do Banco no editor de Simulados. O campo Tópicos Avaliados não era afetado (consulta filtrada por assunto).
- **Solução:** novo `lib/server/topicCatalog.ts` (`fetchAllTopics`), reaproveitando `fetchAllPages` de `lib/server/supabasePagination.ts`. Lê em lotes de 1.000, em ordem `name, id`, confere o total exato, trava contra laço infinito e nunca devolve lista parcial.
- **Arquivos alterados:** `app/topicos/page.tsx`, `app/questoes/page.tsx`, `app/questoes/revisar/page.tsx`, `app/api/admin/topics/route.ts`. **Novos:** `lib/server/topicCatalog.ts`, `tests/topic-catalog-pagination.spec.ts`. **Documentação:** este arquivo, `docs/INDICE_FUNCOES_SISTEMA.md` e `docs/Sprint-simulados.md`.
- **Validação:** `tests/topic-catalog-pagination.spec.ts` 36/36; contra o código anterior, 9 desses casos falham, confirmando que detectam o defeito. TypeScript e build aprovados. ESLint dos arquivos alterados sem diagnóstico novo; o único erro (`any` em `fetchAllQuestionPages` de `app/questoes/page.tsx`) já existia no HEAD. `git diff --check` aprovado. Suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`): 1024/1025. A única falha é `tests/question-presentation-mode.spec.ts:1664` ("preservação: alterações restritas ao Modo Apresentação"), uma auditoria do `git status` que recusa qualquer arquivo pendente fora da lista daquela Sprint; ela listou exatamente os 6 arquivos desta Sprint. Não é regressão de comportamento e deixa de falhar com a árvore limpa (após commit).
- **Banco:** somente consultas de leitura; nenhuma migration, escrita, alteração de RLS ou configuração (o limite de 1.000 linhas do Supabase não foi alterado).
- **Risco residual da primeira etapa (resolvido na etapa complementar abaixo):** GET `?discipline_id=` sem `direct=true` continuava em consulta única.
- **Etapa complementar (mesma data; publicada no mesmo commit da Sprint):**
  - **(1)** Todo GET de `/api/admin/topics` (global, assunto, disciplina, `direct`, `active` e combinações) passou a ser paginado dentro do próprio escopo, com os filtros aplicados no banco antes do `.range()` e a mesma semântica de antes. Informática (1.057 tópicos na revalidação) volta completa.
  - **(2)** No Banco de Questões, uma falha no catálogo de tópicos deixou de aparecer como filtro vazio. A nova prop opcional `topicsLoadError` faz o filtro de Tópico mostrar "Tópicos indisponíveis" com a mensagem "Não foi possível carregar os tópicos. O filtro por tópico não está sendo aplicado." e o link **Tentar novamente** (`router.refresh()`, sem recarga automática). A listagem e os demais filtros continuam disponíveis, e o catálogo vazio legítimo segue igual.
  - **Arquivos desta etapa:** `lib/server/topicCatalog.ts`, `app/api/admin/topics/route.ts`, `app/questoes/page.tsx`, `app/questoes/page-client.tsx` (novo nesta etapa), `tests/topic-catalog-pagination.spec.ts`, `tests/optional-subject-classification.spec.ts` (só o carregador do teste passou a usar o `topicCatalog` real; asserções inalteradas) e os três documentos.
  - **Validação:** `tests/topic-catalog-pagination.spec.ts` 65/65, incluindo o Banco real com React 19 no Chromium; contra o código anterior a esta etapa, 23 desses casos falham. `tests/optional-subject-classification.spec.ts` 52/52. TypeScript e build aprovados. ESLint sem diagnóstico novo (`page-client.tsx`: 47 erros e 21 avisos, idênticos ao HEAD). Suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`): 1053/1054. A única falha continua sendo a auditoria de `git status` em `tests/question-presentation-mode.spec.ts:1664`. Ela listou exatamente os 7 arquivos pendentes desta Sprint que não constam da lista daquela Sprint; o teste não foi alterado e deixa de falhar com a árvore limpa.
  - **Revalidação do banco (somente leitura):** 1.086 tópicos no total (eram 1.081, criados pelo uso normal do sistema), Google Search com 16 e Informática com 1.057.
- **Encerramento da Sprint (21/11/2026, autorizado pelo proprietário):** validações repetidas antes do commit sobre a base `271f29e`, com `origin/main` idêntico. `tests/topic-catalog-pagination.spec.ts` 65/65, `tests/optional-subject-classification.spec.ts` 52/52, TypeScript e build aprovados, ESLint sem diagnóstico novo, `git diff --check` aprovado e suíte local completa 1053/1054. A falha restante é a mesma auditoria de `git status` em `question-presentation-mode.spec.ts:1664`, que listou só os 7 arquivos pendentes desta Sprint; ela é reexecutada após o commit, com a árvore limpa. Banco revalidado (somente leitura): 1.086 tópicos, Google Search com 16 e Informática com 1.057.
- **Publicação:** commit único `fix(topicos): pagina catalogo completo e trata falhas de carregamento` em `main` e push para `origin/main`, sem deploy manual. O deploy automático da Vercel (Production Branch `main`) é disparado pelo push; o resultado desse deploy não faz parte deste registro. Sem migration, sem escrita no banco, sem alteração de RLS, configuração ou variáveis de ambiente.
- **Pendente (não homologado):** conferência visual autenticada de `/topicos` (Google Search com 16 tópicos), dos filtros de Tópico do Banco (incluindo o estado de falha, que só aparece se o catálogo falhar) e da Revisão e do modal do Banco no editor de Simulados.

## 11/11/2026 - Banco de Questões: copiar questão como imagem, padrão Raio-X Clean (commit e push em main; homologação PowerPoint/Storage/navegadores pendente)

No Modo Apresentação (`/questoes/[id]/preview`, aberto por "Visualizar" no Banco de Questões e no editor), o botão **Copiar questão como imagem** copia para a área de transferência um PNG do cartão da questão no padrão do Relatório Final do Raio-X, **tema Clean**. O cartão tem 960 px de largura em escala 3× (2880 px) e cantos transparentes. Nunca inclui gabarito nem comentário, mesmo quando visíveis na tela. Detalhes em `INDICE_FUNCOES_SISTEMA.md` §35.5.

- **Ajustes após o primeiro teste do proprietário:** (1) paleta trocada de Dark para Clean, a pedido; (2) quebras de linha gravadas como `\n` dentro de `<p>` (caso ET3661, "Relacione… I. Worm / II. Spyware…") saíam como texto corrido. Causa: a tela usa `.richtext-editor` (`white-space: pre-wrap`) e o cartão de captura não. Corrigido com `pre-wrap` em `.qcap-rich` e coberto pelo teste C9b.
- **Raio-X intacto:** `relatorio/page-client.tsx` sem nenhuma alteração; técnicas reproduzidas num módulo novo (decisão em §35.5).
- **Validação:** `tests/question-presentation-mode.spec.ts` 54 casos aprovados (35 anteriores, incluindo o golden do Modo Normal, + 18 da cópia + 1 contrato); `tests/raio-x-report-pdf` 39/39; TypeScript, build, ESLint dos arquivos alterados sem diagnóstico e `git diff --check` aprovados. O PNG é gerado de fato pelo `html2canvas` no Chromium e analisado por pixel: dimensões, cantos, fundo Clean, alternativas idênticas e letras, tags e código centralizados (≤ 2 px). C15 confirmou a chegada de `image/png` na área de transferência real do Chromium.
- **Limitação de teste:** o `route.fulfill` do Playwright preenche `Access-Control-Allow-Origin` quando ausente; a recusa de CORS foi simulada com um ACAO de outra origem.
- **Encerramento da Sprint (11/11/2026):** implementação aprovada pelo proprietário para encerramento. Validações finais repetidas antes do commit. Commit único `feat(questoes): adiciona captura de questoes em PNG no modo apresentacao` e push para `origin/main`, sem deploy manual. O deploy automático da Vercel (Production Branch `main`) é disparado pelo push. Sem migration, escrita no banco ou dependência nova.
- **Pendente (não homologado):** colagem real no PowerPoint; questões reais do Storage com sessão autenticada; Safari e Firefox. A área de transferência foi validada somente no Chromium.

## 20/10/2026 - Modo Apresentação de Questões: popup Normal / Vertical 9:16 (commit e push em main; homologação visual autenticada pendente)

O botão **Visualizar** do Banco de Questões (card da listagem e editor inline `QuestionEditor`) abre `/questoes/[id]/preview` em uma **janela popup independente**, sem sidebar nem cabeçalho administrativo, com barra de ferramentas própria: **Normal | Vertical**, **Mostrar/Ocultar fonte** (adendo abaixo), **Mostrar/Ocultar gabarito**, **Mostrar/Ocultar comentário** (quando houver), **Área segura** (somente no Vertical) e **Fechar**.

- **Causa do problema original:** a rota não constava em `isFocusRoute` do `AppShell` e era renderizada dentro do shell admin. `.et-admin-dark-content` força, com `!important`, `text-slate-900/950` para branco e `bg-white` para translúcido, mas não altera o fundo arbitrário `bg-[#f5f7fb]` da página, resultando em texto claro sobre fundo claro. Além disso, as classes `prose` não tinham efeito, porque o plugin de tipografia não está instalado.
- **Normal (padrão):** composição clara, centralizada (`max-w-6xl`), tipografia ampla, logomarca oficial (`public/images/Logo 04 -transp.png`) e chips de Disciplina/Assunto/Banca somente quando existirem.
- **Vertical:** composição lógica de **1080 × 1920** escalada por `transform: scale()`, até o maior tamanho 9:16 que caiba na janela (nunca acima de 1:1). A proporção é preservada em qualquer tamanho. A zona de leitura reservava inicialmente 250 px no topo, 380 px na base e 96 px nas laterais; a correção de aproveitamento vertical (abaixo) a redefiniu para topo 230, base 96 e laterais 96. A questão rola dentro dessa zona quando não cabe.
- **Gabarito e comentário** iniciam ocultos e só aparecem por ação do professor, nos dois modos. O estado é preservado ao alternar os modos, sem recarregar a página.
- **Popup bloqueado:** o Banco exibe aviso `warning` e o editor usa `onError`, ambos com a orientação de permitir pop-ups.
- **Sem mutações:** a página continua protegida por `requireAdminPage` e faz somente SELECT; o client não chama APIs. Sem migration, sem alteração de API ou RLS.
- **Fora do escopo:** "Visualizar questão" do modal de sucesso de `/questoes/nova` (arquivo tratado como protegido) não foi alterado. Ele continua abrindo nova guia, que agora também exibe o modo apresentação sem o shell.

**Validação:** `tests/question-presentation-mode.spec.ts` com 19/19 aprovados; repetido 3× (57/57) e com os cenários de redimensionamento, área segura e rolagem repetidos 10× (30/30). O Client Component real foi montado no Chromium com o CSS do build, sem servidor nem banco. A suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`) teve 933/933 aprovados. TypeScript, build e `git diff --check` aprovados. ESLint comparado regra a regra com HEAD: nenhum diagnóstico novo (preview 2 → 0; `page.tsx`, Banco e editor mantêm os diagnósticos preexistentes). O smoke autenticado `test:preview` exige o ambiente Supabase de testes e não foi executado.

**Adendo — Mostrar fonte (20/10/2026):** novo controle **Mostrar fonte / Ocultar fonte** (`aria-pressed`), no mesmo padrão de gabarito e comentário, desativado ao abrir. Quando ativo, exibe `Banca • Concurso • Ano` imediatamente antes do enunciado, dentro da composição, nos dois modos (no Vertical, dentro da área segura e da rolagem). Origem dos dados, verificada no código: Banca = `exam_boards.name`; Concurso = `questions.orgao` (rotulado "Órgão" no editor e descrito no importador como "órgão do concurso/prova"; não existe coluna de cargo); Ano = `questions.year`. Campos ausentes são omitidos; sem nenhum, aparece "Fonte não informada". O estado é preservado ao alternar Normal/Vertical, sem afetar gabarito ou comentário. `page.tsx` passou a ler `year` e `orgao` (somente SELECT). O schema remoto não foi consultado. Validação: spec 22/22; suíte local completa 936/936; TypeScript, build, ESLint sem diagnóstico novo e `git diff --check` aprovados.

**Refinamento — ajuste tipográfico do Vertical (20/10/2026):** no Vertical, o conteúdo renderizado é medido (`scrollHeight` x `clientHeight` da área rolável da zona segura, medidas nativas que não sofrem efeito da escala externa). O sistema escolhe o primeiro de 12 níveis em que a questão cabe:

- Nível 0: layout original (enunciado 38 px, alternativas 34 px, fonte 26 px).
- Níveis 1–3: reduzem somente os espaçamentos (até 55%).
- Níveis 4–11: reduzem 1 px de enunciado por nível, até os mínimos de 30/28/24 px, mantendo a proporção.

Se nem o mínimo couber, a tipografia fica no mínimo e a área rola. Nada é cortado. O recálculo ocorre ao entrar no Vertical, ao alternar fonte, gabarito ou comentário e ao carregar imagens e fontes; o cálculo sempre parte do nível 0, sem observar o próprio tamanho (sem oscilação nem histerese). Logomarca, zona segura, 9:16, 1080 × 1920 e barra de ferramentas não mudam. O Modo Normal não foi alterado: há teste comparando os estilos computados com uma referência capturada antes do ajuste. Validação: spec 31/31 (bloco do ajuste repetido 5×, 45/45); suíte local completa 945/945; TypeScript, build, ESLint sem diagnóstico novo e `git diff --check` aprovados.

**Correção — aproveitamento máximo da altura do Vertical (20/10/2026):**

- **Causa:** a medição da composição mostrou que a área de leitura era limitada por `VERTICAL_SAFE_AREA.bottom = 380` (`bottom-[380px]`). Essa reserva foi adotada presumindo a sobreposição dos controles do Instagram, e deixava 380 px (19,8%) vazios na base. Além disso, a zona de topo de 250 px centralizava a logomarca de 150 px e sobravam 44 px vazios sob ela. Não havia `max-height` ou `overflow` limitante: a área rolável era `flex-1`.
- **Correção:** base igual às laterais (96 px, moldura simétrica de acabamento) e topo encerrado 24 px abaixo da logomarca (`VERTICAL_SAFE_AREA` = topo 230, base 96). A logomarca permanece em 56–206 px, com o mesmo tamanho. O guia "Área segura" mostra "Topo: identificação EstudoTOP" e "Base: margem de acabamento".
- **Resultado:** a área de leitura passou de **1150 para 1454 px** (+304 px; 59,9% → 75,7% da composição). Os níveis do ajuste tipográfico ficaram iguais e passaram a trabalhar sobre a nova altura. Calibração com 5 alternativas curtas: até cerca de 50 palavras, layout original (antes ~25); cerca de 60–80, só espaçamento; cerca de 100–115, 34–32 px; cerca de 120–130, mínimo sem rolagem; a partir de ~140, mínimo com rolagem. Cinco alternativas extensas passaram a caber sem rolagem.
- **Trade-off:** a base não reserva mais a faixa de legenda/controles do Reels. No post publicado, a interface do Instagram pode sobrepor a parte inferior da questão.
- **Validação:** spec 35/35 (bloco do Vertical repetido 4×, 52/52); suíte local completa 949/949; TypeScript, build, ESLint sem diagnóstico novo e `git diff --check` aprovados. O Modo Normal continua idêntico à referência.

**Encerramento da Sprint (20/10/2026):** verificações finais repetidas antes do commit: suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`) 949/949; `tests/question-presentation-mode.spec.ts` 35/35; TypeScript, build e `git diff --check` aprovados; ESLint sem diagnóstico novo em relação a HEAD. Nenhuma migration criada ou alterada; sem escrita no banco e sem deploy manual. Commit único `feat(questoes): adiciona modo apresentacao normal e vertical` e push para `origin/main`. Validação somente local: nada desta entrega está homologado em produção.

**Pendente:** homologação visual autenticada (popup real com sessão admin, captura no OBS/vMix e conferência em Instagram, incluindo a sobreposição da interface do Reels na base e a captura em 1080 × 1920 reais, que exige janela com essa área útil). O smoke autenticado `test:preview` não foi executado.

## 15/10/2026 - Cadastro manual de aluno pelo Admin: CPF opcional (commit e push em main; conferencia visual pendente)

Em Admin → Alunos → Novo aluno (`app/admin/alunos/novo/page.tsx` + `POST /api/admin/students/create`), o CPF passou a ser opcional, rotulado "CPF (opcional)". Nome, e-mail e telefone continuam obrigatorios. O telefone, antes opcional, agora tambem e exigido, com ao menos 10 digitos (DDD).

- **CPF informado:** continua validado e sujeito a duplicidade.
- **CPF ausente ou vazio:** e persistido como `null`, sem placeholder e sem consulta de duplicidade por CPF.
- **Banco:** conferido por SELECT somente leitura; `students.cpf` aceita NULL e os indices unicos de CPF sao parciais (`WHERE cpf IS NOT NULL`). Nenhuma migration.
- **Fora do escopo:** cadastro publico, Hotmart, edicao do aluno, listagem e politica de senha nao foram alterados (os tres ultimos ja tratavam CPF nulo).

**Validacao:** `node scripts/test-admin-student-create-unit.cjs` PASS (rota real com Auth, banco, Resend e logs simulados; reprova a versao anterior da rota). TypeScript, build, ESLint e diff-check aprovados. As specs Playwright de integridade de conta e politica de senha exigem o ambiente Supabase de testes, ja excluido, e nao foram executadas.

**Pendente:** conferencia visual em Production.

## 15/10/2026 - Hotmart: instrumentacao temporaria do HTTP 400 da Sales API (aguardando novo teste em Production)

O log de Production comprovou HTTP 400 na 1a chamada de `/payments/api/v1/sales/history` (`product_id` 8718446; OAuth e produto OK). A query enviada confere com a documentacao, e a causa nao esta comprovada:

- `product_id`;
- `max_results=50`;
- `start_date=1262304000000`;
- `end_date` em ms;
- sem `transaction_status`.

A instrumentacao sanitizada (query, campos tecnicos do erro e 5 sondagens GET somente leitura por eliminacao), sem segredos nem dados de comprador, foi consolidada como campos planos na unica linha `[HOTMART_SALES_DIAGNOSTIC]`. A primeira versao usava linhas separadas, que nao apareciam no diagnostico efetivo. Nada mais foi alterado.

**Pendente:** um novo teste em Production para identificar o parametro causador. Detalhes: `docs/Sprint-integracao-hotmart.md`.

## 15/10/2026 - Hotmart: diagnostico e robustez da consulta de compradores (reteste em Production pendente)

**Sintoma:** o modal "Compradores Hotmart" falhava com mensagem generica em Production.

**Analise:** confirmado no codigo que o `product_id` enviado e numerico (do catalogo), que o OAuth e o de producao e que a URL e a oficial. A mensagem so ocorria em status remoto diferente de 401/403 (ou corpo invalido), que o codigo descartava sem log. A causa remota exata nao pode ser observada daqui (sem logs Vercel nem credenciais; nenhuma chamada real).

**Correcao:**

- Log sanitizado `[HOTMART_SALES_DIAGNOSTIC]` (etapa, status HTTP, pagina, mapping/produto) e mensagem ao Admin com o status remoto.
- Nova tentativa em 429/5xx.
- Corpo vazio tratado como zero vendas, e payload inesperado com erro proprio.
- Cabecalho `Content-Type` igual ao exemplo oficial.

**Fora do escopo:** endpoint mantido em `/sales/history`, que traz comprador e data original (`/sales/users` nao traz datas). Sem migration; importacao, webhook, refund e processor nao foram alterados.

**Validacao:** testes Hotmart, TypeScript, build, ESLint e diff-check aprovados. Detalhes: `docs/Sprint-integracao-hotmart.md`.

**Pendente:** reabrir o modal em Production apos o deploy. Se falhar, informar o HTTP exibido ou o log `[HOTMART_SALES_DIAGNOSTIC]`.

## 15/10/2026 - Hotmart: reconciliacao de compradores historicos (commit e push em main; teste real em Production pendente)

Cada vinculo em "Produtos vinculados" ganhou "Ver compradores nao inseridos". O botao consulta as vendas reais do produto (`GET /payments/api/v1/sales/history`, `product_id` resolvido pelo catalogo, paginacao completa por `next_page_token`, somente `HOTMART_PRODUCTION_*`) e classifica cada compra:

- pronto para inserir;
- ja inserido;
- revisao necessaria;
- acesso expirado;
- nao elegivel.

So os compradores selecionados sao inseridos, em lotes, com revalidacao servidor na Hotmart. A concessao reutiliza o processor, com a data ORIGINAL da compra. Matriculas e progresso existentes nunca sao alterados, e repetir a operacao nao duplica nada. Os expirados nao sao selecionaveis.

- **E-mail:** opcional, desmarcado por padrao.
- **Apos salvar um vinculo de Producao:** aparece um resumo discreto, e nada e inserido automaticamente.
- **Fora do escopo:** sem migration (rastreabilidade em `hotmart_history`); webhook, refund e processor nao foram alterados.
- **Detalhes:** `docs/Sprint-integracao-hotmart.md` (reconciliacao, 15/10/2026).

**Validacao:** `node scripts/test-hotmart-unit.cjs` PASS (paginacao, elegibilidade, classificacao, idempotencia, preservacao, seguranca das rotas e contratos de UI, com HTTP e banco simulados). TypeScript, build e ESLint dos arquivos alterados aprovados.

**Pendente:** Implementado e testado automaticamente; validacao com compradores reais pendente do teste controlado em Production pelo responsavel. Inclui confirmar a aceitacao da janela explicita de datas pela Sales API.

## 15/10/2026 - Hotmart: correcao do "Salvar vinculo" + catalogo em modal (commit e push em main; validacao em Production pendente)

**Causa:** o POST de mapping revalidava qualquer produto com `HOTMART_CLIENT_*`/`HOTMART_ENVIRONMENT`, inclusive os escolhidos no catalogo Producao (`HOTMART_PRODUCTION_*`). A resposta so aparecia no banner do topo, sem loading.

**Correcao:**

- O painel envia `product_source` e a rota revalida pela mesma origem (Producao read-only com `HOTMART_PRODUCTION_*`).
- O botao tem loading e bloqueio de duplo POST, com sucesso/erro exibidos ao lado do botao.
- "Produtos vinculados" e atualizado sem recarregar a pagina.

**Catalogo em modal:** Sandbox e Producao abrem em modal local, com busca por nome e fechamento por X, Fechar, Escape ou backdrop. "Usar este produto" preenche o formulario e fecha o modal.

**Fora do escopo:** webhook, processor, refund, matricula, schema e migrations nao foram alterados. Detalhes: `docs/Sprint-integracao-hotmart.md` (15/10/2026).

**Validacao:** `node scripts/test-hotmart-unit.cjs` PASS (inclui a rota POST com stubs e os contratos do modal/busca). TypeScript, build e ESLint dos arquivos alterados aprovados.

**Credenciais (somente nomes, nunca valores):**

- O catalogo Sandbox usa `HOTMART_CLIENT_ID`, `HOTMART_CLIENT_SECRET` e `HOTMART_BASIC_TOKEN`.
- O catalogo real de Producao usa o conjunto separado `HOTMART_PRODUCTION_CLIENT_ID`, `HOTMART_PRODUCTION_CLIENT_SECRET` e `HOTMART_PRODUCTION_BASIC_TOKEN`, exclusivo de `productionCatalog.ts`. Essas variaveis devem estar no ambiente Production da Vercel; o localhost/`.env.local` nao e fonte de credenciais da aplicacao publicada.
- `HOTMART_ENVIRONMENT=production` (deployment oficial) nao substitui `HOTMART_PRODUCTION_*`.
- `HOTMART_HOTTOK` apenas autentica o webhook e nao e credencial OAuth do catalogo.
- O isolamento nao interfere em webhook, refund ou processor.

Sem migration; banco estruturalmente intacto.

**Pendente:** Implementacao e testes automatizados concluidos; validacao visual/funcional final em Production sera realizada apos o deploy deste commit. Inclui conferencia em 1920x1080, 1366x768, tablet e celular, e um vinculo real de teste feito pelo responsavel.

## 10/10/2026 - Adendo: selecao de todas as filtradas + identificacao e numeracao no TXT (commit e push em main; homologacao visual pendente)

"Selecionar todas as N questoes filtradas" no Banco e no Revisar (todas as paginas, a partir dos dados ja carregados; mudar filtros desfaz a selecao global; estado intermediario no checkbox da pagina). Na selecao global, as acoes em massa que alteram dados ficam desabilitadas com aviso: a rota `/api/admin/questions/bulk` envia todos os ids numa so requisicao, sem lotes, e nao foi alterada (ampliar exige autorizacao). TXT: 1a linha com os filtros aplicados (ou "Todas as questoes") e numeracao `01)`, `02)`...; texto por questao, BOM e separador inalterados.

**Validacao:** TypeScript e build aprovados; ESLint igual ao HEAD (Banco 47e/21w, Revisar 4e/16w; arquivos novos limpos); `git diff --check` aprovado; `tests/global-selection-txt.spec.ts` 25/25; suites relacionadas 84/84 (`bulk-archive-discard-selection` sem alteracao); suite local completa 914/914 (`PLAYWRIGHT_LOCAL_ONLY=1`). Sem homologacao em navegador autenticado. Pendente: conferencia visual.

**Revisao de publicacao (desempenho):** a regra que decide exibir "Adicionar ao simulado" no Banco (`selectedIds.every(... questions.find(...))`) custa selecionadas x carregadas por renderizacao enquanto houver selecao. Medido no pior caso: ~12-19 ms com 2.000 selecionadas e ~160 ms com 10.000 x 10.000. Escala real em 10/10/2026: 2.804 questoes no Banco (Todos) e 1.338 na fila de Revisar — nao bloqueante. Melhoria futura recomendada (nao aplicada na finalizacao): indexar o status por id (Map) ou pular a regra na selecao global, onde a acao ja fica desabilitada.

## 10/10/2026 - Status multisselecao + Selecionar todas na Revisao (commit e push em main; homologacao visual pendente)

**Status multisselecao** nos filtros de Status do Banco de Questoes (`/questoes`) e de Revisar questoes (`/questoes/revisar`): varios status combinados por OU, opcao Todos = sem restricao (`app/components/questions/StatusFilterDropdown.tsx`, `lib/questions/status-filter.ts`). Um status filtra como antes; URLs antigas preservadas. **Selecionar questoes exibidas** adicionado a Revisar, identico ao Banco (pagina atual; so `selectedIds`). Telas fora do escopo (outras entidades) e campos de edicao de status inalterados; exportacao TXT inalterada.

**Validacao:** TypeScript e build aprovados; ESLint sem diagnostico novo (Banco 47e/21w, Revisar 4e/16w, `app/questoes/page.tsx` 1e, `app/questoes/revisar/page.tsx` 0 — iguais ao HEAD; arquivos novos limpos); `git diff --check` aprovado; `tests/status-filter-selection.spec.ts` 19/19; `tests/export-txt-question-bank.spec.ts` 30/30 sem alteracao; suite local completa 889/889 (`PLAYWRIGHT_LOCAL_ONLY=1`). Nao houve homologacao em navegador autenticado. Pendente: conferencia visual (desktop e celular).

## 10/10/2026 - Exportar TXT em todas as areas administrativas de questoes (commit e push em main; homologacao visual pendente)

**Exportar TXT** adicionado a barra de selecao de **Revisar questoes** (`/questoes/revisar`, visivel com 1+ selecionadas, antes de "Descartar selecionadas"). No Banco de Questoes (`/questoes`), inclusive a fila `?status=ready_to_publish`, o botao ja existia em todos os status e foi preservado. O exportador foi extraido sem alteracao para `lib/questions/txt-export.ts` e e compartilhado pelas duas telas (mesmo TXT: formato, BOM, separador, nome do arquivo, limpeza do Blob). Exportacao so leitura: nenhuma API, status, fila de revisao, "Preparar para fila" ou ordem alterados. Excluidas por finalidade/seguranca: Importador, Gerar com IA, Variacoes, Raio-X, editor de Simulado e telas de aluno.

**Validacao:** TypeScript e build aprovados; ESLint sem diagnostico novo (Banco 47e/21w e Revisar 4e/16w, iguais ao HEAD; modulo novo limpo); `tests/export-txt-question-bank.spec.ts` 30/30 (inclui comparacao byte a byte com o formatador original do commit `52eb355`; teste de mutacao confirmou que uma alteracao de um espaco reprova 9 testes); suite local completa 870/870 (`PLAYWRIGHT_LOCAL_ONLY=1`). Nao houve homologacao em navegador autenticado. Pendente: conferencia visual em Banco, fila de publicacao e Revisar (desktop e celular).

## 09/10/2026 - Banco de Questoes: Arquivar e Descartar na selecao em massa (commit e push em main; homologacao visual pendente)

Adicionados **Arquivar selecionadas** (barra de selecao do Banco `/questoes`, inclusive Publicadas) e **Descartar selecionadas** (barra de `/questoes/revisar`, visivel tambem com 1 selecionada). As duas acoes reutilizam a regra individual existente: `PATCH /api/admin/questions/bulk` com `status="archived"`, sem exclusao fisica. Pedem confirmacao, ignoram questoes ja arquivadas (Banco) ou fora da fila (Revisar), reconciliam pelos `updatedIds` (as nao processadas continuam selecionadas) e tratam falhas sem indicar sucesso. A Revisar nao ganhou "Arquivar selecionadas", porque teria o mesmo efeito de Descartar. API, `SelectionGhostBar`, RLS e banco inalterados; sem migration. Detalhes: `docs/Sprint-simulados.md` (2.7) e `docs/INDICE_FUNCOES_SISTEMA.md` (3.1 e 3.2).

**Validacao:** TypeScript e build aprovados; ESLint nos dois arquivos alterados sem diagnostico novo em relacao ao HEAD; `git diff --check` aprovado. `tests/bulk-archive-discard-selection.spec.ts` (novo, contrato de codigo, 10/10); specs relacionadas 88/88; suite local completa (`PLAYWRIGHT_LOCAL_ONLY=1`) 839/839. Nao houve homologacao em navegador (sem sessao administrativa; o Supabase descartavel de testes foi excluido). Pendente: conferencia visual autenticada em desktop e celular.

**Correcao da estrategia de teste - `tests/export-txt-question-bank.spec.ts`:** dois meta-testes Git da auditoria de 10/09/2026 reprovavam qualquer alteracao pendente em `app/questoes/page-client.tsx`. Um exigia que o recurso estivesse ausente de HEAD quando houvesse diff; o outro exigia diff de exatamente 87/0. Essas asserções descreviam o estado anterior ao commit `5e2fb34`, quando o Export TXT existia so no working tree, e ja tinham aparecido como "meta-testes conhecidos" em entregas anteriores. Agora eles verificam somente o recurso: (A) HEAD contem o Export TXT, e os trechos do working tree (constantes/tipos/formatador, nome do arquivo + handler e botao da barra) sao identicos aos de HEAD; (B) nenhuma linha adicionada ou removida no diff pendente toca identificadores do Export TXT. As mutacoes simuladas no formatador, separador, BOM, retorno antecipado, `revokeObjectURL` e rotulo do botao foram todas detectadas. Codigo de producao nao alterado.

## 08/10/2026 - Configuracoes da Jornada: navegacao, alinhamento, Coruja por Simulado e paineis premium (publicado)

Na criacao/edicao de Jornada, o tooltip de ajuda cobria a Navegacao e capturava o clique; agora abre so pelo gatilho e ignora cliques. Opcoes da navegacao: "Herdar do Simulado", "Navegacao aberta" e "Navegacao fechada" (valores inalterados). Campos da secao alinhados em grade de 3 colunas. Regras de resultados, tentativas, cronograma e TopCoins inalteradas; sem migration. Tambem localmente: Coruja configuravel por Simulado da Jornada com opcoes claras e paineis "Configuracoes dos Simulados" e "Planejamento da Jornada" com contraste refinado. Tambem corrigido o transbordamento horizontal da aba Simulados no celular. Detalhes e validacao: `docs/Sprint-jornadas.md` (08/10/2026).

**Publicacao (confirmada):** commit `e940ac7` enviado a `origin/main` sem force; deployment de Production da Vercel `3wc2eye8x` com status `success` as 19:51:57 UTC. O dominio `https://simulados.estudotop.com.br` serve o CSS desse deployment (`0ebqrk-b0wnz~.css`, com as classes dos novos paineis), diferente do deployment anterior. Verificacoes sem alterar dados: `/login` 200, `/admin/jornadas` redireciona sem sessao (307), API administrativa 401 sem autenticacao; registros do Supabase apos o deploy sem erros. Sem migration ou SQL de escrita (estrutura publicada na Fase B). Antes do commit: TypeScript, build, `git diff --check`, varredura de segredos e 306/306 testes direcionados. Pendente: conferencia visual autenticada (administrador) nas telas de criacao/edicao e na aba Simulados.

## 08/10/2026 - Fase B: migrations executadas pelo proprietario e verificadas; publicacao do codigo

**Migrations (executadas manualmente pelo proprietario no SQL Editor do Supabase operacional `uphqihoqzwqjzmsimaug`, sem erros, fora do ledger `supabase_migrations`):** `20261008120000_restrict_close_stale_user_sessions.sql` (sha256 0feddbb5...c6367b2) e `20261002120000_contextual_simulado_settings.sql` (sha256 73ab678a...26a68e3; o comentario "PREPARADA, NAO EXECUTADA" no arquivo e historico). Arquivos nao alterados.

**Verificacao no banco real (somente SELECT/catalogo, 08/10/2026):**
- Seguranca: `close_stale_user_sessions(integer)` existe, SECURITY DEFINER, codigo inalterado (md5 0f8a3862...); ACL `{postgres=X/postgres,service_role=X/postgres}`; PUBLIC, anon e authenticated sem EXECUTE; service_role com EXECUTE.
- Fase B: 12 colunas com tipos/defaults esperados; triggers `trg_attempts_preserve_jornada_result_release` e `trg_jornadas_release_results` ativos; constraints `jornadas_context_settings_check`, `events_context_settings_check`, `jornada_simulados_owl_override_check`; funcoes `preserve_jornada_result_release`, `release_jornada_results_on_policy`, `consume_student_owl_help`, `save_student_attempt_answer`, `lock_student_attempt`, `complete_student_attempt` com md5 identico ao gerado pelo arquivo do repositorio em PostgreSQL 17.6 local; `consume_student_owl_help` restrita a service_role.
- Dados: 4/4 tentativas de Jornada concluidas com `result_released_at = submitted_at`; 0 pendencias sob politica `released`; nenhuma marca em Evento, avulsa ou tentativa nao concluida; 5/5 Jornadas `released`, `final_only`, sem excecao de navegacao; 16/16 vinculos e 5/5 Eventos com Coruja igual ao Simulado de origem; 248 tentativas e 217 resultados preservados; 0 tentativas em andamento, sem locks.

**Codigo publicado neste ciclo:** configuracoes contextuais da Fase B (feedback, navegacao, Coruja e politica de resultados por Jornada/Evento), reset de participante do Evento preservando a liberacao, preservacao da tentativa oficial em ajustes de consumo (Jornada e Evento), reconciliacao pos-commit da corrida C1 e documentacao. Detalhes: `docs/Sprint-simulados.md` (Fase B e 08/10/2026), `docs/Sprint-evento-de-simulado.md` (secao 110), `docs/Sprint-jornadas.md` (08/10/2026), `docs/SEGURANCA_RLS_SUPABASE.md` (08/10/2026).

**Publicacao (confirmada):** commit `668f09e` (62 arquivos) enviado a `origin/main` sem force em 08/10/2026. Deployment de Production da Vercel para esse commit: status GitHub `success` ("Deployment has completed") as 14:23:42 UTC, URL `estudotop-simulados-hxhjkql6p-pabloleonardosilva-2803s-projects.vercel.app`; o dominio `https://simulados.estudotop.com.br` serve o mesmo conjunto de chunks desse deployment.

**Verificacoes pos-deploy (sem alterar dados):** `/login` 200; APIs administrativas e de aluno da Fase B sem autenticacao retornam 401 (nenhum 500); logs do Supabase de 12:00 a 14:40 UTC sem erros, objetos inexistentes (42703) ou deadlocks; 0 tentativas de Jornada concluidas pendentes de liberacao sob politica `released`; 0 Jornadas `blocked`; 248 tentativas e 217 resultados preservados; ACL de `close_stale_user_sessions` restrito. Antes do commit: TypeScript, build, `git diff --check`, varredura de segredos e 194/194 testes direcionados aprovados.

**Pendentes:** homologacao autenticada de administrador e aluno (sem credenciais de QA nesta execucao) e testes com escrita (conclusao, liberacao, reset) somente com dados de QA autorizados; monitoramento de 24-48 h e consulta de pendencias de liberacao.

**Recuperacao apos a Fase B:** nao voltar ao codigo anterior (1e0bb6d) se existir Jornada `blocked`, tentativa de Jornada concluida sem liberacao ou tentativa em andamento com snapshot contextual; preferir correcao em frente ou Instant Rollback da Vercel para um deployment da propria Fase B. Nao reverter as migrations (aditivas; remover colunas apagaria marcas de liberacao). Procedimento completo na entrada seguinte.

**Riscos residuais:** queda do processo entre o commit e a reconciliacao nos dois fluxos deixa uma liberacao pendente ate a proxima conclusao no item ou o proximo salvamento `released` da Jornada (consulta de pendencias deve retornar 0); GRANTs amplos padrao do Supabase em 31 tabelas com RLS ativo (Sprint propria); ledger de migrations incompleto; homologacao autenticada com dados de QA pendente.

## 08/10/2026 - Fase B pronta para publicacao coordenada (nada publicado)

Estado local: branch main, HEAD 1e0bb6d, alteracoes nao commitadas (Fase B, correcoes administrativas de Evento/Jornada, correcao da corrida C1 e migration de seguranca). Backup externo verificado em `D:/Projetos_Software/estudotop-simulados/_backup_pre_deploy_20261008/` (anterior a C1 e a migration de seguranca). Migrations pendentes, ambas NAO executadas: `20261002120000_contextual_simulado_settings.sql` (sha256 73ab678a...26a68e3) e `20261008120000_restrict_close_stale_user_sessions.sql` (sha256 0feddbb5...c6367b2). Homologacao em PostgreSQL 17.6 local; correcao C1 em `docs/Sprint-simulados.md` (08/10/2026); seguranca em `docs/SEGURANCA_RLS_SUPABASE.md` (08/10/2026).

**Antes da publicacao (cada etapa exige autorizacao expressa):**
1. Backup: no Supabase (Database > Backups) registrar o ultimo backup diario ou, havendo PITR, o instante T0 imediatamente anterior a primeira migration. Exportar por SELECT, fora do repositorio, `jornadas`, `jornada_simulados`, `simulado_events`, `simulado_event_participants`, `student_jornada_simulados` e `simulado_attempts` (id, status, counts_toward_limit, submitted_at, contexto).
2. Integridade: `git status` igual ao inventario aprovado; hashes das duas migrations iguais aos acima; TypeScript e build aprovados no conteudo a ser commitado.
3. Pre-condicoes da migration principal (SELECT): 12 colunas novas ausentes; funcoes/triggers novos ausentes; 0 Simulado com feedback imediato vinculado a Jornada/Evento; tentativas `in_progress` = 0; nenhuma transacao longa ou lock em `simulado_attempts`, `jornadas`, `simulado_events`, `jornada_simulados`.
4. Pre-condicao da migration de seguranca (SELECT): ACL de `close_stale_user_sessions(integer)` igual a `{=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}`.
5. Janela: horario de baixo uso, fora dos crons da Vercel (07:00, 08:00 e 09:00 UTC); avisar administradores e professores para nao alterar Jornadas, Eventos ou politicas durante a janela; nao ha modo de manutencao no sistema, portanto confirmar `in_progress` = 0 imediatamente antes de cada migration.
6. Interromper se: qualquer pre-condicao divergir; houver tentativa em andamento; `lock_timeout` estourar duas vezes; qualquer migration falhar; verificacao posterior divergir; build da Vercel falhar; surgirem erros 42703 ou 500 nas rotas de Jornada, Evento ou Resultado; qualquer resultado bloqueado ficar visivel.

**Ordem:**
1. Commit local unico com o conteudo aprovado (sem push: push em main dispara o deploy de producao na Vercel).
2. Migration de seguranca (independente do codigo); verificar ACL `{postgres=X/postgres,service_role=X/postgres}`.
3. Migration da Fase B com `set lock_timeout = '5s'` na sessao; verificar 12 colunas, 2 triggers, ACL de `consume_student_owl_help` restrito a service_role e `result_released_at = submitted_at` nas tentativas de Jornada ja concluidas. O codigo em producao (HEAD) segue compativel com o schema novo enquanto nenhuma Jornada usar `blocked`, o que ele nao consegue configurar.
4. Push para `main` e acompanhamento do deploy da Vercel ate o estado Ready.
5. Homologacao autenticada: administrador (Jornada e Evento: feedback, navegacao, Coruja, politica de resultados, ajuste e reset de tentativas) e aluno (iniciar, responder, Coruja, concluir, resultado liberado e bloqueado, cronograma, TopCoins). Testar `blocked` apenas em Jornada/Evento de QA.
6. Monitorar 24-48 h: erros 42703/500, `lib.server.simuladoAttemptCompletion.jornada_release` e a consulta de pendencias (tentativa de Jornada concluida, `result_released_at` nulo, Jornada `released`), que deve retornar 0.

**Recuperacao:**
- Falha antes das migrations: nada aplicado; encerrar a janela, manter o trabalho local e o backup; nao ha o que restaurar.
- Falha durante uma migration: cada migration e transacional e reverte inteira; confirmar por SELECT que nada foi criado; corrigir a causa (lock, pre-condicao) e repetir em outra janela. Nao aplicar correcoes parciais manuais nem PITR.
- Migrations aplicadas, deploy nao iniciado: o HEAD continua funcional; nao reverter migrations (sao aditivas, e remover colunas apagaria marcas de liberacao); a de seguranca deve permanecer.
- Falha durante o deploy: a Vercel mantem o deployment anterior (HEAD) servindo; corrigir e reimplantar; nao tocar no banco.
- Falha depois do uso das novas configuracoes: NAO voltar ao HEAD se existir Jornada `blocked`, tentativa de Jornada concluida com `result_released_at` nulo ou tentativa em andamento com snapshot contextual, pois o HEAD exibiria resultados bloqueados. Preferir correcao em frente ou Instant Rollback da Vercel para um deployment anterior da propria Fase B. Pendencias de liberacao em Jornada `released` sao reconciliadas salvando novamente a politica `released` da Jornada (caminho da aplicacao). Nunca apagar tentativas, respostas ou resultados nem executar SQL destrutivo; PITR somente para corrupcao de dados, com autorizacao expressa e exportacao previa da atividade posterior a T0 (o PITR descarta tentativas feitas depois desse instante). Para conter novas operacoes, suspender alteracoes administrativas; encerrar Eventos ou pausar matriculas apenas com autorizacao (encerrar um Evento nao interrompe tentativas ja iniciadas).

## 02/10/2026 - Fase C: auditoria e homologacao SQL local da Fase B concluidas; migration NAO executada

Inventario identico ao da Fase B (57 arquivos; HEAD 1e0bb6d = origin/main; migration md5 `0a9af602f1dc2a6d1b97e41f5800a2d0`). Auditoria do SQL real e do schema de producao (somente leitura): compativel, sem conflitos, pre-condicao satisfeita, 0 tentativas em andamento. Homologacao SQL funcional em PostgreSQL local isolado (PGlite, uma conexao): 34/34. Sem bloqueadores; nenhuma correcao de codigo. Validacoes: tsc PASS, build PASS, 817/817, ESLint sem diagnostico novo, diff-check PASS. Pendentes antes de producao: homologacao de concorrencia real com conexoes independentes (ambiente isolado a autorizar), verificacao de backup/restauracao, homologacao autenticada ponta a ponta. Reversao: voltar ao codigo atual depois da implantacao so e seguro sem tentativas de Jornada concluidas e nao liberadas e sem tentativas em andamento com snapshot contextual. Sem migration executada, escrita em producao, commit, push ou deploy. Detalhes: `docs/Sprint-simulados.md`, secao "Fase C".

## 02/10/2026 - Fase B: configuracoes contextuais implementadas localmente; migration NAO executada

Branch main; HEAD inicial e final 1e0bb6d59181f44696e501314c71b2a653da4a4a. Repositorio limpo no inicio; entrega local sem commit, push ou deploy. Sem escrita em producao ou execucao de SQL, inclusive nos testes. Migrations historicas preservadas.

Jornadas e Eventos definem feedback, excecao de navegacao e Coruja. Jornadas permitem excecoes por vinculo e politica de resultados; autorizacoes individuais concedidas permanecem definitivas. Simulado conserva navegacao original. Precedencia: imediato exige closed; depois override contextual; depois original. Navegacao fechada ao final tambem confirma e bloqueia respostas em sequencia no servidor. Tentativa congela configuracoes efetivas. Coruja delega consumo/reuso ao RPC com lock transacional.

Resultado liberado inclui gabarito/revisao historicos, independentemente das flags legadas. APIs de execucao ocultam correcao antecipada; somente confirmacao imediata permite correcao individual durante a prova. Resultado bloqueado restringe nota, revisao, video, resumos, notificacoes e disponibilizacao de TopCoins. Formula e elegibilidade preservadas; resync por attempt_id evita duplicidade e nao estorna credito historico por bloqueio. Consulta remota somente de leitura: 214 creditos, nenhum vinculado a Evento bloqueado.

Migration preparada: supabase/migrations/20261002120000_contextual_simulado_settings.sql. 12 colunas em quatro tabelas, constraints, quatro funcoes e dois triggers. Preserva variacoes da Coruja por vinculo e Evento, marca autorizacoes de conclusoes historicas de Jornadas sem reescrever respostas/resultados/snapshots e conserva colunas legadas. O backfill do novo marcador renova updated_at via trigger existente.

Validacao: TypeScript aprovado; suite local completa 817/817 (PLAYWRIGHT_LOCAL_ONLY=1, grep do Git no PATH). Inclui 29 testes novos; focais 169/169 e ampliados 427/427 tambem executados. SQL revisado estaticamente, NAO executado; teste de concorrencia usa contrato de RPC, nao PostgreSQL real. Build e lint finais registrados no fechamento abaixo. Homologacao visual autenticada, execucao SQL e concorrencia real permanecem pendentes.

Implantacao depende de autorizacoes separadas: backup e revalidacao remota; homologacao SQL/locks em ambiente isolado; janela coordenada para migration e codigo; testes autenticados e monitoramento. Codigo novo exige schema novo. Voltar apenas ao codigo antigo apos criar resultados bloqueados pode expor esses resultados; rollback exige coordenacao e preservacao de autorizacoes. Ordem de locks entre conclusao e edicao de politica pode exigir retry de transacao; validar concorrencia antes da producao.

Documentos consultados e inventario completo dos arquivos: docs/Sprint-simulados.md, secao Fase B (02/10/2026). Indice, status, sprints relacionados e seguranca RLS atualizados.

## 01/10/2026 — Português para Concursos: execução manual auditada, sem registro no ledger

Migration de dados `supabase/migrations/20261001230000_portugues_para_concursos_classification.sql` executada manualmente no SQL Editor do Supabase operacional (`uphqihoqzwqjzmsimaug`) em 01/10/2026 às 22:52:14 UTC. Arquivo original preservado, md5 `28693048445d0e103a561ca33a4ae474`; seu cabeçalho registra a preparação histórica. Auditoria posterior recuperada: 14 tópicos classificados, 10 questões classificadas, 10 vínculos criados, 4 tópicos de teste e assunto de teste excluídos; 43 alternativas, 2 tentativas, 2 resultados e 20 respostas preservados, sem divergências. Backups verificados fora do repositório; teste isolado anterior 33/33. Por decisão do usuário, execução documentada sem registro no ledger: não reaplicar, executar rollback, migration repair ou modificar o ledger. Nenhuma escrita remota nesta retomada. Homologação visual pendente. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`, "Migração Português para Concursos".

## 01/10/2026 — Resultado do aluno com questões sem Assunto (homologação pendente)

Sintomas no diagnóstico inicial do Simulado 01 - Português - IBGP (10 questões então sem Assunto, Disciplina Português, tópicos preenchidos): Raio-X com "Assuntos: 0"/"Nenhum assunto foi identificado" e Desempenho por Assunto bloqueado. Causas distintas: (1) **defeito** — a API de resultado só listava Assuntos, então tópicos diretos nunca chegavam ao Raio-X; (2) **regra de produto** — o Simulado tinha `show_answer_key_on_finish = false`, e o Desempenho por Assunto depende do gabarito liberado (preservado; nada a ver com Assunto). Correção: campo aditivo `direct_topics` em `GET /api/student/simulados/[id]/resultado` e bloco "Tópicos da disciplina" no card "Conteúdos cobrados nesta prova"; o contador "Assuntos" continua contando só Assuntos. Sem migration adicional, sem escrita no banco nesta correção e sem recálculo de tentativas. Commit, push para origin/main e deployment automático autorizados na retomada; nenhuma publicação manual. Validação: `tsc` PASS, `build` PASS, ESLint sem diagnóstico novo, `git diff --check` PASS, 13 testes novos, suíte local reexecutada 788/788 (PLAYWRIGHT_LOCAL_ONLY=1; grep do Git no PATH do processo). O gabarito do IBGP passou a true por ação externa registrada na auditoria. Pendentes: homologação autenticada no navegador; bloco "Assuntos revisados" do preview admin, fora do escopo. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`, "Correção — resultado do aluno com questões sem Assunto".

## 01/10/2026 — Jornadas: duração, data-limite calculada, cronograma individual e expiração (homologação pendente)

A duração (`duration_days`) passa a definir só o acesso do aluno (`expires_at = started_at + duration_days`). O campo manual "Todos os simulados serão liberados em X dias" foi removido. Cada aluno tem uma data-limite calculada: menor entre a expiração dele e a data da prova, menos 7 dias (`RELEASE_LEAD_DAYS`). O 1º simulado sai na entrada, o último planejado na data-limite, e sem janela tudo é liberado imediatamente. A fonte única é `calcReleaseSchedule`, usada também pelo Hotmart e pelo vínculo de novo simulado; este ainda usava uma cópia local da regra antiga, que foi removida. Inserir ou alterar a prova, ou alterar a duração, reprograma apenas os bloqueados das matrículas ativas e libera na hora quando a data-limite já chegou. Cada liberação efetiva gera o e-mail de novo simulado, com a mesma idempotência do cron. O `release-job` deixou de liberar e de enviar e-mail para matrícula expirada (`expires_at <= hoje`). O risco de timezone do Hotmart (`exam_date` lida como `T00:00:00Z`) segue registrado e não foi alterado. A expiração bloqueia a realização no servidor (guards já existentes) e não oculta mais o resultado; Jornada expirada não exibe "Refazer". A criação traz textos padrão editáveis em Estratégia recomendada e Orientações importantes, sem alterar Jornadas existentes.

`release_duration_days` permanece como coluna legada `NOT NULL` sem efeito; nenhuma migration foi criada nem executada. Sem commit, push ou deploy. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`, seção 9.2.1, e `docs/Sprint-jornadas.md`, seção 10.

## 01/10/2026 — Dropdowns da configuração de Simulado (homologação visual pendente)

Os painéis dos selects em `/simulados/novo` e `/simulados/[id]/editar` ficavam translúcidos (`bg-white` convertido a 3,5% pelo tema dark global) e eram cortados pelos cards. Agora o painel claro tem fundo sólido dentro do admin dark (regra global em `app/globals.css`), e `SimuladoCard` dark/`PremiumSection` liberam recorte e sobem de camada apenas enquanto há um dropdown aberto. Sem migration nem alteração de regras de negócio. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`, seção de Simulados, item "Dropdowns de configuração".

## 01/10/2026 — Fechamento da Sprint de Questões (Assunto opcional + fluxos de edição)

Homologação manual feita pelo usuário no localhost e **aprovada** para os fluxos de edição: o editor inline não fecha mais sozinho, abrir o editor não salva nada, salvamentos sucessivos funcionam sem F5, o estado salvo fica disponível para nova edição e alterar a classificação e editar de novo funciona sem refresh. Não foram homologados manualmente: "Usar como modelo" pelo Criador Manual, alinhamento visual, Importador/Gerador IA, Raio-X, Configurações → Tópicos, resultado do aluno e PDFs sem Assunto. Continua pendente, fora do escopo: o Raio-X não envia `evaluated_topics` ao mandar questões ao Banco e pode ser recusado pela regra de tópicos obrigatórios. A migration `20260930120000_topics_discipline_optional_subject.sql`, executada em 30/09/2026, foi versionada sem nova execução (md5 `94a0195310da997505648e46cc25caa6`). Toda a Sprint foi consolidada em um commit em `main`, com push autorizado e sem deploy manual. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`, seção "Assunto opcional e Tópicos diretos da Disciplina".

## 01/10/2026 — Hotfix: editor inline do Banco fechava sozinho ao abrir

Causa comprovada no navegador com React 19 real: em desenvolvimento, o StrictMode executa duas vezes o efeito de montagem do `InlineQuestionEditor`, e a guarda booleana `hasMountedRef` (já no HEAD) deixava a segunda execução chamar `saveImmediate()` quando a barra "Salvar questão" já tinha sido usada na sessão. O resultado era um PATCH involuntário, seguido de `onSaved` e do fechamento do editor. A guarda agora compara com o último `saveAllTrigger` atendido (`handledSaveAllTriggerRef`). Abrir o editor não salva nem fecha, e cada clique na barra salva uma única vez. A correção do estado canônico foi preservada. Validação: `tsc` e `build` PASS; ESLint sem diagnóstico novo; spec 39/39 (4 novos); suíte local 773/775 (2 meta-testes Git conhecidos). Migration intocada (md5 `94a0195310da997505648e46cc25caa6`). Homologação manual pendente. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`. Sem commit, push ou deploy.

## 01/10/2026 — Correção cirúrgica integrada de Questões (homologação visual pendente)

Três correções no código local, sem migration nova e sem tocar a migration existente (md5 `94a0195310da997505648e46cc25caa6` antes e depois). (1) **Salvar sem F5:** o PATCH da questão devolve a versão relida do banco (`question`), e Banco (editor inline) e Revisar (`QuestionEditor.onPersisted`) substituem a cópia local por ela. A causa era a relação de Assunto antiga que ficava na memória e fazia o editor reenviar a classificação anterior, recusada pela proteção de tópicos. A proteção não foi alterada e continua recusando uma classificação realmente desatualizada. (2) **"Usar como modelo" no Banco** abre o Criador Manual canônico (`/questoes/nova?modelo_id=`), que cria sempre uma questão nova como Rascunho, mantendo a Banca Estudo TOP, o ano atual, o órgão, a cadeia de inspiração, `use_as_template` e a classificação Disciplina/Assunto/Tópicos. O `UseAsTemplateModal` duplicado foi removido. (3) **Alinhamento:** rótulos fora do padrão `et-clean-label` herdavam altura de linha de 24px. Foram corrigidos `SubjectMultiSelect`, Ano e Dificuldade do Criador, além da célula de Assuntos e do Ano do editor inline do Banco. Ajuste posterior ao commit da Sprint, ainda não commitado: o Importador IA também foi incluído na padronização estrutural (rótulos `et-clean-label`, separação de 8px e controles `h-12` na linha de metadados); homologação visual pendente.

Validação: `tsc` PASS; `build` PASS; ESLint sem diagnóstico novo nos 7 arquivos; `git diff --check` só com o CRLF histórico de `EvaluatedTopicsInput.tsx`; spec `optional-subject-classification` 35/35 (9 novos); suíte local 769/771 (2 meta-testes Git do `export-txt`, já conhecidos). Navegador não executado. Detalhes: `docs/INDICE_FUNCOES_SISTEMA.md`, "Correção cirúrgica integrada — Questões (01/10/2026)". Sem commit, push ou deploy.

## 30/09/2026 — Assunto opcional: aplicação implementada e testada (homologação visual pendente)

Implementado no código local, sobre a migration já executada (arquivo intocado, md5 `94a0195310da997505648e46cc25caa6`; nenhuma migration nova, nenhuma execução nesta etapa). Disciplina obrigatória, Assunto opcional e Tópicos obrigatórios no salvamento em todos os fluxos: Configurações → Tópicos, `EvaluatedTopicsInput`, `QuestionEditor`, editor inline e "Usar como modelo" do Banco, Criador Manual, Editar, Revisar/Fila, Importador IA, Gerador IA (sem Assunto o prompt usa só a Disciplina), Variações, Raio-X, criação manual no Simulado, edição em massa (Assunto e nova aba Disciplina, com confirmação que informa quantas questões terão tópicos limpos), filtros (Tópico por Disciplina ou Assunto) e exclusão de Disciplina (RESTRICT + mensagem amigável). Mudar Disciplina limpa Assunto(s) e Tópicos; mudar o Assunto principal limpa Tópicos; nunca há remapeamento por nome, inclusive como proteção no PATCH do servidor. Resultado do aluno, PDFs, print, preview e distribuições deixam de produzir "Sem assunto": sem Assunto, a questão é apresentada no nível da própria Disciplina e contada uma única vez. Contagem de `/disciplinas` passou a usar a Disciplina própria em consulta agregada, corrigindo o truncamento pré-existente em 1.000 questões.

Validação: `tsc` PASS; `npm run build` PASS; ESLint 221 → 221, zero diagnóstico novo nos 45 arquivos; `git diff --check` PASS exceto o CRLF histórico de `EvaluatedTopicsInput.tsx` (mesmo resultado do último commit desse arquivo; nenhum espaço real). Nova spec `tests/optional-subject-classification.spec.ts` (26/26, código real com Supabase em memória). Suíte local completa: todas passam, exceto 2 meta-testes de estado Git de `export-txt-question-bank.spec.ts`, que falham enquanto `app/questoes/page-client.tsx` tiver diff pendente. Embeds novos validados por leitura no PostgREST real. Navegador e suítes dependentes do projeto Supabase de testes (excluído) não executados. Detalhes, arquivos e pendências: `docs/INDICE_FUNCOES_SISTEMA.md`, seção "Assunto opcional e Tópicos diretos da Disciplina". Nenhum dado histórico saneado. Sem commit, push ou deploy.

## 30/09/2026 — Assunto opcional: migration executada e validada no banco (aplicação ainda não implementada)

Executada com autorização explícita no banco operacional `estudotop-simulados` (`uphqihoqzwqjzmsimaug`), às 12:58 UTC, via `apply_migration`: `supabase/migrations/20260930120000_topics_discipline_optional_subject.sql`, arquivo integral. Registro no ledger: versão `20260930125843`, texto com md5 idêntico ao arquivo local. Pré-flight real conforme as premissas: 5 disciplinas, 41 assuntos, 0 assuntos de tópicos sem disciplina, 916 tópicos (todos com backfill previsto), 3.861 questões (3.859 com backfill, 2 sem assunto), 0 questões multidisciplina, nenhum objeto novo preexistente. Pós-flight: `topics.discipline_id` NOT NULL e sem divergências; `topics.subject_id` nullable; `questions.discipline_id` nullable com 3.859 derivadas e 0 divergentes; ET3642 e ET2686 continuam sem disciplina; FKs `RESTRICT`, índices, triggers e funções instalados; RLS/policies inalterados; privilégios conforme o plano. Hashes de `questions`/`topics`/`subjects` idênticos antes e depois (nenhum dado reclassificado, nenhum `updated_at` alterado). Compatibilidade com o código atual e o modelo simplificado foram testados no banco real dentro de um bloco abortado de propósito; nenhum dado persistiu (conferido depois por contagens e hashes).

Não saneados, por estarem fora do escopo: 101 questões com assunto principal fora de `question_subjects`, 2 questões sem classificação e tópicos homônimos entre assuntos. Decisões fechadas (edição em massa limpa tópicos com confirmação; Gerador IA sem Assunto; exclusão de Disciplina com `RESTRICT` + mensagem amigável) registradas no índice, seção "Assunto opcional e Tópicos diretos da Disciplina". **Nenhum arquivo de aplicação alterado.** Próximo gate: implementação ponta a ponta da aplicação. Sem commit, push ou deploy.

## 30/09/2026 — Assunto opcional / Tópicos diretos da Disciplina: migration preparada, NÃO executada

Auditoria estrutural aprovada: o schema operacional não representa Disciplina → Tópicos sem Assunto (`topics.subject_id NOT NULL`, sem `discipline_id` em `topics` nem em `questions`). Arquitetura e regras aprovadas: Disciplina obrigatória, Assunto opcional, Tópicos obrigatórios no salvamento; mudar Disciplina limpa Assunto(s) e Tópicos; mudar Assunto(s) limpa Tópicos; nunca remapear tópico por nome; nenhum assunto artificial.

Preparada localmente `supabase/migrations/20260930120000_topics_discipline_optional_subject.sql`: `topics.discipline_id` (NOT NULL, backfill), `topics.subject_id` nullable, `questions.discipline_id` (nullable, backfill; 2 questões históricas sem assunto ficam NULL), triggers de derivação/coerência e de propagação, unicidade parcial para tópicos diretos, `sync_topics_from_question_review` e `rename_topic_and_question_references` estendidos. Pré-flight, pós-flight e rollback (A/B) estão no arquivo. Validação estática: aplicação real da migration sobre o schema reconstruído a partir das migrations históricas em PostgreSQL 17.5 e 18.3 locais (PGlite, fora do projeto), 55/55 cenários PASS em ambos (compatibilidade com o código atual, integridade, ON CONFLICT parcial, rename, propagação, RLS/privilégios, rollback A byte a byte, rollback B bloqueado). Pré-flight somente leitura no banco operacional confirmou os números esperados (916 tópicos e 3.859 questões com backfill; colunas inexistentes).

**Migration NÃO executada. Aplicação NÃO implementada** — o código atual continua exigindo Assunto. Mapa de impacto, regras e decisões pendentes: `docs/INDICE_FUNCOES_SISTEMA.md`, seção "Assunto opcional e Tópicos diretos da Disciplina". Próximo gate: autorização explícita para executar a migration. Nenhum dado alterado; sem commit, push ou deploy.

## 25/09/2026 — Corrige validação de tópicos disparada ao abrir "Editar" no Banco de Questões

Causa raiz confirmada por rastreamento de código (não é bug de tema/CSS nem falta de dados): `InlineQuestionEditor` (`app/questoes/page-client.tsx`) reage a `saveAllTrigger` — um contador único e nunca reiniciado no componente pai, incrementado pelos botões "Salvar todas as alterações"/"Salvar questão" da barra fantasma — via `useEffect([saveAllTrigger]) { if (!saveAllTrigger) return; saveImmediate(); }`. Como todo `useEffect` roda também na montagem, um editor aberto **depois** de qualquer clique anterior nesses botões (em qualquer questão, na mesma sessão) herdava o contador já maior que zero e chamava `saveImmediate()` imediatamente ao abrir, sem o usuário ter pedido — o que rodava a validação de tópicos obrigatórios e exibia "Tópicos obrigatórios" apenas por a questão ter sido aberta. Isso explica exatamente a inconsistência relatada: a diferença nunca esteve na questão (status, `evaluated_topics`, disciplina etc.), mas em `saveAllTrigger` já estar >0 no momento em que aquele editor específico montava.

Corrigido com uma guarda de montagem (`hasMountedRef`): a primeira execução do efeito apenas marca que o componente montou, sem salvar; salvamentos em lote continuam funcionando normalmente para editores já abertos quando o botão é clicado. Abrir/editar nunca mais valida ou salva sozinho; a obrigatoriedade de tópicos continua bloqueando exclusivamente o clique explícito em Salvar/Publicar/"Salvar todas as alterações" — nenhuma regra de validação foi removida ou enfraquecida. Detalhes completos em `docs/INDICE_FUNCOES_SISTEMA.md`, seção "Editor inline (`InlineQuestionEditor`)".

Arquivo alterado: `app/questoes/page-client.tsx` (mais os dois arquivos de documentação). `npx tsc --noEmit`, `npm run build` e `git diff --check` PASS; `eslint` idêntico ao baseline (mesmas 76 ocorrências antes/depois). Nenhuma migration criada ou executada; nenhum dado alterado. Sem commit, push ou deploy — aguardando homologação manual.

## 25/09/2026 — Filtro "Inspiração" no Banco de Questões: já existia, ajuste cirúrgico de rótulo e grid

Rastreamento completo do fluxo "Usar como modelo" (`UseAsTemplateModal`, `app/questoes/page-client.tsx`) e do filtro condicional de banca de inspiração no Banco de Questões revelou que a funcionalidade pedida **já estava implementada e funcionando** antes desta tarefa (não faz parte de nenhuma das Sprints anteriores desta sessão — confirmado via `git show` no commit `a0696e9`, onde essas linhas já aparecem como contexto pré-existente, nunca adicionadas). Dado real: `questions.inspiration_board_id` (uuid, nullable, FK para `exam_boards`, `ON DELETE SET NULL`) — migration legada `app/supabase_migrations/012_questions_inspiration_board.sql`, fora de `supabase/migrations/`, já aplicada (dado em uso real na produção; nenhuma migration nova criada ou executada). O filtro (`BoardFilterDropdown` condicional a "Estudo TOP" estar entre as bancas selecionadas, opções derivadas de contagem real, predicado em `AND` com os demais filtros, limpeza automática ao trocar/remover a banca, deep-link `?inspirada=`) já atendia integralmente à regra de negócio pedida. Único ajuste aplicado: rótulo visual de "Inspirada na banca" para "Inspiração" (pedido explícito) e a linha do filtro deixou de reservar `xl:grid-cols-4` (ficava sozinho, 3 colunas vazias) para usar `md:grid-cols-2`, mesmo tratamento já homologado para a linha de busca isolada. Nenhum campo técnico, URL, predicado, contador ou comportamento de limpeza foi alterado. Detalhes completos em `docs/INDICE_FUNCOES_SISTEMA.md` (seção "Usar como modelo", 3.3). `npx tsc --noEmit`, `npm run build` e `git diff --check` PASS; `eslint` idêntico ao baseline (mesmas contagens antes/depois). Nenhuma migration criada ou executada. Sem commit, push ou deploy — aguardando homologação.

**Registrado, não corrigido:** `app/supabase_migrations/` é uma segunda pasta de migrations, paralela a `supabase/migrations/` (contraria a Regra da Fonte Única da Constituição Técnica, §6). Contém pelo menos 8 arquivos legados, incluindo o que criou `inspiration_board_id`. Consolidação fora do escopo desta correção.

## 25/09/2026 — Padronização global de Campo de Pesquisa (Dark Premium + Clean Premium)

Auditoria sistêmica, disparada por um defeito visual encontrado na homologação da Sprint de Questões (retângulo escuro duplicado dentro do dropdown de `SearchableSelect`). Causa raiz confirmada: `app/globals.css` já forçava (regra de 10/09/2026, `.et-admin-dark-content`) o fundo de qualquer `<input>` "nu" para `#050b13` (`#ffffff` em Clean aninhado) com `!important`; um `<input bg-transparent>` dentro de um `<div>` com fundo próprio divergente sempre expõe dois tons. Especificação completa e canônica: `docs/Sprint-interface-grafica.md`, seção "25/09/2026 - Padrao global de Campo de Pesquisa"; ponteiro no índice em `docs/INDICE_FUNCOES_SISTEMA.md`, seção 19.4.3.

Corrigidos por violarem a regra (input vivendo dentro de wrapper com cor própria): `app/components/ui/SearchableSelect.tsx` (dropdown interno, dark e claro — beneficia 8+ consumidores dark e todos os consumidores claros), `app/admin/eventos/[id]/ProfessorAssignmentPicker.tsx`, e em `app/simulados/[id]/editar/page-client.tsx` o campo "Buscar questão" do modal do Banco de Questões e a busca interna de `DarkMultiDropdown` (Assuntos/Tópico/Banca/Dificuldade/Ano do mesmo modal). Auditoria confirmou que a maioria dos campos de busca do sistema (Alunos, Jornadas, Eventos, Raio-X, Simulados, Banco de Questões, Revisar Questões, Logs, Configurações) já seguia o padrão correto de caixa única e não foi alterada. `PremiumInput` com `icon` (usado como busca standalone em `/assuntos`, `/topicos`, `/bancas`, `/admin/ajuda`, `/professor/eventos/[id]`, `/admin/jornadas/[id]` e outros) é uma variante válida e já estabelecida (ícone junto ao label, não dentro do campo); não foi unificada com o padrão "ícone dentro do campo" por `PremiumInput` ser consumido com `icon` em mais de 25 arquivos majoritariamente não relacionados a busca — mudar seu comportamento teria impacto amplo fora do risco aceitável desta correção.

Nenhuma lógica de busca, debounce, consulta, filtro, paginação, contadores ou deep-link foi alterada — somente classes visuais dos campos identificados. `npx tsc --noEmit`, `npm run build` e `git diff --check` PASS; `eslint` comparado à baseline (HEAD original, via stash) nos 3 arquivos de código tocados: zero diagnósticos novos atribuíveis a esta entrega (o único delta pré-existente, +1 `set-state-in-effect` em `app/simulados/[id]/editar/page-client.tsx`, já pertence à Sprint de Questões anterior, não a esta). Homologação visual em navegador pendente. Nenhuma migration foi criada ou alterada. Nenhuma migration foi executada. Sem commit, push ou deploy.

## 24/09/2026 — Sprint de Questões: seletor de Assunto pesquisável em Tópicos + filtro dependente de Tópico

- **Ajuste 1 (`/topicos`):** os dois seletores de Assunto da tela ("Novo tópico" e "Filtrar por assunto", ambos ligados ao mesmo estado `subjectId`) usavam `SimpleSelectDropdown`, um dropdown local sem campo de busca — não permitia digitar para localizar um assunto. Corrigido substituindo as duas ocorrências por `SearchableSelect` (`app/components/ui/SearchableSelect.tsx`, `dark`), o mesmo componente compartilhado já usado por `/assuntos` para o seletor de Disciplina — nenhum componente novo criado. `SimpleSelectDropdown` permanece intacto e continua servindo a Disciplina desta mesma tela.
- **Ajuste 2 (filtro de Tópico em Questões):** novo filtro `Tópico`, posicionado imediatamente após `Assunto`, adicionado em três telas com barra de filtros e Assunto real: Banco de Questões (`/questoes`, cobre também a view "Fila de publicação"), Revisar Questões (`/questoes/revisar`) e o modal de seleção de questões do Simulado (`/simulados/[id]/editar`). `questions` não tem `topic_id` — o filtro traduz `evaluated_topics` (nomes) para os ids reais de `topics` por comparação normalizada, restrita ao(s) assunto(s) da própria questão; nenhuma migration foi necessária. O filtro depende do(s) assunto(s) selecionado(s) (multi-select preservado nas três telas): fica desabilitado sem assunto, mostra apenas tópicos do(s) assunto(s) ativo(s), e um `useEffect` remove do estado qualquer tópico que deixe de pertencer aos assuntos selecionados (troca ou limpeza de assunto). Participa como predicado real da listagem (`AND` com busca/disciplina/assunto/banca/órgão/ano/dificuldade/status, incluindo os filtros recentes "Anuladas no Banco" e "Anuladas em Simulados") e dos contadores por faceta já existentes. Detalhes completos: `docs/INDICE_FUNCOES_SISTEMA.md`, seções 2.1/2.2/5.1.3.
- **Arquivos alterados:** `app/topicos/page-client.tsx`; `app/questoes/page.tsx`, `app/questoes/page-client.tsx`; `app/questoes/revisar/page.tsx`, `app/questoes/revisar/page-client.tsx`; `app/simulados/[id]/editar/page-client.tsx` (novo prop opcional e retrocompatível `disabled` em `DarkMultiDropdown`, usado apenas pelo novo filtro de Tópico). Nenhum outro consumidor de `DarkMultiDropdown`/`SimpleSelectDropdown`/`SearchableSelect` teve comportamento alterado.
- **Validação:** `npx tsc --noEmit` PASS; `npm run build` PASS; `git diff --check` PASS. `eslint` nos 6 arquivos alterados comparado ao baseline (stash/pop dos mesmos arquivos): +2 `no-explicit-any` (props/param `any[]` que espelham exatamente os irmãos já existentes na mesma assinatura — `subjects`/`disciplines`/`boards`/`question` já são `any[]`/`any` sem supressão neste arquivo), +3 `set-state-in-effect` (os três `useEffect` de limpeza do Tópico dependente, exigidos pela própria regra funcional pedida, mesmo idiom já usado em `showInspirationBoardFilter`), +2 `exhaustive-deps` (mais um `.join(",")` no mesmo array de dependências que já tinha vários), +2 avisos cosméticos de "unused eslint-disable" em `jsx-a11y/no-autofocus` (mesmo padrão inofensivo já presente em 4 dropdowns irmãos). Nenhuma outra regra regrediu; `no-unused-vars` sem alteração. Testes automatizados Playwright não executados nesta Sprint (fora do pedido; ver relatório da tarefa).
- **Continuação (25/09/2026) — refinamento visual pós-homologação manual:** dois ajustes exclusivamente visuais, sem tocar em lógica de filtro. (1) O campo de busca do `SearchableSelect` (`dark`) tinha um retângulo interno destoante (`bg-white/[0.06]` com borda/`rounded-xl` próprios); removido esse wrapper no ramo `dark` do componente compartilhado — afeta também `/assuntos`, `/admin/alunos/[id]`, `/admin/raio-x-provas`, `/simulados`, todos já no mesmo padrão dark premium; o ramo claro não foi tocado. (2) O grid das barras de filtro (Banco de Questões, Revisar Questões e o modal do Simulado) separou a busca textual em linha própria e mais larga (`grid md:grid-cols-2`), movendo Disciplina/Assunto/Tópico/Banca para a linha seguinte, eliminando o filtro que ficava sozinho na última linha. Arquivos: `app/components/ui/SearchableSelect.tsx`, `app/questoes/page-client.tsx`, `app/questoes/revisar/page-client.tsx`, `app/simulados/[id]/editar/page-client.tsx`. `npx tsc --noEmit`, `npm run build` e `git diff --check` PASS; `eslint` comparado à baseline anterior: zero diagnósticos novos. Homologação visual em navegador pendente (ver relatório da tarefa).
- Nenhuma migration foi criada ou alterada. Nenhuma migration foi executada. Sem commit, push ou deploy — aguardando autorização.

## 21/09/2026 — Fechamento técnico e homologação de produção — setembro/2026

Esta seção consolida o fechamento de uma sequência de fases de reconciliação, homologação e consolidação de infraestrutura. Permite que uma futura IA ou desenvolvedor entenda o estado atual sem reconstruir a conversa original. As entradas cronológicas abaixo permanecem como registro histórico correto no contexto em que foram escritas; esta seção descreve o estado final.

**Reconciliação main + Hotmart:** a branch técnica `reconcile/main-hotmart` (0 commits à frente de `main` na auditoria final) e a linha `hotmart-homologacao` foram auditadas arquivo a arquivo e commit a commit. Todo código Hotmart legítimo (`app/lib/server/hotmart/`, `app/api/webhooks/hotmart/`, `app/api/admin/hotmart/`, migrations `20260828110000` e `20260830120000`) já está presente e commitado em `main`. O cluster G5 (helper alternativo de recálculo, rota alternativa de reconciliação, migration alternativa sobre `simulado_results.pending_reconciliation_at`) permanece quarentenado, nunca aplicado ao banco — confirmado por leitura direta do schema operacional (`simulado_questions.pending_reconciliation_at` existe com índice; `simulado_results.pending_reconciliation_at` não existe). Backup externo de preservação: `D:/Projetos_Software/estudotop-reconciliation-backup-20260916/` (mantido, não deletado).

**Localhost:** `D:/Projetos_Software/estudotop-simulados/Sistema/` é a única worktree funcional, branch `main`, sincronizada com `origin/main`. As worktrees `main-worktree`, `reconcile-worktree`, `recovery-worktree` e a worktree órfã de agente foram removidas (`git worktree remove`/`prune`); não restam pastas duplicadas do projeto. `npx tsc --noEmit` e `npm run build` aprovados no fechamento.

**GitHub:** branches locais e remotas temporárias removidas após auditoria de ancestralidade (`git rev-list --left-right`/`merge-base --is-ancestor` contra `main`, não apenas contagem de commits à frente): `hotmart-homologacao`, `reconcile/main-hotmart`, `fix/recovery-self-service`, `worktree-agent-*` e as branches `backup/pre-reconcile-*`/`backup/reconcile-*` (locais e remotas). `origin` mantém apenas `main`. Nenhuma delas continha conteúdo legítimo ausente de `main` — todas eram ancestrais de `main` ou de commits já auditados.

**Vercel:** Production Branch `main`, domínio `https://simulados.estudotop.com.br` associado ao ambiente Production. Verificação desta fase feita sem CLI/MCP da Vercel disponível na sessão; confirmação de painel feita manualmente pelo responsável do projeto.

**Supabase:** projeto operacional único `estudotop-simulados` (ref `uphqihoqzwqjzmsimaug`) — confirmado que `Sistema/.env.local`, a anon key e a service-role key pertencem a esse projeto (sem imprimir segredos). O projeto de testes automatizados `estudotop-simulados-playwright` (ref `atvymqcnmlkmumgcsuwh`, criado 17/09/2026) continha somente dados sintéticos (admin sintético `admin-test-*@example.invalid`, fixtures de taxonomia genéricas, zero alunos, zero Jornadas/Eventos/Hotmart reais) e foi **excluído manualmente pelo responsável do projeto** no painel Supabase, após gate de segurança aprovado nesta sessão. Infraestrutura genérica de testes automatizados (Playwright, `.env.test.example`) continua existindo no código; não há mais projeto Supabase TEST permanente associado.

**Nova política operacional:** a partir deste fechamento, `main` é a branch padrão de desenvolvimento; branch/worktree separada passa a ser exceção reservada a alterações excepcionalmente arriscadas, mediante discussão prévia e decisão explícita do responsável. Detalhes: `docs/01-POLITICA-GIT.md`, Seção 7.1 (GIT-007A).

**Homologação funcional de produção — Jornada + Simulado:** fluxo ponta a ponta validado (matrícula administrativa, cronograma individual, liberação de Simulado, pause/resume, tentativa real, resposta, conclusão, resultado, TopCoins, bloqueios de acesso, preservação histórica) na Jornada QA `6ccf1499-dd75-4280-833e-9bdfaeab24c5` (matrícula `f04f487e-ff71-4c39-9a36-fd938f32eddd`, estado final `paused`). Resultado: 1 questão, 1 acerto, score 100%, TopCoins gerados conforme regra, nenhum e-mail inesperado, nenhuma duplicação, nenhum 5xx. Pause/resume não envia e-mail, não recria cronograma/matrícula, preserva IDs, não cria attempt/result/TopCoins e não estende `expires_at`. A Jornada QA é histórica/controlada; não fazer hard-delete de `student_jornadas` para limpeza. Detalhes: `docs/Sprint-jornadas.md`.

**Homologação funcional de produção — Evento de Simulado:** fluxo validado (criação do Evento, Simulado dedicado, participante controlado, tentativa, resposta, conclusão, resultado) no Evento QA `79ab40bc-1f19-40ed-90cc-c3207245becb`. Resultado: 1 acerto, score 100%, `result_policy = blocked` respeitado (resultado permaneceu oculto), dashboard coerente, nenhuma duplicação, nenhum e-mail inesperado, nenhum 5xx. TopCoins não foram gerados na conclusão — comportamento confirmado do código: em Evento, TopCoins são sincronizados no fluxo de liberação de resultado, não na submissão, quando `result_policy` está bloqueado. Estado final do Evento QA: `archived`, histórico preservado. Detalhes: `docs/Sprint-evento-de-simulado.md`.

**Homologação funcional de produção — Hotmart:** webhook oficial `https://simulados.estudotop.com.br/api/webhooks/hotmart`, `HOTMART_ENVIRONMENT=production`, `HOTMART_HOTTOK` configurado em Production (valor nunca registrado). Autenticação validada (sem header/segredo → 401; payload autenticado → processado). Mapeamento real: produto `57912595-ba4b-02e0-8c72-71cb71e13136` ("Marketing Digital do Zero") → Jornada `3d618a08-7259-467e-8211-9cbf72b2e250`. Transação QA `PROD-QA-HOTMART-20260920-090141` (conta `maura@estudotop.com.br`, ativa, sem matrícula/transação prévia conflitante):
- **Concessão:** HTTP 200, `processing_status = processed`; 1 `hotmart_webhook_event`, 1 `hotmart_transaction`, 1 `student_jornadas` (`access_origin = hotmart`), 3 `student_jornada_simulados`, 1 e-mail de acesso; 0 attempts/results/TopCoins; nenhuma cobrança ou cliente real afetado.
- **Idempotência:** reenvio do mesmo `external_event_id` → HTTP 200, `duplicate = true`, `delivery_count` 1→2, mesma transação/matrícula/cronograma, nenhum segundo e-mail, nenhum efeito comercial duplicado.
- **Reversão:** evento `PURCHASE_REFUNDED` na mesma transação → HTTP 200, `processing_status = blocked_financial`, `commercial_block_reason`/`commercial_blocked_at` preenchidos corretamente, histórico preservado, nenhuma duplicação, nenhum dado real removido, nenhum 5xx.

**GATE FINAL HOTMART: HOMOLOGADO EM PRODUÇÃO.** Detalhes completos, incluindo o comportamento funcional descoberto (matrícula manual com `access_origin` diferente de `hotmart` pode ser atualizada pelo fluxo `grantJornada` se a mesma pessoa for usada como compradora — por isso homologações devem usar conta QA sem matrícula conflitante): `docs/Sprint-integracao-hotmart.md`.

**Testes/qualidade (fatos históricos relevantes):** suíte Playwright completa da reconciliação, 773/773 PASS; TypeScript e build PASS em todas as fases; testes específicos de segurança/Hotmart/IA PASS nas fases correspondentes. Fechamento local final: `tsc` PASS, `build` PASS, working tree limpa antes desta atualização documental. Lint global não está integralmente limpo — débito técnico preexistente permanece documentado nas entradas cronológicas correspondentes (não declarado como resolvido aqui).


## 19/09/2026 - Correção cirúrgica: bug de criação de Jornada em produção

- Encontrado durante a homologação read-write controlada em produção (Fase 7F-B2-C): `POST /api/admin/jornadas` persistia a Jornada corretamente no banco, mas retornava HTTP 500 `{"ok":false,"message":"status is not defined"}` ao chamador. Causa: `app/api/admin/jornadas/route.ts` chamava `logAdminAction({ ..., metadata: { status } })` referenciando uma variável `status` que nunca existe no escopo dessa função (a Jornada é criada com `status: "draft"` fixo no `insert`, sem variável local — resquício aparente de cópia da rota de Simulados, que tem `status` como variável). O `ReferenceError` ocorre depois que o `insert` já foi confirmado com sucesso (`data.id` presente), então o admin via erro genérico mesmo com a Jornada já criada.
- Correção: `metadata: { status: "draft" }`, refletindo o valor real e único gravado nesse fluxo. Nenhuma outra linha alterada.
- Teste novo `tests/jornada-admin-create.spec.ts` (2 casos, carrega a rota real via `ts.transpileModule`/`vm`, mesmo padrão de `tests/context-attempt-limits.spec.ts`): confirma criação bem-sucedida (201, id retornado) e que o metadata do log de auditoria reflete `status: "draft"` sem lançar exceção. Confirmado manualmente que os dois casos falham (500) reintroduzindo o bug antes de aplicar a correção definitiva.
- `npx tsc --noEmit` e `npm run build` limpos. Suíte local relevante (`context-attempt-limits.spec.ts` + `jornada-admin-create.spec.ts`, 19 casos) verde. `eslint` nos dois arquivos tocados: 1 diagnóstico pré-existente em `app/api/admin/jornadas/route.ts:37` (`normalizeScope(body: any)`), não relacionado a esta correção, não introduzido por ela — mantido como débito técnico conhecido.
- Nenhuma migration criada ou alterada. Nenhuma alteração de schema. Nenhuma escrita em produção nesta correção (a reprodução usou apenas a rota carregada em sandbox local com Supabase mockado, nunca o banco real). Commit local único preparado; push pendente de autorização.

## 18/09/2026 - Fase 6B.6-F: rerun integral final — Fase 6B encerrada

- Suíte Playwright completa reexecutada contra o Supabase de teste descartável, após todas as correções das Fases 6B.6-A a 6B.6-E: **773 total, 773 passed, 0 failed, 0 skipped, 0 flaky/retried** (100% PASS). Total efetivo diferente do baseline de 772 da Fase 6B.5 porque a 6B.6-D separou semanticamente o cenário "sem dificuldade" em um teste dedicado (+1 teste).
- Ambiente confirmado antes e durante a execução: `.env.test.local` presente e aprovado pelo guard; `TEST_AI_MODE=fake` ativo e repassado ao servidor; `OPENAI_API_KEY`/`RESEND_API_KEY` sempre zeradas no processo do servidor guardado; `.env.local` operacional nunca carregado; `reuseExistingServer: false`; admin sintético acessível; `storageState` de sessão browser disponível e ignorado pelo Git. Porta 3000 novamente ocupada por processo externo (não encerrado); execução realizada em `PLAYWRIGHT_PORT=3100`, sem reaproveitar servidor existente.
- Zero chamadas externas reais confirmadas no log completo: nenhuma menção a `api.openai.com`, nenhum `resend.emails.send` real, nenhuma tentativa a domínio Hotmart ou reCAPTCHA reais.
- Auditoria de resíduos pós-suíte: zero linhas prefixadas por run (`QA %`, `6b4aifake%`, `QA-6B3%`) em `disciplines`, `subjects`, `exam_boards`, `questions`, `topics`, e verificação adicional em `students`, `jornadas`, `simulados`, `simulado_events`. Dados permanentes legítimos confirmados intactos: disciplina "Raciocínio Lógico", assunto "Tabela Verdade Lógica", banca "FGV", topics "Tabela Verdade"/"Lógica Proposicional", 1 admin sintético ativo.
- `npx tsc --noEmit` e `npm run build` limpos. `eslint` nos arquivos tocados por todas as Fases 6B: limpo (zero diagnósticos novos), consistente em toda a reconciliação. Um `npm run lint` de todo o repositório mostra débito pré-existente relevante (ex.: `app/simulados/page.tsx`, `app/simulados/[id]/editar/page-client.tsx`, `app/simulados/[id]/preview/page-client.tsx`, `scripts/test-recaptcha-thresholds.cjs`) confirmado via `git log` como anterior a qualquer commit desta reconciliação (recursos de Simulados/reCAPTCHA não relacionados a Hotmart/6B) — mantido como débito técnico conhecido, sem refatoração, mesma decisão já registrada na Fase 5B.6 para o lint pré-existente do painel de Questões.
- **Fase 6B encerrada.** O ambiente de integração de testes (guard anti-produção, admin sintético, fixtures com cleanup determinístico, sessão browser real, isolamento de IA determinístico) está seguro e reprodutível: 773/773 testes passam de ponta a ponta contra o Supabase de teste descartável, sem qualquer chamada externa real.
- Nenhuma migration criada; nenhuma alteração de produção; nenhum push; nenhum deploy. A integração desta branch técnica (`reconcile/main-hotmart`) com `main` permanece como fase separada, não iniciada, pendente de autorização explícita.

## 18/09/2026 - Fase 6B.6-E: endurecimento do cleanup do smoke de IA

- `scripts/smoke-test-ai-fake.cjs`: o try/finally que garante `fixtures.cleanup()` agora envolve a fixture criada E tudo que roda depois dela (carregamento dos módulos reais via `load()`, montagem do handler, execução do smoke e suas asserções — extraídos para `runSmokeAgainstFixtures`), não apenas a chamada final da rota. Antes, uma exceção durante `load()` (import quebrado, erro de compilação, dependência inesperada) deixava a fixture já criada órfã no Supabase de teste. O guard (`assertSafeSupabaseTestEnvironment`) continua executando antes de qualquer criação de fixture, inalterado.
- Uma falha no próprio `cleanup()` nunca mascara o erro original do smoke: é capturada localmente, registrada via `console.error` (visível), e não é relançada — o erro original (se houver) continua se propagando normalmente.
- Cobertura local sem rede: `tests/helpers/test-smoke-ai-fake-cleanup.test.cjs` (novo, `npm run test:ai-fake-smoke-cleanup-unit`, 4/4) carrega o script real (sem modificá-lo) em um contexto vm isolado e prova: cleanup roda mesmo com falha logo no primeiro `load()`; cleanup roda mesmo com falha no último `load()`; cleanup NÃO é tentado quando a própria criação da fixture falha (nada a limpar); uma falha de cleanup fica visível e não substitui o erro original.
- Caminho feliz confirmado contra o Supabase de teste real: `npm run test:ai-fake:smoke` (2 execuções consecutivas) — mesmo resultado de antes da mudança (200/ok=true/questionCount=1/boardResolved=true), zero resíduo prefixado por run em ambas, topics permanentes "Tabela Verdade"/"Lógica Proposicional" preservados.
- Nenhum código de produção alterado; nenhuma regra alterada.
- Validado também: `test:ai-fake-unit` 12/12, `test:guard` 48/48, `test:auth-unit` 21/21, `test:fixtures-unit` 10/10; `tsc --noEmit` limpo; `npm run build` limpo; eslint limpo; busca por segredos sem ocorrências. Suíte completa de 772 testes não executada nesta fase.

## 18/09/2026 - Fase 6B.6-D: fechamento dos 2 problemas remanescentes do question-bank

- "cadastro normal, persistência e preview": o preview agora abre `/questoes/[id]/preview` em um `browser.newContext({ storageState })` autenticado com a sessão real do admin sintético, reutilizando integralmente `tests/helpers/test-browser-auth.cjs::prepareTestBrowserState` (Fase 6B.3) — sem mecanismo paralelo, sem token/cookie fabricado, sem `if TEST` em produção. Confirmado: renderiza sem redirecionar para `/login`, mostra o enunciado e as alternativas esperadas. Achado adicional, corrigido junto por ser a mesma causa (asserção desatualizada mascarada pela falta de sessão): a checagem antiga esperava que a resposta correta ficasse oculta ("modo aluno"); `/questoes/[id]/preview` é, desde o baseline, uma ferramenta de "Conferência interna" do admin que mostra deliberadamente a alternativa correta — a asserção passou a confirmar essa exibição, em vez de sua ausência.
- "validações de enunciado e alternativas": o cenário "sem dificuldade" foi removido da lista de casos inválidos e substituído por um teste dedicado (`sem difficulty_level usa classificacao automatica`) que valida positivamente a regra real: a API aceita a ausência de `difficulty_level`, chama `predictDifficultyAI` e persiste o nível retornado — determinístico (`3`) sob `TEST_AI_MODE=fake`, sem depender de OpenAI real.
- Nenhuma regra de produção alterada; nenhum arquivo de produção tocado; nenhum bug funcional encontrado — ambos os casos eram testes desatualizados desde o baseline do projeto, agora alinhados ao comportamento real e documentado.
- Validado: question-bank.spec.ts completo (5/5 PASS — 4 cenários anteriores + o novo teste dedicado); import-ai (4/4) e master-registrations (3/3) sem regressão; os três arquivos juntos com `admin-preview.smoke.spec.ts` (15/15); guard 48/48; auth 21/21; fixtures/browser 10/10; AI fake 12/12; `tsc --noEmit` limpo; `npm run build` limpo; eslint limpo; busca por segredos sem ocorrências; `storageState` permanece ignorado pelo Git; auditoria de resíduos confirma zero linhas prefixadas por run e os topics permanentes "Tabela Verdade"/"Lógica Proposicional" preservados intactos.

## 18/09/2026 - Fase 6B.6-C: fixtures de integração para o contrato de questões (categoria D da 6B.5)

- Corrigidos exclusivamente os payloads de teste das 7 falhas de fixture identificadas na Fase 6B.5: `import-ai.spec.ts` (2), `question-bank.spec.ts` (4) e `master-registrations.spec.ts` (1). `evaluated_topics` (array não vazio) é exigido por `/api/admin/questions` e `/api/admin/questions/import/save` desde o commit de baseline do projeto — validado antes de enunciado/alternativas/qualquer outra regra — e nenhum desses specs jamais o enviava. `master-registrations.spec.ts` também não enviava `year`, e sua questão auxiliar tinha apenas 2 alternativas para `question_type: "multiple_choice"` (mínimo 4): corrigido para `true_false` (regra vigente inalterada), único ajuste além dos dois campos citados na causa raiz original.
- Nenhuma regra de produção alterada, relaxada ou removida; nenhum arquivo de produção tocado.
- **Dois problemas novos e distintos, expostos apenas depois de corrigido o mascaramento por evaluated_topics, permanecem intencionalmente não corrigidos (fora do escopo desta fase):** (1) `question-bank.spec.ts` "cadastro normal... preview" — a navegação a `/questoes/[id]/preview` não usa sessão de navegador autenticada (gap já documentado na Fase 6B.2, "Preview exige cookies/sessão browser e permanece pendente"), redirecionando para `/login`; (2) `question-bank.spec.ts` "validações..." cenário "sem dificuldade" — a API atual preenche `difficulty_level` ausente automaticamente (`predictDifficultyAI`, existente desde o baseline), então esse cenário sempre deveria esperar sucesso, não bloqueio; o teste presume o contrário. Nenhum dos dois é bug de produção.
- Efeito automático esperado e aceito: os `topics` "Tabela Verdade"/"Lógica Proposicional" foram criados (trigger de banco + upsert em `import/save`) sob o assunto persistente e nunca-limpo "Tabela Verdade Lógica", já compartilhado e reutilizado por ambos os specs desde antes desta fase — mesmo padrão de permanência já usado para essa disciplina/assunto/banca; não é resíduo novo, não removido manualmente.
- Flaky "TypeError: fetch failed" (observação E da 6B.5, em `master-registrations`): não reapareceu em nenhuma das execuções desta fase (isolada, arquivo completo, três arquivos juntos).
- Validado: os 3 specs isolados e juntos (12 passed, 2 failures são os dois problemas novos documentados acima — nenhuma falha de evaluated_topics/year remanescente); guard 48/48; auth 21/21; fixtures/browser 10/10; AI fake 12/12; `tsc --noEmit` limpo; `npm run build` limpo; eslint limpo; busca por segredos sem ocorrências; auditoria de resíduos confirma zero linhas remanescentes prefixadas por run (`QA %`) nas 5 tabelas verificadas.

## 18/09/2026 - Fase 6B.6-B: alinhamento dos 2 testes desatualizados (categoria A da 6B.5)

- `journey enrollment sends and tracks...`: alinhado à consolidação de e-mails na matrícula em Jornada (3557a8d, 17/07/2026 — ver "E-mail consolidado na matrícula em Jornada" acima). A rota de matrícula não usa mais `simuladoReleasedTemplate` (verificado `not.toContain`); usa os templates consolidados `pendingStudentJornadaConsolidatedTemplate`/`approvedStudentJornadaConsolidatedTemplate`, envio em segundo plano via `after()` e a variável de erro atual `consolidatedEmailError`. `simuladoReleasedTemplate` continua protegido para liberações posteriores pelo outro teste do mesmo arquivo (via `completeSimuladoAttempt`). O card de reenvio (`ResendEmailCard`, `eyebrow="Simulado liberado"`) substitui a checagem textual antiga "Simulado —".
- `student simulados exclude cancelled journeys...`: alinhado à extração da conclusão de tentativa para `lib/server/simuladoAttemptCompletion.ts::completeSimuladoAttempt` (5309360, já em `origin/main`), reutilizada pelo cron de timeout. A rota de submit agora é verificada por delegação (import + chamada) e por NÃO duplicar a transição de status; a transição em si, o avanço de `order_number`, a liberação do próximo simulado e o envio de `simuladoReleasedTemplate` são verificados no serviço compartilhado.
- Nenhuma regra de produção alterada; nenhum código de produção tocado. Categoria D (7 fixtures) da Fase 6B.5 permanece intencionalmente não tratada.
- Validado: os 2 testes-alvo (PASS); arquivo completo `student-account-integrity.spec.ts` (14/14); guard 48/48; auth 21/21; fixtures/browser 10/10; AI fake 12/12; `tsc --noEmit` limpo; `npm run build` limpo; eslint limpo; busca por segredos sem ocorrências.

## 18/09/2026 - Fase 6B.6-A: correção das 5 fragilidades da suíte (categoria B da 6B.5)

- Corrigidas exclusivamente as 5 falhas classificadas como fragilidade de teste (categoria B) na Fase 6B.5: `active-attempt-metric.spec.ts` (rótulo "Realizando"), `event-operations.spec.ts` (status-job), `event-ranking-pdf.spec.ts` (capa do ranking) e `professor-exam-pdf.spec.ts` (response shape) por CRLF/LF; `student-account-integrity.spec.ts` (metadata do reenvio de código) por sintaxe de objeto desatualizada.
- CRLF: normalizado com `.replace(/\r\n/g, "\n")` no helper `read()` (padrão já usado em `tests/dropdown-standardization.spec.ts`) de `event-operations.spec.ts` e `professor-exam-pdf.spec.ts`; em `event-ranking-pdf.spec.ts`, aplicado no ponto de chamada específico, seguindo o padrão já existente no próprio arquivo (teste vizinho na mesma suíte já normalizava dessa forma). Nenhum arquivo de produção teve seus finais de linha alterados.
- Asserções estruturais reescritas para validar comportamento atual sem depender de forma sintática antiga: "Realizando" agora verifica label e tooltip dentro da mesma entrada do array de status (`{ label: "Realizando", ..., title: "..." }`), não mais um atributo JSX; o teste de reenvio de código agora verifica separadamente, dentro do mesmo objeto `metadata`, que o spread `...confirmation.metadata` preserva a metadata anterior e que `source: "invalid_code_resend"` é atribuído.
- Nenhum comportamento de produção foi alterado; nenhum código de produção foi tocado. Categorias A (2) e D (7) da Fase 6B.5 permanecem intencionalmente não tratadas nesta fase.
- Validado: os 5 testes-alvo (PASS), os 5 arquivos completos onde houve alteração (169 passed; as 2 falhas remanescentes são exatamente as categorias A já conhecidas, intactas), guard 48/48, auth 21/21, fixtures/browser 10/10, AI fake 12/12, `tsc --noEmit` limpo, `npm run build` limpo, eslint limpo nos 5 arquivos, busca por segredos sem ocorrências.

## 17/09/2026 - Fase 6B.4: isolamento de IA para testes

- Ponto único de decisão: lib/server/ai/aiProvider.ts (codigo de producao). TEST_AI_MODE=fake ou fake-error só tem efeito quando o MESMO processo do servidor Next ja foi aprovado pelo guard Supabase de teste — tests/helpers/next-test-env.cjs marca globalThis.__ET_TEST_SUPABASE_ENV_APPROVED__ = true somente apos assertSafeSupabaseTestEnvironment() aprovar, antes de qualquer rota carregar. O provider nunca importa nada de tests/; le apenas essa flag, entao producao (que nunca carrega o preload) nao pode ativar o fake por acidente mesmo com a variavel definida.
- Cobertos pelo fake: app/api/admin/questions/import/analyze/route.ts e analyze-batch/route.ts (chamada de chat completion, antes um fetch direto a api.openai.com, agora via requestChatCompletion) e lib/utils/question-difficulty-ai.ts (predictDifficultyAI/predictDifficultyAIBatch, cliente OpenAI agora instanciado sob demanda em vez de no carregamento do modulo — evita `new OpenAI()` lancar quando OPENAI_API_KEY fica vazia no processo de teste). Fora do escopo desta fase (nao tocados, nao atingidos pelos specs de import-ai/question-bank): explain, generate-ai, [id]/variations, [id]/detect-evaluated-topics e as rotas de exam-analyses.
- Fake determinístico: importacao retorna uma questao sintetica valida (multiple_choice, 4 alternativas, uma com is_correct=true, difficulty_level=3); classificacao de dificuldade retorna sempre nivel 3 (fixo, dentro do dominio 1-5). TEST_AI_MODE=fake-error simula falha da IA sem nenhuma chamada de rede.
- Defesa contra escape de rede: tests/helpers/next-test-env.cjs (mesmo preload do guard, carregado apenas no webServer de teste) substitui o fetch global do processo do servidor para lançar antes de qualquer requisicao real a *.openai.com quando TEST_AI_MODE esta ativo — nao depende de page.route() (que nao intercepta fetch feito pelo servidor Next).
- TEST_AI_MODE entra no allowlist de tests/helpers/supabase-test-environment.cjs (aceito em .env.test.local via FILE_ENV_NAMES, repassado ao processo do servidor Next via createNextTestEnvironment) sem participar da checagem de identidade do projeto Supabase.
- Validacao local sem rede: npm run test:ai-fake-unit, 12/12 (guard antes da ativacao, producao/default inalterados, estrutura fake valida, dificuldade fake no dominio, erro simulado sem fetch, chamada real preservada fora do modo fake, sem necessidade de OPENAI_API_KEY, mensagem de erro sem segredos, determinismo). Guard 48/48 (4 novos: passthrough de TEST_AI_MODE, aceitacao no arquivo, aprovacao do processo + bloqueio de rede, ausencia de efeito sem a variavel). Auth 21/21 e fixtures/browser 10/10 inalterados.
- Smoke real autorizado (scripts/smoke-test-ai-fake.cjs): executa app/api/admin/questions/import/analyze-batch/route.ts real, em processo (mesmo padrao de scripts/smoke-test-admin.cjs), com TEST_AI_MODE=fake, Auth real do admin sintetico e leitura real restrita a exam_boards/questions/question_alternatives/profiles/auth.user no Supabase de teste. Fixture minima por runId (test-domain-fixtures.cjs) fornece a banca usada para resolver exam_board_id de verdade; resposta 200/ok=true com 1 questao, board resolvido, zero eventos de auditoria, cleanup completo sem residuos. Nenhuma chamada a OpenAI ocorre (o caminho fake nunca alcanca fetch).
- Typecheck, build (mesmas paginas) e lint dos arquivos alterados aprovados. Quatro usos preexistentes de `any` em analyze/route.ts e analyze-batch/route.ts (fora dos trechos alterados) permanecem como debito tecnico conhecido, sem refatoracao nesta fase.
- Nao executado: suite Playwright completa, os sete testes antigos, homologacao Hotmart, qualquer chamada real a OpenAI, migration, push ou deploy. `.env.test.local` nao foi alterado (TEST_AI_MODE so foi usado inline pelos testes/smoke desta fase).

## 17/09/2026 - Fase 6B.3: fixtures minimas e sessao browser admin

- Auditoria: helpers antigos reutilizam Raciocinio Logico/Tabela Verdade Logica/FGV e cleanup por prefixo. O smoke novo nao usa esse caminho: tests/helpers/test-domain-fixtures.cjs cria exatamente disciplina, assunto, banca, questao draft com dificuldade 3, vinculo question_subjects e duas alternativas. Nomes QA 6B3 por runId; UUIDs deterministas por run/entidade permitem reuso idempotente. Sem topicos avaliados, IA, aluno, professor, Jornada, Evento ou Simulado.
- Guard antes de construir cliente e em cada operacao; ambiente nao pode mudar durante o run. Cleanup em ordem inversa, somente IDs registrados em memoria mais igualdade de campo de propriedade do run; sem LIKE ou delecao ampla. Duas chamadas consecutivas de create e cleanup verificadas. Conferencia por IDs nas seis tabelas e por subject_id em topics retorna zero residuos; admin permanece.
- tests/helpers/test-browser-auth.cjs realiza signInWithPassword com publishable/anon key pelo cliente SSR, valida usuario remoto e profile admin ativo, e transforma os cookies oficiais em storageState para 127.0.0.1. Nenhuma service role vai ao browser. Estado local em test-results/browser-auth/admin.json, com verificacao de git check-ignore antes de salvar; sessao normal, senha e chaves nunca registradas em logs ou Git.
- npm run test:preview executa somente tests/question-bank/admin-preview.smoke.spec.ts com playwright.preview.config.ts: servidor novo na porta 3103, dotenv operacional bloqueado, sem reuse, traces, video ou screenshots. Login via SDK e cookies reais; /disciplinas exibe a fixture, /questoes/[id]/preview responde 200 e mostra enunciado/alternativas; apos remover cookies, acesso redireciona a /login. Navegador permite somente origem local e Supabase autorizado; preload preview-test-env.cjs bloqueia fetch externo no servidor. Nenhuma chamada OpenAI e nenhum mock de IA.
- Escritas diretas de dominio: disciplines, subjects, exam_boards, questions, question_subjects, question_alternatives (insercao e cleanup). topics sem registros do run. Logs inevitaveis do AppShell: user_sessions observado; autenticacao tambem pode emitir security_event_logs. Efeitos automaticos autorizados de criacao/exclusao da questao: question_code_pool e question_public_code_seq; sem SQL manual no pool, setval ou restart. Codigos devolvidos ficam disponiveis e eventual avanco da sequence nao e revertido.
- Validacao: guard 44/44, auth 21/21, fixtures/browser locais 10/10; smoke Chromium minimo aprovado. Typecheck, lint dos seis arquivos JS/TS novos e build (112 paginas) aprovados; build com credenciais ficticias e rede externa bloqueada. Nenhum dado real copiado, migration, push ou deploy; sete testes antigos, suite completa, OpenAI mock e homologacao Hotmart continuam fora do escopo.

## 17/09/2026 - Fase 6B.2: autenticacao administrativa sintetica (validada no Supabase descartavel)

- Infraestrutura test-only preparada para exatamente um admin persistente no Supabase descartavel: scripts/setup-test-admin.cjs, executado somente por chamada explicita (npm run test:admin:setup). Busca apenas o e-mail sintetico configurado, cria se ausente, confirma o e-mail e garante profiles.id igual ao Auth, role admin e is_active true. Reexecucao reutiliza o usuario e preserva profile ja correto; nao redefine a senha de usuario existente nem cria registros de dominio. Nenhum dado identificador e registrado no Git.
- TEST_ADMIN_EMAIL (endereco sintetico em example.invalid) e TEST_ADMIN_PASSWORD (senha local nao-placeholder, minimo 12 caracteres) sao aceitos em .env.test.local, junto das seis variaveis Supabase obrigatorias. As comparacoes do guard e o bloqueio de dotenv operacional permanecem. Credenciais do admin nao sao repassadas ao servidor Next.
- tests/helpers/test-admin-auth.cjs faz signInWithPassword com anon key; o Bearer vem exclusivamente da sessao de usuario. Service role e restrita ao cliente administrativo Supabase, nunca ao Bearer enviado para a aplicacao. Cache somente em memoria do processo, com novo login quando faltam 60 segundos para expirar ou muda a configuracao; guard revalidado mesmo com cache.
- adminRequest em tests/master-registrations/helpers.ts centraliza GET/POST/PATCH/DELETE, sobrescreve Authorization com o token correto, aceita apenas caminho relativo /api/admin/, bloqueia redirects e omite detalhes de erros de transporte. POST de importacao herda o helper; chamadas diretas de GET/DELETE de cadastros e PATCH de questoes foram centralizadas. Traces de integracao desativados para nao persistir Bearer.
- npm run test:admin:smoke exercita o GET real de /api/admin/exam-boards/search e requireAdmin em processo, com Auth/SELECT reais do projeto autorizado. Somente o logger e substituido por contador em memoria: os casos 401 nao podem escrever security_event_logs nesta fase. O transporte Supabase desse handler permite somente GET de Auth user, profiles e exam_boards; nenhuma fixture de banca e necessaria. Este smoke nao equivale a validar transporte HTTP do Next ou sessao browser.
- Validacoes locais: guard 44/44; autenticacao/helper/smoke com mocks 21/21; TypeScript sem emissao aprovado; lint dos nove arquivos JS/TS alterados aprovado; npm run build aprovado com 112 paginas estaticas, credenciais ficticias, dotenv operacional bloqueado e bloqueio de rede externa (somente IPC local do Turbopack permitido). Diff-check e busca por secrets aprovados. Resultados 401/401/200 desta validacao sao locais com mocks, nao evidencias remotas.
- Execucao real autorizada: .env.test.local gerado do exemplo com credenciais exclusivas do projeto descartavel fornecidas em arquivo externo, pares validados pelo guard, e-mail sintetico e senha aleatoria forte gerados localmente; arquivo ignorado pelo Git. Criado exatamente um auth user com e-mail confirmado e um profile admin ativo. A primeira insercao de profile foi recusada por full_name NOT NULL; acrescentado apenas nome sintetico exigido pela constraint. Reexecucao reutilizou usuario e profile sem alteracoes. Login normal aprovado; handler real retornou 401/401/200 com Auth/SELECT reais. Escritas de provisionamento somente em auth.users e profiles; smoke sem escritas de dominio e auditoria apenas em memoria. Admin permanece como fixture persistente do projeto descartavel. Nenhum acesso ao Supabase operacional.
- Pendencias preservadas: sessao browser para /questoes/[id]/preview (requireAdminPage usa cookies), fixtures de dominio, mock OpenAI, suite completa, sete testes antigos e homologacao Hotmart. Nenhuma migration, push ou deploy.

## 17/09/2026 - Fase 6B.1: guard do ambiente Supabase de testes

- O responsavel informou a existencia de um Supabase descartavel exclusivo de testes, com estrutura equivalente ao operacional e buckets vazios. Esta fase nao consulta nem modifica nenhum banco.
- Integracoes Playwright passam a exigir seis variaveis explicitas e correspondentes: TEST_SUPABASE_URL/ANON_KEY/SERVICE_ROLE_KEY e NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY. O guard compara URL HTTPS canonica (normalizando apenas barras finais) e chaves por hashes SHA-256 com timingSafeEqual; nao depende de decodificacao JWT.
- Somente .env.test.local (ignorado) pode fornecer configuracao por arquivo. .env.test.example contem apenas placeholders, rejeitados pelo guard. Variaveis herdadas divergentes abortam; nenhum segredo e armazenado no Git. Producao nunca pode ser destino da suite destrutiva. O conjunto TEST_SUPABASE_* e a autorizacao fornecida pelo operador: deve pertencer ao projeto descartavel; igualdade local nao comprova remotamente a origem das chaves.
- Guard central em tests/helpers/supabase-test-environment.cjs, aplicado antes do cliente administrativo, cleanup compartilhado e POST HTTP; a configuracao Playwright valida antes de iniciar servidor ou executar testes. webServer nao reutiliza servidor existente e recebe ambiente filtrado. Preload test-only substitui o carregador @next/env no processo Next e seus filhos, impedindo fallback/recarga de .env.local, .env ou outros arquivos operacionais. Dev/build comuns nao recebem esse preload.
- PLAYWRIGHT_LOCAL_ONLY=1 seleciona os 33 specs exclusivamente locais e desabilita webServer; os cinco arquivos com integracao/interface sao excluidos. Mesmo nesse modo o helper recusa criar cliente real. Os testes Node do guard rodam separadamente com npm run test:guard.
- Validacao: 44/44 testes locais do guard aprovados; TypeScript sem emissao e lint dos cinco arquivos JS/TS alterados aprovados; npm run build aprovado (112 paginas estaticas), com credenciais ficticias, dotenv operacional bloqueado e rede externa bloqueada no processo temporario de validacao. Nenhuma integracao Playwright ou chamada Supabase/OpenAI executada. Ajustes no harness temporario permitiram somente o IPC local do Turbopack; nenhum arquivo da aplicacao foi alterado.
- Sem criacao de admin, fixtures, migrations, autenticacao Bearer/storageState, mock de IA ou correcao dos sete testes antigos. O script opcional de homologacao Hotmart permanece fora desta protecao e nao foi executado. Essas pendencias continuam bloqueando a homologacao completa.

## 17/09/2026 — Fase 5B.6: fechamento técnico do delta Hotmart

- Reconciliados core comercial, política interativa de attempts, datas antes de duplicidade, UCODE, catálogos Sandbox/Produção read-only, UI administrativa e first access. Contratos e caminhos: [Sprint Hotmart](Sprint-integracao-hotmart.md) e seção 34 do [índice funcional](INDICE_FUNCOES_SISTEMA.md).
- Detector contextual integrado: ocorrências individuais, “Não é uma imagem”, restauração e `data-image-ref="rejected"`; contador ignora rejeitados. Round-trip HTML validado localmente com persistência simulada, sem banco real. Portal de Tópicos e `onAutoPrepareForQueue` preservados.
- Auditoria: 22 commits exclusivos (incluindo um merge) e 44 entradas locais de Sistema. Resultado: A=5, B=28, C=6, E=5, D=0, F=0. Nenhuma funcionalidade legítima conhecida ficou apenas no inventário antigo; G5 e seu bloco documental permanecem em quarentena.
- `.env.example` recebe somente os três placeholders `HOTMART_PRODUCTION_*` para o catálogo read-only; variáveis existentes e `HOTMART_ENVIRONMENT` preservados.
- **Somente branch técnica `reconcile/main-hotmart`: sem merge na main, push oficial ou deploy.** Migrations não executadas, banco e Vercel intocados. Backups remotos não representam publicação da branch oficial.
- **MERGE FINAL BLOQUEADO pelas 20 falhas 401 previamente registradas.** Causa ainda exige auditoria específica; não atribuída à UI Hotmart. Não corrigidas nesta fase.
- Lint: decisão humana aceita ausência de diagnósticos novos. Dois erros preexistentes em QuestionEditor e um aviso em RichTextEditor permanecem como débito técnico, sem refatoração nesta fase.
- Próximo passo recomendado, não executado: auditoria das 20 falhas 401 + suíte final.

## 16/09/2026 - Histórico da Fase 5A: core comercial na branch técnica

Registro do escopo à época; o fechamento acima atualiza catálogo, UI e detector.

Primeira integração de código Hotmart sobre a base da `main` (branch `reconcile/main-hotmart`, worktree isolada, `main` original intocada). Estratégia híbrida: em vez de merge bruto ou cherry-pick de toda a cadeia de 22 commits exclusivos da branch `hotmart-homologacao`, foi feita mesclagem semântica do commit fundador (`b682ec1`) sobre a arquitetura atual da main, incorporando somente duas correções imediatas indispensáveis dos commits seguintes (`b51b0de`: concorrência/idempotência do processamento de webhook + evento `PURCHASE_PROTEST`; `e254e37`, parcial: validação de data de aprovação em `grantJornada`, sem trazer o recurso de consulta de catálogo do mesmo commit). Não foi trazida a cadeia posterior de catálogo avançado, UI redesenhada ou os commits já classificados como "mescla manual futura" ou "não levar".

**Infraestrutura comercial transportada (Categoria A — exclusiva Hotmart, sem equivalente na main):** `app/lib/server/hotmart/{auth,config,email,history,normalize,processor,refund,types}.ts`, `app/api/webhooks/hotmart/route.ts`, `app/api/admin/hotmart/{route.ts,mappings/[id]/route.ts,recover-emails/route.ts,transactions/[id]/{actions,refund}/route.ts}`, `app/admin/configuracoes/hotmart/{page.tsx,page-client.tsx}` (versão inicial, sem os filtros/dropdowns/lista compacta de Sprints posteriores — fora do escopo desta subfase), `scripts/test-hotmart-unit.cjs`, `scripts/homologate-hotmart-internal.cjs`, migrations `20260828110000_create_hotmart_integration.sql` e `20260830120000_complete_hotmart_admin_workflows.sql` (transportadas como arquivo, **não executadas** — o schema correspondente já existe no banco remoto, verificado por leitura via Supabase MCP antes de qualquer edição).

**Política comercial de attempts aplicada (fechada na Fase 4B):** bloqueio comercial impede novas ações interativas do aluno (`answers`, `behavior`, `owl-help`, `submit` manual, `abandon`) via `assertAttemptCommercialAccess` (`lib/server/studentAssertions.ts`, desenho idêntico ao commit fundador da Hotmart, nunca alterado em 22 commits). O motor central `lib/server/simuladoAttemptCompletion.ts` e os dois chamadores automáticos (`attempts-timeout-job/route.ts`, `scripts/reconcile-expired-attempts.ts`) **nunca** recebem esse guard — continuam encerrando tentativas vencidas mesmo com o acesso comercial bloqueado, para nunca reproduzir o incidente real que motivou a criação do próprio job de timeout (aluna Luciana Cabral Jacinto, ver entrada de 10/09/2026 abaixo). **Achado corrigido nesta fase:** a violação de foco (`focus-violation/route.ts` e o endpoint legado duplicado `[attemptId]/route.ts`) **não** recebeu o guard comercial — decisão explícita, pois a 3ª violação precisa poder desclassificar a tentativa mesmo durante o bloqueio, sob risco de deixá-la presa em `in_progress`; isso diverge deliberadamente do desenho original da Hotmart (que bloqueava essas duas rotas) e foi validado na Fase 4B antes desta implementação.

Resultado (`resultado/route.ts`) permanece com o registro em `simulado_results` intacto no banco, mas a visualização é bloqueada (`EVENT_ACCESS_BLOCKED`/`JORNADA_ACCESS_BLOCKED`) enquanto o acesso comercial da Jornada/Evento de origem estiver inativo — nenhuma linha é apagada, e o acesso volta assim que `access_status`/`status` voltam a `active`. `attempts/route.ts` (criação e retomada compartilham o mesmo endpoint) bloqueia ambas para Evento; para Jornada a checagem de `status`/`expires_at` já existia na main de forma equivalente, sem necessidade de alteração. `jornadas/[id]/route.ts` (student) já tratava `cancelled`/`paused` de forma própria e mais completa que o desenho original da Hotmart — preservado sem alteração. Simulado standalone (sem `event_participant_id` nem `student_jornada_simulado_id`) nunca é afetado por nenhuma dessas checagens.

> **Atualização 01/10/2026:** a expiração por data (`expires_at <= hoje` ou `status = expired`) deixou de ocultar o resultado da Jornada, porque expiração bloqueia a realização e não o histórico. O bloqueio comercial (`paused`/`cancelled`) continua ocultando. Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 9.2.1.

Exclusão administrativa de Jornada com histórico Hotmart (`app/api/admin/jornadas/[id]/route.ts`) passou a responder 409 com mensagem orientando arquivamento antes mesmo de a constraint `on delete restrict` do banco rejeitar a operação com erro bruto.

**Testes:** suíte nova `tests/commercial-access-policy.spec.ts` (21 casos, estrutural, mesmo padrão de `tests/attempt-timeout-completion.spec.ts`) cobre a política acima; regressão completa (`attempt-timeout-completion`, `attempt-transactions`, `context-attempt-limits`, `annulled-question-finish`, `student-journey-access`, `dropdown-standardization`, `simulado-scoring`, `event-representative-attempt`) 223/223 + 21/21 verde; `scripts/test-hotmart-unit.cjs` PASS. `npx tsc --noEmit` limpo; `npm run build` limpo; lint sem diagnóstico novo (todos os achados pré-existentes, confirmados idênticos ao main original antes desta reconciliação).

Nenhuma migration executada. Nenhum dado histórico alterado. `main` original (`d645435`) e a branch `hotmart-homologacao` permanecem intocadas — todo o trabalho ocorreu em `reconcile/main-hotmart`, branch e worktree isoladas. Nenhum commit foi pushado. Detalhes completos: `docs/Sprint-integracao-hotmart.md`.

## 10/09/2026 — Encerramento compulsório por tempo esgotado

Origem: investigação forense do caso real da aluna Luciana Cabral Jacinto (Evento "3º Simulado de Processo Civil", 05/09/2026) — deixou a última questão (válida, nunca anulada) sem resposta; simulado não permitia branco; tempo esgotou; ela retomou várias vezes, mas o servidor sempre recusava a conclusão por existir questão em branco — a tentativa nunca chegava a um estado terminal. Corrigido: `submit/route.ts` agora ignora o bloqueio de branco apenas quando `attempt.expires_at` (banco) já foi atingido (fonte: relógio deste servidor, nunca o do navegador nem qualquer flag do client) — finalização voluntária com tempo ainda disponível continua bloqueando normalmente. `attempts/route.ts`: retomar uma tentativa vencida não devolve mais a prova como editável — sinaliza `needs_timeout_completion` e o client encerra compulsoriamente pelo mesmo endpoint de submit. Retry controlado (3 tentativas, 4s de intervalo) cobre desalinhamento de relógio perto do limite; idempotente (se já `completed`, devolve o `result_id` existente em vez de travar). Scoring, `complete_student_attempt` (migration `20260909170000`), threshold de consumo (>50%) e `total_questions` snapshot **não foram alterados** — mesma engine transacional de sempre, já auditada e comprovada suficiente (row lock `for update` já serializa todos os cenários de concorrência considerados). Nenhuma migration nova.

**Auditoria histórica (somente leitura, banco remoto, nenhum dado alterado):** 18 tentativas com `status='in_progress' AND expires_at < now()` (excluindo preview/professor_preview) — 11 de Evento, 0 de Jornada, 7 standalone legadas (criadas antes da restrição atual que exige contexto de Jornada/Evento). Nenhuma tem `simulado_result`. 5 contam para o limite (`counts_toward_limit=true`), 13 não. 3 (todas de Evento) têm `representative_attempt_id` apontando para si mesmas e `result_released_at` preenchido — mesmo padrão do bug já corrigido em `7399e93` (06/09/2026), nunca corrigido retroativamente nessas 3 linhas específicas. A tentativa da própria Luciana (`df5df158-...`) aparece na população, confirmando a consulta. **Nenhum backfill foi feito** — decisão de reconciliar (ou não) essas 18 linhas históricas fica para uma etapa separada, após revisão humana. `npx tsc --noEmit`, `npm run build` limpos; `tests/attempt-timeout-completion.spec.ts` novo; regressão (`attempt-transactions`, `simulado-scoring`, `simulado-question-annulment`, `context-attempt-limits`, `annulled-question-finish`) verde. Nenhum commit/push/deploy. Detalhes completos: `docs/Sprint-simulados.md`.

## 10/09/2026 (continuação) — PDF de resultado corrigido para anulada + causa raiz do Exportar TXT comprovada

Fechamento da Sprint de questões anuladas (finalização + selo já homologados pelo usuário em localhost) com dois pontos novos: **(1)** PDF de resultado do aluno (`app/lib/pdf/simulado-result-pdf.ts`, único renderer real — `lib/pdf/simulado-result-pdf.ts` sem `app/` é código morto não importado em lugar nenhum) mostrava questão anulada como normal, inclusive destacando a alternativa correta como gabarito válido — causa raiz: `resultado/page-client.tsx` montava o array enviado ao PDF sem o campo `status`. Corrigido: `status` propagado + PDF ganhou chip/selo "Questão anulada" (posicionado por cima do card via `position: relative` no card + `position: absolute` no selo, último filho — mesmo princípio do stacking fix da tela do aluno) + `highlightCorrect` passou a excluir anulada. Resposta histórica do aluno nunca foi marcada no PDF para nenhuma questão (comportamento preexistente, preservado). PDF neutro do Professor/Admin não é afetado (campo opcional, esse caller não o envia). **(2)** "Exportar TXT" do Banco de Questões (`/questoes`) funciona em localhost e não em produção — **causa raiz comprovada por auditoria Git** (`git log -S/-G --all`, histórico completo): a implementação (`app/questoes/page-client.tsx`) **nunca foi commitada**, existe só no working tree deste worktree; `HEAD == origin/main`, então não é "faltou push" — é ausência total de commit. A documentação do recurso, ao contrário, **já está commitada** (`docs/INDICE_FUNCOES_SISTEMA.md`, introduzida incidentalmente pelo commit `830d8a5`, de um recurso não relacionado — "Tentativas de cadastro" — cujo `git add` varreu o estado então pendente do arquivo de docs). Código já correto e completo (auditado estruturalmente: usa `selectedIds`, nunca `publicationQueueIds`; 100% client-side, `Blob`/BOM/UTF-8 corretos; anulada marcada sem inventar gabarito) — **não alterado nesta tarefa** (arquivo protegido, alteração local preexistente de outra frente). **(3)** Estatísticas envolvendo anulada (scoring, Insights, Ranking, TopCoins, QuestionStats/Modo Aula do Evento) auditadas contra o código real — todas já corretas, nenhuma alterada. `npx tsc --noEmit`, `npm run build` limpos; lint sem diagnóstico novo; `tests/annulled-question-finish.spec.ts` (seções 7-10) + novo `tests/export-txt-question-bank.spec.ts`; regressão ampliada (attempt-transactions, context-attempt-limits, simulado-question-annulment, simulado-scoring, event-representative-attempt, professor-exam-pdf, event-acquisition-session, event-insights, professor-student-identity, registration-attempts) verde — única falha é a preexistente já documentada (`event-operations/active-attempt-metric.spec.ts`, painel "Realizando", fora de escopo). Nenhuma migration. Nenhum commit/push/deploy. Detalhes completos: `docs/Sprint-simulados.md`.

## 10/09/2026 — Questões anuladas não bloqueiam mais a finalização (bug cliente + servidor) + selo visual corrigido

Bug: com `allow_blank_answers = false`, uma questão anulada (nunca respondível — bloqueio preservado) era contada como "em branco" e bloqueava indevidamente "Finalizar Simulado", mesmo com todas as respondíveis completas. Corrigido nos dois lados: `app/meus-simulados/[id]/page-client.tsx` (runner real) e `app/simulados/[id]/preview/page-client.tsx` (preview admin, mesmo bug duplicado) passaram a calcular a exigência sobre `requiredQuestions` (exclui `status === "annulled"`); `POST /api/student/simulados/[id]/attempts/[attemptId]/submit` (servidor, soberano — nunca confia no client) recalcula `requiredQuestionRows`/`answeredRequiredQuestions` a partir do banco. `total_questions`/`answered_questions` gravados no resultado, scoring, threshold `counts_toward_limit` e a engine transacional (`complete_student_attempt` e migration `20260909170000`) **não foram alterados** (instrução explícita). Selo "Questão Anulada" corrigido na causa raiz (stacking context sem `z-index` — `<section>` ganhou `isolate`, overlay ganhou `z-30`, sem hack de z-index arbitrário) nos mesmos dois arquivos. `npx tsc --noEmit`, `npm run build` limpos; `tests/annulled-question-finish.spec.ts` novo. Nenhuma migration. Nenhum commit/push/deploy. Detalhes completos: `docs/Sprint-simulados.md`.

## 10/09/2026 — Professor também pode ser aluno (mesmo UUID, papel preservado)

Caso real: identidade com `auth.users`+`profiles` (`role="professor"`) sem `public.students` era conduzida ao cadastro público ao tentar entrar num Evento, e só bloqueava no final (`STUDENT_EMAIL_USED_BY_ADMIN`). Auditoria confirmou que `students.id` já é `FK → auth.users(id)` sem depender de `profiles.role` — **nenhuma migration, nenhuma tabela de papéis múltiplos** — e que `getStudentFromRequest`/`requireStudentPage` (guards de aluno) já checam só `students`, nunca `profiles.role`. Nova função `ensureStudentRecordForExistingIdentity` (`lib/server/studentAccountService.ts`) cria `students` para uma identidade **já autenticada** (nunca a partir de e-mail anônimo), mesmo UUID, `profiles.role` intocado. `POST /api/events/[slug]/confirm` detecta identidade existente de outro papel e manda para `/login` (mensagem neutra) em vez de `/cadastro`; `POST /api/events/join` concede a condição de aluno só depois de autenticação real + posse do e-mail validada, restrito a `profiles.role === "professor"` nesta entrega; `login`/`AppShell` ganharam exceções cirúrgicas para o contexto de Evento prevalecer. **Achado crítico documentado, não contornado:** `profiles.is_active` é hoje um bloqueio global de login (qualquer papel) — uma identidade profissional desativada (era o caso real) não completa este fluxo até reativação administrativa ou decisão arquitetural própria sobre o significado de `is_active`. `npx tsc --noEmit`, `npm run build` limpos; lint sem diagnóstico novo; `tests/professor-student-identity.spec.ts` (35/35) + suítes de Evento/Tentativas/dropdowns revalidadas. Nenhuma migration, commit, push ou deploy. Detalhes completos: `docs/Sprint-cadastro-alunos.md`, `docs/INDICE_FUNCOES_SISTEMA.md` seção 10.X.

## 10/09/2026 — Padronização global de dropdowns concluída (continuação)

Continuação cirúrgica da entrada abaixo: a auditoria global de dropdowns, que havia sido mapeada mas não executada em massa, foi concluída. Migrados para `PremiumSimpleSelect`/`SearchableSelect` (preservando value/onChange/opções/labels/disabled/ordenação): `app/admin/logs`, `app/admin/jornadas/[id]`, `app/admin/raio-x-provas/[id]` e `nova`, `app/admin/alunos`, `app/admin/alunos/[id]`, `app/admin/alunos/novo`, `app/professor/eventos/[id]`, `app/simulados`, `app/simulados/novo`, `app/simulados/[id]/editar`, `app/admin/eventos` e `[id]`, `app/assuntos` e `importar`, `app/admin/professores`, `app/questoes/gerar-ia`, `app/components/questions/QuestionTemplatePicker.tsx`. `SearchableSelect`/`PremiumSimpleSelect` ganharam suporte a `disabled`; `PremiumSimpleSelect` ganhou variante `compact` (grades densas de edição em lote). Busca global final por `<select>` nativo: 1 única ocorrência restante, em arquivo com diff pré-existente protegido de outra frente (`app/questoes/page-client.tsx`), documentada individualmente — não corrigida para não misturar diffs de sessões diferentes. `PremiumSelect` (antigo, nativo por baixo) só é consumido pelos 3 arquivos dessa mesma frente protegida. Novo teste estrutural `tests/dropdown-standardization.spec.ts` (9/9) audita isso via `git grep` a cada execução. `npx tsc --noEmit`, `npm run build` limpos; lint comparado contra baseline, zero diagnóstico novo nos 19 arquivos tocados; `tests/event-registration-attempts.spec.ts` e `tests/registration-attempts-cleanup.spec.ts` seguem 100% (51/51) — nada do fluxo de Evento/Tentativas foi tocado. Nenhuma migration necessária. Nenhum commit/push/deploy. Detalhes completos: `docs/INDICE_FUNCOES_SISTEMA.md` seção 19.4.1/19.4.2.

## 10/09/2026 — Tentativas de cadastro via Evento + correção visual da Central (Busca + dropdowns)

Causa raiz confirmada de um caso real (e-mail informado na primeira etapa do Evento não aparecia na Central): `POST /api/events/[slug]/route.ts` nunca chamava o serviço de tracking — só `/api/auth/register` chamava. Corrigido com uma nova função (`startOrTouchEventRegistrationAttempt`, sem migration nova — `source`/`source_context_id` já existiam), chamada só após o e-mail de confirmação da intent ser enviado com sucesso e só se o e-mail ainda não pertencer a um aluno existente; preserva nome/telefone já conhecidos ao enriquecer a mesma linha depois. Também corrigidos, na mesma tela: o campo Busca (causa raiz real — `<input>` recebia fundo forçado pelo CSS global divergente do wrapper que o envolvia, não apenas "retocado") e os três dropdowns nativos (`Situação`/`Etapa`/`Período`), substituídos por um novo componente compartilhado `PremiumSimpleSelect` (dropdown customizado, sem busca, para listas curtas). A mesma correção do campo de busca foi replicada em `app/admin/logs/page-client.tsx` (mesma causa, mesmo componente duplicado). Auditoria global de dropdowns mapeada e documentada (12 arquivos com `<select>` nativo, `PremiumSelect` é ele mesmo nativo estilizado, `SimpleSelectDropdown` duplicado em 4 telas) — substituição em massa **não** feita nesta entrega (fora do relatado, risco de regressão em telas de alto uso). `npx tsc --noEmit`, `npm run build` e Playwright (51/51, incluindo a suíte anterior) limpos. Nenhuma migration executada, nenhum commit/push/deploy. Detalhes completos: `docs/Sprint-cadastro-alunos.md`, `docs/Sprint-evento-de-simulado.md`, `docs/INDICE_FUNCOES_SISTEMA.md` seção 10.X.

## 10/09/2026 — Migration corretiva executada (fechamento da Sprint Tentativas de Cadastro)

A migration `supabase/migrations/20260910120000_remove_completed_registration_attempts.sql` foi **executada manualmente no Supabase pelo responsável do projeto**, fora do escopo de automação deste agente (nenhuma migration, SQL ou comando de banco foi executado pelo Claude em nenhuma etapa desta Sprint). Com isso, a regra estrutural descrita nas entradas abaixo passa a estar aplicada no banco: `complete_student_registration_attempt` faz `DELETE` (não mais `UPDATE` para `completed`), `upsert_student_registration_attempt` aceita o 6º parâmetro `p_previous_email`, o resíduo `status='completed'` foi removido e o `CHECK` de `status` passou a aceitar apenas `open|contacted|ignored`. Nenhum registro convertido (aluno já cadastrado) deve permanecer em `student_registration_attempts`. Migration `20260910100000_student_registration_attempts.sql` permanece como já estava: aplicada anteriormente. Script de backfill `scripts/sql/student-registration-attempts-backfill-audit.sql` continua **não executado**. Detalhes completos: `docs/Sprint-cadastro-alunos.md`, `docs/INDICE_FUNCOES_SISTEMA.md` seção 10.X.

## 10/09/2026 — Reconciliação defensiva de leitura + revisão do CHECK de status (auditoria seguinte)

Continuação cirúrgica da entrada logo abaixo, na mesma Sprint. Nova consulta read-only ao banco remoto encontrou uma **segunda linha real** em `student_registration_attempts`, agora com `status='completed'` — criada entre as duas auditorias pelo RPC antigo (`complete_student_registration_attempt` ainda fazendo `UPDATE` em produção, já que a migration corretiva `20260910120000` segue não executada). Isso expôs um bug real: `GET /api/admin/registration-attempts` não excluía `status='completed'` da listagem nem da métrica `last24h`, e o tipo TypeScript do painel já não incluía mais esse valor — a linha real listada quebraria `StatusBadge` em runtime. **Corrigido:** `.neq("status", "completed")` na rota de listagem (reconciliação defensiva); a migration `20260910120000` passou a incluir também um `DELETE` idempotente do resíduo `completed` e a remover `'completed'` do `CHECK` de `status` da tabela (substitui a decisão anterior de mantê-lo como "vestigial e sem custo" — a auditoria provou que não é). `npx tsc --noEmit`, `npm run build` e `npx playwright test tests/registration-attempts-cleanup.spec.ts` (33/33) limpos. Nenhuma migration foi executada pelo Claude nesta etapa (a migration `20260910120000` foi executada manualmente pelo responsável do projeto posteriormente — ver entrada no topo deste documento), nenhum commit/push/deploy nesta etapa. Detalhes completos: `docs/Sprint-cadastro-alunos.md`, `docs/INDICE_FUNCOES_SISTEMA.md` seção 10.X.

## 10/09/2026 — Remoção automática de tentativa de cadastro após conclusão (ajuste de regra)

Refinamento de produto sobre a Sprint anterior (ver entrada logo abaixo): **a tabela `student_registration_attempts` representa apenas cadastros ainda não concluídos. Quando uma conta de aluno é criada integralmente, qualquer tentativa correspondente ao e-mail normalizado é removida automaticamente, inclusive se a criação ocorrer por fluxo administrativo.** Não existe mais `status`/`stage = 'completed'` persistido nem aba "Recuperados" — nenhuma linha real chegou a usar esse estado antes da correção.

**Remoção centralizada:** `complete_student_registration_attempt` (RPC) passou de `UPDATE` para `DELETE` (mesmo nome/assinatura); a chamada saiu de `confirm-registration/route.ts` e foi para **dentro de `createStudentAccount()`** (`lib/server/studentAccountService.ts`), cobrindo cadastro público **e** criação administrativa (`/api/admin/students/create`) sem lógica duplicada — é o único ponto que constitui uma conta de aluno íntegra. Falha na remoção nunca desfaz a criação do aluno (best-effort, pós-sucesso).

**"Corrigir dados" (troca de e-mail antes da conclusão):** `app/cadastro/page.tsx` agora informa o e-mail anterior da mesma sessão de formulário (`previous_email`, rastreado por `ref`, nunca adivinhado por nome/telefone) quando reenvia com um e-mail diferente; `upsert_student_registration_attempt` ganhou um 6º parâmetro opcional para renomear a tentativa em aberto em vez de deixar o e-mail antigo como lead fantasma — só quando o novo e-mail não tem sua própria tentativa aberta (conflito real nunca é fundido às cegas).

**Migration:** a `20260910100000_student_registration_attempts.sql` (Sprint anterior) **já estava aplicada em ambiente compartilhado com dado real** — descoberto nesta auditoria (o relatório anterior dizia "criada, não executada"; correção factual registrada aqui). Por isso a mudança de regra foi feita em migration **nova**, `20260910120000_remove_completed_registration_attempts.sql` (`CREATE OR REPLACE` no RPC de conclusão + `DROP`/recriação do RPC de upsert com o novo parâmetro), nunca editando o arquivo já aplicado — não executada nesta etapa (posteriormente **executada manualmente pelo responsável do projeto** — ver entrada no topo deste documento).

UI (`/admin/configuracoes/tentativas-cadastro`): métricas passam a ser Em aberto/Últimas 24h/Contatados/**Ignorados** (sem "Recuperados"); filtro de situação e de etapa perdem a opção "Concluído"; linha do tempo do modal de detalhe perde "Cadastro concluído" (nunca seria vista antes da remoção). `npx tsc --noEmit` e `npm run build` limpos. Nenhuma migration executada, nenhum commit/push/deploy nesta etapa. Detalhes completos: `docs/Sprint-cadastro-alunos.md`, `docs/INDICE_FUNCOES_SISTEMA.md` seção 10.X.

## 10/09/2026 — Central administrativa de tentativas incompletas de cadastro

Nova tela Configurações → "Tentativas de cadastro" (`/admin/configuracoes/tentativas-cadastro`) para acompanhar pessoas que enviaram nome/e-mail no cadastro público e receberam um código de confirmação mas não concluíram a criação da conta. **Estrutura:** tabela `public.student_registration_attempts` (migration `20260910100000_student_registration_attempts.sql`, ~~criada, não executada~~ **descoberto posteriormente já aplicada em ambiente compartilhado — ver entrada acima**) — uma linha por e-mail normalizado ~~enquanto não `completed`~~ **regra de conclusão corrigida na entrada acima: a linha é removida, nunca marcada `completed`**, com `status` (decisão administrativa: aberto/contatado/~~recuperado~~/ignorado) separado de `stage` (etapa técnica real). Nenhuma senha, OTP, código ou CPF armazenado. 5 funções SQL (`security invoker`, `search_path=''`, só `service_role`) fazem toda escrita de forma atômica — nunca `SELECT` seguido de `INSERT`/`UPDATE`. **Integrado aos endpoints reais** (`/api/auth/register`, `/api/auth/confirm-registration`) — nenhum endpoint público novo; cadastro manual do admin (`/api/admin/students/create`) nunca gera tentativa. Tracking nunca lança exceção (falha vira log técnico, absorvida) — não pode quebrar o cadastro real. Identidades admin/professor nunca aparecem como lead (reaproveita a proteção já existente em `createStudentAccount`). Tela dark premium (mesma linguagem de `/admin/logs`), filtros server-side (busca/status/etapa/período), métricas globais, ações administrativas (copiar e-mail/telefone, WhatsApp, marcar contatado, observação, ignorar/reabrir, excluir só o acompanhamento). Link novo em `app/components/Sidebar.tsx` (**arquivo protegido** — alteração mínima: um `NavLink` a mais no grupo Configurações já existente, com badge de contagem). Script de auditoria de backfill **SELECT ONLY**, não executado (`scripts/sql/student-registration-attempts-backfill-audit.sql`, reaproveita a view `student_registration_orphans_admin` já existente e nunca antes consumida). `npx tsc --noEmit` e `npm run build` limpos; lint comparado byte a byte contra a baseline nos 3 arquivos pré-existentes tocados: zero diagnóstico novo. Nenhum commit/push/deploy. Detalhes completos: `docs/Sprint-cadastro-alunos.md`, `docs/INDICE_FUNCOES_SISTEMA.md` seção 10.X.

## 10/09/2026 — Dropdown de tópicos (sempre para baixo + visual premium azul), "Preparar para fila" automático na Revisão e exportação TXT em lote

Três alterações cirúrgicas e independentes no módulo de Questões. **(1) Dropdown de "Tópicos avaliados"** (`EvaluatedTopicsInput.tsx`): revertida a lógica de abrir para cima (introduzida em 2026-09-08 junto com o portal que resolveu o stacking context — ver seção 4.9/4.11 do índice) — agora sempre abre para baixo, pode sobrepor a próxima questão, nunca cobre a questão atual; visual premium na variante `dark` reaproveitando a mesma família azul translúcida/glow do card "Tópicos avaliados" que hospeda o campo (não mais uma caixa preta desconectada), refletindo automaticamente em todos os consumidores dark (`/questoes/revisar`, `/questoes/[id]/editar`, editor inline do Banco); variante `light` (Importador, Criador Manual, Gerador com IA) não alterada. **(2) `/questoes/revisar`:** adicionar tópico avaliado ou alterar gabarito durante a sessão atual liga automaticamente o switch **"Preparar para fila"** daquela questão (`queuedForPublication`) — **nunca** o checkbox "Selecionar" (conceito independente); sempre ensure (nunca desliga um switch já ligado), nunca ao carregar, nunca envia/publica sozinho. O Importador não foi tocado (continua com sua própria seleção automática, de outro fluxo). **(3) Exportação TXT em lote** (`/questoes`): nova ação "Exportar TXT" na barra de seleção, reaproveitando os filtros e a seleção já existentes; gerada 100% no client a partir dos dados já carregados; alternativa correta marcada com `*` antes da letra (vem de `is_correct`, nunca reconstruída); 4 linhas em branco entre questões; HTML convertido para texto; anuladas sinalizadas, nunca com gabarito inventado. Nenhuma migration, nenhuma alteração de API. Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.11.

## 10/09/2026 — Auditoria pré-migration + correção do achado `recordViolation` + reconciliação documental

Auditoria pré-migration da engine transacional de tentativas (`supabase/migrations/20260909170000_atomic_attempt_transitions.sql`): **APROVADA**, nenhum achado CRÍTICO/ALTO. Dois achados MÉDIOS corrigidos nesta etapa: (1) `recordViolation()` (`app/meus-simulados/[id]/page-client.tsx`) não verificava `res.ok`/`json.ok` antes de mudar a fase da prova — corrigido para só avançar `violationCount`/fase com resposta confirmada do servidor, mostrando um aviso não-bloqueante em qualquer falha, sem retry automático (ver `docs/Sprint-simulados.md`); (2) `docs/modules/MASTER_SIMULADOS.md` ainda tinha 3 locais (de 5) afirmando "segunda ocorrência desclassifica" — corrigidos para "terceira", completando a reconciliação iniciada na Sprint anterior. Testes novos: suíte 11 de `tests/attempt-transactions.spec.ts` (8 casos, 57/57 no arquivo). Migration mantida idêntica à auditada (nenhuma alteração de SQL).

## 10/09/2026 — Engine de tentativas blindada transacionalmente + fluxo de abandono

Continuação de uma Sprint interrompida pelo Codex (limite de uso atingido). Estado herdado: `HEAD = origin/main = 9f5f2f0`; trabalho parcial local não commitado: a migration transacional `supabase/migrations/20260909170000_atomic_attempt_transitions.sql`, já pronta e correta (auditada integralmente, mantida sem alteração).

**Causa raiz não provada isoladamente** — dois sintomas relatados (desclassificação parecendo não consumir/retomando; >50% respondido + sair não consumindo), mas várias falhas reais concretas foram encontradas e corrigidas, qualquer uma delas (ou a combinação) podendo explicar o observado: erro de SELECT virando "zero respostas" silenciosamente; `UPDATE`s sem condicionar a `status=in_progress` (podiam sobrescrever tentativa terminal); race real na retomada (segunda consulta não revalidava status); submit não-atômico (insert do resultado + update da tentativa em dois passos).

**Corrigido:** 4 operações (`save_student_attempt_answer`, `abandon_student_attempt`, `record_student_attempt_focus`, `complete_student_attempt`) passaram a rodar em transações com lock por tentativa (`SELECT ... FOR UPDATE`), chamadas via `supabase.rpc(...)` pelas rotas `answers`/`focus-violation`/`submit` (reescritas) e pela nova rota `abandon` (criada). Segurança: `security invoker`, `search_path=''`, só `service_role` pode executar. Race de retomada corrigida (`attempts/route.ts` revalida status na segunda consulta). Scoring continua 100% TypeScript; nenhuma coluna/tabela/contador novo — `max_attempts` só em Jornada/Evento, `counts_toward_limit` continua a fonte de verdade.

**Novo:** botão "Abandonar simulado" + ícone "Voltar" no cabeçalho da prova, ambos abrindo o mesmo modal de confirmação (`PremiumModal` reaproveitado) antes de qualquer chamada ao servidor. Nunca automático por refresh/troca de visibilidade/queda de conexão. Destino pós-abandono: Evento > Jornada > `/meus-simulados`.

**Documentação reconciliada:** `docs/modules/MASTER_SIMULADOS.md` tinha cinco afirmações incorretas ("segunda ocorrência" desclassifica) corrigidas para "terceira" (regra vigente sempre foi 3) — a reconciliação inicial corrigiu só 2 dos 5 locais; os 3 restantes (seção 3.24, tela de regras, checklist da seção 10) foram concluídos na auditoria pré-migration (2026-09-10).

Testes: nova suíte `tests/attempt-transactions.spec.ts` — **50/50** (auditoria da migration, execução real das fórmulas de negócio, wiring das rotas, race de retomada, UI, preservação de scoring/ranking/Insights/PDF/representative_attempt/TopCoins). 2 testes preexistentes atualizados estruturalmente para a nova arquitetura (não revertidos). Regressão completa: **474/475** — a única falha é preexistente e já documentada como fora do escopo (`tests/event-operations/active-attempt-metric.spec.ts`, "painel Realizando", causada por refresh de layout feito fora desta continuação). `npx tsc --noEmit` e `npm run build` limpos. Lint comparado byte a byte contra a baseline: zero diagnóstico novo (os mesmos 7 problemas preexistentes, em linhas não tocadas). Nenhuma migration nova criada — a existente foi auditada e mantida. **Não executada.** Nenhum dado de produção alterado. Nenhum commit/push/deploy. Detalhes completos: `docs/Sprint-simulados.md`, "Engine de tentativas blindada transacionalmente + fluxo de abandono".

## Regra vigente no código local — tentativas por contexto (2026-09-09)

**Migration preparada anteriormente; não executada pelo agente:** `supabase/migrations/20260909160000_move_attempt_limits_to_contexts.sql`. Esta seção substitui as descrições históricas abaixo que atribuem o limite ao Simulado, permitem novos inícios avulsos ou propõem herdar o limite antigo no backfill. A auditoria posterior abaixo atualiza o estado observado do schema remoto; não presumir que a migration continue pendente no banco.

- `jornadas.max_attempts` e `simulado_events.max_attempts`: inteiro positivo, obrigatório, default 3; editável pelo Admin. A duplicação copia o limite do contexto de origem.
- Todas as Jornadas e todos os Eventos existentes recebem 3, independentemente dos valores antigos dos Simulados. **PCMG - Informática: 3 tentativas para cada um dos 8 Simulados**, sem compartilhar um saldo de 3 entre eles.
- A migration preenche e valida ambos os contextos antes de remover `simulados.max_attempts`. O Simulado deixa de exibir ou persistir seletor de tentativas, inclusive na criação, edição, duplicação e resumo/PDF administrativo.
- `resolveAttemptLimit` em `lib/server/attemptLimit.ts` resolve o limite pelo vínculo autenticado da Jornada ou participação no Evento. Não existe fallback para o Simulado. `getContextualSimuladoAttempts` continua isolando o consumo por aluno, Simulado e contexto; consumir tentativas em um contexto não reduz o saldo de outro.
- O DTO de execução/listagem usa `attempt_limit`; os cadastros dos contextos usam `max_attempts`. Cards, regras, cronogramas e o servidor consultam o limite atual. Novos snapshots registram `attempt_limit`; snapshots históricos não são reescritos.
- Novas execuções exigem Jornada ou Evento. Histórico e resultados avulsos permanecem consultáveis; a retomada de uma tentativa existente mantém o fluxo anterior. Reduzir o limite não encerra uma tentativa em andamento nem apaga consumo histórico; aumentar o limite libera somente a diferença disponível.
- Permanecem as regras de `counts_toward_limit`, correção, resultado oficial, `representative_attempt_id`, ranking e TopCoins. Esta entrega não implementa limite individual substituto: propostas históricas de `max_attempts_override` não são fonte de autorização no fluxo atual.

**Aplicação futura:** coordenar a implantação do código com a mudança de schema, pois o código novo exige as colunas dos contextos e o código antigo pode consultar a coluna removida. Preservar backup dos valores antigos antes da aplicação: após o commit SQL, restaurar esses valores exige recuperação explícita. A transação cancela todas as suas alterações em caso de falha; não há `CASCADE`, alteração de RLS ou reclassificação de tentativas. Nenhuma migration existente foi modificada.

**Validação local:** TypeScript e build aprovados; nenhum diagnóstico adicional de lint por arquivo/regra em comparação com HEAD. Os 17 testes novos passaram. Suíte ampliada: 373 passaram e 1 falhou (`tests/event-operations/active-attempt-metric.spec.ts:219`, busca textual de `label="Realizando"` já incompatível com o painel do Professor em HEAD; painel e teste não alterados nesta entrega). `git diff --check` aprovado. A migration não foi executada, nem mesmo pelos testes. Não houve homologação visual ou integrada com o novo schema; esta depende de código e schema compatíveis. Sem commit, push ou deploy.

## 10/09/2026 (atualizado 3x) — Correção do card "Realizando" (Visão geral do Evento)

Corrigido o bug relatado: o card "Realizando" mostrava, por exemplo, "3" mesmo com "Online agora: 0" — ninguém estava efetivamente fazendo a prova.

**Causa raiz:** `summary.taking` contava `representativeAttemptIds` (tentativas representativas) com `status === "in_progress"`. Por invariante arquitetural, `representative_attempt_id` só deveria apontar para tentativas `completed` — um `in_progress` ali é sempre dado histórico/legado inconsistente (a mesma corrupção de 3 tentativas órfãs, abandonadas em 2026-09-05, já encontrada na auditoria dos Insights, seção 107).

**Correção:** "Realizando" agora conta participantes com uma tentativa `in_progress` **e** `simulado_attempts.last_activity_at` (coluna já existente, atualizada em toda resposta salva/violação de foco/evento de inatividade ≥60s) dentro de uma janela de **10 minutos**, deduplicado por aluno. Fonte: `attempts` (já carregado, zero query nova) — nunca mais `representativeAttemptIds`. "Online agora" (heartbeat de presença de 30s, `user_sessions`) permanece um mecanismo totalmente separado e inalterado — as duas métricas continuam legitimamente independentes (ex.: 2 online + 3 realizando é um cenário válido).

**Não corrigido nesta etapa (autorizado):** os status históricos no banco não foram alterados (nenhum `UPDATE`). Achado relatado, não corrigido: `questionStats` (Modo Aula) soma respostas de qualquer tentativa em `representativeAttemptIds` sem filtrar por status — mesma classe de inconsistência da seção 107, agora identificada também aqui, mas fora do escopo desta Sprint.

Testes: nova suíte `tests/event-operations/active-attempt-metric.spec.ts` — **21/21** (cenário exato do pedido, Online≠Realizando, tentativa órfã, retomada, duplicidade, estrutural). Regressão completa (`event-operations`, `event-acquisition-session`, `event-representative-attempt`, `event-insights`, `professor-management`, `event-ranking-pdf`, `professor-exam-pdf`, `event-professor-assignment`, `simulado-question-annulment`, `simulado-scoring`): **378/378**. `npx tsc --noEmit` e `npm run build` limpos. Lint dos arquivos tocados: 0 avisos, 0 erros. Nenhuma migration criada. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 108.

## 10/09/2026 (atualizado 2x) — Correção da coleta de dados dos Insights (paginação + revalidação de status + polling seguro)

Sprint cirúrgica de correção sobre a coleta de dados da guia "Insights" — nunca sobre a matemática (D_q/D_t/D_global/D_adjusted, k=2, faixas, tudo intacto), motivada por auditoria somente-leitura anterior ("Insights mudando sem novas respostas").

**Achado 1 corrigido:** `GET /api/professor/events/[id]` buscava `simulado_answers`/`simulado_results` sem paginação — auditoria real (Evento "3º Simulado de Processo Civil", mesmo do incidente `ET3582`) comprovou **1587 respostas reais, só 1000 retornadas** (37% truncadas silenciosamente, sem erro). Corrigido com `fetchAllPages()` (`.order("id")` + `count: "exact"` + conferência de completude, lança erro em vez de seguir com dado parcial) — extraída de `lib/server/simuladoQuestionReprocessing.ts` para o novo módulo compartilhado `lib/server/supabasePagination.ts`, reaproveitada por ambos.

**Achado 2 corrigido:** a rota confiava cegamente em `representative_attempt_id` sem revalidar o status da tentativa. Auditoria encontrou 12 casos reais (3 `in_progress`, 9 `disqualified`) de `representative_attempt_id` histórico/legado apontando para tentativas não-completed — suas respostas entravam nos Insights. Corrigido com `completedRepresentativeAttemptIds` (defesa em profundidade: filtra estritamente `status === "completed"` na própria rota, direto de `attemptsById` já carregado, nunca confiando só no campo). O card individual "Tópicos de maior dificuldade" (modal Ranking) também passou a exigir tentativa `completed`.

**Duas bases claramente separadas:** `questionStats` (aba Questões/revisão, Modo Aula) **preservada integralmente**, continua com a base operacional original (`completed`+`disqualified`+`expired`, ao vivo). Insights usa uma base nova e separada, `completedQuestionStats` (estritamente `completed`) — nunca se misturam.

**Polling protegido:** `load()` em `app/professor/eventos/[id]/page-client.tsx` passou a usar `AbortController` (mesmo padrão já usado em `app/questoes/importar/page-client.tsx`) — aborta a requisição anterior antes de cada nova, só aplica a resposta se ainda for a mais recente, `AbortError` nunca aparece como falha real, abort também no unmount. Frequência de 10s inalterada, nenhum segundo timer.

**Não feito nesta etapa (autorizado):** os 12 registros históricos inconsistentes de `representative_attempt_id` não foram corrigidos no banco — a defesa em profundidade já impede que contaminem os Insights; limpeza do dado em si fica para etapa controlada separada.

Testes: nova suíte `tests/event-insights/data-collection-fix.spec.ts` — **28/28** (paginação real 1587→1587, cenário real 127 completed/3 in_progress/9 disqualified → só 127 entram, Modo Aula sem regressão, modal individual, polling, estabilidade 100x, proteção de matemática/UI/ranking/scoring/PDF). `event-insights.spec.ts`: 2 testes estruturais atualizados, **74/74**. Regressão completa (`event-insights`, `event-ranking-pdf`, `professor-exam-pdf`, `event-professor-assignment`, `professor-management`, `event-operations`, `event-representative-attempt`, `simulado-question-annulment`, `simulado-scoring`): **338/338**. `npx tsc --noEmit` e `npm run build` limpos. Lint dos arquivos tocados/criados: 0 avisos, 0 erros. Nenhuma migration criada. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 107.

## 10/09/2026 — Refinamento de UX da guia "Insights" do Professor

Ajuste de apresentação sobre a guia "Insights" (entrada anterior) — a matemática (`D_q`, `D_t`, `D_global`, `D_adjusted = (n·D_t + k·D_global)/(n+k)`, k=2, exclusão de anuladas, branco fora do denominador, multi-tópico integral) **não mudou**.

**Bloco "Tópicos de maior dificuldade":** deixou de mostrar a dificuldade "observada" ao lado da ajustada e os rótulos de confiança ("Evidência inicial"/"Confiança moderada"/"Confiança alta") — continuam calculados internamente (usados só por `buildTeachingReviewSummary()`), só pararam de aparecer na lista. Subtítulo agora diz "N questão(ões) relacionada(s)" + "N resposta(s) válida(s) considerada(s)". Classificação renomeada para **Extrema/Alta/Média/Baixa**, com novos limiares sobre `D_adjusted` — ≥75% Extrema (vermelho), 50-74% Alta (laranja), 25-49% Média (âmbar), <25% Baixa (verde) — centralizados em `classifyTopicDifficultyBand()` (`lib/eventInsights.ts`), substituindo Bom domínio/Atenção/Dificuldade relevante/Dificuldade crítica (30/45/60%).

**Bloco "Questões mais difíceis":** deixou de mostrar taxa de branco — só código, título curto do enunciado (via `richTextToPlainText`, `lib/utils/rich-text.ts`, reaproveitado) e "% de erro". Passou a ser **clicável**: abre a questão completa (enunciado + alternativas) num modal de consulta somente-leitura (`QuestionPreviewModal`) que reaproveita `QuestionDisplayCard` (mesmo componente já usado na aba Questões/revisão desta tela) — nenhum renderer novo. Reaproveita `data.questions` já carregado (índice em memória `classroomQuestionsById`) — **zero fetch novo, zero rota nova, zero mudança de permissão**.

**Bloco "Mapa de domínio": removido integralmente** por decisão do usuário (baixa clareza, sem valor sobre a lista de tópicos).

Bloco "O que merece revisão em aula" preservado sem mudança de código relevante (só acompanhou a renomeação interna do enum de faixa).

Testes: `tests/event-insights/event-insights.spec.ts` — **74/74** (54 pré-existentes, ajustados na nomenclatura/limiares de faixa, + 20 novos deste refinamento). Regressão completa (`event-ranking-pdf`, `professor-exam-pdf`, `event-professor-assignment`, `professor-management`, `simulado-question-annulment`, `simulado-scoring`, `event-insights`, `event-operations`, `event-representative-attempt`): **310/310**. `npx tsc --noEmit` e `npm run build` limpos. Lint dos arquivos tocados: 0 avisos, 0 erros. Nenhuma migration criada. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 106.

## 09/09/2026 (atualizado 3x) — Nova guia "Insights" no painel do Professor

Nova 4ª aba na dashboard do Evento do Professor ("Insights", análise pedagógica coletiva por tópico) — distinta do card individual por aluno da entrada anterior. `lib/eventInsights.ts` (funções puras, sem acesso a banco): `D_q = wrong/(correct+wrong)` por questão (branco fora do denominador, anulada excluída inteiramente); `D_t = média(D_q)` do tópico, peso igual por questão; `D_global = média(D_q)` de todas as questões válidas do Simulado, mesmo princípio; `D_adjusted = (n·D_t + k·D_global)/(n+k)`, **k=2**, métrica usada para ordenar — `D_t` bruto sempre visível ao lado, nunca escondido. Questão com múltiplos tópicos contribui integralmente (nunca dividida) para cada um. Confiança: n=1 "Evidência inicial", n=2-3 "Confiança moderada", n≥4 "Confiança alta" (nunca "certeza"). Faixas sobre `D_adjusted`: <30% Bom domínio, 30-44% Atenção, 45-59% Dificuldade relevante, ≥60% Dificuldade crítica.

Reaproveita `canonicalizeTopicLabel` de `lib/topicDifficulty.ts` (mesmo módulo da entrada anterior) — nenhuma normalização de tópico duplicada. Zero N+1: `GET /api/professor/events/[id]/route.ts` mapeia o `questionStats` já calculado (contagem de `.from(` confirmada inalterada em 9). Acesso do Professor não depende de `result_released_at`; funciona para Evento encerrado/arquivado.

5 blocos na UI: Panorama pedagógico, Tópicos de maior dificuldade (com tooltip explicando o índice, fórmula nunca exposta na tela), Questões mais difíceis, Mapa de domínio, e "O que merece revisão em aula" — resumo textual **determinístico**, sem nenhuma chamada de IA/API externa. Não altera scoring, resultados, TopCoins nem a regra de classificação do Ranking (seção 103).

**Não implementado nesta rodada, autorizado explicitamente pelo próprio pedido:** alerta automático de taxa de branco alta — sem base de dados real para justificar um limiar; `blankRate` já fica calculado e disponível para uso futuro.

Testes: 54/54 em `tests/event-insights/event-insights.spec.ts` (14 categorias exigidas, 3 cenários obrigatórios calculados à mão, fixture de 4 questões/3 tópicos conferida por asserção). Regressão completa (`event-ranking-pdf`, `professor-exam-pdf`, `event-professor-assignment`, `professor-management`, `simulado-question-annulment`, `simulado-scoring`, `event-insights`): 255/255. Adicionalmente confirmados intactos `event-operations` (25/25) e `event-representative-attempt` (10/10). `npx tsc --noEmit`, `npm run build` e lint dos arquivos tocados/criados limpos. Nenhuma migration criada. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 105.

## 09/09/2026 (atualizado 2x) — "Ajudas utilizadas" (renomeação) + "Tópicos de maior dificuldade" no modal "Ver"

Coluna "Coruja" renomeada para "Ajudas utilizadas" na tela do Ranking (quebra em duas linhas, tooltip atualizado) e para "Ajudas" no PDF (mesma contagem de caracteres, sem impacto de layout) — valor continua vindo do mesmo `owl_help_used_count` de sempre, regra de classificação intocada.

Modal "Ver" ganhou novo card final "Tópicos de maior dificuldade" (2 colunas no desktop, 1 no mobile), reaproveitando a MESMA análise já usada em "Tópicos para revisar" na tela de resultados do aluno — lógica extraída (não duplicada) para `lib/topicDifficulty.ts`, usada tanto pela tela de resultados quanto pela rota `GET /api/professor/events/[id]`. Questão anulada nunca conta como erro; `evaluated_topics` entrou no select já existente de `simulado_questions` (zero N+1). Estado vazio elegante quando não há tópicos.

Testes: 99/99 em `tests/event-ranking-pdf/event-ranking-pdf.spec.ts`. Regressão: 201/201. `npx tsc --noEmit`, `npm run build` e lint limpos (13 avisos pré-existentes confirmados idênticos). Nenhuma migration. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 104.

## 09/09/2026 — Nova regra oficial de classificação do Ranking + normalização de nomes + novos dados na tela/PDF/modal

**Nova regra de classificação** (`lib/eventRanking.ts`, `rankedParticipants()` — mesma função usada por tela e PDF): 1) maior pontuação oficial (`display_score`, não `correct_count`); 2) menor uso da Ajuda da Coruja (`owl_help_used_count`); 3) menor número de advertências por troca/saída de tela (`focus_violation_count`, não `tab_switch_count`); 4) menor tempo. Pontuação continua soberana. Todos os campos vêm da tentativa oficial/representativa, já consolidados — nenhum recálculo, nenhuma mudança em scoring/resultados/TopCoins.

**Tela do Ranking:** novas colunas Tempo, Advert., Coruja (além de Posição, Aluno, Pontos — "Nota" renomeada —, Situação preservada, Detalhes). Zero N+1: os dois campos novos entraram na mesma query de `simulado_attempts` já existente em `GET /api/professor/events/[id]`.

**Modal "Ver":** preserva todo o conteúdo anterior; adiciona "Ajudas da coruja" e "Advertências por troca de tela", usando os mesmos valores já carregados (sem consulta nova).

**Nomes normalizados/abreviados** (novo helper compartilhado `lib/formatRankingName.ts`, usado por tela e PDF): dois primeiros componentes completos + inicial do terceiro (ex.: "Maria Eduarda Silva" → "Maria Eduarda S."). Não altera nenhum dado persistido.

**PDF do Ranking:** colunas Pos., Nome, Tempo, Advert., Coruja, Pontos (sem Status; "Acertos" substituído por "Pontos" = score oficial). Capa, ausência de marca d'água, cabeçalho/rodapé sem duplicação — tudo preservado.

Testes: suíte `tests/event-ranking-pdf/event-ranking-pdf.spec.ts` com 82 casos (novos: classificação hierárquica com casos A-E e testes de prioridade entre critérios, `formatRankingName`, novas colunas de tela/PDF, modal, ausência de N+1). Regressão completa: 184/184. `npx tsc --noEmit`, `npm run build` e lint limpos. Nenhuma migration criada. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 103.

**Pendência identificada — fora do escopo:** as colunas `simulado_attempts.owl_help_used_count`/`owl_help_data` (feature já em produção) não têm migration correspondente em `supabase/migrations/` — só o registro de versionamento está incompleto, os dados já existem e funcionam. Nenhuma migration foi criada agora (criar uma para coluna já existente causaria erro). Registrado para decisão futura.

## 09/09/2026 — Cabeçalho/rodapé do Ranking em PDF sem duplicação de nome

Ajuste pré-commit: quando o nome do Evento e o nome do Simulado vinculado são iguais, o cabeçalho do Ranking em PDF repetia o mesmo texto duas vezes ("RANKING / Nome / Nome"). Corrigido: cabeçalho e rodapé passaram a exibir **apenas o nome do Evento**, uma vez cada. `RankingPdfMeta.simuladoTitle` e o parâmetro `simuladoTitle` de `downloadEventRankingPdf()` foram preservados no tipo/API (o chamador em `page-client.tsx` não mudou) — só deixaram de ser lidos para apresentação em `app/lib/pdf/event-ranking-pdf.ts`. Capa, tabela (posição/nome/tempo/acertos), paginação e texto institucional do rodapé preservados sem alteração. Testes: 4 novos, 44/44 em `tests/event-ranking-pdf/event-ranking-pdf.spec.ts`. Regressão: 146/146. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 102.

## 08/09/2026 (atualizado 2x) — Marca d'água removida do Ranking; capa oficial com carregamento robusto

Ajuste pós-homologação local: a marca d'água ficou visualmente ruim e foi **removida por decisão do usuário**; a capa oficial não estava aparecendo no localhost — investigada e corrigida.

- **Marca d'água: removida por completo.** `RANKING_WATERMARK_SRC`, o componente `PdfWatermark`, os estilos `watermark`/`watermarkImage` e o uso na Page de conteúdo foram todos removidos de `app/lib/pdf/event-ranking-pdf.ts`. O arquivo `public/images/pdf/marca-dagua-oficial.png` foi **preservado em disco** (não apagado — pode servir para outro uso futuro), só deixou de ser referenciado pelo renderer.
- **Causa provável da capa não aparecer:** investigação no código-fonte do `@react-pdf/renderer` (`node_modules/@react-pdf/image/lib/index.browser.js`) mostrou que a resolução de imagem por URL usa um cache em memória (`IMAGE_CACHE`) que persiste pela vida da aba/SPA e **guarda inclusive uma resolução que falhou** (ex.: um 404 de quando o arquivo ainda não existia) — toda tentativa seguinte de gerar o PDF na mesma aba reaproveita esse resultado ruim, sem lançar erro, mesmo depois do arquivo existir. O mecanismo de URL (`"/images/pdf/capa-ranking-simulado.png"`) em si era idêntico ao já comprovado na capa do Simulado — não havia bug de path/typo.
- **Correção:** nova função `loadRankingCoverDataUri()` busca a capa com `fetch(..., { cache: "reload" })` (ignora qualquer resposta antiga cacheada pelo navegador) e converte para base64 (`data:` URI) por conta própria, sem depender do resolvedor de URL interno do react-pdf — elimina o problema de cache por completo. Se a busca falhar (arquivo ausente, rede, resposta não-2xx), lança `"Não foi possível carregar a capa do ranking."` **antes** de montar o documento — nenhum PDF incompleto/com capa em branco é gerado.
- **Mesmo mecanismo visual de sempre:** a `Page` da capa continua usando exatamente o mesmo `s.coverPage`/`s.coverImage` (A4, `Image` absolute full-bleed, `objectFit: "cover"`) — só a forma de obter o conteúdo da imagem mudou (data URI já resolvida, em vez de deixar o `<Image src="...">` buscar sozinho).
- **Rodapé:** mantido — "EstudoTOP Simulados - simulados.estudotop.com.br".

Nenhuma migration, nenhuma mudança de regra de ranking, nenhuma mudança na Parte A (prova do Professor). Testes: 8 removidos/substituídos (marca d'água) + 4 novos de execução real (`loadRankingCoverDataUri` com fetch mockado: sucesso gera `data:` URI válida, 404 lança o erro controlado, falha de rede lança o erro controlado, ordem de chamada confere que a validação acontece antes de `pdf(...).toBlob()`) — 40/40 em `tests/event-ranking-pdf/event-ranking-pdf.spec.ts`. Regressão: 142/142.

## 08/09/2026 — Caderno de prova do Professor sem gabarito + Ranking em PDF

### Prova Professor
- [x] Botão "Gerar prova em PDF" no cabeçalho de `/professor/eventos/[id]`, ao lado de "Ver como aluno", sempre visível (não escondido em submenu); Admin acessa a mesma tela via `requireEventManagerPage` já existente.
- [x] Reaproveita o único renderer já existente do PDF do aluno (`SimuladoQuestionsPdf` em `app/lib/pdf/simulado-result-pdf.ts`) — mesma capa, tipografia, questões, alternativas, cabeçalho/rodapé. Nenhum template paralelo criado.
- [x] Nova API `GET /api/professor/events/[id]/exam-pdf`, guardada por `requireEventManager`; resolve o Simulado a partir do próprio Evento no banco (nunca de parâmetro do cliente); sem Simulado, erro controlado "Este evento não possui um simulado disponível para geração do PDF."; não lê nenhuma tabela de aluno/tentativa/participante.
- [x] **Caderno sem gabarito:** `SimuladoQuestionsPdf` ganhou `showAnswerKey?: boolean` (default `true`). Todo destaque de alternativa correta (verde, borda, coruja) passa por `highlightCorrect = showAnswerKey && alternative.is_correct` — `downloadNeutralSimuladoPdf` (Professor/Admin) chama com `showAnswerKey: false`: nenhuma alternativa marcada, nenhum check, nenhuma indicação de resposta certa. `is_correct` também foi removido do `.select()`/tipo/resposta da rota `exam-pdf` — o gabarito nem é buscado do banco nesse fluxo.
- [x] Modo neutro: `student` opcional em `SimuladoQuestionsPdf`; sem `student`, a marca d'água pessoal (nome/e-mail/CPF) simplesmente não é renderizada — nunca com placeholders "não informado". Nome do arquivo e metadata do PDF já eram só institucionais e continuam assim.
- [x] PDF do aluno (`downloadSimuladoResultPdf`, `showAnswerKey: true`) preservado, sem nenhuma alteração de comportamento — continua recebendo o gabarito normalmente.
- [x] Não depende de aluno/tentativa/attempt_id/participant_id/student_id — gerado direto de Evento → Simulado.
- [x] Testes: `tests/professor-exam-pdf/professor-exam-pdf.spec.ts` (13 casos, auditoria estrutural + verificação de `showAnswerKey`/ausência de `is_correct`). Regressão: `event-professor-assignment`, `event-ranking-pdf`, `professor-exam-pdf`, `professor-management`, `simulado-question-annulment`, `simulado-scoring` — 134/134 passando.
- [x] `npx tsc --noEmit`, `npm run build` e lint dos arquivos tocados/novos limpos.
- [ ] **Achado registrado, não corrigido:** o renderer de PDF (aluno e Professor, idêntico nos dois) não trata visualmente questão anulada nem renderiza imagens de enunciado/alternativa — gap pré-existente do PDF, fora do escopo desta entrega (corrigir mudaria também o PDF do aluno, não pedido aqui).

### Ranking PDF
- [x] Botão "Exportar ranking em PDF" no topo da aba "Participantes" de `/professor/eventos/[id]` (a aba com a tabela "Ranking oficial") — ao lado do contador de participantes, **não** no cabeçalho geral do Evento (onde fica "Gerar prova em PDF").
- [x] Renderer dedicado `app/lib/pdf/event-ranking-pdf.ts` (documento separado do caderno de questões, autorizado explicitamente pela solicitação). Exporta `downloadEventRankingPdf`, `formatCompactTime` e `buildRankingRows` (as duas últimas puras e testadas por execução real).
- [x] **Nenhuma regra de ranking nova:** reaproveita `rankedParticipants()` de `lib/eventRanking.ts` — a mesma função já usada pela tabela em tela. `buildRankingRows` só filtra (`rank !== null`, mesmos participantes numerados na tela) e formata; nenhum `.sort()` próprio.
- [x] **Sem endpoint novo, zero N+1:** gerado 100% client-side a partir do mesmo array `participants` já calculado em tela (`useMemo(() => rankedParticipants(...))`) — paridade tela↔PDF garantida por construção. Autorização herdada do carregamento da própria dashboard (`requireEventManager` em `GET /api/professor/events/[id]`).
- [x] Colunas: Posição, Nome, Tempo, Acertos — nenhum CPF/e-mail/telefone/ID interno. Tempo em formato compacto sem milissegundos (`38min 42s`, `1h 05min`). Top 3 com tom dourado/prateado/bronze discreto na bolinha de posição, sem aumentar a altura da linha. Empate usa `rank_tied` da tela.
- [x] Estrutura: página 1 = capa institucional isolada; páginas seguintes = cabeçalho fixo (RANKING + Evento + Simulado) + cabeçalho de tabela fixo (repete a cada página) + linhas `wrap: false` (nunca divididas entre páginas) + rodapé fixo. Nome de arquivo neutro (`ranking-estudotop-<slug>.pdf`).
- [x] Botão com estado de loading, guarda de duplo clique, `try/catch/finally`, mensagem de erro não técnica, responsivo.
- [x] Testes: `tests/event-ranking-pdf/event-ranking-pdf.spec.ts` (40 casos — combina execução real de `formatCompactTime`/`buildRankingRows`/`rankedParticipants`/`loadRankingCoverDataUri` com auditoria estrutural: tempos, posições incluindo empate competitivo e centenas, paridade tela×PDF, estresse com 137 participantes, nome longo, privacidade, mecanismo de capa idêntico ao do Simulado, carregamento robusto da capa com erro controlado, cabeçalho/rodapé fixos, botão no lugar certo sem fetch de rede, ausência de marca d'água).
- [x] `npx tsc --noEmit`, `npm run build` e lint dos arquivos tocados/novos limpos.
- [ ] Sem marca d'água nesta versão — removida por decisão do usuário após homologação visual (ver seção acima).

### Capa oficial do Ranking — RESOLVIDA (com carregamento robusto)
- [x] A imagem `f07be6d1-8b93-44fb-8747-7d956cf35f14.png` (capa oficial do ranking), antes não localizada, foi fornecida pelo usuário diretamente em `public/images/pdf/capa-ranking-simulado.png` (1055×1491px) — exatamente o caminho que `RANKING_COVER_SRC` já esperava.
- [x] **Não aparecia no localhost em testes anteriores** — causa mais provável identificada no código-fonte do `@react-pdf/renderer`: cache interno de resolução de imagem por URL, que retém uma falha antiga (ex.: 404 de antes do arquivo existir) pelo tempo de vida da aba. Corrigido carregando a capa via `fetch` próprio (`cache: "reload"`) convertido para `data:` URI, sem depender desse cache.
- [x] A `Page` da capa usa exatamente o mesmo mecanismo de `s.coverImage` da capa do Simulado (A4, `position: absolute`, `width/height: 100%`, `objectFit: "cover"`, sem distorção) — preservado sem nenhuma mudança.
- [x] Falha ao carregar a capa bloqueia a geração inteira com mensagem clara ("Não foi possível carregar a capa do ranking.") — nunca gera PDF com capa em branco silenciosamente.
- [x] Rodapé preservado: "EstudoTOP Simulados - simulados.estudotop.com.br".

## 08/09/2026 — Dimensões/estrutura do painel do Criador Manual alinhadas ao Importador com IA

- [x] Causa raiz em `/questoes/nova`: o card externo não tinha padding próprio; as duas linhas de metadados ficavam coladas nas bordas do card (`border-b`, sem margem), enquanto o restante do conteúdo (enunciado em diante) tinha seu próprio `p-4 md:p-6` — dois ritmos de espaçamento diferentes no mesmo card, gerando a sensação de painéis "colados na margem"/menos premium relatada.
- [x] Corrigido, só em `app/questoes/nova/page-client.tsx`: card externo ganhou `et-clean-question-body` + `p-5` (mesmo padrão do Importador e do modal de criação manual de Simulados); metadados Tipo/Banca/Ano/Assuntos/Dificuldade migrados para o mesmo "pill" gradiente laranja do Importador; linha Disciplina/Status migrada para painel arredondado com margem própria; corpo (enunciado em diante) deixou de ter padding duplicado.
- [x] Verificados, sem necessidade de alteração (já internamente consistentes, cada um com um padrão próprio): Gerador com IA, `QuestionEditor.tsx` (Revisar/Editar), editor inline do Banco de Questões, modal de criação manual em Simulados, Variações (layout de duas colunas, estruturalmente diferente por natureza — preservado).
- [x] Nenhum handler, estado, endpoint ou persistência tocado — só classes de apresentação.
- [x] Preservado: estrutura badge → editor → remover das alternativas, tópicos após alternativas, dropdown de tópicos via portal, textos oficiais dos botões, Certo/Errado, arquivamento, envio para revisão, parser, ordenação pt-BR.
- [x] `npx tsc --noEmit` e `npm run build` limpos; lint de `nova` idêntico à baseline (0 problemas).
- Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.10.

## 08/09/2026 — Dropdown de tópicos escondido atrás da barra fantasma (correção da causa raiz)

- [x] Causa raiz real identificada: a animação de entrada dos cards do Importador (`importCardIn`, anima `opacity`/`transform`) cria stacking context próprio por especificação de CSS — prendia o `z-[9999]` do dropdown de tópicos dentro do card, que nunca competia de fato com a barra fantasma (`position: fixed`, `z-[9000]`, fora dessa árvore). Subir o z-index sozinho (correção anterior, seção 4.6) era necessário mas não suficiente.
- [x] Corrigido de forma centralizada em `app/components/questions/EvaluatedTopicsInput.tsx`: o menu de sugestões passou a renderizar via `createPortal` em `document.body`, posicionado por `getBoundingClientRect()` (recalculado ao abrir e em scroll/resize), com `position: fixed`. Fora da árvore do card, `z-[9999]` volta a valer de verdade contra a barra fantasma (`z-[9000]`).
- [x] ~~Abre para cima automaticamente quando não há espaço suficiente abaixo e há mais espaço acima.~~ **Revertido em 2026-09-10** — cobria a própria questão em edição na tela de revisão; regra definitiva agora é sempre abrir para baixo (ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.11).
- [x] Nenhum consumidor precisou de alteração (Importador, Gerar IA, Criador Manual, Banco de Questões, QuestionEditor/Revisar, Simulados) — correção 100% dentro do componente compartilhado.
- [x] `SelectionGhostBar.tsx` não foi tocado — mesma posição, z-index, botões e comportamento.
- [x] Preservado: busca, seleção, criação e remoção de tópico, navegação por teclado, ordenação pt-BR, visual (cores/bordas/sombra/hover) idêntico.
- [x] `npx tsc --noEmit` e `npm run build` limpos.
- Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.9.

## 08/09/2026 — Padronização estrutural do bloco de alternativas (correção da entrega anterior)

- [x] A entrega anterior padronizou só o texto dos botões; esta corrige a estrutura visual em si, usando o Importador com IA como referência obrigatória (não o Criador Manual).
- [x] Padrão fixado: badge único circular (letra OU coruja, nunca dois elementos separados) → editor de texto → campos auxiliares da tela, se houver → botão "Remover alternativa" por último. Alternativa correta com fundo/borda verde e coruja branca no badge.
- [x] Corrigidos: `QuestionEditor.tsx` (remover estava antes do badge no estado expandido — reordenado), `/questoes/nova` (badge duplicado — unificado; remover reordenado para o final), `/questoes` `InlineQuestionEditor` (badge duplicado com "A)" — unificado, prática já vetada pelo índice/AGENTS.md), `/questoes/[id]/variacoes` (remover antes do badge no estado expandido — reordenado; ícone `X` → `Trash2` com texto; estado colapsado ganhou botão de remover, que não existia), `/simulados/[id]/editar` (modal manual — grid convertido para flex; botão "Marcar"/"Gabarito" separado removido, função absorvida pelo próprio badge).
- [x] `/questoes/gerar-ia` já seguia o padrão do Importador (implementado assim numa entrega anterior) — nenhuma mudança estrutural necessária.
- [x] Preservado, conscientemente, sem alteração: o mecanismo de colapsar/expandir de `QuestionEditor.tsx` e `/questoes/[id]/variacoes` — não é parte da estrutura da linha de alternativa, é um recurso adicional útil para revisão de questão única; removê-lo seria mudança de comportamento além do pedido de estrutura visual.
- [x] Preservado integralmente: lógica de inserir/remover, mínimo/máximo por tela, ajuste de gabarito, Certo/Errado, arquivamento, arquivar selecionadas, envio para revisão, parser, tópicos após alternativas, dropdown `z-[9999]`, ordenação pt-BR, persistência, endpoints, banco.
- [x] `npx tsc --noEmit` e `npm run build` limpos; lint dos 5 arquivos tocados idêntico à baseline (0 problemas novos).
- Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.8.

## 08/09/2026 — Padronização textual dos botões de alternativa

- [x] Texto oficial fixado em todo editor/importador de questões: "Adicionar alternativa" (inserir) e "Remover alternativa" (remover) — sem variações de capitalização, sem letra dinâmica no botão, sem sinônimos ("Excluir", "Inserir", "Nova", "+ alternativa").
- [x] Corrigidos: `QuestionEditor.tsx` (usava "Adicionar resposta {letra}" / "Excluir"), `/questoes/importar`, `/questoes/gerar-ia`, `/questoes` (`InlineQuestionEditor`) (letra dinâmica no botão de adicionar; título/texto "Excluir" no de remover), `/simulados/[id]/editar` (modal manual, botão "Excluir" → "Remover alternativa"), `/questoes/[id]/variacoes` ("+ Adicionar alternativa" → ícone `Plus` + "Adicionar alternativa").
- [x] `/questoes/nova` já estava com o texto correto — nenhuma mudança textual necessária.
- [x] Preservado: ícones, tipografia, cores clean/dark, alturas, estados hover/focus/disabled de cada botão — só o texto foi unificado. Nenhuma lógica de inserir/remover, mínimo/máximo, gabarito, Certo/Errado, arquivamento, envio para revisão, parser, tópicos ou ordenação pt-BR foi tocada.
- [x] Variação visual conscientemente preservada (não é texto): botão de remover em Variações usa ícone circular `X` sem texto visível, já com `title="Remover alternativa"` correto — mudar o formato do ícone/botão ficaria fora do escopo puramente textual desta entrega.
- [x] `npx tsc --noEmit` e `npm run build` limpos; lint dos 7 arquivos tocados idêntico à baseline (0 problemas novos).
- Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.7.

## 08/09/2026 — Posição do campo "Tópicos da questão" e camada do dropdown

- [x] Regra global aplicada: em editores/importadores de questões com alternativas, "Tópicos da questão" sempre aparece depois da última alternativa (referência: padrão já correto de `/questoes/revisar` via `QuestionEditor.tsx`).
- [x] Auditados: `QuestionEditor.tsx` (revisar + editar), `/questoes/importar`, `/questoes/gerar-ia`, `/questoes` (`InlineQuestionEditor`), `/simulados/[id]/editar` (3 fluxos de criação de questão) — todos já corretos, nenhum alterado.
- [x] Corrigido apenas `/questoes/nova` (Criador manual) — o campo estava entre o enunciado e as alternativas; movido para depois das alternativas/botão "Adicionar alternativa", antes do comentário do professor. Só reposicionamento de JSX, nenhuma lógica/estado tocado.
- [x] Dropdown de sugestões de tópicos (`EvaluatedTopicsInput.tsx`) corrigido de forma centralizada: `z-30` → `z-[9999]`, alinhando com o padrão já usado por todos os outros dropdowns customizados do sistema. Um único ponto de correção, válido para todos os consumidores.
- [x] Sem campo de tópicos, não aplicável: `/questoes/[id]/variacoes`, `UseAsTemplateModal`.
- [x] Nenhum endpoint alterado. Nenhuma migration necessária.
- [x] `npx tsc --noEmit` e `npm run build` limpos; lint dos 2 arquivos tocados idêntico à baseline (0 problemas).
- Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.6.

## 08/09/2026 — Inserir/remover alternativa em todos os editores de questão

- [x] Recurso já existia em `QuestionEditor.tsx` (revisar + editar), `/questoes/nova`, `/questoes/[id]/variacoes` e no modal de criação manual de `/simulados/[id]/editar` — padrão localizado e reaproveitado (mínimo 4, máximo 5 alternativas para múltipla escolha; próxima letra ao inserir; relabel sequencial ao remover; gabarito por objeto, sem lógica extra).
- [x] Estendido, seguindo o mesmo padrão, para os 3 pontos que não tinham o recurso completo: Importador com IA (`/questoes/importar` — já tinha remover, adicionado inserir), editor inline do Banco de Questões (`/questoes` — `InlineQuestionEditor`, adicionados os dois) e Gerar Questões com IA (`/questoes/gerar-ia`, adicionados os dois).
- [x] Certo/Errado preservado sem alteração — botões só aparecem para `question_type = "multiple_choice"`.
- [x] Nenhum endpoint alterado — `PATCH /api/admin/questions/[id]` e `POST /api/admin/questions/import/save` já suportavam a lista de alternativas completa.
- [x] Nenhuma migration necessária.
- [x] `npx tsc --noEmit` e `npm run build` limpos; lint nos 3 arquivos tocados idêntico à baseline (0 problemas novos).
- Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 4.5.

## 08/09/2026 - Auditoria e alinhamento seletivo da main

- [x] npx tsc --noEmit, npm run build e testes isolados no Edge/importador aprovados.

- Arquivamento existente alinhado a Sistema, sem nova alteração de lógica.
- Ordenação pt-BR aplicada aos consumidores presentes e ao ProfessorAssignmentPicker exclusivo da main.
- Preservadas diferenças de anulação, Banco e Eventos; Hotmart e alterações alheias não importados.
- Relatório: docs/Auditoria-main-ordenacao.md.
- Aceite integral nas rotas autenticadas continua pendente. Sem escrita externa, migration, commit ou push.


## 08/09/2026 - Arquivamento na prévia do Importador

- [x] npx tsc --noEmit e npm run build aprovados nas duas worktrees.

- [x] Arquivar individual e selecionadas, com confirmação e persistência como archived; limpeza somente dos IDs confirmados.
- [x] Testes isolados do endpoint real, serviço real de duplicidade e função da UI: metadados, alternativas, assuntos, retry, falhas parciais, cancelamento e envio normal. Supabase simulado em memória, sem escrita externa.
- [ ] Homologação em rota autenticada com Supabase real permanece pendente; os testes isolados não substituem esse aceite.
- Nenhuma migration criada ou alterada nesta Sprint. Sem commit, push ou alteração de assets.


## 07/09/2026 - Clean Premium administrativa editorial

- [x] Base visual central e consumidores aplicados em Sistema e main-worktree; trabalho anterior preservado.
- [x] Canvas, hierarquia, superficies, campos, acoes, estados, editor, alternativas e topicos centralizados em globals.css.
- [x] TypeScript/build nas duas arvores; fixture visual de 100 cards e textos longos nas larguras 375 a 1920; regressao isolada Dark/Aluno.
- [x] Sem alteracao de API, regra de negocio, migration ou asset nesta entrega; sem commit/push/deploy.
- [ ] Aceite integral: rotas autenticadas, interacoes, IA/salvamento, shell real e referencias visuais. Fixture isolada nao substitui esses testes.

Detalhes: docs/Sprint-interface-grafica.md, secao de 07/09/2026.

> **Nota de reconciliação — 07/09/2026:** este arquivo é um changelog cronológico (histórico), não a fonte oficial de estado atual. Entradas antigas às vezes ficam desatualizadas conforme o desenvolvimento avança em Sprints posteriores. Sempre que uma entrada abaixo contradiser `AGENTS.md` (seção "Estado Atual do Projeto") ou `docs/INDICE_FUNCOES_SISTEMA.md`, esses dois documentos prevalecem. Nesta data foram revisadas e anotadas inline (sem apagar histórico) as entradas de Jornadas Admin/Aluno, cujo status estava desatualizado — ver anotações "✅ Reconciliado 07/09/2026" abaixo.

## 07/09/2026 — Filtros "Anuladas no Banco" e "Anuladas em Simulados" em `/questoes`

- [x] Novo filtro **Anuladas no Banco** no seletor de Status de `/questoes` — reaproveita `questions.status = "annulled"` (badge/edição já existentes), agora também carregável server-side via `?status=annulled` (deep-link).
- [x] Novo filtro **Anuladas em Simulados** — derivado de `simulado_questions.status = "annulled"` em pelo menos um vínculo; não é um valor de `questions.status`, é 100% client-side (`questionAnnulledInAnySimulado()` em `app/questoes/page-client.tsx`), reaproveitando os dados de `simulado_questions` já embutidos no `select()` de `app/questoes/page.tsx` (nenhuma nova query para os vínculos, zero N+1; a inclusão do status `annulled` acrescenta uma consulta fixa de contagem ao dashboard).
- [x] Rótulos no plural; os dois filtros permanecem visíveis com contador `(0)`, preservando a ocultação das demais opções. Seleção única de Status: cada filtro combina separadamente com os demais critérios.
- [x] Cada questão conta **uma única vez** mesmo anulada em múltiplos simulados (embeds do PostgREST não duplicam a linha-pai).
- [x] Ambos os filtros compõem normalmente com os demais filtros existentes (disciplina, assunto, banca, órgão, ano, dificuldade, busca) — mesma função `questionMatchesFilters()`.
- [x] Nenhuma migration criada. Nenhuma alteração de layout/dark premium. Nenhum comportamento pré-existente alterado.
- [x] `npx tsc --noEmit` e `npm run build` limpos; lint sem novos problemas em relação à baseline.

---

## 02/09/2026 — Consolidação oficial das interfaces

- [x] Formalizadas exatamente duas bases visuais: Dark Premium e Clean Premium.
- [x] `app/globals.css` centraliza contratos neutros e preserva classes históricas como compatibilidade.
- [x] `AppShell` declara Clean Premium para Aluno/Professor e Dark Premium para Admin sem alterar a composição existente.
- [x] `PageBackground` declara explicitamente a base selecionada.
- [x] Nenhuma página foi convertida ou redesenhada; APIs, regras de negócio e banco permaneceram inalterados.
- [x] Nenhuma migration foi criada, alterada ou executada nesta Sprint.

_Atualizado automaticamente pelo agente a cada implementação concluída._

---

## Sprint A — Cadastro de Aluno — ✅ Concluído

- [x] Tabela `students` com status `pending | active | blocked | inactive`
- [x] API `POST /api/admin/students/create` — cria conta Supabase Auth + perfil
- [x] API `POST /api/admin/students/resend-welcome` — reenvia e-mail
- [x] Páginas `/alunos`, `/alunos/novo`, `/alunos/[id]`
- [x] E-mail de boas-vindas ao cadastrar aluno
- [x] Migration `006_students.sql` aplicada

---


## Sprint E-mails — ✅ Implementado em 2026-06-12

- [x] Primeiro e-mail institucional do aluno atualizado para o assunto **"🦉 Você chegou!"**.
- [x] Template HTML claro/premium criado em `app/lib/email/studentWelcomeTemplate.ts`, com espaçamento confortável entre linhas e parágrafos.
- [x] Envio institucional de boas-vindas via Resend nas rotas de criação e reenvio de aluno.
- [x] `POST /api/admin/students/create` passa a enviar o e-mail institucional de boas-vindas ao cadastrar aluno.
- [x] `POST /api/admin/students/resend-welcome` passa a reenviar o e-mail institucional de boas-vindas.
- [x] Perfil do aluno em `/admin/alunos/[id]` recebeu botão **Reenviar boas-vindas** no card **Sistema**.
- [x] Índice de funções atualizado.

## Sprint B — Jornadas (Admin) — 🔄 Implementado, aguardando testes e ajustes finais

> **✅ Reconciliado 07/09/2026:** o módulo de Jornadas (Admin + Aluno) está completo e em uso — ver `AGENTS.md` ("Estado Atual do Projeto": "Módulo de Jornadas completo (admin + área do aluno)") e `docs/INDICE_FUNCOES_SISTEMA.md`, seção 9. A migration das 4 tabelas (histórico: `007_jornadas.sql`) está aplicada em produção — confirmado por evidência indireta: `supabase/migrations/20260713150000_add_jornada_release_duration.sql` adiciona uma coluna à tabela `jornadas`, o que só é possível se a tabela já existir. Os itens abaixo marcados "[ ]" que se referem à migration ou a testes automatizados residuais permanecem como registro histórico da Sprint; os dois botões específicos ("Incluir em Jornada" no detalhe do simulado e "Atribuir a Jornada" no perfil do aluno) não foram encontrados no código atual e continuam genuinamente pendentes — ver seção G do relatório da Sprint de 07/09/2026.

### Banco de dados

- [x] Migration `007_jornadas.sql` criada com as 4 tabelas
- [x] Tabela `jornadas` com status `draft | published | archived`, índices e trigger `updated_at`
- [x] Tabela `jornada_simulados` com unique `(jornada_id, simulado_id)` e `(jornada_id, order_number)`
- [x] Tabela `student_jornadas` com unique `(student_id, jornada_id)` e check `expires_at > started_at`
- [x] Tabela `student_jornada_simulados` com unique `(student_jornada_id, jornada_simulado_id)`
- [x] **Migration aplicada no Supabase** — reconciliado 07/09/2026, ver nota acima (histórico original: "arquivo criado, não aplicado")

### APIs

- [x] `GET/POST /api/admin/jornadas` — listar e criar jornada
- [x] `GET/PATCH/DELETE /api/admin/jornadas/[id]` — ler, publicar, arquivar, editar, excluir
- [x] `GET/POST/DELETE /api/admin/jornadas/[id]/simulados` — listar, vincular, remover simulado
- [x] `PATCH /api/admin/jornadas/[id]/simulados/reorder` — reordenar por drag-and-drop
- [x] `GET/POST /api/admin/jornadas/[id]/students` — listar alunos e atribuir aluno
- [x] `PATCH /api/admin/jornadas/[id]/students/[studentId]` — cancelar matrícula e adicionar dias
- [x] `GET /api/admin/jornadas/release-job` — job de liberação progressiva (endpoint HTTP)

### Funcionalidades — Checklist da Seção 14

- [x] Admin consegue criar, editar, publicar e arquivar uma Jornada
- [x] Admin consegue adicionar simulados à Jornada (incluir existente)
- [x] Admin consegue reordenar simulados via drag-and-drop (framer-motion `Reorder`)
- [x] Simulados têm botão "Incluir em Jornada" **na listagem** (`/simulados`)
- [ ] Simulados têm botão "Incluir em Jornada" **no detalhe** (`/simulados/[id]`) ← não implementado
- [x] Admin consegue atribuir aluno a uma Jornada publicada
- [x] Sistema calcula datas de liberação corretamente **sem `exam_date`** (`intervalo = meses×30 / total`)
- [x] Sistema calcula datas de liberação corretamente **com `exam_date`** (`intervalo = (exam_date - 7d - started_at) / total`)
- [x] E-mail de boas-vindas disparado assincronamente na atribuição (via Resend)
- [x] Job de liberação progressiva implementado e idempotente
- [x] E-mail de liberação disparado assincronamente quando simulado é liberado (via Resend)
- [x] Admin consegue cancelar matrícula de aluno
- [x] Admin consegue adicionar dias ao `expires_at` de uma matrícula
- [x] Admin vê progresso dos alunos na tela da Jornada (`completed / total`)
- [x] Validações de negócio implementadas nas APIs (publicar sem simulado, effective_end_date < hoje, aluno já matriculado, etc.)
- [ ] **Validações testadas** ← sem testes automatizados

### Implementado após Sprint B

- [x] **Edição de dados do aluno** — campos nome, telefone, CPF, observações e concursos de interesse editáveis pelo admin em `/admin/alunos/[id]`
- [x] **Histórico de atividades** — tabela `student_activity_log` com timeline visual na página do aluno
- [x] **Log de edição de campos** — registra campo, valor anterior e novo valor
- [x] **Log de mudança de status** — registra transição de status do aluno
- [x] **Log de atribuição de jornada** — registra início, expiração e quantidade de simulados
- [x] **Log de cancelamento de jornada** — registra qual jornada foi cancelada
- [x] **Log de extensão de prazo** — registra prazo anterior, novo prazo e dias adicionados
- [x] **Log de conclusão de simulado** — registra acertos, percentual e tempo gasto
- [x] **Jornadas inscritas** — seção na página do aluno com progresso e barra percentual
- [x] Migration `008_student_activity_log.sql` criada e aplicada

### Pendências identificadas no Sprint B

- [ ] Botão "Incluir em Jornada" na página de detalhe do simulado (`/simulados/[id]`)
- [ ] Botão "Atribuir a Jornada" no perfil do aluno (`/admin/alunos/[id]`) — previsto na spec seção 3.1
- [ ] Recálculo de `scheduled_release_at` ao editar `exam_date` com alunos ativos — spec seção 2.4
- [ ] Reenvio manual de e-mail de boas-vindas da Jornada pelo admin — spec seção 5
- [x] Migration aplicada no Supabase (production/staging) — reconciliado 07/09/2026, ver nota acima
- [x] Cron declarado em `vercel.json` para chamar `/api/admin/jornadas/release-job` uma vez por dia às 04h00 de Brasília (`07:00 UTC`), protegido por `CRON_SECRET` e compatível com o limite diário atualmente aplicado pela Vercel ao projeto; torna-se ativo após o próximo deploy de produção aprovado.

### Páginas implementadas

- [x] `/admin/jornadas` — listagem com filtros por status e busca por nome
- [x] `/admin/jornadas/nova` — formulário de criação com preview de `effective_end_date`
- [x] `/admin/jornadas/[id]` — detalhe com info, simulados e tabela de alunos com progresso
- [x] `/admin/jornadas/[id]/editar` — abas Informações + Simulados com drag-and-drop
- [x] Sidebar — grupo "Jornadas" com ícones MapPin e Pencil

---


### Ajuste do Sprint Raio-X de Provas — 2026-05-29

- [x] Nome da análise gerado automaticamente no padrão `RaioX - Prova - [Concurso] - [Cargo] - [Ano] - [Banca]`.
- [x] Campo manual de nome da análise removido da tela de nova análise.
- [x] Nova análise agora carrega bancas cadastradas de `exam_boards`.
- [x] Banca da análise passa a ser selecionada por busca na própria tela.
- [x] Caso a banca não exista, a tela permite cadastrar e selecionar usando `/api/admin/exam-boards`.
- [x] API de análise reforçada para sempre derivar o título no backend a partir dos metadados informados.


### Ajuste do Sprint Raio-X de Provas — 2026-05-30

- [x] Caixa de banca reduzida: busca + tag verde de selecionada + resultados + cadastrar banca.
- [x] Removido card marrom duplicado da banca selecionada.
- [x] Entrada da nova análise alterada para texto bruto no mesmo padrão do Importador com IA.
- [x] Editor compartilhado passou a destacar indicações de imagem e imagens com marca-texto/realce visual.
- [x] Nomenclatura visual alterada para Assunto principal e Tópico de cobrança.
- [x] Raio-X aprofundado para detalhar o que foi cobrado dentro de cada assunto de Informática/TI.
- [x] Rotas de IA do Raio-X passam a usar a mesma configuração de modelo da importação (`OPENAI_IMPORT_MODEL`, com fallback para `OPENAI_MODEL`).

## Sprint C — Jornadas (Aluno) — ✅ Concluído

> **✅ Reconciliado 07/09/2026:** confirmado por evidência direta no código atual da `main` — `app/minhas-jornadas/page.tsx` + `page-client.tsx` e `app/minhas-jornadas/[id]/page.tsx` + `page-client.tsx` existem e implementam a listagem e o detalhe; os estados `locked_late`/`expired` (entre outros) estão presentes em ambos os `page-client.tsx`. Ver também `AGENTS.md` ("Módulo de Jornadas completo (admin + área do aluno)"). Escopo original (histórico) abaixo, mantido para registro:

Depende de Sprint B concluído e migration aplicada.

Escopo previsto:
- [x] Página `/minhas-jornadas` — lista as jornadas do aluno com progresso
- [x] Página `/minhas-jornadas/[id]` — detalhe da jornada com simulados e status de liberação
- [x] Integração com `/meus-simulados/[id]` — simulados acessados via jornada
- [x] Estados visuais: `locked`, `locked_late`, `available`, `in_progress`, `completed`, `expired`
- [x] Atualização de `student_jornada_simulados.status` conforme tentativas do aluno

---

## Sprint D — Google + Pagamento — ⬜ Fase 2 (futuro)

> **Nota 07/09/2026:** OAuth Google segue sem evidência de implementação em `main`. A parte de "pagamento" está sendo endereçada por uma integração Hotmart em desenvolvimento em branch separada (`hotmart-homologacao`, não mesclada a `main` nesta data) — abordagem distinta do gateway genérico originalmente previsto aqui; não confundir os dois.

- [ ] OAuth Google com merge de conta por email
- [ ] Integração com gateway de pagamento
- [ ] Checkout e gestão de assinaturas/jornadas pagas

---

## Sprint E — Raio-X de Provas — 🔄 MVP implementado para teste

### Decisões aplicadas

- [x] Nome oficial: **Raio-X de Provas**
- [x] Item separado no menu lateral
- [x] MVP sem upload de PDF; entrada inicial por texto bruto, no mesmo padrão do Importador com IA
- [x] Preparado para múltiplas disciplinas no futuro; padrão atual: Informática/TI
- [x] Campos do cabeçalho: Concurso, Cargo, Ano e Banca
- [x] Questões fora da disciplina selecionada devem ser ignoradas pela IA
- [x] IA tenta sugerir gabarito, com edição manual pelo professor
- [x] Opção de marcar questão como anulada
- [x] Editor aceita imagens inline onde o professor colocar
- [x] Badge para questão com imagem/análise visual
- [x] Dashboard com Mapa de Cobrança por assunto principal, tópico de cobrança e conhecimentos cobrados
- [x] Questões exibidas em cards no padrão operacional do Importador com IA
- [x] Ações por questão: Enviar para revisão, Publicar, Descartar, Criar variações
- [x] Seleção em massa com barra fantasma
- [x] Seção final de Clones da Prova preparada como “Em breve”

### Arquivos criados/alterados

- [x] `RODAR-NO-SUPABASE/011_raio_x_provas.sql`
- [x] `app/admin/raio-x-provas/*`
- [x] `app/api/admin/exam-analyses/*`
- [x] `app/components/Sidebar.tsx`
- [x] `app/components/AppShell.tsx`
- [x] `docs/INDICE_FUNCOES_SISTEMA.md`

### Pendências de teste

- [ ] Rodar migration `011_raio_x_provas.sql` no Supabase
- [ ] **Rodar migration `014_raio_x_visual_status.sql`** — enquanto não rodar, análise de prova usa workaround com valores antigos da constraint
- [ ] **Rodar migration `015_exam_contests_positions.sql`** — enquanto não rodar, botão "Cadastrar cargo/concurso" exibe erro explicativo ao usuário
- [ ] Testar análise com `OPENAI_API_KEY` configurada
- [ ] Testar questão com imagem colada no editor
- [ ] Testar envio para revisão exigindo assunto selecionado
- [ ] Testar geração de variações por questão
- [ ] Implementar futuramente geração real de clones da prova

---

## Sprint Raio-X de Provas — atualização de fluxo de revisão — ✅ Implementado em 2026-05-30

- [x] Nova análise agora possui campo de observações iniciais do professor.
- [x] Tela de criação exibe processamento premium com etapas, barra de progresso e botão "Ver questões analisadas" ao concluir.
- [x] Tela de detalhe reorganizada em dois modos: "Revisar questões" e "Ver Raio-X final".
- [x] Revisão passou a exibir uma questão por vez, com navegação por questão e progresso.
- [x] Cada questão possui caixa editável de classificação: assunto no banco, assunto principal, tópico de cobrança, dificuldade, perfil da cobrança e parecer do professor.
- [x] Raio-X final fica em card único, com texto editável pelo professor.
- [x] Botão "Refazer análise" oferece duas opções: refazer apenas o Raio-X ou refazer análise completa.
- [x] Prompt do Raio-X não tenta mais falar sobre adiamentos/cancelamentos; usa apenas dados informados e observações do professor.
- [x] Importador com IA recebeu opção "Prova completa" nos assuntos padrão para uso em textos de prova inteira.
- [x] Migration `013_raio_x_fluxo_revisao_final.sql` criada para adicionar `teacher_opinion` às questões analisadas.


### Ajuste Raio-X — normalização, progresso e status visual — ✅ Implementado

- [x] Campo de banca ajustado para autocomplete compacto, sem card/listagem permanente.
- [x] Concurso, Cargo, Ano e Banca normalizados no frontend e reforçados no backend.
- [x] `visual_analysis_status` padronizado para `none | pending | applied | review_required | failed`.
- [x] Criado SQL `014_raio_x_visual_status.sql` para corrigir a constraint do Supabase e migrar valores antigos.
- [x] Tela de processamento do Raio-X agora exibe barras individuais por tarefa com percentual.
- [x] Em caso de erro, o processamento informa a etapa, mantém contexto e oferece **Tentar novamente** ou **Voltar para edição**.

---

## Atualização — Raio-X: excluir análise + filtros na listagem + autocomplete concurso/cargo + C/E premium — ✅ Implementado em 2026-05-30

- [x] `DELETE /api/admin/exam-analyses/[id]` — exclui análise e suas questões analisadas.
- [x] Botão "Excluir" na listagem: hover na linha, confirmação inline.
- [x] Botão "Excluir" no detalhe: topo direito, confirmação em linha antes de redirecionar.
- [x] Filtros na listagem (Concurso, Cargo, Banca, Ano): dropdowns gerados dos valores existentes; "Limpar filtros" quando ativo.
- [x] Nova análise: Concurso e Cargo usam `FieldSearch` (autocomplete com sugestões do banco, digitação livre aceita).
- [x] Alternativas C/E no QuestionCard do Raio-X: corujinha na correta, Certo correto = verde, Errado correto = vermelho; hover direcional por tipo.

---

## Atualização — Raio-X: card de questão alinhado ao Importador com IA — ✅ Implementado

- [x] Card de questão do Raio-X compactado.
- [x] Barra de metadados reorganizada no padrão Ano/Banca/Dificuldade/Tipo/Status.
- [x] Editor rico compartilhado mantido, com a mesma base do Importador com IA.
- [x] Alternativas reduzidas e com botão circular para marcação de gabarito.
- [x] Ações movidas para rodapé, reduzindo poluição visual no topo.
- [x] Classificação da IA e Parecer do Professor agrupados em bloco compacto.

---

## Atualização — Normalização de assuntos Microsoft — ✅ Implementado em 2026-06-01

- [x] Regra oficial definida: `Windows` → `Microsoft Windows`, `Word` → `Microsoft Word`, `Excel` → `Microsoft Excel`, `PowerPoint` → `Microsoft PowerPoint`.
- [x] Cadastro individual de assuntos normaliza automaticamente esses quatro nomes antes de salvar.
- [x] Cadastro em massa de assuntos normaliza automaticamente esses quatro nomes antes de salvar.
- [x] Placeholders da área de Assuntos foram ajustados para a nova nomenclatura.
- [x] Prompts e fallbacks do Raio-X de Provas foram ajustados para usar os nomes completos nos assuntos principais.
- [x] Criado SQL `011_renomear_assuntos_microsoft.sql` para renomear/mesclar assuntos existentes no banco e preservar vínculos das questões.
- [x] Índice do sistema atualizado em `docs/INDICE_FUNCOES_SISTEMA.md`.

### Pendência operacional

- [ ] Rodar `RODAR-NO-SUPABASE/011_renomear_assuntos_microsoft.sql` no Supabase antes de validar a nomenclatura antiga no banco real.

## Sprint — Importador com IA / Órgão da questão — ✅ Concluído

> Reconciliado 07/09/2026: `questions.orgao` está em uso ativo e consolidado em produção — coluna selecionada em `app/questoes/page.tsx`, exibida/editada no Banco de Questões, e com propagação/backfill documentados em `docs/INDICE_FUNCOES_SISTEMA.md` (seções 19.14 e 19.17, 2026-06-03/2026-06-09). O arquivo `012_questions_orgao.sql` não está mais presente no repositório (padrão do projeto para SQLs avulsos rodados manualmente no Supabase — ver também `RODAR-NO-SUPABASE/`); não localizado em nenhum ponto do histórico do git. Não há evidência de coluna ausente ou feature quebrada — mantido como concluído com base no uso corrente do código.

- [x] Importador com IA passa a detectar `Órgão:` / `Orgao:` em textos colados de portais como QConcursos.
- [x] Card de importação passa a exibir e permitir edição do campo Órgão antes do envio para revisão.
- [x] Fluxo de salvamento da importação passa a persistir `questions.orgao`.
- [x] Editor central de questão passa a carregar, editar e salvar `orgao`.
- [x] Migration `012_questions_orgao.sql` — reconciliado 07/09/2026, ver nota acima.
- [ ] Script destrutivo `013_descartar_questoes_inseridas_hoje.sql` (opcional, pontual) — sem relevância atual, mantido apenas como registro histórico.

## Atualização — Banco de Questões: relatório de uso em simulados — ✅ Implementado em 2026-06-08

- [x] `/questoes` passa a carregar os vínculos atuais da questão em `simulado_questions`.
- [x] Card da questão exibe a seção **Uso em simulados** na parte inferior.
- [x] Simulados vinculados aparecem como chips clicáveis para `/simulados/[id]`.
- [x] Questões removidas de simulados não aparecem no relatório, pois a remoção apaga o vínculo em `simulado_questions`.
- [x] Índice atualizado em `docs/INDICE_FUNCOES_SISTEMA.md`.
- [x] Documentação de simulados atualizada em `docs/Sprint-simulados.md`.

## Atualização — Edição de Simulados: enviar questão para outro simulado + índice de acertos — ✅ Implementado em 2026-06-08

- [x] `/simulados/[id]/editar` ganhou ação por questão para enviar/vincular a questão a outro simulado sem sair da tela atual.
- [x] A ação mantém a questão no simulado original e usa o endpoint existente `POST /api/admin/simulados/[id]/questions`.
- [x] Cards de questões vinculadas e seletor do banco exibem índice real de acerto por questão.
- [x] O índice considera `simulado_answers` por `question_id`, com acertos, erros, total respondido e percentual.
- [x] Índice atualizado em `docs/INDICE_FUNCOES_SISTEMA.md`.
- [x] Documentação de simulados atualizada em `docs/Sprint-simulados.md`.

## Atualização — Raio-X: duplicidade preventiva no banco de questões — ✅ Implementado em 2026-06-08

- [x] `/admin/raio-x-provas/[id]` passa a checar duplicidade no banco antes do envio para revisão/publicação.
- [x] A checagem usa `/api/admin/questions/check-duplicate` e considera questões existentes em qualquer status.
- [x] Questões duplicadas mostram aviso no card e ocultam **Publicar** e **Enviar para revisão**.
- [x] O bloqueio posterior via `ignored_temp_ids` do salvamento foi mantido como segunda camada.
- [x] Índice atualizado em `docs/INDICE_FUNCOES_SISTEMA.md`.
- [x] Documentação do sprint atualizada em `docs/Sprint-raio-x.md`.

## Atualização — Raio-X Relatório: mapa de cobrança por tópico — ✅ Implementado em 2026-06-08

- [x] A seção **O que foi cobrado dentro de cada assunto** passou a exibir tags em lista com setas.
- [x] O Parecer do Professor deixou de aparecer como tag nos cards de tópico.
- [x] O parecer permanece como insumo editorial do Parecer EstudoTOP do relatório.
- [x] Índice e documentação do sprint atualizados.

## Atualização — Raio-X: recuperar status Revisada sem regenerar — ✅ Implementado em 2026-06-08

- [x] Análises com Raio-X já gerado podem voltar para **Revisada** ao salvar, sem regenerar relatório.
- [x] O botão **Ver Raio-X final** também recupera o status quando as questões ativas estão classificadas/revisadas.
- [x] Questões anuladas continuam sem bloquear a conclusão.
- [x] Índice e documentação do sprint atualizados.


## Atualização — Assuntos: normalização visual de conectivos — ✅ Implementado em 2026-06-10

- [x] Confirmado que a tela `/assuntos` possuía mais de uma renderização do nome do assunto.
- [x] O card fechado/truncado ainda usava `item.name` diretamente, por isso continuava exibindo `Internet E Rede...`.
- [x] Criada/reforçada a função `normalizeDisplayName()` em `app/lib/utils/text.ts` para exibição segura.
- [x] Cards, mensagens e confirmações da página `Assuntos` passaram a usar `normalizeDisplayName()` na exibição.
- [x] Índice atualizado em `docs/INDICE_FUNCOES_SISTEMA.md`.
- [x] Não houve alteração de banco de dados nem SQL.

## Atualização — Seletor de questões do Simulado: filtros recolhíveis, cards compactos e modelo — ✅ Implementado em 2026-06-10

- [x] Corrigido erro de runtime em `/assuntos`: `normalizeDisplayName is not a function`.
- [x] A página `/assuntos` agora usa normalização visual local segura para evitar falhas de bundle/hot reload.
- [x] O modal **Selecionar questões** em `/simulados/[id]/editar` ganhou botão para recolher/expandir filtros.
- [x] Os cards do seletor de questões foram compactados apenas nessa tela, com menor fonte e menor espaçamento para caber mais questões na área visível.
- [x] Cada questão do seletor ganhou ação **Usar como modelo**, reaproveitando o fluxo existente de criação manual por modelo.
- [x] A tela `/simulados` passou a manter a sidebar visível: as camadas decorativas do fundo foram alteradas de `fixed` para `absolute`.
- [x] Índice atualizado em `docs/INDICE_FUNCOES_SISTEMA.md`.
- [x] Não houve SQL nem alteração de banco.

### Ajuste — Seletor de questões do Simulado e Assuntos — 2026-06-10

- [x] Corrigida a rolagem do modal **Selecionar questões**: filtros e cards agora rolam juntos.
- [x] Barra de filtros do seletor agora recolhe de fato e mostra estado compacto.
- [x] Compactação visual do seletor mantida apenas nessa tela.
- [x] Nomes de assuntos no seletor e na página `/assuntos` passam por normalização local segura para exibir conectivos em minúsculo.

## Ajuste — Seletor de questões do Simulado: foco automático nos filtros e dropdown acima dos cards — ✅ Implementado em 2026-06-10

- [x] Filtros multi-seleção do modal **Selecionar questões** agora focam automaticamente o campo de busca ao abrir.
- [x] O usuário pode clicar no filtro e começar a digitar imediatamente, sem segundo clique no campo de busca.
- [x] Dropdowns dos filtros agora ficam acima dos cards de questões e dos botões do card, evitando sobreposição por trás.
- [x] Mantida a regra de compactação apenas nessa tela.
- [x] Não houve SQL nem alteração de banco.

## Sprint E-mails — correção do e-mail institucional de boas-vindas — ✅ Implementado em 2026-06-12

- [x] O reenvio manual em `/admin/alunos/[id]` agora usa o e-mail institucional **"🦉 Você chegou!"**.
- [x] O reenvio deixou de usar o fluxo de primeiro acesso/senha, evitando o envio do e-mail "Seu acesso foi liberado" com login/link indefinidos.
- [x] O template `studentWelcomeTemplate` foi redesenhado com fundo claro, interface clean, card branco, tipografia legível e espaçamento confortável entre parágrafos.
- [x] O cadastro administrativo de aluno também usa o mesmo template institucional de boas-vindas.
- [x] O status `welcome_email_status` passa a ser atualizado para `sent` após envio bem-sucedido e para `failed` em caso de erro.

## Sprint E-mails — reforço do template claro e reenvio institucional — ✅ Corrigido em 2026-06-12

- [x] `studentWelcomeTemplate` foi substituído por uma versão clara, sem qualquer bloco de primeiro acesso, login, senha, link ou botão de definição de senha.
- [x] O corpo do e-mail agora segue exatamente o texto institucional aprovado para o assunto **"🦉 Você chegou!"**.
- [x] `POST /api/admin/students/resend-welcome`, criação administrativa de aluno e helper `sendStudentWelcomeEmail` enviam o mesmo HTML claro e também uma versão `text/plain` do conteúdo.
- [x] O e-mail institucional possui marcador interno `ESTUDOTOP_WELCOME_CLEAN_V3` para diferenciar claramente o template novo de qualquer e-mail antigo em cache ou fluxo de primeiro acesso.

---

## Atualização — Categoria visual das Jornadas — ✅ Implementado em 2026-06-13

- [x] Campo de categoria incluído no modelo de Jornada.
- [x] Categorias oficiais: Área da Saúde, Policial, Tribunais e Administrativo.
- [x] Criação de Jornada permite selecionar a categoria com prévia visual.
- [x] Edição de Jornada permite alterar a categoria.
- [x] Cards da listagem usam a miniatura correspondente à categoria, sem alternância por índice.
- [x] Quatro imagens oficiais adicionadas em `public/jornadas/categories/`.
- [x] APIs de criação e edição validam os valores permitidos.
- [x] Índice funcional e documentação da Sprint Jornadas atualizados.
- [ ] Executar `app/supabase_migrations/011_jornadas_categoria.sql` no Supabase antes dos testes integrados.

---

## Atualização — Admin Simulados/Jornadas — 2026-06-17

- [x] Edição de questão aberta pelo Simulado em modo popup agora salva direto no banco e não exibe botão Publicar.
- [x] Perfil do aluno ganhou modal **Ver cronograma da jornada** dentro de Jornadas inscritas.
- [x] Modal do cronograma mostra datas previstas/reais, status e tentativas por simulado.
- [x] Admin pode liberar manualmente um simulado para um aluno sem alterar as datas dos demais.
- [x] Admin pode reverter liberação manual apenas se o aluno ainda não iniciou/concluiu o simulado.
- [x] Admin pode ajustar tentativas consumidas por aluno/simulado sem apagar histórico real.

---

## Atualização — Padronização de modais de confirmação/aviso/sucesso — ✅ Implementado em 2026-06-22

- [x] Levantamento completo de todos os modais do sistema feito a partir de `docs/INDICE_FUNCOES_SISTEMA.md` (seção 20 — mapa de modais).
- [x] `PremiumModal` (`app/components/ui/PremiumModal.tsx`) passou a ser o componente central para modais de confirmação/aviso/sucesso/erro, com prop `theme` (`"dark"` ou `"light"`) para acompanhar o tema da tela onde é usado, prop `icon` para casos com ícone customizado e `dismissible` para esconder o botão de fechar quando a confirmação é obrigatória.
- [x] Migrados para usar o `PremiumModal` por dentro: `app/questoes/duplicatas/page-client.tsx` (limpeza de duplicatas), `app/assuntos/page-client.tsx` e `app/disciplinas/page-client.tsx` (ativar/inativar/excluir), `app/minhas-jornadas/[id]/page-client.tsx` (aviso de progressão) e `app/meus-simulados/[id]/page-client.tsx` (`FinishConfirm` e `FullScreenModal`, este preservando o ícone grande e a cor do botão por contexto de acerto/erro durante a prova).
- [x] Nenhuma assinatura de função local existente foi alterada — apenas a casca visual interna passou a reaproveitar o componente central.
- [x] Modais com barra de progresso/steps (`questoes/page-client.tsx`, `questoes/gerar-ia/page-client.tsx`), o `DarkOverlay` genérico (`admin/jornadas/[id]/page-client.tsx`) e os modais funcionais de formulário/cronograma (`admin/alunos/[id]/page-client.tsx`) foram deixados de fora desta rodada por decisão do usuário.
- [x] `tsc --noEmit` e `eslint` rodados nos arquivos alterados — sem novos erros introduzidos.
- [x] Índice atualizado em `docs/INDICE_FUNCOES_SISTEMA.md` (seção 20.1, 20.2, 20.3, 20.4 e nova 20.7).

---

## Sprint Resultados — Etapa 1 Parecer da Coruja — ✅ Implementado em 2026-06-24

- [x] Criado documento oficial `docs/Sprint-resultados.md` para centralizar todas as decisões pedagógicas, visuais e técnicas da Sprint Resultados.
- [x] Tela de resultado do aluno passou a usar a Etapa 1 com Coruja por faixa, título dinâmico, resultado numérico, parecer-base, sinais comportamentais e convite para continuar.
- [x] Adicionadas 5 corujas oficiais em `public/images/resultados/`, uma para cada faixa de aproveitamento.
- [x] Implementadas 5 faixas oficiais: 0–10%, 11–40%, 41–74%, 75–99% e 100%.
- [x] Implementados 25 pareceres-base aprovados, com 5 variações por faixa.
- [x] Sinais comportamentais entram depois do parecer-base e respeitam o limite de até 2 sinais positivos e até 2 pontos de atenção.
- [x] Eventos de inatividade superiores a 60 segundos passam a ser registrados durante a execução do simulado.
- [x] Uso da tesourinha passa a ser registrado por questão durante a execução do simulado.
- [x] Anti-cheat detecta outra janela/aplicativo por `window.blur`, com tolerância contínua de 10 segundos, preservando registro imediato para troca de guia/minimização e evitando duplicidade entre eventos.
- [x] Durante o `window.blur`, a prova exibe contagem regressiva central de 10 a 1; voltar ao simulado remove o alerta instantaneamente, e chegar ao fim registra a ocorrência pela API já existente.
- [x] API de resultado passa a retornar métricas comportamentais para alimentar o Parecer da Coruja.
- [x] Detalhe administrativo do simulado passa a exibir tempo médio de resolução junto da nota média.
- [x] Índice atualizado para apontar `docs/Sprint-resultados.md` como fonte oficial da Sprint Resultados.
- [ ] Executar `app/supabase_migrations/014_resultados_behavior_metrics.sql` no Supabase antes dos testes integrados.

### Ajuste — Jornada do aluno: cronograma e resultado — ✅ Implementado

- [x] Tabela **Liberações individuais** em `/minhas-jornadas/[id]` mantém os botões de simulados concluídos alinhados e com mesma largura.
- [x] Simulado concluído exibe **Resolvido** em verde e **Ver resultado** na mesma célula de status.
- [x] Cabeçalho e células do cronograma foram alinhados por coluna para melhorar organização visual.
- [x] Ajuste visual restrito à área do aluno, sem alteração de API, banco ou regra de liberação.

### Ajuste — Edição de Jornada em dark premium — ✅ Implementado em 2026-07-08

- [x] Tela `/admin/jornadas/[id]/editar` ajustada para manter o padrão dark premium de Jornadas.
- [x] Aba Informações convertida para componentes `variant="jornada"`.
- [x] Aba Simulados / alteração de ordem convertida para cards e botões dark premium.
- [x] Nenhuma regra de banco, API ou fluxo de reordenação foi alterada neste ajuste visual.



## Ajuste — Jornada Admin: estados dos simulados no detalhe — ✅ Implementado

- [x] Na tela de detalhe da Jornada, simulados futuros agora aparecem como **Programado**.
- [x] O estado **Bloqueado** deixou de ser usado na lista administrativa geral de simulados da Jornada, pois bloqueio depende da matrícula/progressão individual do aluno.
- [x] Arquivo alterado: `app/admin/jornadas/[id]/page-client.tsx`.

---

## Governança Técnica Oficial — ✅ Implantada em 2026-07-10

- [x] Criada a Constituição Técnica oficial do EstudoTOP Simulados.
- [x] Criada a Política de Git e Versionamento, contemplando os fluxos por ZIP, Codex e Claude Code.
- [x] Criada a Política de Banco de Dados e Migrations.
- [x] Definido `supabase/migrations/` como único diretório oficial para novas migrations.
- [x] Reconhecido o banco Supabase atual como fonte operacional da estrutura em funcionamento.
- [x] Criada a Política de Assets.
- [x] Definido `public/` como única estrutura oficial para assets usados em runtime.
- [x] Criada a Política de Desenvolvimento com as 10 etapas obrigatórias de toda Sprint.
- [x] Criada a Política de Documentação.
- [x] Criada a Política de Deploy.
- [x] Criados os checklists oficiais de Sprint e Deploy.
- [x] Atualizado `docs/INDICE_FUNCOES_SISTEMA.md` com a seção de Governança Técnica Oficial.
- [x] Estabelecido que documentos aprovados permanecem congelados e só mudam quando houver alteração permanente da regra correspondente.
- [x] Nenhuma migration foi criada, alterada ou executada nesta atualização documental.

### Documentos oficiais criados

- `docs/00-CONSTITUICAO-TECNICA.md`
- `docs/01-POLITICA-GIT.md`
- `docs/02-POLITICA-MIGRATIONS.md`
- `docs/03-POLITICA-ASSETS.md`
- `docs/04-POLITICA-DESENVOLVIMENTO.md`
- `docs/05-POLITICA-DOCUMENTACAO.md`
- `docs/06-POLITICA-DEPLOY.md`
- `docs/07-CHECKLIST-SPRINT.md`
- `docs/08-CHECKLIST-DEPLOY.md`

---

## Consolidação — Índices de performance do módulo de questões — ✅ Convertido em migration oficial em 2026-07-10

- [x] O SQL avulso `performance-indexes.sql` (raiz do projeto, órfão, sem referências no código ou documentação) foi convertido em migration oficial.
- [x] Migration criada: `supabase/migrations/20260710120000_add_question_performance_indexes.sql`.
- [x] Finalidade: índices de performance do módulo de questões — filtros da listagem administrativa (`/questoes`), classificação de dificuldade em lote (`classify-difficulty`) e detecção de duplicatas por fingerprint (`exam_board_id`, `question_fingerprint`).
- [x] Conferência somente-leitura em `pg_indexes` do banco operacional realizada antes da conversão: 5 índices já existem com nome e definição idênticos (mantidos com `if not exists`, no-op), 4 ainda não existem (`idx_questions_year`, `idx_questions_status_difficulty`, `idx_questions_no_difficulty`, `idx_questions_board_fingerprint`).
- [x] Índices omitidos por redundância comprovada: `idx_question_subjects_question_id` e `idx_question_subjects_subject_id` — o banco já possui os equivalentes `question_subjects_question_id_idx` e `question_subjects_subject_id_idx`.
- [x] `performance-indexes.sql` removido da raiz, sem cópia paralela.
- [ ] **A migration NÃO foi executada.** Sua execução no Supabase depende de autorização explícita (MIG-012). O banco não foi alterado.

---

## Sprint Segurança do Banco — ✅ Concluído — Migrations criadas e executadas em 2026-07-10

> Reconciliado 07/09/2026: o título anterior ("aguardando autorização para execução") contradizia o corpo da própria seção, que já registrava a execução e a validação pós-execução concluídas em 2026-07-10 — ver "Estado" abaixo.

### Bloqueadores críticos auditados no banco operacional (somente leitura)

1. **`public.admin_update_auth_user_email(uuid, text)`** — SECURITY DEFINER, altera `auth.users`/`auth.identities`, com EXECUTE para PUBLIC, `anon` e `authenticated` (ACL confirmada em `pg_proc`). Permite troca de e-mail de qualquer conta com a anon key (account takeover). Sem consumidores no código atual (alteração de e-mail usa `auth.admin.updateUserById`).
2. **`public.exam_contests`** — policy "Admin full access to exam_contests" (`ALL`, `USING true`, `WITH CHECK true`) + grants completos para `anon`/`authenticated`.
3. **`public.exam_positions`** — policy "Admin full access to exam_positions" idêntica + mesmos grants.
4. **`public.question_alternatives.is_correct`** — policy "Students can read question alternatives" (`SELECT`, `USING true`) + grants completos expõem o gabarito via PostgREST. Nenhum cliente browser consulta a tabela; todo acesso real é server-side (service role).

### Migrations criadas (em `supabase/migrations/`)

- [x] `20260710124000_restrict_admin_update_auth_user_email.sql` — revoga EXECUTE de PUBLIC/`anon`/`authenticated` na RPC e mantém somente `service_role`; não altera a lógica da função.
- [x] `20260710124100_protect_exam_contests_and_positions.sql` — remove as duas policies abertas e revoga todos os grants de `anon`/`authenticated`; RLS permanece habilitado sem policy (mesmo padrão de `20260702140000_protect_simulado_data_tables.sql`); APIs admin seguem via service role.
- [x] `20260710124200_protect_question_alternatives_answer_key.sql` — remove a policy pública de SELECT e revoga todos os grants de `anon`/`authenticated`; preserva a policy administrativa `is_admin()`; alternativas continuam chegando ao aluno pelas APIs `/api/student/**`.

### Impacto esperado

- Nenhum fluxo funcional muda: todas as rotas afetadas usam `createSupabaseAdminClient()` (service role, que bypassa RLS e grants) com `requireAdmin`/`getStudentFromRequest`.
- O que deixa de funcionar é apenas o acesso direto indevido via PostgREST com anon key.

### Estado

- [x] **Migrations executadas manualmente no SQL Editor do Supabase em 2026-07-10**, na ordem 124000 → 124100 → 124200, com autorização do responsável.
- [x] **Validação pós-execução realizada em 2026-07-10** (somente SELECT em catálogos):
  - `admin_update_auth_user_email(uuid, text)` — ACL final `{postgres=X, service_role=X}`: EXECUTE revogado de PUBLIC, `anon` e `authenticated`; exclusivo de `service_role`.
  - `exam_contests` e `exam_positions` — RLS habilitado, **zero policies**, ACL final `{postgres, service_role}` (grants de `anon`/`authenticated` removidos).
  - `question_alternatives` — policy pública "Students can read question alternatives" removida; policy administrativa "Admins can manage question alternatives" (`is_admin()`) preservada; ACL final `{postgres, service_role}`.
  - Fluxos reconfirmados no código: nenhum consumo client-side; tudo via service role (`requireAdmin`/`getStudentFromRequest`); e-mail via `auth.admin.updateUserById`.
- [x] **Os quatro bloqueadores críticos de segurança estão ENCERRADOS.**
- [x] **Banco pronto para preview** (DEP-009 sem pendência crítica conhecida).
- [ ] **Produção ainda não homologada** — dependem: criação de `student_help_messages`, bucket `profile-avatars` + `profiles.avatar_url`, e homologação completa em preview (DEP-003/DEP-012).
- [!] **Ledger:** as versões `20260710124000/124100/124200` **não constam** em `supabase_migrations.schema_migrations` (última entrada: `20260707200751`), pois a execução manual via SQL Editor não registra no ledger da CLI. O ledger já não espelha os arquivos locais (histórico não reproduzível — MIG-008/MIG-009); a estrutura real do banco operacional prevalece como fonte da verdade. Não usar `migration repair` sem decisão explícita.
- Observação de hardening futuro (não bloqueante): `is_admin()` é SECURITY DEFINER sem `search_path` fixado — corrigir em migration própria.

---

## Sprint Login + Sprint Cadastro — ✅ Implementadas e testadas em localhost (2026-07-11/12)

### Sprint Login (visual)
- [x] Página `/login` com logo oficial (`public/images/Logo 04 -transp.png` via `next/image`), frase mantida, card escuro atualizado ("Correção + Resultado + Diagnóstico = Aprovação") e coluna institucional visível no mobile. Autenticação intocada. Ver índice seção 2.0.

### Sprint Cadastro (gestão de alunos)
- [x] **Desativar aluno** (reversível) e **Excluir definitivamente** (irreversível; nível 1 sem histórico, 409 `STUDENT_HAS_HISTORY` detecta histórico; nível 2 "Excluir aluno e todo o histórico" com senha do Admin + `EXCLUIR` — regra vigente de 23/12/2026) — modais premium + Zona de perigo. Ver índice seção 10.–1.
- [x] `isActiveProfile` corrigido: somente `active` → `profiles.is_active = true`; guards de aluno rejeitam `inactive`.
- [x] Reconciliação de contas incompletas (Auth/profile sem `students`) reutilizando o mesmo UUID — `lib/server/studentAccountRepair.ts`.
- [x] **Aprovação explícita do cadastro** (`POST /api/admin/students/[id]/approve`, idempotente) dispara o e-mail de boas-vindas pela função central `app/lib/server/sendStudentWelcomeEmail.ts`; mudança genérica de status nunca envia e-mail; reativação preservada sem Resend. Ver índice seção 10.–2.
- [x] **Links canônicos de e-mail**: `lib/server/publicAppUrl.ts` (fonte única `NEXT_PUBLIC_APP_URL`, sem fallback para a origem da request). Ver índice seção 11.0.
- [x] Importador com IA corrigido: chamadas a `analyze-batch` e `exam-boards/search` passaram a usar `adminFetch` (401 silencioso eliminado).

### Migration desta atualização
- [x] `supabase/migrations/20260711130000_students_approval_fields.sql` — `students.approved_at`, `approved_by` (FK profiles), `welcome_email_attempted_at`. **Já aplicada manualmente no Supabase em 2026-07-11** (colunas confirmadas por SELECT em catálogo). Como as demais execuções manuais, não consta no ledger da CLI.

### Correção — crash ao abrir o menu abaixo de `lg` (2026-07-12)
- [x] Causa: `app/components/Sidebar.tsx` usava nomes fixos de canal realtime (`sidebar-question-queue-counts`, `sidebar-help-messages-count`). Abaixo de `lg`, o `Sidebar` desktop (oculto por `display:none`, mas montado) e o `SidebarContent` do drawer coexistem; o segundo colidia com o canal já inscrito e o Supabase lançava `cannot add postgres_changes callbacks after subscribe()`, derrubando a página ("This page couldn't load") ao clicar no menu.
- [x] Correção: nomes de canal únicos por instância via `useId()`. Os breakpoints de navegação já eram complementares (`lg`) — nenhum ajuste de responsividade foi necessário; o botão/menu sempre esteve presente em 800px.

### Pendências conhecidas
- [x] Importador: sugestões de tópicos avaliados permanecem acima do card seguinte, e a inclusão do primeiro tópico seleciona automaticamente a questão não duplicada.
- [x] Nova questão: o `RichTextEditor` compartilhado passa a receber sua variante dark, alinhando toolbar e controles ao fundo escuro sem alterar colagem, HTML ou formatação.
- [x] Quatro `fetch` sem Bearer corrigidos com `adminFetch`: carregamento geral dos logs e atividades da sessão em `app/admin/logs/page-client.tsx`, upload de imagem em `app/questoes/nova/page-client.tsx` e geração em `app/questoes/[id]/variacoes/page-client.tsx`.
- [x] `/api/admin/upload-image` implementada com `requireAdmin`, validação de MIME, assinatura binária e limite de 5 MB; upload server-side para o bucket público `question-images` com nome imprevisível e erros sanitizados.
- [x] `supabase/migrations/20260801150000_create_question_images_bucket.sql` aplicada no ambiente pelo responsável em 2026-08-01; consulta somente-leitura confirmou o bucket público `question-images`, limite de 5 MB e MIME types JPEG/PNG/WebP. A execução não foi realizada pelo Codex.
- [ ] `NEXT_PUBLIC_APP_URL` duplicada no `.env.local` (limpar) e definir o domínio público oficial quando existir.
- [x] Lint pré-existente de `app/questoes/nova/page-client.tsx` corrigido pontualmente, sem alteração do fluxo de colagem ou upload de imagens.
- [ ] Dívida já registrada: duplicação `lib/` × `app/lib/`.
## Integridade de contas de alunos — implementação local em 2026-07-13

- Criado `lib/server/studentAccountService.ts` para criação/reconciliação, rollback compensatório, validação de `auth.users + profiles + students`, sincronização de e-mail e erros sanitizados.
- Integrados os fluxos reais de criação administrativa, confirmação do cadastro público, alteração de e-mail e bloqueio de aprovação de conta incompleta.
- Criada a migration não executada `supabase/migrations/20260713090000_student_account_integrity.sql`.
- Criados os scripts `scripts/sql/student-account-integrity-audit.sql` (SELECT) e `scripts/sql/student-account-integrity-cleanup.sql` (controlado, sem Auth e com `ROLLBACK`).
- Criados testes em `tests/student-account-integrity/student-account-integrity.spec.ts`.
- Pendência crítica: a criação histórica de `student_registration_confirmations` não está no histórico SQL local; o baseline remoto deve ser auditado antes de aplicar a migration.
- Nenhuma limpeza de dados, migration, alteração remota ou Auth foi executada nesta implementação.

### Correção do cadastro público em produção — 2026-07-13

- Reproduzido em `simulados.estudotop.com.br`: solicitação do código retornava 200, mas a confirmação retornava 409 `INTERNAL_ERROR` antes da criação da conta.
- Causa confirmada: `auth.admin.listUsers({ perPage: 200 })` retornava 500 quando o lote incluía uma posição defeituosa do Supabase Auth; leituras isoladas confirmaram que as demais posições permaneciam acessíveis.
- `findAuthUserByEmail` agora degrada a consulta do lote com erro para leituras unitárias, ignora apenas posições que o próprio Auth não consegue serializar e continua procurando o e-mail nas demais contas.
- A proteção contra duplicidade permanece no Supabase Auth: se a posição ilegível for justamente a conta procurada, `createUser` rejeita o e-mail existente e o rollback/erro sanitizado continuam preservados.
- Nenhuma migration foi criada, alterada ou executada nesta correção.

### Ajuste do código incorreto no cadastro público — 2026-07-13

- Código de confirmação incorreto agora é informado explicitamente ao usuário.
- O campo é limpo e volta a exibir o placeholder `000000`.
- Um novo código de 6 dígitos é criado e enviado automaticamente; o código anterior só é invalidado depois do envio bem-sucedido.
- Reenvios automáticos repetidos possuem intervalo mínimo de 60 segundos para reduzir abuso do endpoint de e-mail.
- O erro local `Erro inesperado ao iniciar cadastro` foi identificado como ausência de `REGISTRATION_TOKEN_SECRET`; o segredo dedicado foi configurado somente no `.env.local` da estação, sem fallback para service role e sem versionar ou documentar seu valor.
- Nenhuma migration foi criada, alterada ou executada neste ajuste.

### Threshold específico do reCAPTCHA em fluxos públicos de aquisição — 2026-09-03

- O helper `lib/server/recaptcha.ts` passou a aceitar `minScore` por chamada, preservando `0.5` como default.
- O ingresso público em Evento (`event_join_request`) e o cadastro público normal (`public_registration`) usam explicitamente `0.3`. A Central de Ajuda (`help_ticket_submit`) continua em `0.5`.
- O cadastro público passou a gerar o token v3 no cliente e validá-lo em `POST /api/auth/register` antes de qualquer consulta, gravação ou envio de e-mail. Token ausente, `success = false`, score ausente, action incorreta ou score abaixo do limite continuam bloqueados.
- A redução responde ao diagnóstico real de Production no Evento: token válido, action e hostname corretos, score `0.3` e nenhum erro do Google. A instrumentação segura do Evento permanece temporariamente para confirmar a aceitação em Production e deve ser removida em tarefa posterior.
- Nenhuma regra de confirmação, aprovação, duplicidade, Event intent, cooldown, associação ou envio de e-mail foi alterada. Nenhuma migration foi criada ou executada.

### Rastreabilidade de e-mails das Jornadas — 2026-07-13

- O cadastro do aluno passou a listar no card **Sistema** os e-mails de entrada em Jornadas e de liberação de simulados, além do e-mail de boas-vindas da conta.
- A inserção na Jornada agora envia duas comunicações distintas quando o primeiro simulado é liberado: entrada na Jornada e liberação do simulado.
- Liberações automáticas, manuais e reenvios validam também erros retornados pelo Resend antes de registrar o envio como concluído.
- Os nomes dos alunos no detalhe da Jornada agora apontam diretamente para o cadastro administrativo correspondente.
- Nenhuma migration foi criada, alterada ou executada neste ajuste.

### Intervalo de e-mails e aviso de duplicidade no cadastro — 2026-07-13

- A entrada em uma Jornada agora aguarda 10 segundos entre o e-mail da Jornada e o primeiro e-mail de liberação de simulado.
- O cadastro público informa explicitamente se o bloqueio ocorreu por e-mail, CPF ou pelos dois campos duplicados.
- A resposta pública informa somente os nomes dos campos conflitantes e não expõe valores nem dados da conta já existente.
- Nenhuma migration foi criada, alterada ou executada neste ajuste.

### Campos obrigatórios no cadastro público — 2026-07-13

- O envio do formulário identifica de uma só vez todos os campos obrigatórios não preenchidos.
- A mensagem informa nominalmente os campos ausentes e todos recebem destaque visual vermelho e `aria-invalid` para acessibilidade.
- O destaque de cada campo é removido individualmente assim que o aluno começa a corrigi-lo; a API preserva a validação no servidor e retorna a lista em `fields`.
- Nenhuma migration foi criada, alterada ou executada neste ajuste.

### Política única e segura de senhas — 2026-07-13

- Criada a política compartilhada `lib/auth/passwordPolicy.ts`: mínimo 8, máximo 64, maiúscula, minúscula, número, símbolo, sem sequência numérica crescente/decrescente de três dígitos, sem repetição tripla e sem dados pessoais normalizados.
- Criado `PasswordRequirements` e aplicado em `/alterar-senha`, `/primeiro-acesso` e `/redefinir-senha`, com retorno visual dinâmico, acessível e bloqueio do botão até senha e confirmação válidas.
- `complete-password-change`, `first-access` e o novo endpoint `reset-password` validam a mesma política no servidor com dados pessoais obtidos pelo usuário/token real.
- Redefinição e troca obrigatória deixaram de atualizar senha diretamente no navegador; flags auxiliares são alteradas somente depois do sucesso no Supabase Auth, com erro explícito para estado parcial.
- Gerador temporário centralizado, criptograficamente seguro, com mínimo de 12 caracteres e validação pela política. O reset administrativo não retorna mais a senha temporária no JSON.
- Não foram implementadas blacklist de senhas comuns nem expiração periódica. Reutilização não é comparada porque o Supabase não fornece verificação segura da senha anterior sem autenticação; nenhuma senha/hash paralelo é armazenado.
- Não existe atualmente alteração voluntária de senha no perfil; fluxo futuro deverá reutilizar a política central.

### Recuperação pública de senha via Resend — 2026-09-03

- [x] `/esqueci-senha` usa `POST /api/auth/forgot-password`, sem chamada direta ao Supabase Auth no navegador e sem depender de `resetPasswordForEmail()`/SMTP do Supabase para entrega.
- [x] O envio só ocorre para aluno `active`, com `approved_at`, perfil `student` e perfil ativo; pendentes e contas incompatíveis não recebem link. **Atualizado em 31/12/2026 (local):** conta criada por compra Hotmart comprovada dispensa `approved_at`; as demais exigências valem igualmente.
- [x] A resposta pública é genérica para não revelar se uma conta existe ou está pendente.
- [x] Token próprio de 256 bits, hash único, validade de 30 minutos, uso único e URL canônica `${NEXT_PUBLIC_APP_URL}/redefinir-senha?token=...`; o token puro existe somente no request/e-mail.
- [x] `password_recovery_requests` e RPCs server-only aplicam cooldown persistente de 60 segundos, limite de 5 pedidos por hora, token anterior encerrado, claim atômico e lease fail-closed de 5 minutos. Migration criada em `supabase/migrations/20260903120000_create_password_recovery_requests.sql`, aplicada manualmente no Supabase e validada em banco (tabela, constraints, 7 índices, 6 RPCs, RLS e grants conferidos).
- [x] Resend usa o shell institucional, `EstudoTOP <estudotop@estudotop.com.br>` e reply-to oficial. O pedido só aceita claim depois de `email_sent_at`; falha de envio marca `failed`.
- [x] `POST /api/auth/reset-password` revalida elegibilidade e política de senha, altera a credencial via Auth Admin, marca o token usado depois do sucesso e não modifica status, ativação ou `must_change_password`. **Substituído em 01/01/2027:** a recuperação concluída por link encerra `must_change_password`; status e ativação continuam intocados.
- [x] Compatibilidade de transição preservada para callbacks Supabase (`code` PKCE, `token_hash`, hash implícito e evento `PASSWORD_RECOVERY`). Reset Admin, first access, cadastro e Evento mantêm seus fluxos próprios.
- [x] Logs sanitizados diferenciam solicitação, elegibilidade, rate limit, envio, falha, token inválido e conclusão sem armazenar token, senha, link completo, e-mail ou IP bruto.
- [x] Cobertura específica atualizada em `tests/password-recovery/password-recovery.spec.ts`.

### Mensagem de login para aluno bloqueado — 2026-07-13

- [x] O login verifica `students.status = blocked` antes do redirecionamento de primeiro acesso, encerra a sessão autenticada e apresenta uma mensagem explícita de que o cadastro está bloqueado e o acesso não é possível.
- [x] A mensagem também permanece no ramo de perfil inativo, protegendo estados eventualmente dessincronizados entre `students` e `profiles`.
- Nenhuma migration foi criada, alterada ou executada nesta implementação.

### Correção — Busca de alunos por nome/e-mail/CPF/telefone — 2026-07-13

- **Bug:** na listagem `/admin/alunos`, buscar por termos com pontuação não encontrava o aluno. Ex.: `aluno.teste` não localizava `aluno.teste.redteam@estudotop.com.br`.
- **Causa raiz:** normalização assimétrica em `app/admin/alunos/page-client.tsx`. O termo removia `.`, `-`, `/` e espaços (`search.trim().toLowerCase().replace(/[.\-/\s]/g, "")`), mas nome e e-mail eram comparados apenas com `toLowerCase()` (sem remover pontuação). Além disso, telefone não era pesquisado e acentos não eram tratados.
- **Comportamento anterior:** `aluno.` encontrava, `aluno.teste`/`alunoteste` não; acentos e telefone não funcionavam.
- **Comportamento novo:** função pura `normalizeSearchValue()` (remove acentos, minúsculas, mantém apenas `[a-z0-9]`) aplicada ao termo E aos quatro campos (nome, e-mail, CPF, telefone). Busca parcial, sem acento, com/sem formatação de CPF/telefone, case-insensitive, ignorando pontuação. Busca só com pontuação (`...`) é tratada como vazia.
- **Arquivos alterados:** `app/admin/alunos/page-client.tsx` (+ este documento e o índice funcional).
- **Testes:** unitário da função (10/10 casos) + UI real em localhost contra o banco operacional com o aluno `Aluno Teste RedTeam` — `aluno.`, `aluno.teste`, `alunoteste`, `redteam`, `estudotop`, `72266707558`, `722.667`, `ALUNO.TESTE`, `  aluno.teste  `, e-mail completo → todos encontram; termo inexistente → "Nenhum aluno"; combinação com aba de status coerente (aluno `pending` não aparece em Ativos). tsc e build aprovados.
- **Preservado:** ordenação (valores originais), paginação, contadores, filtros de status, layout. Nenhuma alteração de banco/API.
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — Zona de perigo (visual) + performance da atribuição a Jornada — 2026-07-13

- **Botões da Zona de perigo** (`app/admin/alunos/[id]/page-client.tsx`): "Desativar aluno" e "Excluir definitivamente" usavam `variant="secondary"` (base `bg-white text-slate-800`, tema claro) e ficavam brancos/pálidos sobre o fundo escuro. Trocados para os variants dark do design system: `dark-warning` (âmbar) e `dark-danger` (vermelho), com fundo translúcido e texto legível. Nenhuma mudança de comportamento.
- **Lentidão ao inserir aluno em Jornada** (`POST /api/admin/jornadas/[id]/students`): a resposta HTTP aguardava, de forma síncrona, o envio do e-mail de boas-vindas, um `setTimeout` artificial de 10s e o loop de e-mails de liberação — ~12s+ de espera. Correção: os inserts (matrícula + agenda + status) e os logs de auditoria continuam antes da resposta; todo o envio de e-mails foi movido para `after()` do Next (segundo plano, pós-resposta). A atribuição agora responde assim que persiste; os e-mails seguem sendo enviados e seu status é rastreado em `student_jornadas`/`student_jornada_simulados` (visível em "Reenvio de E-mails" no cadastro). Resposta deixou de conter `email_summary`.
- Nenhuma migration criada ou alterada. Validado com tsc e build.

### Sprint Jornadas — separação de Duração × Janela de liberação — 2026-07-13

> **Superado em 01/10/2026:** regra substituída pela data-limite calculada (menor entre expiração e prova, menos 7 dias). `release_duration_days` virou coluna legada sem efeito. Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 9.2.1.

- **Regra estrutural:** `duration_days` passa a controlar SOMENTE a validade/expiração da matrícula; a distribuição dos simulados usa o novo campo `release_duration_days` (sem data da prova) ou `exam_date − 7` (com data da prova, soberana).
- **Migration:** `supabase/migrations/20260713150000_add_jornada_release_duration.sql` — adiciona `release_duration_days` (NOT NULL, `> 0`), backfill `= coalesce(duration_days, duration_months*30)` em todas as jornadas. **NÃO executada** (aguarda autorização).
- **Algoritmo:** `calcReleaseSchedule` (fonte única em `app/admin/jornadas/utils.ts`) — intervalo = janela / (total − 1); a cópia local em `students/route.ts` foi removida; `[id]/route.ts` (recálculo) e `students/route.ts` (atribuição) usam a mesma função.
- **Validação:** sem data da prova, `release_duration_days <= duration_days − 7` (POST, PATCH e ambos os forms). Com data da prova, o campo é desabilitado e ignorado.
- **Recálculo:** PATCH recalcula (síncrono) `scheduled_release_at` apenas dos simulados `locked` de matrículas ativas ao mudar `exam_date`/`release_duration_days`; preserva concluídos/iniciados/liberados.
- **UI:** novo campo "Todos os simulados serão liberados em [dias]" nos forms de criação e edição, abaixo da duração, desabilitado com aviso quando há data da prova.
- **Testes:** algoritmo validado unitariamente nos cenários-chave (sem prova release=90/180, 1 simulado, com prova D-7, entrada < 7 dias, planned>linked). tsc e build aprovados. Testes de UI/integração completos (criar/editar/enrolar/cron/e-mails) pendentes — exigem ambiente com jornadas e alunos de teste.
- Esta entrega inclui a migration `20260713150000_add_jornada_release_duration.sql` (não executada).

### Correção — expires_at das matrículas não acompanhava a duração da Jornada — 2026-07-14

- **Sintoma:** aluno matriculado numa jornada de 10 dias mostrava "acesso até" = entrada + 6 dias. Diagnóstico no banco: todas as matrículas tinham `expires_at = started_at + 6`, enquanto `duration_days = 10` (a jornada fora editada de 6 para 10 dias APÓS as matrículas, `editada_apos_ultima_matricula = true`).
- **Causa raiz:** `expires_at` é gravado uma vez na matrícula (`started_at + duration_days`) e não era recalculado quando o admin alterava a duração da jornada depois.
- **Correção:** `PATCH /api/admin/jornadas/[id]` passa a recalcular `expires_at = started_at + nova duração` das matrículas **ativas** ao alterar `duration_days` (`recalcEnrollmentExpirations`), no mesmo ponto do recálculo de cronograma.
- **Arquivo:** `app/api/admin/jornadas/[id]/route.ts` (+ índice funcional). Nenhuma migration.
- **Correção de dados aplicada (autorizada) em 2026-07-14:** UPDATE pontual nas 3 matrículas ATIVAS da "Jornada de Teste" (`3d618a08-...`) — `expires_at = started_at + duration_days` (10). Pablo (início 13/07) → acesso até 23/07; as de 09/07 → 19/07. Matrículas não ativas não foram tocadas.
- **Pendência:** esta correção de código, como toda a Sprint de Jornadas, só passa a valer para EDIÇÕES FUTURAS de duração com a migration `20260713150000` aplicada + deploy.
### Desempenho do editor de simulado — 2026-07-14

- [x] `/simulados/[id]/editar` deixou de carregar e serializar todo o banco de questões na abertura; o carregamento inicial ficou restrito ao simulado, às questões já vinculadas e às taxonomias.
- [x] O banco completo, as métricas de acerto e o mapa de questões por Jornada são carregados sob demanda, em endpoint administrativo protegido, somente ao abrir **Selecionar questões** ou **Criar questão**.
- [x] Filtros, contagens, uso como modelo e exclusão por Jornada foram preservados.

### Cards de simulados clicáveis no detalhe da Jornada — 2026-07-14

- [x] Em `/admin/jornadas/[id]`, clicar em qualquer área do card de um simulado vinculado abre `/simulados/[id]`.
- [x] A navegação vale para simulados liberados e programados, com foco visível por teclado e sem links aninhados.

### TopCoins nos cards de simulados do aluno — 2026-07-14

- [x] Todos os cards em `/meus-simulados` e `/minhas-jornadas/[id]` exibem o ícone e o valor calculado pela regra universal de TopCoins.
- [x] A informação é clicável e abre um modal premium compartilhado em popup global, montado fora do card por portal, explicando a moeda, o cálculo e as futuras vantagens na plataforma.
- [x] O aviso de TopCoins antes de iniciar um simulado reutiliza o mesmo modal.
- [x] O hero de `/extrato-topcoins` explica o que são TopCoins e quais fatores determinam o ganho.
- [x] Nenhum saldo, tentativa, resultado, API ou regra de persistência foi alterado.

### Nova regra oficial de TopCoins por acerto — 2026-07-15

- [x] TopCoins passam a premiar acertos: `correct_count × 4` na primeira tentativa, `correct_count × 2` na segunda e `correct_count × 1` da terceira em diante.
- [x] Cards e tela do simulado exibem o máximo possível da próxima tentativa com a mesma regra.
- [x] Modal e extrato explicam que o aluno parte de zero e acumula moedas por acerto.
- [x] Removidos o desconto por `wrong_count` e os divisores `ceil(total/2)` e `ceil(total/3)`.
- [x] Resultado pedagógico, respostas, notas e submit permanecem inalterados.
- Nenhuma migration foi criada, alterada ou executada.

### Coerência entre Jornadas e Meus Simulados — 2026-07-14

- [x] `/meus-simulados` deixou de exibir simulados provenientes de matrículas de Jornada canceladas ou expiradas.
- [x] A conclusão de uma tentativa sincroniza o item da Jornada para `completed` nas matrículas ativas e válidas.
- [x] O job de liberação reconhece a tentativa concluída como fonte de verdade e corrige vínculos históricos desatualizados antes de liberar o próximo item elegível.
- [x] A progressão usa regra mista: a conclusão libera imediatamente o próximo item se a data prevista já chegou; o cron diário das 04h00 atua como contingência quando a conclusão ocorreu antes da data.
- [x] Data vencida sem conclusão do simulado anterior não libera o item; foi removida a exceção que avançava pela data do item seguinte ou por ser o último da Jornada.
- [x] A liberação imediata usa transição atômica e dispara o e-mail do novo simulado em segundo plano, preservando idempotência.
- Nenhuma migration foi criada, alterada ou executada nesta implementação.

### Reset administrativo de senha no cadastro do aluno — 2026-07-14

- [x] A Zona de perigo de `/admin/alunos/[id]` ganhou o botão **Resetar senha** antes de desativar e excluir, com confirmação premium.
- [x] A senha atual é invalidada, `must_change_password` é marcado e o aluno recebe um link de 72 horas para criar uma nova senha; nenhuma senha é exibida ou retornada ao administrador.
- [x] O token do reset preserva o status da conta: concluir a nova senha não ativa, reativa ou desbloqueia o aluno.
- [x] O reset administrativo invalida links anteriores antes de gerar o novo token e identifica o e-mail com a data e hora da solicitação, evitando o uso acidental de botões antigos agrupados pelo cliente de e-mail.
- [x] Erros do Supabase Auth e do Resend são sanitizados; respostas de erro do Resend são verificadas antes de registrar o envio como concluído.
- [x] Nenhuma migration foi criada ou executada.

### Performance — funções da Vercel co-localizadas com o Supabase — 2026-07-15

- **Motivo:** medição em produção mostrou que `GET /api/student/jornadas` levava ~900ms de mediana mesmo retornando lista VAZIA — overhead fixo por request, não a query (índices ok). Causa principal: `vercel.json` sem `regions` → funções na região padrão da Vercel (US-East), enquanto o Supabase é `sa-east-1` (São Paulo); cada round-trip de auth/DB cruzava o continente.
- **Correção:** adicionado `"regions": ["gru1"]` (São Paulo) ao `vercel.json`, co-localizando as Serverless Functions com o banco. Reduz a latência de rede de TODA chamada de API (aluno e admin), não só Jornadas.
- **Escopo:** somente `vercel.json`. Sem alteração de código, banco, API ou regras. Passa a valer no próximo deploy de produção.
- **Pendência:** confirmar após o deploy que a Vercel aceitou `gru1` no plano atual (se não aceitar, escolher a região disponível mais próxima) e remedir a latência das APIs de Jornadas. As demais recomendações de performance (#2 auth por request, #3 SSR das telas, #4/#5) seguem em aberto.
- **Validação #1:** após o deploy, remedição em produção mostrou `GET /api/student/jornadas` caindo de ~900ms para ~139ms de mediana (6,4× mais rápido). Vercel aceitou `gru1`.
- Nenhuma migration foi criada ou alterada.

### Consistência do zeramento de tentativas nas telas — 2026-07-15

- A conclusão de um simulado passou a depender de tentativa concluída válida (`status = completed` e `counts_toward_limit = true`) no cadastro administrativo, dashboard, lista de Jornadas e detalhe da Jornada do aluno.
- Estados legados em que o contador havia sido zerado sem remover o histórico não exibem mais “Realizado/Resolvido”, nota, conclusão ou progresso apenas porque `student_jornada_simulados` permaneceu como `completed`.
- O zeramento administrativo atual continua removendo integralmente tentativas e dados derivados; anotações e auditoria permanecem preservadas.
- Nenhuma migration foi criada ou alterada.

### Reversão de liberação automática no cronograma individual — 2026-07-15

- O botão **Desliberar** passa a atender liberações automáticas e manuais no cadastro administrativo do aluno.
- A reversão somente é permitida para item `available`, com `released_at`, contador válido zerado e **Total real = 0**. Qualquer registro em `simulado_attempts`, inclusive legado desconsiderado, bloqueia a ação até a limpeza integral do histórico. A operação restaura `locked`, limpa `released_at`, preserva `scheduled_release_at` e registra a ação administrativa.
- O recurso permite remontar com segurança o cenário de teste da regra mista: ao concluir o anterior com a data do próximo já atingida, o próximo deve ser liberado imediatamente, sem aguardar o job das 04h.
- Nenhuma migration foi criada ou alterada.

### Performance #2 — verificação de auth por request paralelizada — 2026-07-15

- **Motivo:** `getStudentFromRequest` (guard usado por 20 rotas `/api/student/**`) fazia 2 round-trips SEQUENCIAIS ao Supabase por request: `auth.getUser(token)` (valida o JWT no GoTrue) e depois a busca na tabela `students`. O segundo só começava após o primeiro terminar.
- **Correção:** os dois passam a rodar em PARALELO via `Promise.all`. Um helper `decodeJwtSub(token)` lê apenas o claim `sub` do JWT (sem verificar assinatura) para pré-buscar o aluno em paralelo com `auth.getUser`. O pré-fetch só é aproveitado depois que `auth.getUser` valida o token E confirma `sub === user.id`; se o `sub` estiver ausente/divergente, faz uma busca sequencial pelo id realmente verificado (fallback).
- **Segurança preservada:** o token continua sendo validado por `auth.getUser` (assinatura + expiração). O `sub` decodificado nunca é confiado sozinho. Testado: sem token → 401; token lixo → 401; token com assinatura adulterada → 401 (mesmo com o `sub` decodificável, o pré-fetch é descartado); token válido → 200.
- **Escopo:** somente `lib/server/supabaseStudentAuth.ts`. Sem alteração de banco, API, contrato de resposta ou variáveis de ambiente. Nenhum novo segredo (evitou-se a alternativa de verificação local do JWT, que exigiria `SUPABASE_JWT_SECRET` e abriria mão de revogação imediata).
- **Impacto:** ganho modesto após o #1 (sobrepõe ~um round-trip de auth, dezenas de ms), sem tradeoff de segurança ou nova dependência.
- Nenhuma migration foi criada ou alterada.

### Sprint Resultados — tentativa atual vs resultado oficial — 2026-07-16

- A página de resultado passou a exibir imediatamente a tentativa recém-finalizada (`?attemptId=` na URL, validado no backend), preservando a primeira tentativa completa válida como resultado oficial quando o acesso é sem `attemptId`.
- Botão do header da página de resultado tornou-se dinâmico: **Voltar para a Jornada** (com contexto `?jornada=`) ou **Voltar para Meus Simulados** (simulado avulso).
- Aba **Desempenho por Assunto**: texto explicativo antes dos cards, exibição integral dos tópicos para revisar (sem truncar em 3 + "+N") e remoção do botão "Ir para revisão" de cada card.
- Página **Meus Resultados** ganhou texto explicando a regra da primeira tentativa completa como resultado oficial.
- Detalhes completos no documento oficial `docs/Sprint-resultados.md` (seção "Atualização 2026-07-16").
- Nenhuma migration foi criada ou alterada.

### Ajuda da Coruja na execução real + modal de preparação do feedback — 2026-07-16

- **Ajuda da Coruja corrigida em `/meus-simulados/[id]`:** `owl_help_enabled` propagado ao cliente (page.tsx, `GET /api/student/simulados/[id]` e snapshot da rota de tentativas); estado restaurado ao retomar tentativa; API `owl-help` passou a rejeitar questões certo/errado e questões com menos de duas alternativas erradas no servidor.
- **Coruja voadora premium:** componente `OwlHelpFlyingPrompt` com regra de 10 segundos na mesma questão, aparição grande no centro com fade, deslocamento até a faixa inferior, pouso com respiração/sombra dinâmica e balão ligado ao bico ("Você tem direito a X ajuda(s). Clique aqui!"). Interações na questão não reiniciam a contagem. Asset oficial `public/images/coruja-ajuda.jpg`.
- **Modal de preparação do feedback:** ao abrir o resultado da tentativa recém-finalizada (`?attemptId=`), o `FeedbackPreparingModal` exibe "Nossas corujas estão reunidas montando seu feedback" com contagem regressiva, hoje configurada em 10 → 0. Desde 2026-08-28, o resultado oficial de Evento aberto pelo **Ver Agora** da notificação (`?event=...&releasedNotification=1`) também reutiliza essa apresentação e, ao final, mostra o modal de TopCoins já persistidos antes do resultado. Acessos comuns sem esses marcadores não exibem a etapa intermediária.
- Detalhes nos documentos oficiais `docs/Sprint-simulados.md` e `docs/Sprint-resultados.md` (seções 2026-07-16).
- Nenhuma migration foi criada ou alterada.

### Limite manual da Ajuda da Coruja — 2026-07-18

- Admin define um limite inteiro positivo ao habilitar a ajuda; 10% das questões, mínimo 1, é somente sugestão inicial e fallback para simulados antigos sem limite salvo.
- O limite é propagado ao preview, PDF, execução do aluno, snapshot da tentativa, detalhe da Jornada e API `owl-help`; a validação efetiva e a escolha das alternativas erradas continuam no servidor.
- A chamada aparece após 10 segundos na mesma questão, sem reiniciar por mouse, resposta, tesourinha ou caderno, e anima do centro grande com fade até o pouso inferior.
- Migration `supabase/migrations/20260718120000_add_simulados_owl_help_limit.sql` executada com sucesso no banco operacional, conforme confirmação do responsável em 2026-07-19.
- Submit, respostas, timer, anti-cheat, TopCoins, resultado pedagógico e regras de Jornada permanecem inalterados.

### Refinamentos de interface e histórico de e-mails — 2026-07-18

- O limite da Ajuda da Coruja passou a aparecer dentro do próprio card de habilitação, com campo numérico compacto, sugestão discreta e setas premium integradas no lugar do spinner branco nativo do navegador.
- O login ganhou revelação de senha por botão acessível; após 10 segundos a senha volta automaticamente a ficar mascarada.
- O header do aluno não exibe mais a seta de dropdown nem trata o nome como botão enquanto não existir menu associado.
- O resultado do simulado preserva o texto `Tentativa concluída`.
- O modal administrativo **Reenvio de E-mails** ganhou as abas **E-mails** e **Histórico**. A linha do tempo usa registros internos existentes (`student_activity_log`, `admin_audit_logs` e timestamps de alunos/Jornadas/simulados), em ordem cronológica do primeiro envio ao mais recente, sem consultar o provedor e sem criar migration adicional.

### Voltar das instruções retorna à Jornada na aba Simulados — 2026-07-16

- O botão **Voltar** da tela de instruções de `/meus-simulados/[id]` passou a ser dinâmico: com contexto de Jornada (`?jornada=`), volta para `/minhas-jornadas/[studentJornadaId]?tab=simulados` (Etapa 02 · Simulados ativa); simulado avulso continua voltando para `/meus-simulados`.
- `/minhas-jornadas/[id]` aceita `?tab=dados|simulados|resultados|info` como aba inicial, validado no server component; valor ausente/inválido mantém a aba "Sobre".
- Detalhes em `docs/Sprint-simulados.md` (seção 2026-07-16).
- Nenhuma migration foi criada ou alterada.

### Contagem de 10s no modal de preparação + sininho/Ajuda ocultos — 2026-07-16

- A contagem regressiva do modal "Nossas corujas estão reunidas montando seu feedback" passou de 5 para **10 segundos** (constante `FEEDBACK_COUNTDOWN_SECONDS` em `app/meus-simulados/[id]/resultado/page-client.tsx`), com anel de progresso recalibrado.
- O sininho de notificações e o item "Ajuda" foram **temporariamente ocultos** do header do aluno pela flag `SHOW_STUDENT_HELP_MENU = false` em `app/components/Header.tsx`. A Central de Ajuda (modal, APIs e `/admin/ajuda`) permanece implementada; reativação = flag `true`.
- Detalhes em `docs/Sprint-resultados.md` e `docs/Sprint-central-de-ajuda.md` (seções 2026-07-16).
- Nenhuma migration foi criada ou alterada.

### PDF de anotações em Minhas Anotações — 2026-07-17

- O botão "Ver origem" de `/minhas-anotacoes` foi substituído pelo botão **PDF**, que gera e baixa um PDF premium A4 com todas as anotações do aluno, agrupadas por Jornada (com seção "Simulados avulsos") e por simulado, notas renumeradas por simulado, capa oficial (`public/images/minhas-anotações.png`, com fallback premium sem imagem), painel de dados do aluno, marca d'água e rodapé paginado.
- Novo módulo `app/lib/pdf/student-notes-pdf.ts`, no mesmo padrão técnico de `simulado-result-pdf.ts` (`@react-pdf/renderer`). Nenhuma API foi alterada (a Jornada de cada nota já vinha em `GET /api/student/notes`).
- Detalhes na seção 8 do `docs/INDICE_FUNCOES_SISTEMA.md`.
- Nenhuma migration foi criada ou alterada.

### Regra "liberados em X dias" + prévia dos cards da Jornada + quebra de página no PDF — 2026-07-17

> **Superado em 01/10/2026:** regra substituída pela data-limite calculada (menor entre expiração e prova, menos 7 dias). `release_duration_days` virou coluna legada sem efeito. Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção 9.2.1.

- **Semântica oficial (decisão 2026-07-17):** "Todos os simulados serão liberados em X dias" passou a significar que o **último simulado sai no dia X de calendário** (dia da entrada = dia 1); janela efetiva = `release_duration_days − 1` em `calcReleaseSchedule` (fonte única). Data da prova continua soberana e inalterada. Matrículas existentes preservam as datas gravadas; a nova régua vale para novas matrículas e recálculos por edição da Jornada. Textos de ajuda dos formulários atualizados.
- **Cards do detalhe admin da Jornada:** o chip "Liberado no dia X" e a data de liberação passaram a usar `calcReleaseSchedule` (regra oficial com `release_duration_days`/`exam_date`), no lugar da fórmula antiga baseada em `duration_days ÷ total`.
- **PDF de anotações:** cada simulado agora inicia em página nova (exceto o primeiro de cada Jornada, que fica na página do banner).
- Detalhes na seção 9.2.1 e na seção 8 do `docs/INDICE_FUNCOES_SISTEMA.md`.
- Nenhuma migration foi criada ou alterada.

### Entregabilidade de e-mails — remetente respondível, reply-to e assuntos sem emoji — 2026-07-17

- **Contexto:** e-mails da plataforma caindo em spam. Autenticação DNS auditada e OK (DKIM `resend._domainkey`, SPF em `send.estudotop.com.br`/amazonses sa-east-1, DMARC `p=none`); domínio `estudotop.com.br` verificado no Google Postmaster Tools em 17/07.
- Remetente oficial de todos os envios trocado de `noreply@` para **`EstudoTOP <estudotop@estudotop.com.br>`**, com `replyTo` em todos os 12 pontos de envio (welcome, primeiro acesso, registro/confirmação, criação de aluno, jornada, liberações, release-job e reenvios).
- Assuntos sem emoji (prefixos 🦉/🎯 removidos); emojis no corpo dos templates preservados.
- Padrão obrigatório para novos envios documentado na seção 11 do `docs/INDICE_FUNCOES_SISTEMA.md`.
- **Pendências operacionais:** criar/encaminhar a caixa `estudotop@estudotop.com.br`; evoluir DMARC para `rua` + `p=quarantine`; teste pós-deploy via mail-tester e acompanhamento no Postmaster Tools.
- Nenhuma migration foi criada ou alterada.

### E-mail consolidado na matrícula em Jornada — 2026-07-17

- A inserção de aluno pendente em Jornada passou a executar a aprovação formal (`approved_at`, `approved_by`, `students.status`, `profiles.is_active`, auditoria) e gerar link individual de primeiro acesso válido por 72 horas.
- A matrícula envia no máximo um e-mail imediato: pendente recebe aprovação + primeiro acesso + Jornada + simulados disponíveis; aluno já aprovado recebe somente Jornada + simulados disponíveis, sem repetir boas-vindas à plataforma.
- Os avisos separados de “Bem-vindo à Jornada” e “Novo simulado liberado” foram consolidados no momento da matrícula. Simulados liberados posteriormente preservam o aviso individual existente.
- O envio confirmado atualiza o rastreamento da Jornada, da aprovação e dos simulados cobertos; falhas têm a mensagem limitada a 500 caracteres e são registradas sem desfazer aprovação ou matrícula.
- Nenhuma migration foi criada ou alterada.

### Links de e-mail válidos entre localhost e produção — 2026-07-17

- Links próprios de primeiro acesso deixaram de depender do `REGISTRATION_TOKEN_SECRET` do ambiente que iniciou o envio: tokens aleatórios de 256 bits passam a usar SHA-256 portátil no armazenamento e na validação.
- A validação mantém fallback para o HMAC legado, preservando links antigos quando o segredo correspondente estiver disponível; novos links funcionam entre localhost e produção mesmo com segredos diferentes, desde que os ambientes compartilhem o mesmo banco operacional.
- Códigos numéricos de confirmação continuam protegidos por HMAC; links comuns usam `getPublicAppUrl()` e links de recuperação de senha continuam sob emissão/validação do Supabase.
- Teste automatizado comprova que o hash do link permanece igual ao trocar o segredo de localhost pelo de produção.
- Nenhuma migration foi criada ou alterada.

### Rótulos compactos no menu superior do aluno — 2026-07-17

- Os itens `Minhas Jornadas`, `Meus Simulados` e `Minhas Anotações` do header desktop foram reduzidos para `Jornadas`, `Simulados` e `Anotações`; `Meu Painel` e `Resultados` já estavam no formato solicitado.
- Ícones, rotas, estados ativos e os menus lateral/mobile foram preservados.
- O header ganhou três composições responsivas: compacto abaixo de `lg`, duas linhas entre `lg` e `2xl` e uma linha a partir de `2xl`; assim logo, navegação, TopCoins, perfil e saída não se sobrepõem em notebooks.
- O modal explicativo inicial foi reconstruído em cards responsivos: seis novas ilustrações panorâmicas WebP, derivadas dos cartazes originais, são combinadas com títulos e descrições em HTML para manter tipografia legível em qualquer escala.
- Em desktop/notebook, cada etapa usa ilustração e texto lado a lado; em tablet/celular, os blocos são empilhados. O modal respeita a altura útil do viewport e mantém rolagem interna de contingência sem cortar conteúdo ou controles em 1366×768.
- Nenhuma migration foi criada ou alterada.

### Responsividade premium para notebooks 1366px — 2026-07-17

- Criada a camada de densidade visual para a faixa `@media screen and (min-width: 1024px) and (max-width: 1366px)` em `app/globals.css` (bloco final documentado), sem zoom, sem transform e sem alterar a escala tipográfica oficial.
- `AppShell.tsx` ativa a camada: `et-admin-sidebar-slot` reduz a sidebar admin de 288px para 256px apenas na faixa de notebook (sem tocar no arquivo protegido `Sidebar.tsx`) e `et-laptop-density` nos `<main>` do shell admin e da área do aluno reduz apenas os maiores espaçamentos (`p-10`, `p-8`, `p-16`, `px-10`, `px-8`, `py-10`, `py-12`, `gap-8/9/10`).
- As rotas de foco fora do shell — prévia do simulado, execução da prova e resultado — aplicam `et-laptop-density` no container raiz para receber a mesma densidade.
- O modificador `screen` na media query garante que impressão e exportações em PDF permaneçam inalteradas; telas ≥1440px, tablets e mobile não são afetados.
- Ver seção 1.2 do `docs/INDICE_FUNCOES_SISTEMA.md` para regras de manutenção e checklist.
- Nenhuma migration foi criada ou alterada.

### Header do aluno em uma linha e prova compacta em notebooks 1366px — 2026-07-17

- O header desktop da Área do Aluno deixou de quebrar em duas linhas em notebooks: a partir de `xl` (1280px) ele usa uma única linha compacta de 92px (logo, menu, TopCoins, usuário e Sair reduzidos proporcionalmente); a composição de duas linhas ficou restrita a 1024–1279px; em `2xl+` nada mudou.
- O `AppShell` acompanha as novas alturas (88/136/92/112px) no `min-h` do conteúdo do aluno.
- A tela de execução do simulado ganhou densidade de notebook via classes `et-laptop-exam-*` no bloco de banda 1024–1366px do `globals.css`: header da prova com 96px (antes 124px), escudo 56px, título 20px com quebra natural, cards de tempo/progresso com 58px em uma única faixa horizontal, e coluna lateral 310px → 284px (fora do modo foco), dando mais protagonismo à questão.
- O título deixou de usar `truncate` e adota escala menor de 21–26px fora da banda; os cards usam `nowrap` e larguras compactas para não deixar Progresso isolado em uma segunda linha.
- Sem zoom/transform; escala tipográfica oficial, mobile, tablet e telas ≥1536px preservados; nenhuma regra de negócio, API ou fluxo alterado.
- Ver seção 1.2 do `docs/INDICE_FUNCOES_SISTEMA.md`.
- Nenhuma migration foi criada ou alterada.

### Apresentação inicial dos recursos da prova — 2026-07-18

- Novas tentativas em `/meus-simulados/[id]` apresentam um modal premium e responsivo antes da primeira interação, explicando Tesoura, Ajuda da Coruja e Caderno com uma recriação HTML/CSS da tela, hotspots numerados e linhas vetoriais.
- Os callouts foram refinados com curvas sólidas, gradiente, contorno, glow e pontas alinhadas aos controles. O mock da Tesoura reproduz sua posição real antes da letra, seus estados de hover/eliminação e traz instrução explícita sobre como fazê-la aparecer.
- A entrada do modal usa aproximação central com overshoot e clarão laranja para ganhar destaque, preservando abertura direta quando `prefers-reduced-motion` estiver ativo.
- A confirmação é registrada por tentativa no `sessionStorage`; retomadas na mesma sessão do navegador não reapresentam o tutorial, enquanto uma nova sessão pode apresentá-lo novamente. O modal é bloqueante, acessível, não fecha por backdrop/Escape e respeita movimento reduzido.
- O timer oficial continua sincronizado com o `expires_at` do servidor. O tempo de resposta da primeira questão e a espera de 10 segundos da Coruja começam após a confirmação do tutorial.
- Nenhuma migration, API, dependência ou regra funcional da prova foi alterada.

### Coruja selecionada e relógio recolhível no Modo Foco — 2026-07-19

- O selo **Eliminada pela Coruja** permanece visível quando a alternativa afetada já estava selecionada.
- O Modo Foco inicia com o timer recolhido em um ícone premium e inequívoco de despertador; clicar revela o tempo por 5 segundos e depois restaura automaticamente o ícone no mesmo local.
- O relógio fica ancorado ao topo inicial da execução e rola com a página, deixando de permanecer sempre visível.
- Timer oficial, respostas, persistência da Coruja, APIs e regras de tentativa permanecem inalterados.

### Navegação visível em Desempenho por Assunto — 2026-07-19

- A ilustração da Coruja reserva uma faixa superior própria antes do card de desempenho e os controles da etapa ficam em uma camada acima da arte.
- O botão **Anterior** permanece integralmente visível em notebook e desktop sem remover a projeção visual da Coruja.

### Parágrafos do enunciado consistentes entre admin e aluno — 2026-07-19

- O enunciado exibido durante o simulado passou a usar a mesma classe `richtext-editor` do admin e do preview.
- Quebras de linha já existentes no HTML da questão permanecem visíveis mesmo quando estão dentro de uma tag de bloco, sem modificar o conteúdo armazenado, APIs, respostas ou regras da tentativa.

### Instruções e marcadores pré-prova refinados — 2026-07-19

- Os marcadores 2 e 3 do modal de recursos foram aproximados do início das curvas e mantidos dentro da moldura, evitando cortes inferior e lateral em 1366px.
- O card de segurança das instruções passou a orientar que a janela do simulado permaneça maximizada e não seja exibida lado a lado com outra janela.
- Eventos, tolerância de 10 segundos e demais regras do anti-cheat permanecem inalterados.

### Cards de Desempenho por Assunto sem truncamento — 2026-07-19

- Em 1366px, os cards passam a ocupar duas colunas, preservando três colunas somente a partir de 1536px.
- Nomes de assunto deixam de usar limite de duas linhas e tópicos extensos passam a quebrar em chips de altura flexível, mantendo todo o texto visível.
- Cálculos, agrupamentos, consolidação semântica e origem dos tópicos permanecem inalterados.

### Remoção da sugestão de IA para Tópicos avaliados no Importador — 2026-07-31

- `app/api/admin/questions/import/analyze/route.ts` e `app/api/admin/questions/import/analyze-batch/route.ts` deixaram de pedir `evaluated_topics` ao modelo (prompt e schema JSON) e passam a retornar sempre `evaluated_topics: []` por questão analisada, para não gastar tokens em um recurso considerado pouco assertivo pela IA.
- O campo **Tópicos avaliados** continua existindo no card de importação (`EvaluatedTopicsInput`) e passa a exigir preenchimento manual do admin; a validação que bloqueia o envio para revisão sem tópico informado não foi alterada.
- Nenhuma outra rota que usa IA no sistema foi alterada, incluindo a detecção de tópicos avaliados para questões já existentes (`api/admin/questions/[id]/detect-evaluated-topics/route.ts`), usada fora do fluxo de importação.
- Nenhuma migration foi criada ou alterada nesta atualização.
- `npx tsc --noEmit` e `npm run build` executados sem erros após a alteração.

### Navegação por teclado nos seletores de busca (combobox) — 2026-08-01

- Identificado que o seletor de assuntos (`SubjectMultiSelect`) e outros seletores no mesmo padrão ("digite para filtrar" + lista de sugestões) só permitiam selecionar um item com o mouse; as setas do teclado não navegavam pela lista aberta.
- Corrigidos com navegação por teclado (`ArrowUp`/`ArrowDown` para destacar, `Enter` para confirmar, `Escape` para limpar o destaque), seguindo o padrão já existente em `EvaluatedTopicsInput.tsx`: `SubjectMultiSelect.tsx`, `SearchableSelect.tsx` (dark e light), `EntitySearch`/`BoardSearch` em `raio-x-provas/nova`, `FilterSelect` em `raio-x-provas` (listagem), `BoardFilterDropdown`/`OrgaoFilterDropdown`/`SubjectFilterDropdown` em `questoes/page-client.tsx` e suas cópias locais em `questoes/revisar/page-client.tsx`, e a busca de banca por questão em `questoes/importar/page-client.tsx`.
- Componentes com mais de uma instância simultânea na mesma tela (`SubjectMultiSelect`, `SearchableSelect`, `EntitySearch`, `FilterSelect`) passaram a gerar `id`s de listbox únicos via `useId()` para não colidir no DOM.
- Deixado fora do escopo por decisão do usuário: `SimpleSelectDropdown` e `YearFilterDropdown` (botão que abre lista fixa, sem campo de busca — situação diferente da relatada).
- Achado registrado sem correção: `FieldSearch` em `raio-x-provas/nova/page-client.tsx` é código morto (definida, nunca usada).
- Nenhuma migration foi criada ou alterada nesta atualização.
- `npx tsc --noEmit` e `npm run build` executados sem erros; `npx eslint` nos 7 arquivos alterados sem nenhum erro/warning novo em relação à base antes da alteração (contagem idêntica arquivo a arquivo).

### Sugestões confiáveis de tópicos avaliados no Importador — 2026-08-01

- O catálogo de tópicos ativos passou a ser armazenado em cache por assunto e requisições simultâneas são compartilhadas entre os cards do importador, evitando carregamentos repetidos e sugestões ocasionalmente indisponíveis.
- `EvaluatedTopicsInput` agora mostra o carregamento, informa falhas sanitizadas e oferece **Tentar novamente** sem impedir o preenchimento manual.
- Tópicos digitados manualmente passam a integrar imediatamente o catálogo temporário compartilhado por assunto e ficam disponíveis nas sugestões dos outros cards da mesma tela antes do envio para revisão. O salvamento da questão e a sincronização existente com a tabela `topics` permanecem inalterados.
- Correspondências exatas e nomes iniciados pelo termo digitado ganharam prioridade na lista de até seis sugestões.
- API, banco, autenticação, validação e salvamento permaneceram inalterados. Nenhuma migration foi criada ou alterada nesta atualização.

### Contagem, questões vinculadas e exclusão de tópicos — 2026-08-14

- `/topicos` passa a paginar a leitura de todas as questões para calcular o uso sem o limite padrão de consulta do Supabase.
- Nome e contagem do tópico abrem a lista completa das questões vinculadas, com código, status e acesso à edição; assim questões em revisão, prontas para publicação ou arquivadas deixam de parecer vínculos invisíveis.
- A verificação administrativa de exclusão também percorre todas as páginas no servidor. Tópicos sem questões podem ser excluídos diretamente no modal; tópicos em uso continuam protegidos.
- O popup de uso de `/topicos` mostra todas as questões vinculadas em sequência, já abertas no editor dark oficial. Cada salvamento atualiza localmente vínculos e contagens e remove da lista a questão que deixou de pertencer ao tópico; fechar o popup preserva disciplina, assunto e busca selecionados.
- O editor e `PATCH /api/admin/questions/[id]` já impedem salvar uma questão sem ao menos um tópico avaliado e permanecem como a fronteira oficial dessa validação.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Persistência de tópicos no envio para revisão — 2026-08-14

- `POST /api/admin/questions/import/save` passa a confirmar explicitamente os tópicos na tabela `topics` assim que a questão é criada como `pending_review`, sem aguardar publicação.
- A sincronização usa assunto + nome normalizado, não duplica tópicos existentes e reativa um tópico compatível que estivesse inativo.
- O trigger existente continua como garantia atômica do banco; a confirmação no Route Handler protege também ambientes em que esse trigger esteja ausente ou desatualizado.
- Se os tópicos não puderem ser persistidos, a questão recém-criada é removida e o item retorna como falha, sem sucesso parcial.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Lista completa de tópicos ao focar o seletor — 2026-08-16

- O campo compartilhado de **Tópicos avaliados** passa a abrir, ao receber foco, todos os tópicos ativos ainda não selecionados para o assunto da questão, sem exigir digitação inicial.
- Conforme o administrador digita, a lista é filtrada em tempo real. A lista completa possui rolagem e preserva seleção por mouse, navegação por teclado, preenchimento manual, cache por assunto e variantes clara/escura.
- A alteração vale para todos os fluxos que usam `EvaluatedTopicsInput`, incluindo importação, criação, edição, revisão, banco de questões, geração por IA e criação de questão em simulado.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Redesign dark premium da gestão de Tópicos — 2026-08-16

- `/topicos` passa a usar hero institucional dark, formulário lateral de criação e painel principal de gestão em glassmorphism, com filtros agrupados, tabela refinada, chips de nome, badges de status, mini-card de uso e ações compactas.
- O estado vazio e a composição responsiva foram ajustados para desktop, notebook, tablet e mobile, preservando o overflow horizontal controlado da tabela quando necessário.
- Criação, listagem, busca, filtros, edição inline, ativação/inativação, exclusão protegida, mensagens, popup de questões vinculadas, API, autenticação e regras de negócio permanecem inalterados.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Padronização dark premium de Tópicos, Assuntos e Disciplinas — 2026-08-16

- `/assuntos` e `/disciplinas` passam a usar a mesma linguagem visual de `/topicos`: hero institucional, formulário lateral compacto, painel principal glass, filtros agrupados, botão laranja com microinteração, estados vazios e cards internos dark responsivos.
- Os modais de feedback, confirmação, ativação/inativação e exclusão de `/topicos` declaram o tema black explicitamente; as confirmações de `/assuntos` permanecem no padrão black oficial e as de `/disciplinas` deixam o tema light para usar `PremiumModal theme="dark"` com ações dark.

### Redesenho global dark da página Assuntos — 2026-08-28

- [x] `/assuntos` passou a usar diretamente `et-admin-dark-hero`, `et-admin-dark-panel`, `et-admin-dark-card`, `et-admin-dark-list-card`, badges, caixas de ícone e botão primário globais, removendo a paleta, o gradiente, as sombras e os glows próprios da página.
- [x] Composição reorganizada em hero horizontal, formulário lateral menor e painel maior com filtros e grade responsiva de cards em 3/2/1 colunas.
- [x] Criação, verificação de duplicidade, busca, filtro por disciplina, expansão, edição, ativação/inativação, exclusão e modais foram preservados sem alteração de regra ou API.
- [x] Nenhuma migration, asset, componente compartilhado ou serviço externo foi alterado.

### Redesenho global dark da página Disciplinas — 2026-08-28

- [x] `/disciplinas` passou a consumir diretamente hero, painéis, cards, badges, caixas de ícone e botões da família global `et-admin-dark-*`.
- [x] A composição mantém hero horizontal, formulário de criação em coluna menor e painel de listagem em coluna maior, com busca e grade responsiva de disciplinas.
- [x] Nome, descrição, busca, expansão, edição, ativação/inativação, contagens de assuntos/questões, navegação para Assuntos, exclusão e modais foram preservados.
- [x] Nenhuma migration, asset, componente compartilhado ou serviço externo foi alterado.

### Redesenho global dark da página Bancas — 2026-08-28

- [x] `/bancas` passou a consumir diretamente hero, painéis, cards, métrica, badges, caixas de ícone e botões da família global `et-admin-dark-*`.
- [x] O hero mantém **Nova banca**; o corpo usa painel lateral de busca/resultado e painel principal com grade responsiva 3/2/1 de bancas.
- [x] Listagem, busca, contagem, status, quantidade de questões, acesso ao Banco de Questões, exclusão confirmada, loading e feedback foram preservados sem alteração de API.
- [x] Nenhuma migration, asset, componente compartilhado ou serviço externo foi alterado.
- Criação, edição, busca, filtros, status, contagens, vínculos, validações, APIs administrativas, autenticação e regras de exclusão foram preservados.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Padronização dark premium de Bancas — 2026-08-16

- `/bancas` passa a compartilhar a linguagem visual de Tópicos, Assuntos e Disciplinas: hero institucional com ação de nova banca, painel lateral compacto de busca/contagem, painel principal glass, cards dark responsivos e estado vazio premium.
- `/bancas/importar` passa a usar o mesmo fundo, hero, painel glass, campo multilinha dark, alerta âmbar de equivalências, ação primária com gradiente laranja e modal black para feedback de sucesso ou erro.
- Os modais de feedback e exclusão declaram `PremiumModal theme="dark"`; cancelar e excluir usam as variantes dark oficiais.
- Busca, acesso às questões, importação de bancas, exclusão com movimentação segura para a banca `ANÔNIMA`, API administrativa, autenticação e regras de negócio permanecem inalterados.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Rascunho do importador sincronizado entre dispositivos — 2026-08-14

- O rascunho local de `/questoes/importar` continua ativo e passa a ser sincronizado com o servidor após as edições.
- Ao acessar em outro computador ou perfil de navegador com o mesmo administrador, o sistema oferece a retomada da versão remota; quando há versões local e remota, prevalece para oferta a mais recente pela data de salvamento.
- A API `/api/admin/import-draft` deriva o proprietário da sessão administrativa, limita o payload a 5 MB e não aceita `admin_id` do cliente.
- Limpar, descartar ou concluir todo o lote remove as cópias local e remota. Falha na sincronização remota mantém o funcionamento local.
- Migration criada: `supabase/migrations/20260814180000_create_admin_drafts.sql`. Ela não foi executada nesta atualização.

### Correção da contagem Aguardando revisão no Banco de Questões — 2026-08-17

- O dashboard de `/questoes` passa a consultar também a contagem exata de `pending_review`, eliminando a divergência em que o badge **Revisar** da sidebar mostrava questões pendentes e o card **Aguardando revisão** permanecia em zero.
- A listagem padrão continua excluindo `pending_review` e `ready_to_publish`; o fluxo de revisão permanece exclusivamente em `/questoes/revisar`.
- Sidebar, APIs, banco, migrations, filtros e regras de status não foram alterados.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Acesso Ajuda reexibido no menu superior do aluno — 2026-08-17

- O item **Ajuda** voltou a aparecer no menu superior desktop da área do aluno usando o botão, ícone, estilo e integração já existentes em `Header.tsx`.
- O clique continua acionando `onOpenHelp` no `AppShell` para abrir `HelpCenterModal` sem navegação; fechar preserva a rota atual.
- O sininho de notificações permanece oculto por condição independente. Central, APIs, tickets, notificações, painel administrativo, autenticação e autorização não foram alterados.
- A Sprint restaura somente o acesso ao modal e não declara os demais problemas conhecidos da Central de Ajuda como resolvidos.
- Nenhuma migration foi criada ou alterada nesta atualização.

### Tickets de Ajuda — reconciliação aplicada em 2026-08-18

- O banco operacional respondeu `PGRST205` para `public.student_help_messages`; essa ausência explica conjuntamente as falhas de envio, histórico, painel administrativo e badge.
- A migration consolidada `supabase/migrations/20260817183516_reconcile_help_tickets.sql` foi executada pelo responsável em 2026-08-18, conforme confirmação registrada no fechamento. Ela cria/reconcilia a tabela, preserva registros históricos e acrescenta o motivo do contato.
- O modal do aluno exige motivo e mensagem, usa reCAPTCHA v3 no envio e apresenta erros específicos. As variáveis esperadas são `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` e `RECAPTCHA_SECRET_KEY`.
- O painel administrativo passa a se chamar **Tickets de Ajuda**, filtra por motivo e mantém os fluxos de resposta. O badge usa a API administrativa protegida, sem acesso direto à tabela pelo browser.
- Autenticação, autorização e ownership permanecem derivados no servidor. A resposta do admin só atualiza ticket aberto; a leitura e o reconhecimento do aluno continuam restritos ao próprio aluno.
- Estado: migration aplicada e variáveis de reCAPTCHA configuradas nos ambientes local e Vercel Production, conforme confirmação do responsável em 2026-08-18. Permanece pendente a homologação funcional ponta a ponta após o push antes de declarar a Central de Ajuda operacional em produção.

### Tickets de Ajuda — refinamento completo preparado em 2026-08-18

- Criada, sem execução, a migration `supabase/migrations/20260818071017_evolve_student_help_tickets.sql`: número permanente concorrente, conversa multi-turno, status encerrado, leitura separada aluno/admin, nota interna, contexto técnico e timeline operacional, com backfill dos tickets existentes.
- O aluno passa a ver uma Central de Ajuda clara e compacta, abrir detalhes no mesmo modal, continuar conversas respondidas e consultar tickets encerrados. Novo atendimento mantém reCAPTCHA; continuação não solicita novo desafio.
- O painel admin passa a usar fila compacta paginada, busca, filtros, quatro abas e detalhe sob demanda. Respostas administrativas podem ser editadas com auditoria; encerrar/reabrir permanece ação administrativa confirmada.
- O alerta identifica e abre o ticket exato. O badge administrativo continua contando tickets abertos, enquanto o indicador de novidade usa `admin_seen_at`.
- Autenticação, autorização, ownership e autoria continuam validados no servidor. Nenhuma regra administrativa foi exposta ao cliente.
- Em 2026-08-18, a estrutura da nova migration foi confirmada como disponível no banco operacional por consulta somente leitura. Permanece pendente homologar os fluxos aluno/admin e a responsividade em ambiente integrado.

### Central de Ajuda — indicadores de novidade e filtros premium em 2026-08-18

- O item **Ajuda** do header do aluno passa a sinalizar respostas ainda não vistas com ponto laranja no próprio ícone.
- O badge administrativo passa a representar tickets novos para o admin, e não todos os tickets abertos. A fonte é `counts.new`, calculada por `status = open` e `admin_seen_at = null`.
- Motivo e Período em `/admin/ajuda` passam a usar dropdowns dark premium consistentes com os demais módulos administrativos.
- Nenhuma alteração de banco, migration, autenticação ou autorização foi necessária.

### Central de Ajuda — alerta do aluno atualizado em tempo de sessão em 2026-08-18

- Corrigida a causa do indicador ausente quando o admin respondia enquanto o aluno permanecia conectado: a consulta ocorria somente ao carregar sessão e perfil.
- O `AppShell` agora atualiza respostas não vistas imediatamente, a cada 30 segundos, ao recuperar foco/visibilidade e em mudanças de rota.
- Nenhuma alteração de API, banco, migration, autenticação ou autorização foi necessária.

### Rastreamento do vídeo de correção preparado em 2026-08-18

- A página de resultado passa a medir cobertura efetivamente reproduzida em HTML5, YouTube e Vimeo, acumulando intervalos distintos e desconsiderando seek.
- O limiar administrativo é exatamente 20%. Sem vídeo, o perfil mostra `-`; com vídeo abaixo do limiar, `Não assistiu`; ao atingir o limiar para a identidade atual, `Assistiu`.
- O perfil `/admin/alunos/[id]` consulta os progressos do aluno em lote, sem N+1, e preserva a regra existente do primeiro resultado oficial válido.
- A API deriva o aluno da sessão autenticada, exige tentativa concluída e nunca aceita `student_id`, percentual pronto ou identidade do vídeo vindos do cliente.
- Migration `supabase/migrations/20260818153000_create_correction_video_progress.sql` executada manualmente pelo responsável no Supabase operacional em 2026-08-18. A execução não foi realizada pelo agente.

### Meu Perfil do aluno implementado em 2026-08-18

- Criada a rota clean `/meu-perfil`, acessível pelo bloco de identidade do header desktop, pelo ícone de perfil no header compacto e pela opção **Meu Perfil** no menu lateral expansível do aluno.
- O aluno pode atualizar o próprio nome, telefone, foto e concursos de interesse; e-mail e CPF permanecem somente leitura. A API `/api/student/profile` deriva o UUID do token e ignora qualquer tentativa de indicar outro aluno.
- Os painéis de trajetória/Simulados e Jornadas foram removidos de `/meu-perfil`; resultados e Jornadas continuam em suas rotas próprias.
- Central de Ajuda, upload existente e recuperação de senha foram reutilizados. Não foram criados toggles sem persistência, troca direta de e-mail, exclusão automática nem URL fictícia de privacidade.
- Em `/meu-perfil`, a ação **Alterar avatar** abre um catálogo responsivo com 128 ilustrações originais: primeiro 90 corujas EstudoTOP estilizadas e, depois, 38 pessoas diversas. A seleção é validada no servidor por identificador fechado; URLs arbitrárias enviadas pelo cliente são rejeitadas. O upload legado permanece inalterado nos demais pontos que ainda o utilizam.
- Correção de compatibilidade em 2026-08-19: selecionar ou remover um avatar passa a persistir em `students.avatar_url` e sincroniza `profiles.avatar_url` somente quando essa coluna existe. O `AuthContext` usa a API autenticada do aluno para recuperar o avatar no fallback, evitando que ambientes sem a coluna em `profiles` rejeitem a seleção.
- Refinamento em 2026-08-19: a escolha de avatar passou a ser apenas uma pré-seleção local até o clique em **Salvar avatar**; cancelar ou fechar o modal não altera o perfil.
- O quadro **Dados pessoais** passou a iniciar em modo de leitura, com edição liberada somente pelo lápis premium no cabeçalho.
- O modal de interesses passou a pesquisar os órgãos/concursos efetivamente presentes em `questions.orgao`, atualizando o catálogo automaticamente com o banco de questões. Um texto fora da lista pode ser salvo somente em `students.desired_contests`, sem criar registro de catálogo, com limite, normalização e validação server-side.
- Refinamento visual em 2026-08-19: os blocos informativos de **Preferências**, **Privacidade e dados** e **Precisa de ajuda?** foram removidos de `/meu-perfil`. A página foi recomposta com fundo em camadas, cards translúcidos, interesses destacados e métricas com maior hierarquia visual; identidade, edição, segurança, interesses, trajetória, Jornadas e o acesso global à Central de Ajuda permanecem funcionais.
- Nenhuma migration foi criada ou alterada para esta funcionalidade.

### Evento de Simulado preparado em 2026-08-20

- Criada a base do módulo Evento, mantendo o Simulado como motor de questões, tentativas, resultados e TopCoins.
- Criada a role `professor`, com cadastro exclusivo pelo Admin, primeiro acesso, recuperação de senha, área restrita aos Eventos atribuídos, preview sem tentativa real e dashboard operacional com atualização periódica.
- Criado ingresso público por link com intenção opaca persistida no banco e em cookie `HttpOnly`; conta existente só é vinculada após autenticação. Cadastro novo por Evento válido nasce ativo e preserva a origem.
- Tentativas de Evento carregam contexto explícito. Resultado bloqueado continua calculado, mas não é exposto pelas APIs do aluno; TopCoins aguardam a liberação individual definitiva.
- Criadas áreas `/admin/eventos`, `/admin/professores`, `/professor/eventos`, `/evento/[slug]` e `/meus-eventos`, com guards server-side por papel, ownership e atribuição.
- Migration criada: `supabase/migrations/20260820120000_create_simulado_events.sql`. Nenhuma migration foi executada durante a implementação.

### Criação premium de Evento refinada em 2026-08-20

- O formulário de `/admin/eventos` passou ao tema dark premium, com iluminação, glow, estados de foco e composição responsiva coerentes com a área administrativa.
- Clicar em qualquer ponto dos campos de início ou término abre o seletor nativo de data e hora nos navegadores compatíveis.
- Início, término e duração em minutos agora são controlados e sincronizados sem efeitos encadeados: alterar o término recalcula a duração; alterar a duração ou o início recalcula o término. Valores não positivos e término anterior ao início são bloqueados.
- Corrigido o envio do formulário: o botão **Criar Evento** agora declara `type="submit"` explicitamente.
- A migration `supabase/migrations/20260820120000_create_simulado_events.sql` foi executada manualmente pelo responsável no banco operacional em 2026-08-20; nenhuma migration foi executada pelo agente nesta atualização.
- O seletor de Simulado na criação passou ao componente pesquisável dark premium do sistema. A tela de gerenciamento ganhou edição de nome, Simulado, início, término, duração e política de resultados, preservando a sincronização temporal e as proteções server-side para troca do Simulado.
- O gerenciamento do Evento passou a oferecer **Copiar link de cadastro**, copiando a URL pública completa `/evento/[slug]` e apresentando confirmação na própria tela.
- Cada card da listagem de Eventos também oferece a cópia do link público por um botão compacto com ícone e nome acessível **Copiar link de cadastro pro evento**.

### Bloqueadores de fechamento do Evento corrigidos em 2026-08-20

- A liberação de resultados por Admin, Professor, alteração da política para `released` ou conclusão sob política liberada usa um fluxo compartilhado e idempotente. O resultado e os TopCoins permanecem válidos mesmo se o Resend falhar; envio e erro ficam registrados por participante.
- Criação e edição do Evento permitem selecionar zero, um ou vários professores ativos, preservam os vínculos atuais e validam os IDs no servidor.
- Eventos encerrados podem ser reabertos pelo Admin com um novo término futuro, sem alterar política de resultados ou histórico.
- O cadastro administrativo do Professor passou a manter o perfil inativo durante a montagem da conta, detectar duplicidades também no Auth e compensar falhas na ordem vínculos → professor → perfil → Auth, com logging explícito para falhas de compensação.
- A migration existente já contém todos os campos e relacionamentos necessários; nenhuma migration adicional foi criada e nenhuma migration foi executada nesta correção.

### Modo aula do Professor implementado em 2026-08-20

- A dashboard do Evento apresenta uma questão oficial por vez, com rich text, imagens, alternativas variáveis e suporte a Certo/Errado.
- O estado inicial não revela gabarito nem estatísticas. Exibir/Ocultar dados atua somente na interface do Professor, e qualquer navegação restaura o estado virgem.
- Distribuição, acertos, erros, brancos concluídos, percentuais e tempo médio são agregados no servidor usando exclusivamente a tentativa representativa de cada participante do Evento.
- O acesso permanece protegido pelo guard de Professor ativo associado ao Evento e o painel reutiliza o polling único da dashboard.
- Os links de cadastro dos Eventos agora são montados no servidor a partir de `NEXT_PUBLIC_APP_URL`. A origem local do navegador não é mais copiada; configurações ausentes ou apontando para localhost são rejeitadas com aviso administrativo.

### Painel Participantes do Professor implementado em 2026-08-20

- A dashboard passou a possuir as três áreas funcionais: Visão geral, Questões/Modo aula e Participantes.
- Participantes exibem identidade mínima, status individual, ingresso, início, conclusão, tempo concluído, tentativas no Evento, resultado oficial e situação da liberação.

### Fechamento consolidado do Evento de Simulado em 2026-08-20

- Bloqueios de operação sem Simulado e de mutações em Eventos arquivados foram aplicados na API e na interface.
- A retomada de tentativa válida após o encerramento foi preservada, mantendo novas tentativas bloqueadas.
- Pré-evento, regras, estados individuais, presença online, métricas representativas e histórico arquivado foram completados.
- A presença usa `user_sessions` com heartbeat de 30 segundos e janela online de 90 segundos; nenhuma estrutura adicional de presença foi necessária.
- A nota oficial é visível ao Professor mesmo quando ainda bloqueada para o aluno; a tela não altera política, resultado ou `result_released_at`.
- O recorte usa somente tentativas do Evento, exclui preview e respeita a tentativa representativa. Busca, filtro, paginação visual e polling central de dez segundos preservam legibilidade e atualização.

### Segurança final do Evento de Simulado preparada em 2026-08-20

- O heartbeat passou para rota estudantil autenticada, com identidade derivada exclusivamente do token e ownership validado pela participação no Evento. `session_touch` e `login_success` também deixaram de confiar em identidade enviada pelo cliente.
- O ingresso público não revela mais se um e-mail possui conta antes da comprovação de posse. reCAPTCHA v3 é validado no servidor e a resposta inicial é idêntica para contas existentes e novas.
- A confirmação usa token opaco de 256 bits, hash SHA-256 persistido, validade de 24 horas, Resend e cookie `HttpOnly`. Após a confirmação, conta existente segue para login/recuperação e conta nova para cadastro com e-mail fixado e contexto preservado.
- Cooldown de 60 segundos evita reenvio repetido. Criada, sem execução, a migration `supabase/migrations/20260820170000_limit_event_join_intents.sql`, que deduplica e limita a uma intenção pendente por Evento/e-mail.
- As variáveis existentes `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`, `RESEND_API_KEY` e `NEXT_PUBLIC_APP_URL` são reutilizadas; nenhum novo segredo foi introduzido.

### Correção — link público do Evento redirecionava para /login — ✅ Corrigido em 2026-08-21

- Identificado em produção: `GET /evento/<slug>` sem sessão retornava `307` para `/login` antes mesmo de a página carregar.
- Causa raiz: `proxy.ts` (raiz do projeto, equivalente ao `middleware.ts` nesta versão do Next.js) mantém sua própria lista de rotas públicas, independente da lista usada pelo `AppShell.tsx`. A Sprint do Evento havia atualizado apenas o `AppShell`; o `proxy.ts` não conhecia `/evento/` e bloqueava o visitante anônimo antes de a rota pública ser alcançada.
- Correção: adicionada a condição `pathname.startsWith("/evento/")` ao cálculo de `isPublic` em `proxy.ts`, no mesmo padrão já usado para `/r/`.
- Validado localmente com build de produção (`next start`), sem cookies: `/evento/<slug>` responde `200`; URLs desconhecidas e todas as rotas privadas (Admin, Professor, Aluno) continuam retornando `307 → /login` normalmente.
- Lição registrada para futuras rotas públicas: uma rota só é efetivamente pública quando adicionada tanto em `proxy.ts` quanto em `app/components/AppShell.tsx`.
- Nenhuma migration foi criada ou alterada para esta correção.

### Refinamento do ingresso e cadastro pelo Evento de Simulado — ✅ Implementado em 2026-08-21

- Removido o terceiro e-mail ("crie sua senha") do cadastro de aluno novo originado por Evento. O fluxo passa a enviar somente dois e-mails: continuação do cadastro e código de confirmação.
- Os dois e-mails passaram a reutilizar o `shell()` oficial dos e-mails de Jornada (`app/lib/email/jornadaEmailTemplates.ts`), via `lib/email/studentRegistrationTemplates.ts`. O e-mail de continuação, antes HTML solto direto em `app/api/events/[slug]/route.ts`, passou a usar a nova função `eventContinueRegistrationTemplate`. **Correção em 2026-08-21:** a identidade visual usada aqui inicialmente (shell escuro `#050816`/`#0b1020`) não era a oficial da Jornada — ver entrada abaixo.
- Depois do código correto, `POST /api/auth/confirm-registration` cria o token de definição de senha (mesma tabela/propósito `first_access` já usada pelo primeiro acesso por e-mail) e devolve o token bruto diretamente na resposta, sem envio por Resend. `/cadastro` ganhou a etapa "Crie sua senha", reaproveitando `PasswordRequirements` e `validatePassword` (política única do sistema) e enviando o token para `POST /api/auth/first-access`, endpoint existente e inalterado.
- `students.approved_at` passou a ser preenchido na criação da conta por Evento, garantindo que "Esqueci minha senha" continue funcionando caso o aluno feche o navegador antes de criar a senha inicial.
- `/evento/[slug]` ganhou uma tela clara e específica depois do envio do e-mail de continuação ("Enviamos um e-mail para você"), com e-mail parcialmente mascarado e aviso sobre Spam/Promoções; a etapa de captura do e-mail permanece no visual escuro premium.
- Cadastro convencional (fora de Evento), cadastro administrativo, Professor e recuperação de senha não foram alterados.
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — exclusão definitiva de aluno com participação em Evento sem tentativa — ✅ Implementado em 2026-08-21

- Identificado: `simulado_event_participants.student_id` usa `on delete restrict` no banco, mas a lista `HISTORY_CHECKS` de `app/api/admin/students/[id]/route.ts` (exclusão definitiva de aluno) nunca foi atualizada quando a Sprint do Evento criou essa tabela — alunos com participação em Evento, mesmo sem nenhuma tentativa real, ficavam presos sem conseguir ser excluídos definitivamente.
- Correção: antes de excluir `students`, o endpoint agora remove participações em Evento sem tentativa representativa (`representative_attempt_id is null`) — só alcançável nesse ponto do fluxo porque a checagem de `simulado_attempts` já garantiu ausência de tentativa real. Participação com tentativa real continua protegida (bloqueada pela checagem de tentativas, como já era).
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — identidade visual oficial dos e-mails restaurada e reutilizada no Evento — ✅ Implementado em 2026-08-21

- **Causa raiz real:** não houve regressão nos e-mails de Jornada. `app/lib/email/jornadaEmailTemplates.ts` (arquivo efetivamente usado pelos 6 pontos de envio de e-mail de Jornada) só foi tocado duas vezes em toda a história (commit-base de 10/07 e `3557a8d` de 17/07, "consolida emails de matrícula") e a mudança de 17/07 foi puramente aditiva — o `shell()` (fundo claro `#f8fafc`, cabeçalho navy `#0f172a`, eyebrow laranja "ESTUDOTOP SIMULADOS", cards `#fff7ed`/`#f8fafc`) nunca mudou.
- O problema real: existe um segundo arquivo quase homônimo, `lib/email/jornadaEmailTemplates.ts` (raiz, sem `app/`), presente desde a linha de base e **nunca importado por nenhum ponto de envio real** (confirmado por busca em todo o projeto) — usa um shell escuro `#050816`/`#0b1020` completamente diferente. A correção anterior desta mesma data (E-mail 1 e E-mail 2 do Evento) usou esse arquivo órfão como referência visual por engano.
- Correção: exportado `shell()` de `app/lib/email/jornadaEmailTemplates.ts`. `publicRegistrationCodeTemplate` (e-mail de código, compartilhado entre cadastro convencional e Evento) e `eventContinueRegistrationTemplate` (e-mail de continuação do Evento), ambos em `lib/email/studentRegistrationTemplates.ts`, passaram a construir o corpo do e-mail e reutilizar esse `shell()` — confirmado por render direto que o cabeçalho é agora byte-idêntico ao da matrícula de Jornada.
- Conteúdo, textos, assuntos, destinatários e validade dos links/códigos não foram alterados — só a camada visual.
- O arquivo órfão `lib/email/jornadaEmailTemplates.ts` (raiz) não foi removido nesta correção — segue como pendência registrada, por não fazer parte do pedido original (é puramente uma limpeza de código morto).
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — busca de aluno na Jornada e organização de Atividades atribuídas — ✅ Implementado em 2026-08-21

- **Busca dentro da Jornada (`/admin/jornadas/[id]`):** a filtragem client-side de `filteredAvailableStudents` já era case-insensitive, com trim e substring — sem bug de lógica. A causa real era de apresentação: o resultado alimentava um `<select>` nativo fechado, sem retorno visual imediato ao digitar. Substituído por uma lista de resultados visível (nome, e-mail, indicação "Matrícula cancelada — reinserir" quando aplicável) com botão **Adicionar**/**Reinserir** por linha, mantendo a mesma API (`POST /api/admin/jornadas/[id]/students`) e a mesma regra de elegibilidade (matrícula `cancelled` não bloqueia nova inserção).
- **Remoção de aluno da Jornada pelo perfil (`/admin/alunos/[id]`):** revisão completa do modal "Gerenciar Atividades" (antigo "Gerenciar Jornadas", já existente e documentado) e da API `PATCH /api/admin/jornadas/[id]/students/[studentId]` — nenhum bug de código encontrado; a ação já cancela a matrícula (`status → cancelled`) preservando histórico, com confirmação premium e log de auditoria. Renomeado de "Gerenciar Jornadas" para "Gerenciar Atividades" (rótulo do botão e cabeçalho do modal) para alinhar com o pedido, sem alterar a lógica.
- **Atividades atribuídas (`/admin/alunos/[id]`):** cada Jornada já era exibida em bloco próprio (não misturada), mas o cronograma completo ficava sempre expandido para todas simultaneamente. Adicionado toggle **Expandir/Recolher** por Jornada (estado local, sem nova consulta), com o cronograma completo oculto por padrão — reduz poluição visual quando o aluno tem várias Jornadas. Botão **Gerenciar Atividades** também passou a ficar visível permanentemente na aba (antes só aparecia quando o aluno não tinha nenhuma Jornada).
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — identidade visual única para todas as comunicações por e-mail — ✅ Implementado em 2026-08-21

- Excluídos os dois arquivos órfãos confirmados por busca completa no projeto (nunca importados por nenhum ponto de envio real): `lib/email/jornadaEmailTemplates.ts` (raiz) e `app/lib/email/studentRegistrationTemplates.ts`. O `shell()` oficial de `app/lib/email/jornadaEmailTemplates.ts` (fundo claro `#f8fafc`, cabeçalho navy `#0f172a`, eyebrow laranja "EstudoTOP Simulados", cards `#fff7ed`/`#f8fafc`, botão `#ea580c`) passa a ser a única fonte visual de e-mail do sistema.
- Convertidos para `shell()`, preservando todo o conteúdo/textos/assuntos/destinatários: `jornadaEnrollmentTemplate` e `simuladoReleasedTemplate` (reenvio de boas-vindas e liberação de simulado da Jornada, ambos ainda usavam um estilo claro diferente, com pílula laranja em vez do cabeçalho navy); `studentWelcomeTemplate` em `app/lib/email/studentWelcomeTemplate.ts` (cadastro administrativo de aluno/professor, mesmo problema); `studentWelcomeTemplate` em `lib/email/studentWelcomeTemplate.ts` (link de primeiro acesso/reset de senha, usava o shell escuro órfão); `adminInviteConfirmationTemplate` em `lib/email/studentRegistrationTemplates.ts` (código não utilizado por nenhum fluxo, convertido por consistência); HTML inline em `app/lib/server/sendFirstAccessEmail.ts` (reset de senha administrativo) e em `lib/server/simuladoEvents.ts` (resultado de Evento liberado).
- Validado por render direto de cada template: todos usam o mesmo cabeçalho `#0f172a`/eyebrow `#fb923c`, nenhum resquício do shell escuro `#050816`/`#0b1020`, escaping de HTML preservado/reforçado em todos.
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — experiência do aluno cadastrado exclusivamente por Evento — ✅ Implementado em 2026-08-21

- **Diagnóstico:** alunos com cadastro exclusivamente originado por Evento (`students.origin_event_id` preenchido, coluna criada pela Sprint do Evento) continuavam vendo os itens "Jornadas" e "Simulados" no menu superior e no menu lateral/hambúrguer, e recebiam o modal/tutorial inicial das Corujas mesmo sem contexto de Jornada ou Simulado avulso.
- **Derivação dinâmica:** nova rota `GET /api/student/nav-access` retorna, a partir das relações reais do aluno (sem gravar nenhuma flag nova): `has_jornadas` (existe ao menos uma `student_jornadas` com `status != 'cancelled'`, mesmo critério já usado em `/minhas-jornadas`) e `has_event_origin` (`students.origin_event_id is not null`). `AuthContext` (`app/contexts/AuthContext.tsx`) busca essa rota uma única vez quando `profile.role === "student"` e expõe `studentNavAccess` via `useAuth()` — fonte única consumida por `Header.tsx`, `Sidebar.tsx` (menu lateral/hambúrguer, usado também pelo botão flutuante de menu em telas ≥ lg) e `AppShell.tsx`, evitando requisições duplicadas.
- **Menu "Jornadas":** visível quando `hasJornadas` é verdadeiro. **Menu "Simulados":** visível quando o aluno não tem origem exclusiva de Evento (`!hasEventOrigin`) — os dois itens são independentes; possuir Jornada não concede, por si só, acesso ao módulo geral de Simulados (o `event.simulado_id` também nunca concedeu isso, comportamento preexistente). Sem flicker: os itens só são renderizados depois que `studentNavAccess` resolve.
- **Tutorial das Corujas:** `StudentJourneyExplainerModal` deixa de abrir automaticamente quando `hasEventOrigin && !hasJornadas` (aluno exclusivamente de Evento). A supressão é apenas contextual — nada é gravado como "já visto"; o contador de logins em `localStorage` (limite de 10 exibições automáticas) só avança quando o aluno sai desse estado, preservando o tutorial normal caso ele receba uma Jornada depois.
- **Card "Meus Eventos" (`app/meus-eventos/page-client.tsx`):** reorganizado com hierarquia clara (rótulo do evento + badge de status traduzido; nome; Professor/Professores só quando houver; Data e horário em formato longo `"21 de agosto de 2026 · 00h30"` + "Horário de Brasília"; "Sua situação" isolada do status do Evento) e sem estados técnicos crus (`active`, `scheduled` etc. nunca aparecem — novo helper `lib/ui/eventStatus.ts`). Ação principal reflete o estado (Ver evento / Entrar no evento / Continuar simulado / Ver meus resultados), sem botão quando não há ação disponível (resultado bloqueado, não realizado). Nenhuma regra de tentativa/encerramento/resultado foi recriada — o card só consome os mesmos dados já calculados por `/api/student/events`.
- Nenhuma migration foi criada ou alterada nesta correção.

### Extensão — gerenciamento administrativo de alunos em Eventos — ✅ Implementado em 2026-08-21

- **Estrutura reutilizada, sem migration:** a relação oficial de participação já existia desde a Sprint do Evento (`simulado_event_participants`, unicidade por `(event_id, student_id)`, coluna `source` com `check` já aceitando `'admin'` além de `'public_link'`/`'registration'`). Nenhuma coluna ou tabela nova foi criada.
- **Duas portas, uma única API:** `POST /api/admin/events/[id]/participants` (adicionar) e `DELETE /api/admin/events/[id]/participants/[studentId]` (remover) são chamadas tanto pela tela do Evento (`/admin/eventos/[id]`, seção Participantes: busca, lista, adicionar, remover) quanto pelo modal "Gerenciar Atividades" do perfil do aluno (`/admin/alunos/[id]`, agora com abas Jornadas/Eventos). Uma ação em qualquer um dos dois caminhos reflete no outro após o recarregamento (`router.refresh()`/`load()`), sem lógica duplicada.
- **Elegibilidade do Evento:** reaproveita `effectiveEventStatus()` (`lib/server/simuladoEvents.ts`) — aceita adição em `scheduled` e `active`; rejeita em `closed`/`archived` (mesma regra já usada pelo ingresso público). Evento reaberto volta a aceitar automaticamente.
- **Elegibilidade do aluno:** somente `status = 'active'`. Ao contrário da Jornada, a adição administrativa a um Evento **não** aprova automaticamente cadastros pendentes nem reativa contas inativas — comportamento deliberadamente diferente, conforme pedido explícito desta correção.
- **Idempotência:** checagem de participação existente antes do insert, mais tratamento do código `23505` (unique violation) como fallback — nunca duplica ao adicionar duas vezes ou ao o aluno abrir o link público depois de já ter sido adicionado pelo Admin.
- **Preservação histórica sem coluna nova:** a remoção verifica `simulado_attempts.event_participant_id` (FK `ON DELETE RESTRICT` já existente) antes de agir. Sem tentativa registrada → `DELETE` físico da linha (reversível, aluno pode ser adicionado de novo). Com tentativa registrada → remoção bloqueada com mensagem explicativa; nenhum dado é apagado.
- **Limitação conhecida e não resolvida nesta entrega:** hoje não existe um estado de "participação cancelada com histórico preservado" para o caso em que o aluno já tem tentativa — a única ação possível nesse caso é manter a participação. Implementar "cancelar acesso futuro preservando histórico" exigiria uma coluna nova (ex.: `cancelled_at`) em `simulado_event_participants`; não foi criada nesta entrega por não haver autorização explícita — registrada como pendência.
- **Auditoria:** `system_activity_logs` (`event_participant_added`/`event_participant_removed`, mais tentativa negada por estado do Evento) e `student_activity_log` (histórico do aluno), seguindo o mesmo padrão já usado pelas ações de Jornada.
- **Sem e-mail novo:** a adição/remoção administrativa não dispara nenhum e-mail — a Sprint do Evento não define esse fluxo e nenhum foi criado.
- **Painel "Acompanhamento do aluno" → aba "Atividades atribuídas" (correção durante a mesma entrega):** essa aba (dentro de `/admin/alunos/[id]`, componente `AlunoActivityPanel`) é distinta do modal "Gerenciar Atividades" e só listava Jornadas — um aluno cadastrado exclusivamente por Evento aparecia como "Nenhuma atividade atribuída" mesmo já participando de um Evento. Adicionada a seção "Eventos" (`AssignedEvents`), exibida **antes** da seção "Jornadas" (`AssignedActivities`) — mostrando nome, status traduzido, data de entrada, datas do Evento, situação (sem tentativa / aguardando liberação / resultado disponível) e link direto para a tela administrativa do Evento. Os dois botões "Gerenciar Atividades" que existiam duplicados dentro de cada seção foram removidos e substituídos por um único botão ao final das duas seções, evitando redundância visual. Nenhuma seção nova foi criada fora da aba já existente, conforme pedido.
- Nenhuma migration foi criada ou alterada nesta correção.

### Nova função — exclusão definitiva de aluno com histórico — ✅ Implementado em 2026-08-21

- *(Revisado em 23/12/2026 — ver entrada do topo: regra única em `lib/server/studentDeletion.ts`, bloqueio Hotmart, modo professor + aluno e nova ordem de limpeza; a ordem e o 403 por `role` descritos abaixo são históricos.)*
- **Dois níveis de exclusão preservados:** a exclusão comum (`DELETE /api/admin/students/[id]`) continua bloqueando quando há histórico, sem nenhuma alteração de comportamento. Nova rota `POST /api/admin/students/[id]/hard-delete` é a exceção controlada: remove definitivamente o aluno e todo o histórico pedagógico, mesmo quando existem dados vinculados.
- **Reautenticação real do Admin:** novo helper `lib/server/verifyAdminPassword.ts` cria um client Supabase efêmero (chave anônima, `persistSession`/`autoRefreshToken` desligados — nunca o client de service role nem o de sessão do browser), chama `signInWithPassword` com o e-mail do Admin obtido do servidor (nunca do body) e a senha informada, e revoga a sessão gerada imediatamente após a checagem. `requireAdmin` (`lib/server/authGuard.ts`) passou a expor também `email` (extensão aditiva, sem impacto nos demais consumidores) — é a única fonte da identidade usada na reautenticação. Nunca aceita e-mail vindo do cliente. Rate limiting de tentativas de senha é o nativo do GoTrue/Supabase Auth sobre `signInWithPassword`.
- **Modal em duas etapas:** quando a exclusão comum é bloqueada por histórico, o aviso agora também oferece "Excluir aluno e todo o histórico". Uma segunda modal mostra nome, e-mail, CPF mascarado (`123.***.**9-00`) e o aviso de irreversibilidade; exige a senha do Admin e a digitação de "EXCLUIR" antes de habilitar o botão final "Excluir definitivamente".
- **Mapa de dados do aluno (via `information_schema`/`pg_constraint`, não por suposição):** duas famílias de tabela. (1) `simulado_attempts`, `simulado_results`, `simulado_feedbacks`, `topcoin_earnings` e `student_registration_confirmations` têm FK direta para `auth.users(id) ON DELETE CASCADE` — cairiam sozinhas ao remover o usuário do Auth, mas são apagadas explicitamente antes por determinismo/auditabilidade (`simulado_answers` cai junto via `attempt_id`). (2) `simulado_event_participants.student_id` e `student_jornadas.student_id` referenciam `public.students(id)` com `RESTRICT`/`NO ACTION` — não cascateiam do Auth e precisam ser removidas manualmente antes, senão a exclusão do usuário no Auth falha por violação de FK. As tabelas legadas `attempts` e `student_simulados` não têm nenhuma FK declarada — nunca cascateiam e ficariam órfãs se não fossem limpas explicitamente.
- **Ordem da operação:** `simulado_feedbacks` → `simulado_attempts` → `attempts` (legado) → `topcoin_earnings` → `simulado_event_participants` → `student_jornadas` → `student_simulados` (legado) → `student_correction_video_progress` → `student_simulado_notes` → `student_registration_confirmations` → Supabase Auth → `students` → `profiles`, com reverificação final das três camadas de identidade (mesmo padrão de segurança já usado pela exclusão comum: Auth primeiro, para nunca produzir conta invisível se algo falhar).
- **Auth como fronteira de segurança para Admin:** a rota rejeita com 403 quando `profiles.role !== 'student'` — isso já impede, por construção, que a tela de aluno seja usada para excluir a própria conta de Admin (a arquitetura garante que uma conta Admin nunca tem `role = 'student'`).
- **Logs e retenção:** `system_activity_logs` (`student_hard_deleted`, severidade padrão) e tentativa de senha incorreta registrada em `security_event_logs` (`admin.hard_delete_wrong_password`). Registros de segurança/sistema do próprio sistema (`security_event_logs`, `system_activity_logs`, `system_error_logs`, `user_sessions`) **não são apagados** — não têm FK para o aluno, e a política (`docs/SEGURANCA_LOGS_AUDITORIA.md`) recomenda retenção de 180 dias para segurança/auditoria; passam a referenciar um `actor_id` de conta já removida, comportamento aceitável e já previsto pela ausência de FK ali. Tickets de ajuda (`student_help_messages` e derivadas) já têm `ON DELETE CASCADE` a partir de `students` desde a criação dessa tabela — comportamento herdado, não alterado nesta entrega — e por isso são removidos junto com o aluno.
- Nenhuma migration foi criada — toda a operação usa apenas deletes explícitos via `supabase-js`, reaproveitando FKs e a estrutura já existente.
- **Não testado com dados reais nesta sessão:** por não haver autorização para escrita em produção fora desta funcionalidade em si, os testes end-to-end (criar aluno de teste com histórico completo, executar a exclusão definitiva, confirmar recadastro com o mesmo e-mail) não foram executados — apenas validados por leitura de schema, TypeScript, build e smoke test de guard (401 sem token). Recomenda-se validação manual em homologação antes de considerar a funcionalidade 100% fechada.

### Correção — exclusão definitiva desconectava a sessão do Admin — ✅ Implementado em 2026-08-21

- **Causa raiz:** `lib/server/verifyAdminPassword.ts` chamava `client.auth.signOut()` sem opções ao final da reautenticação. O escopo padrão do Supabase Auth é `"global"`, que revoga **todas** as sessões da conta no servidor GoTrue — inclusive a sessão real do navegador do Admin, mesmo a verificação rodando em um client Supabase totalmente separado e efêmero (a revogação acontece por conta de usuário, não por client). Resultado: ao confirmar a própria senha para excluir definitivamente um aluno, o Admin era deslogado da própria sessão e caía na tela de login — a exclusão em si funcionava corretamente, o problema era apenas o efeito colateral na sessão.
- **Correção:** trocado para `client.auth.signOut({ scope: "local" })`, que apenas descarta o estado desse client efêmero (que já não persiste nada, `persistSession: false`) sem revogar nada no servidor. A sessão real do Admin no navegador não é mais afetada.
- Comportamento esperado confirmado: após excluir definitivamente, o Admin permanece autenticado e retorna normalmente para `/admin/alunos`.
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — cadastro/inscrição em Evento travava sem erro em falha de rede — ✅ Implementado em 2026-08-22

- **Causa raiz:** em `app/cadastro/page.tsx` (`handleRequestCode`, `handleConfirmCode`, `handleCreatePassword`) e em `app/evento/[slug]/page-client.tsx` (`requestConfirmation`, os `useEffect` de auto-vínculo e de confirmação por token), o `fetch` principal não tinha `try/catch`. `setLoading`/`setSending` só era desligado depois do fetch resolver com sucesso — se a chamada de rede falhasse por qualquer instabilidade momentânea (não é específico de nenhum e-mail em particular; investigado a pedido do usuário, que reproduziu o sintoma repetidamente durante um dia de testes intensos de cadastro/exclusão), a exceção não tratada interrompia a função no meio, e o botão ficava preso no estado de carregamento para sempre, sem nenhuma mensagem — sintoma relatado como "não avança e não dá erro".
- **Correção:** todos os `fetch` principais desses fluxos agora estão em `try/catch/finally`, garantindo que qualquer falha de rede sempre desliga o estado de carregamento e mostra uma mensagem de erro amigável ("Não foi possível continuar agora. Verifique sua conexão e tente novamente." e variações por etapa), em vez de travar silenciosamente. Nenhuma regra de negócio, validação ou payload foi alterado — só a rede de segurança contra exceção.
- Investigação também confirmou, por leitura direta do banco (sem nenhuma escrita), que a exclusão de aluno (comum e definitiva) não deixa nenhum resíduo em `students`, `auth.users`, `profiles`, `student_registration_confirmations` ou `simulado_event_join_intents` — o e-mail de uma conta excluída fica de fato livre para novo cadastro.
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — cooldown de ingresso no Evento retornava sucesso sem chamar o Resend — ✅ Implementado em 2026-08-22

- **Causa raiz provada (não hipótese):** em `POST /api/events/[slug]`, a linha em `simulado_event_join_intents` era gravada **antes** de o Resend ser chamado, e o cooldown de 60s (`created_at` da intent) era usado como se representasse "e-mail enviado com sucesso". Se o envio ao Resend falhasse silenciosamente (ou a função nunca recebesse resposta do provider a tempo), a intent "fantasma" permanecia no banco e qualquer nova tentativa dentro dos 60 segundos seguintes recaía no branch de cooldown — respondendo `ok:true`/"Confira seu e-mail" **sem o Resend ter sido chamado de novo**, explicando por que não havia nenhum registro correspondente no painel do Resend. Como o usuário tende a tentar de novo justamente porque "nada parece acontecer", o efeito prático era de um e-mail "morto" por repetidas janelas de 60s.
- **Evidência:** consulta direta a `simulado_event_join_intents` (produção, somente leitura) confirmou intents recentes com `consumed_at is null`, `email` já normalizado (sem variação de maiúsculas/espaços — essa hipótese alternativa foi descartada por dados reais) e nenhuma linha "presa" há mais de 24h (o índice único parcial e o delete de limpeza já evitavam bloqueio permanente; o problema real era a janela de até 60s por tentativa de reenvio).
- **Correção:** a ordem foi invertida em `app/api/events/[slug]/route.ts` — o Resend agora é chamado **antes** de qualquer escrita em `simulado_event_join_intents`. A intent só é criada (delete da antiga + insert da nova) depois que o Resend confirma sucesso. Se o Resend falhar, nada é escrito no banco, e a mensagem de erro é explícita ("Não foi possível enviar a confirmação agora. Tente novamente em instantes.") — a próxima tentativa não encontra nenhuma intent e tenta o envio imediatamente, sem esperar cooldown nenhum. `created_at` agora só existe quando representa um envio de fato confirmado pelo provider.
- **UX do cooldown real:** quando o e-mail já foi enviado há poucos segundos (cooldown genuíno), a mensagem passou a ser explícita: "Já enviamos um e-mail para este endereço há poucos instantes. Aguarde N segundo(s)...", em vez do texto idêntico ao de sucesso normal.
- **E-mails previamente excluídos:** confirmado que a exclusão de aluno (comum e definitiva) não deixava resíduo em `simulado_event_join_intents` — a rota de exclusão nunca tocava essa tabela. Adicionada a limpeza das intents **não consumidas** (pendentes, sem valor de auditoria) para o e-mail do aluno excluído em `app/api/admin/students/[id]/route.ts` e `app/api/admin/students/[id]/hard-delete/route.ts`. Intents já **consumidas** são preservadas como histórico de auditoria — não bloqueiam recadastro, pois o índice único parcial só considera `consumed_at is null`.
- **Sem migration:** a correção inteira usa apenas a estrutura já existente (`created_at`, `consumed_at`, `expires_at`, o índice único parcial já criado pela migration `20260820170000_limit_event_join_intents.sql`), reordenando a lógica em vez de adicionar um campo novo — o próprio `created_at` passa a ser semanticamente correto (representa envio confirmado) sem precisar de coluna adicional.
- Não foi possível reproduzir o comportamento com o reCAPTCHA real via terminal (exige token gerado no browser); a correção foi validada por leitura exaustiva do código, dados reais de produção (somente leitura) e smoke test dos ramos de validação (e-mail inválido, captcha ausente).
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — link de confirmação do Evento podia dar "inválido" por condição de corrida — ✅ Implementado em 2026-08-22

- **Causa raiz:** a correção anterior desta mesma sessão (cooldown baseado em envio confirmado) passou a gravar a intent em `simulado_event_join_intents` **depois** de o Resend responder com sucesso. Isso abriu uma condição de corrida nova: se o e-mail fosse entregue muito rápido (ou tivesse o link acessado automaticamente por um scanner de segurança do provedor de e-mail do destinatário) antes do `INSERT` terminar no banco, `POST /api/events/[slug]/confirm` não encontrava nenhuma intent com aquele `token_hash` e respondia "Link de confirmação inválido ou expirado" — mesmo o e-mail tendo sido enviado com sucesso.
- **Correção:** a intent volta a ser gravada **antes** do envio (eliminando a corrida), mas a falha do Resend deixou de ser tratada com um `DELETE` sem verificação de erro — agora é um `UPDATE` explícito de `expires_at` para o passado, invalidando a intent no mesmo instante. Isso preserva a garantia da correção anterior (uma intent só é válida — `expires_at` no futuro — quando o Resend de fato confirmou o envio para ela) sem reintroduzir a corrida entre e-mail entregue e token persistido.
- Nenhuma migration foi criada ou alterada nesta correção.

### Correção — home e navegação do aluno cadastrado exclusivamente em Eventos — ✅ Implementado em 2026-08-22

- **Diagnóstico (teste real com aluno exclusivamente de Evento):** o menu lateral já escondia "Jornadas"/"Simulados" e mostrava "Meus Eventos" corretamente (correção de 2026-08-21), mas o **menu superior** nunca teve nenhum item de Evento, e o redirecionamento pós-login mandava **todo** aluno para `/aluno` (`AppShell.tsx`, `router.replace(... : "/aluno")` incondicional) — página sem conteúdo relevante para quem só participa de Evento. A causa da divergência entre os dois menus: `Sidebar.tsx` calculava "tem Evento" com uma consulta própria a `/api/student/events`, e `Header.tsx` não tinha esse sinal de forma alguma.
- **Definição de "somente Evento" corrigida:** passou a exigir participação real em Evento — novo campo `has_events` em `GET /api/student/nav-access` (`count(simulado_event_participants) > 0` para o aluno) — e não mais apenas `students.origin_event_id`. Um aluno cadastrado fora de Evento e depois adicionado a um administrativamente (correção de 2026-08-21) também passa a ser reconhecido como "somente Evento" assim que tiver participação real e nenhuma Jornada. `origin_event_id` deixou de ser, sozinho, sinal de "somente Evento" para navegação — continua servindo apenas como proxy da regra (inalterada) de visibilidade do menu "Simulados".
- **Fonte única:** novo módulo `lib/student-nav.ts` com duas funções puras — `isEventOnlyStudent(access)` (`hasEvents && !hasJornadas && hasEventOrigin`) e `studentHomePath(access)` (`/meus-eventos` para "somente Evento", `/aluno` para os demais) — consumidas identicamente por `Header.tsx`, `Sidebar.tsx` e `AppShell.tsx`, todos lendo o mesmo `studentNavAccess` já buscado uma única vez pelo `AuthContext`. A consulta duplicada do `Sidebar.tsx` a `/api/student/events` foi removida.
- **Home contextual sem flicker:** o redirect pós-login (rota pública → home por role) e o fallback de rota do aluno fora da lista permitida agora usam `studentHomePath()`/`isEventOnlyStudent()` em vez do destino fixo. Para evitar mostrar `/aluno` e depois trocar para `/meus-eventos`, o redirect aguarda `studentNavAccess` resolver (`AppShell.tsx` renderiza `LoadingScreen` nesse intervalo) — com timeout de segurança de 4 segundos (`navAccessTimedOut`) que garante o destino padrão (`/aluno`) mesmo se a chamada nunca responder, evitando travar a tela indefinidamente.
- **Menu superior:** novo item "Eventos" (`/meus-eventos`), visível só com `hasEvents`. "Meu Painel" e o logo/link de compactação mobile passam a apontar para `studentHomePath()` — para aluno "somente Evento", isso é `/meus-eventos`; para os demais, continua `/aluno` sem nenhuma mudança. Aceita-se a pequena redundância visual de "Meu Painel" e "Eventos" apontarem para a mesma rota nesse caso específico, em vez de lógica extra para escondê-los entre si.
- **Tutorial das Corujas:** a condição inline (`hasEventOrigin && !hasJornadas`, que não considerava `hasEvents`) foi trocada por `isEventOnlyStudent(studentNavAccess)` — corrige o caso de borda de um aluno com `origin_event_id` preenchido mas sem nenhuma participação real, que antes já teria o tutorial suprimido indevidamente. Continua sem persistir "visto"; supressão puramente contextual.
- Deep links (`/meus-eventos/[id]`, resultados, perfil, anotações) não foram alterados — a mudança afeta somente a home/redirecionamento inicial. Backend, permissões e guards não foram tocados.
- Nenhuma migration foi criada ou alterada. Nenhuma role nova, nenhuma flag permanente (`event_only` ou similar) foi criada.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos arquivos alterados (`lib/student-nav.ts`, `app/api/student/nav-access/route.ts`, `app/contexts/AuthContext.tsx`, `app/components/Header.tsx`, `app/components/Sidebar.tsx`, `app/components/AppShell.tsx`), `git diff --check` sem problemas de espaço em branco.

### Correção — tela de login ainda mandava aluno exclusivamente de Evento para /aluno — ✅ Implementado em 2026-08-23

- **Diagnóstico com dado real:** `contato@estudotop.com.br` (`profiles.role = 'student'`, `origin_event_id` preenchido, 1 participação real em `simulado_event_participants`, 0 `student_jornadas`) continuava caindo em `/aluno` ao entrar por `/login`, mesmo após a correção anterior (2026-08-22).
- **Causa raiz:** `app/login/page.tsx` (`handleLogin`) sempre teve sua própria decisão de destino pós-autenticação (`let destination = ... : "/aluno"` + `router.replace(destination)`), totalmente independente do redirect do `AppShell.tsx`. A correção de 2026-08-22 alterou só o `AppShell`; o formulário de login nunca chegava a deixar o `AppShell` decidir, porque já navegava para `/aluno` sozinho antes disso.
- **Correção:** quando não existe intenção de ingresso em Evento pendente (o fluxo pré-existente de `/api/events/join`, inalterado, que só devolve `event_id` com um cookie `estudotop_event_intent` válido — exclusivo de quem acabou de confirmar o e-mail de um Evento), o destino do aluno passa a ser `studentHomePath()` (`lib/student-nav.ts`), calculado a partir de `GET /api/student/nav-access` — a mesma fonte única já usada por `Header`/`Sidebar`/`AppShell`. Falha nessa chamada mantém o fallback seguro `/aluno`.
- O redirecionamento direto para `/meus-eventos/[id]` de quem tem intenção de ingresso pendente não foi alterado — é um caso distinto e intencional.
- Nenhuma migration foi criada ou alterada nesta correção.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo em `app/login/page.tsx`, `git diff --check` sem problemas de espaço em branco.

### Correção — "Evento não encontrado para sua conta" ao abrir Evento válido — ✅ Implementado em 2026-08-23

- **Diagnóstico com dado real:** aluno inscrito, Evento `active`, Simulado vinculado — `/meus-eventos` listava o Evento normalmente, mas `/meus-eventos/[id]` respondia "Evento não encontrado para sua conta.".
- **Causa raiz comprovada no banco operacional:** `GET /api/student/events/[id]` selecionava `simulados.focus_violation_limit`, coluna inexistente (confirmado via `information_schema.columns` e reprodução direta da query — erro real: `42703: column s.focus_violation_limit does not exist`). O código descartava o `error` da query e tratava a ausência de dado (por falha de schema) como "participação não encontrada", respondendo 404 mesmo com a participação existindo.
- **`focus_violation_limit` nunca existiu** em `simulados` — não há coluna, migration ou documentação para esse campo. Confirmado: nenhuma migration cria essa coluna. A regra real de controle de foco é fixa e global (`simulado_attempts.focus_violation_count >= 3` desclassifica a tentativa, já documentado em `docs/Sprint-simulados.md`) — nunca foi configurável por Simulado.
- **Correção da query:** removida a coluna inexistente da query de detalhe. Testado diretamente no banco operacional (somente leitura) que a query corrigida retorna a participação corretamente.
- **Erro de banco deixou de ser mascarado como 404:** a rota agora captura `error` da query — se houver erro, registra via `logSystemError` (`source: "api.student.events.detail"`, `event_id`/`student_id` em metadata, sem token/senha) e responde 500 genérico ("Não foi possível carregar o Evento agora."). Só responde 404 quando a query teve sucesso e não há participação — preservado para quem realmente não participa do Evento.
- **Regra de foco extraída para fonte única:** `FOCUS_VIOLATION_LIMIT = 3` em `lib/simulado-focus-violation.ts`, usada pelas duas rotas de tentativa que já aplicavam `>= 3` (duplicado) e pelo texto "Controle de foco" exibido em `/meus-eventos/[id]` — elimina risco de o texto divergir da regra real aplicada durante a prova.
- **Vínculo não foi tocado:** nenhuma participação recriada, nenhum upsert adicional — correção exclusivamente de leitura.
- Nenhuma migration foi criada ou alterada — a coluna nunca deveria existir; a correção alinha a query ao schema real, não o contrário.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos arquivos alterados, `git diff --check` sem problemas de espaço em branco.

### Configurações individuais de anti-cheat por simulado — ✅ Implementado em 2026-08-24

- **Objetivo:** os dois recursos de segurança da execução — detecção de ALT+TAB/troca de guia/minimização (`document.visibilitychange`) e detecção de janelas lado a lado/perda de foco para outra janela ou aplicativo (`window.blur`, tolerância de 10s) —, antes fixos e globais, passam a ser configuráveis individualmente por simulado, ligados por padrão.
- **Migration criada (não executada):** `supabase/migrations/20260824070000_add_simulado_anti_cheat_toggles.sql` — `alter table public.simulados add column if not exists anti_tab_switch_enabled boolean not null default true, add column if not exists anti_window_blur_enabled boolean not null default true`, com `comment on column` explicando cada campo. Precisa ser executada no Supabase antes da homologação/produção.
- **Admin:** toggles "Detectar ALT+TAB / troca de guia" e "Detectar janelas lado a lado", agrupados em um bloco "Segurança da execução" dentro do card de Configurações/Comportamentos, em `/simulados/novo` e `/simulados/[id]/editar` — ambos ligados por padrão. Resumo lateral das duas telas e o detalhe administrativo (`/simulados/[id]`) exibem "ALT+TAB / guias" e "Janelas lado a lado" como Ativo/Inativo. `POST /api/admin/simulados` e `PATCH /api/admin/simulados/[id]` ganharam `parseBooleanDefaultTrue` — ausência do campo no payload nunca grava `false`. Duplicação (`POST /api/admin/simulados/[id]/duplicate`) preserva os dois valores do simulado original.
- **Propagação ao aluno:** `app/meus-simulados/[id]/page.tsx`, `GET /api/student/simulados/[id]` e `POST /api/student/simulados/[id]/attempts` passaram a selecionar e retornar os dois campos, com fallback `true` para simulado antigo sem os campos preenchidos.
- **Tentativa respeita o snapshot, não a configuração ao vivo:** em `POST /api/student/simulados/[id]/attempts`, `buildSimuladoSnapshot` passou a aceitar o `settings_snapshot` da tentativa e resolver os dois campos por `booleanFromSnapshotOrSimulado` (snapshot → simulado → `true`, nessa ordem). Tentativa nova grava os valores vigentes do simulado no próprio `settings_snapshot`; tentativa retomada usa o valor gravado no início dela — uma alteração administrativa no meio da prova não muda as regras de segurança já aceitas naquela tentativa específica.
- **Execução real (`app/meus-simulados/[id]/page-client.tsx`):** o único efeito de anti-fraude existente (que já registra `visibilitychange` e `blur` com tolerância de 10s) ganhou dois guard clauses — `if (!antiTabSwitchEnabled) return;` no handler de `visibilitychange`; `if (!antiWindowBlurEnabled) return;` no handler de `blur`. Com o recurso desligado, nenhum timer/countdown é aberto e nenhuma violação é registrada por aquele mecanismo específico; o outro mecanismo, se ligado, continua funcionando normalmente. A API `focus-violation` **não foi alterada** — continua protegida e só registra quando chamada; a decisão de chamar permanece do cliente, conforme escopo desta entrega.
- **Card de regras antes de iniciar:** texto e severidade do aviso de segurança (`RulesScreen`) passam a refletir os dois toggles — texto completo quando ambos ativos, texto reduzido quando só um está ativo, e sem nenhuma ameaça de desclassificação por foco quando os dois estão desligados (apenas orientação geral de concentração).
- **Preview admin (`/simulados/[id]/preview`):** a simulação de `visibilitychange` (única existente no preview) passou a respeitar `anti_tab_switch_enabled`; o texto do card de regras do preview segue a mesma lógica condicional da execução real. O preview nunca simulou `window.blur`, então nada precisou ser adicionado nesse ponto.
- **Resultado não alterado:** `tab_switch_count`/`focus_violation_count` continuam existindo normalmente; com um recurso desligado, os eventos correspondentes simplesmente não são registrados e os contadores ficam em 0. Os textos de "Foco excelente/aceitável/comprometido" na tela de resultado já são inteiramente derivados desses números — não havia nenhum texto fixo presumindo anti-cheat sempre ativo, então nada precisou mudar ali.
- **Preservado sem alteração:** submit, respostas, TopCoins, Ajuda da Coruja, caderno, tesourinha, Jornada, Evento, `Sidebar.tsx`, `Header.tsx`, `AppShell.tsx`.
- **Pendências identificadas fora do escopo (não corrigidas):** erros de lint pré-existentes e não relacionados a esta entrega — `@typescript-eslint/no-explicit-any` em `app/api/admin/simulados/route.ts` (GET, não tocado), `Date.now()` em inicializador de `useRef` (`react-hooks/purity`) e "variável acessada antes de declarada" (`submitAttempt`, `clearEliminatedAlternative`) em `app/meus-simulados/[id]/page-client.tsx`, e `Date.now()`/`setState` em efeito/hook-em-callback em `app/simulados/[id]/preview/page-client.tsx`. Todos confirmados fora dos trechos alterados nesta entrega (`git diff` não os toca); `npx tsc --noEmit` e `npm run build` passaram limpos.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo (segunda tentativa — a primeira falhou com `ENOENT .next/server/pages-manifest.json`, artefato de cache transitório não relacionado ao código), `git diff --check` sem problemas de espaço em branco.

### Cronograma de Eventos no perfil do aluno, com expandir/recolher e ajuste de tentativas — ✅ Implementado em 2026-08-24

- **Objetivo:** levar a seção **Eventos** da aba **Atividades atribuídas** (`/admin/alunos/[id]`) ao mesmo padrão visual e operacional já existente para Jornadas — cronograma individual, expandir/recolher, ajuste administrativo de tentativas — sem alterar nada do que já funciona em Jornadas.
- **`AssignedEvents` redesenhado** (`app/admin/alunos/[id]/page-client.tsx`): cada card de Evento ganhou botões **Cronograma**, **Ver Evento** e **Expandir/Recolher**; card recolhido por padrão; 5 mini-cards de resumo (Situação, Tentativas, Resultado, Período, Simulado); bloco expandido com detalhe do simulado vinculado, ou aviso "Este Evento ainda não possui simulado vinculado." quando não houver.
- **Dados enriquecidos no servidor** (`app/admin/alunos/[id]/page.tsx`): `StudentEventParticipation` ganhou `attempts_total`/`attempts_counting`/`attempts_in_progress` e os campos `latest_attempt_*`/`latest_result_*`, calculados a partir de tentativas filtradas **estritamente por `event_participant_id`** — nunca por `simulado_id` isolado, para nunca misturar tentativas de Jornada ou avulsas do mesmo Simulado.
- **Novo modal "Cronograma do Evento"**, visualmente equivalente ao modal "Cronograma individual" da Jornada, mas com estado 100% isolado (`scheduleModalEvent`, `eventScheduleProcessingId`, `eventAttemptDrafts`, `resetEventAttemptsTarget`) — nenhum estado de Jornada foi reaproveitado ou tocado. Ajuste de tentativas com confirmação destrutiva específica ao zerar.
- **Nova API `PATCH /api/admin/events/[id]/participants/[studentId]`** (ação `set_attempts`), com duas funções novas e isoladas (`setEventParticipantAttemptsCount`, `resetEventParticipantHistory`) que filtram sempre por `event_participant_id` + `event_id` + `student_id` — **deliberadamente não reaproveitaram** as funções equivalentes de Jornada, que operam só por `student_id + simulado_id` e afetariam tentativas de Jornada/avulsas do mesmo Simulado.
- **TopCoins:** decisão explícita de **não** chamar `resyncTopCoinEarnings` (helper de Jornada) nesta rota — essa função soma todos os contextos por `student_id + simulado_id` e renumeraria `attempt_number`, podendo alterar TopCoins já creditados fora do Evento. Cascata de FK (`topcoin_earnings.attempt_id` `ON DELETE CASCADE`) já remove os ganhos das tentativas apagadas; tentativas placeholder criadas nascem `abandoned` e nunca geram TopCoins — nenhuma inconsistência introduzida por essa omissão.
- **Jornadas preservadas integralmente:** `AssignedActivities`, o modal "Cronograma individual" da Jornada, `handleScheduleAction`, `performSetAttempts`, `handleSetAttempts` e `PATCH /api/admin/student-jornadas/.../simulados/[id]` não foram alterados.
- Nenhuma migration foi criada ou alterada nesta Sprint — toda a funcionalidade usa `simulado_events`, `simulado_event_participants`, `simulado_attempts`, `simulado_answers`, `simulado_results` e `topcoin_earnings`, já existentes.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` nos três arquivos alterados sem erros novos (confirmados, via `git diff` por hunk, todos os erros/avisos remanescentes pré-existentes e fora dos trechos alterados), `git diff --check` sem problemas de espaço em branco.

### Tentativas e "Refazer Simulado" nos cards de Meus Eventos — ✅ Implementado em 2026-08-25

- **Objetivo:** expor no card do Evento (lista `/meus-eventos` e detalhe `/meus-eventos/[id]`) as tentativas reais do aluno naquele Evento e permitir "Refazer Simulado" quando o Simulado vinculado ainda permite, sem em nenhum momento alterar a regra oficial de que a **primeira tentativa oficial/representativa** é a responsável pela nota, resultado, estatísticas representativas e TopCoins oficiais do Evento.
- **Card:** bloco "Tentativas" (`X de Y realizadas · Z restantes`, ou `Ilimitadas · realizadas N` quando `max_attempts` é nulo), contado só por `counts_toward_limit = true` daquele Evento (nunca preview, tentativa administrativa, ou tentativa do mesmo Simulado em Jornada/avulso/outro Evento). `GET /api/student/events` passou a trazer `simulados.max_attempts`.
- **CTA "Refazer simulado"** (novo) aparece só quando já há tentativa que conta, nenhuma em andamento, o Evento está `active` e ainda há tentativas disponíveis (ou é ilimitado). Antes da primeira tentativa continua "Entrar no evento"/"Iniciar Simulado"; com tentativa em andamento continua "Continuar simulado" — os dois comportamentos existentes ficaram intactos.
- **Modal de confirmação obrigatório** antes de criar a nova tentativa — reaproveita `PremiumModal` (`theme="light"`, `tone="warning"`), nenhum modal novo foi criado. Texto explica claramente, em destaque âmbar, que a primeira tentativa continua sendo a oficial.
- **Sem API nova:** a confirmação chama a mesma rota oficial já usada por toda a execução — `POST /api/student/simulados/[id]/attempts?event=[id]` — e só depois redireciona para a prova, que já encontra a tentativa criada e entra direto nela.
- **Texto original desta linha corrigido em 2026-09-06** — descrevia como "trava de preservação" o que era, na prática, o bug estrutural corrigido na seção "Bug estrutural corrigido — tentativa representativa" adiante: `representative_attempt_id` gravado já na criação (`.is(..., null)`), que impedia uma tentativa `completed` posterior de substituir uma primeira tentativa `disqualified`/`expired`/`abandoned`. "Ver meus resultados" sempre usa `?attemptId=representative_attempt_id`. Dashboard do Professor/Modo Aula baseados na tentativa representativa. TopCoins (`resyncTopCoinEarnings`) recalcula do zero a cada chamada — não duplica; comportamento anterior a esta Sprint, inalterado.
- **Evento encerrado/reaberto:** `effective_status` é sempre recalculado dinamicamente (`effectiveEventStatus()`), nunca persistido — reabrir o Evento faz "Refazer simulado" reaparecer automaticamente, sem estado de bloqueio gravado.
- **Pendência identificada, fora do escopo:** a validação de `max_attempts` em `POST /api/student/simulados/[id]/attempts` conta por `student_id + simulado_id` (todos os contextos), não por `event_participant_id` — comportamento já existente da rota oficial reaproveitada (vale igualmente para Jornada/avulso), só relevante no caso raro de um aluno ter o mesmo Simulado em mais de um contexto. Se o backend rejeitar uma tentativa que o card mostrava como disponível, o modal exibe o erro real e atualiza a lista — nunca cria uma tentativa fantasma.
- **Concorrência:** botões desabilitados durante a chamada; proteção real de corrida é a já existente na rota (checagem de tentativa `in_progress` antes de validar limite). Nenhuma trava nova de concorrência foi criada ou identificada como necessária.
- Nenhuma migration foi criada ou alterada nesta Sprint — toda a funcionalidade reaproveita `simulados.max_attempts`, `simulado_attempts`, `simulado_event_participants` e `topcoin_earnings`, já existentes.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos três arquivos alterados (um erro de `set-state-in-effect` corrigido durante a implementação, usando o mesmo padrão `window.setTimeout(() => void load(), 0)` já usado em `/meus-eventos/[id]` e `/meus-simulados/[id]`), `git diff --check` sem problemas de espaço em branco.

### Imagem configurável do Evento e card do aluno análogo ao card de Jornada — ✅ Implementado em 2026-08-25

- **Objetivo:** Admin escolhe uma imagem de capa para cada Evento (mesmo paradigma já aprovado em Jornadas — catálogo controlado, sem upload livre nem URL arbitrária) e o card de `/meus-eventos` passa a pertencer à mesma família visual do card de Jornada, sem alterar nada de Jornada e sem criar relação funcional entre as duas entidades.
- **Registro histórico:** `simulado_events.cover_key` foi introduzido nesta etapa e posteriormente substituído por `card_image_id` na unificação de 2026-08-27 descrita ao final deste documento.
- **Catálogo isolado:** `app/admin/eventos/utils.ts` (novo arquivo), 4 chaves (`saude`/`policial`/`tribunais`/`administrativo`), reaproveitando inicialmente as mesmas imagens oficiais de `public/jornadas/categories/*.webp` — sem importar nem depender de `app/admin/jornadas/utils.ts`.
- **Admin:** seletor visual (miniatura + check + ring laranja quando selecionado, mesmo padrão do seletor de categoria de Jornada) em `/admin/eventos` (criação) e `/admin/eventos/[id]` (edição, bloqueada quando arquivado pela trava já existente). Backend (`POST /api/admin/events`, `PATCH /api/admin/events/[id]`) valida a chave contra uma lista fechada — chave desconhecida é rejeitada (400); nunca aceita URL/caminho arbitrário. Duplicação copia a capa do Evento original.
- **Fallback:** Evento sem `cover_key` (todos os existentes) resolve para a capa `administrativo` — nenhum Evento quebra ou fica sem imagem.
- **Card do aluno (`app/meus-eventos/page-client.tsx`, único arquivo de UI redesenhado):** imagem de capa no topo com tag "Evento de Simulado", badge de status global, professor(es) discreto, grade 2×2 de mini-cards (Início/Término/Sua situação/Tentativas) e CTAs — tudo usando as mesmas classes CSS já usadas pelo card de Jornada (`student-journey-card`, `student-status-badge`, `student-metric-card`, `student-button-primary`/`secondary`). Único CSS novo: `.student-status-scheduled` em `app/globals.css` (aditivo — Jornada não tem esse estado; `git diff` desse arquivo: 7 inserções, 0 remoções).
- **Toda a lógica de negócio do card (Sprint anterior) foi preservada, não recriada:** situação, cálculo de tentativas, os cinco estados de CTA e o modal "Refazer simulado" continuam com o mesmo código, apenas re-skinados visualmente.
- **Jornada não teve comportamento ou visual alterado** — confirmado por `git status`/`git diff --stat`: nenhum arquivo de `app/admin/jornadas/**` ou `app/minhas-jornadas/**` aparece no diff desta entrega.
- **Fora do escopo desta entrega (não feito):** miniatura da capa na listagem/detalhe administrativos; redesenho de `/meus-eventos/[id]` (o pedido era exclusivamente sobre o card de `/meus-eventos`).
- Esta Sprint inclui a migration `supabase/migrations/20260825070000_add_simulado_event_cover_key.sql` (não executada). Nenhuma outra migration foi criada ou alterada.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos 7 arquivos alterados desta tarefa, `git diff --check` sem problemas de espaço em branco.

### Correção — status incorreto de "Controle de foco" no Evento + redesign clean premium de `/meus-eventos/[id]` — ✅ Implementado em 2026-08-25

- **Causa raiz comprovada com dado real:** `app/meus-eventos/[id]/page-client.tsx` exibia `"Monitorado · limite de 3 violações"` fixo, sem nunca ler a configuração real do Simulado. Confirmado no banco operacional (somente leitura): o Evento "Inss - Simulado 2" tem `simulados.anti_tab_switch_enabled = false` e `anti_window_blur_enabled = false` — os dois mecanismos de foco criados na Sprint de anti-cheat configurável (2026-08-24). `GET /api/student/events/[id]` nunca selecionava esses dois campos.
- **Correção na fonte:** a API passou a trazer `anti_tab_switch_enabled`/`anti_window_blur_enabled`; a tela calcula `isFocusMonitored = anti_tab_switch_enabled !== false || anti_window_blur_enabled !== false` (mesma convenção `!== false` do motor de execução real) — "Não monitorado" só quando os dois estão desligados; "Monitorado" + limite (constante `FOCUS_VIOLATION_LIMIT` já existente, não duplicada) quando pelo menos um está ligado. Testado no banco operacional: a query corrigida retorna os valores reais do Simulado do Evento reportado, confirmando "Não monitorado" como resultado.
- **Nenhuma regra de negócio foi alterada** — Simulado, Evento, motor de execução e contagem de violações permanecem exatamente como estavam; a correção é só de leitura/exibição.
- **Redesign clean premium** da mesma tela (mesmos 2 arquivos): reutiliza as classes já estabelecidas nas entregas anteriores (`student-journey-card`, `student-status-badge`, `student-metric-card`, `student-button-primary`/`secondary`) — cabeçalho com eyebrow/título/badge de status, Início/Término separados, professor(es) discreto, grade 2×2 de mini-cards com valor + subtexto curto (corrige o texto corrido "3 · usadas 1 · restantes 2"), CTA reposicionado. Toda a lógica de tentativas/situação/CTA/modal "Refazer simulado" permanece a mesma, apenas re-skinada. Card de `/meus-eventos` (lista) não foi tocado novamente; Jornada não foi alterada.
- Nenhuma migration foi necessária — os campos já existiam e já estavam populados no banco operacional.
- Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos 2 arquivos alterados (um aviso de variável não usada corrigido durante a implementação), `git diff --check` sem problemas de espaço em branco.

### Admin pode encerrar tentativa ativa para liberar troca do Simulado no Evento — ✅ Implementado em 2026-08-24

- **Bloqueio pré-existente preservado:** troca de `simulado_id` em `PATCH /api/admin/events/[id]` continua bloqueada quando há tentativa `in_progress` real (`is_preview=false`) ou tentativa `completed` — nenhuma das duas regras foi removida.
- **Nova ação administrativa:** ao bloquear por tentativa ativa, a resposta 409 agora inclui `blocked_reason: "active_attempts"` + lista de tentativas (aluno, horário de início). `app/admin/eventos/[id]/page-client.tsx` abre um modal com essa lista e três opções — Cancelar / Aguardar conclusão / **Encerrar tentativas e prosseguir** (com segunda confirmação forte, texto explícito de que a ação não pode ser desfeita).
- **Encerramento no backend:** nova ação `PATCH /api/admin/events/[id]` `{ action: "terminate_active_attempts" }`, escopada só por `event_id + is_preview=false + status='in_progress'` — nunca toca tentativas de Jornada, avulsas ou de outro Evento. Reaproveita exatamente o mesmo mecanismo já usado pela desclassificação por violação de foco (`status='disqualified'`, `disqualified_at`, `counts_toward_limit=true`), com `disqualification_reason` novo (`'admin_terminated'`) — schema já suportava (`status` já aceita `'disqualified'` por constraint; `disqualification_reason` já é `text` livre); **nenhuma migration foi necessária**.
- **Ordem garantida:** o frontend só reenvia o payload de troca de Simulado depois que o encerramento confirma sucesso; se o reenvio falhar, o Evento permanece com o Simulado anterior e o erro real é mostrado.
- **Aluno detecta via heartbeat já existente** (`POST /api/student/events/[id]/heartbeat`, chamado a cada 30s durante a prova em contexto de Evento — sem WebSocket novo): passou a aceitar `attempt_id` opcional (revalidado por `student_id+event_id`) e retornar `attempt_status`/`disqualification_reason`. Ao detectar `admin_terminated`, `app/meus-simulados/[id]/page-client.tsx` sai do fluxo de prova e mostra "Simulado encerrado" (tom neutro — nunca "violação"/"cola") com CTA para `/meus-eventos/[id]`. A rota de resposta já rejeitava gravação fora de `status='in_progress'` antes desta entrega.
- **`representative_attempt_id`/`counts_toward_limit`** (texto corrigido em 2026-09-06): um `admin_terminated` nunca é gravado como representante — a tentativa nunca passa por `/submit`, único ponto que consolida `representative_attempt_id` (ver seção "Bug estrutural corrigido — tentativa representativa" adiante); `counts_toward_limit=true` continua consumindo a tentativa normalmente.
- **Resultado/TopCoins:** nenhum é gerado (mesmo caminho de código da desclassificação por foco, que nunca chama `/submit` nem a lógica de TopCoins).
- **Dashboard do Professor:** `GET /api/professor/events/[id]` diferencia `disqualification_reason === 'admin_terminated'` como "Encerrada pelo administrador" (badge neutra), nunca "Desclassificado".
- **Correção correlata:** `GET /api/student/events` e `GET /api/student/events/[id]` passaram a escopar as tentativas pelo `simulado_id` atualmente vinculado ao Evento, evitando que uma troca de Simulado misture tentativas do Simulado anterior na contagem/CTA do novo (mais relevante agora que a troca passa a ser desbloqueada rotineiramente pelo Admin).
- **Regressão identificada e corrigida na própria sessão (antes de qualquer commit):** a primeira versão da verificação de tentativas ativas trocou a consulta original (`count` simples) por uma consulta com `embed` `students:student_id(name)` a partir de `simulado_attempts` — inválido, pois `simulado_attempts.student_id` é FK para `auth.users(id)`, não para `public.students(id)`; o PostgREST não resolve esse relacionamento e a consulta falhava sempre, exibindo "Não foi possível verificar tentativas em andamento." mesmo sem tentativa ativa. Corrigido restaurando a consulta simples (sem embed) e buscando os nomes dos alunos em uma segunda consulta separada à tabela `students`.
- Auditoria: cada tentativa encerrada gera registro em `logActivity` (`event_attempt_admin_terminated`).
- Nenhuma migration foi criada, alterada ou executada. Nenhum arquivo de Jornada foi tocado. Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos arquivos alterados, `git diff --check` sem problemas reais.

### Resultados de Evento bloqueados aparecem em "Meus Resultados" + notificação interna — ✅ Implementado (2026-08-24 / 2026-08-28)

A liberação posterior pelo Professor/Admin agora cria uma notificação `event_result_released` individual e idempotente. O aluno recebe em rota segura um modal clean global, consultado a cada 10 segundos, com **Ver Agora** para o resultado oficial do Evento e **Ver depois** para dispensar definitivamente. Em **Ver Agora**, a experiência reutiliza a contagem regressiva e o modal de TopCoins antes de revelar o resultado, sempre lendo o ganho já persistido da tentativa oficial e sem nova concessão. Ao zerar o histórico do participante, a notificação anterior é removida; uma futura nova liberação reativa a referência sem criar duplicata. A apresentação é suspensa durante provas e rotas de foco; não houve backfill. Migration versionada: `supabase/migrations/20260828100000_create_student_notifications.sql` (execução pendente).

No cadastro administrativo do aluno, ajustar as tentativas de um Evento agora atualiza imediatamente os contadores `attempts_counting` e `attempts_total` no cronograma local; a área do aluno lê as mesmas tentativas persistidas, mantendo como limite o `max_attempts` do Simulado.

- **Causa raiz:** `GET /api/student/resultados` pulava (`continue`) inteiramente qualquer tentativa de Evento com `result_released_at = null`, tratando "bloqueado" como "inexistente" — podia até disparar o empty state incorreto "Você ainda não concluiu nenhum simulado."
- **Correção:** Simulados de Evento concluídos passam a aparecer sempre. Fonte da tentativa oficial de Evento: **primeira tentativa `completed` com `counts_toward_limit=true`, por `event_participant_id`** — mesma heurística já usada por `GET /api/student/simulados/[id]/resultado` sem `attemptId`. **Decisão técnica registrada:** não foi usado `representative_attempt_id` isolado — em caso de desclassificação da tentativa representativa (foco ou encerramento administrativo) seguida de nova tentativa concluída, usar só esse campo esconderia um resultado real e acessível quando liberado. Validado com dado real do banco operacional (Evento "Inss - Simulado 2").
- **Sem vazamento de dado sensível:** a rota nunca retornou nota/percentual/gabarito; `GET /api/student/simulados/[id]/resultado` continua validando `result_released_at` no servidor (`EVENT_RESULT_BLOCKED`), sem alteração.
- **UI:** mesma tabela (`PremiumTable`) reutilizada — coluna "Contexto" mostra "Evento de Simulado" + nome do Evento; badge neutro âmbar "Resultado aguardando liberação" (sem link) enquanto bloqueado; "Ver resultado" assim que liberado. Nenhum componente novo.
- **Notificação interna de liberação — NÃO implementada.** Não existe infraestrutura de notificações genéricas no projeto (confirmado por busca no código e no banco: só há chat de suporte `student_help_messages` e `simulado_feedbacks`, ambos semanticamente incompatíveis). Proposta de schema mínimo (`student_notifications`, com `reference_id` único para idempotência) documentada em `docs/Sprint-evento-de-simulado.md`, seção 89, **aguardando autorização** antes de qualquer migration.
- Nenhuma migration foi criada, alterada ou executada. Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo nos arquivos alterados (um erro pré-existente e não relacionado confirmado idêntico ao `HEAD` via `git stash`), `git diff --check` sem problemas reais.

### Auditoria — "Evento tem prioridade máxima" sobre resultado bloqueado — ✅ Confirmado/reforçado em 2026-08-24

- **Auditoria completa, tudo já correto:** nota, gabarito, Desempenho por Assunto e Revisão das Questões vivem todos no mesmo payload de `GET /api/student/simulados/[id]/resultado`, bloqueado no servidor (`EVENT_RESULT_BLOCKED`) antes de qualquer dado sensível ser buscado no banco — nenhum vazamento em nenhum ponto auditado (submit, resultado, PDF client-side, TopCoins).
- **TopCoins com dupla proteção:** `submit` só chama `resyncTopCoinEarnings` quando o resultado do Evento já está liberado, e a própria função (`app/lib/server/topcoinsSync.ts`) filtra internamente qualquer tentativa de Evento sem `result_released_at` — TopCoins nunca são creditados por nenhum caminho enquanto bloqueado.
- **Correção pontual de UX (não de segurança):** ao tentar acessar o resultado bloqueado, a tela caía no bloco de erro genérico (vermelho, "Não foi possível carregar o resultado"). `app/meus-simulados/[id]/resultado/page-client.tsx` passou a mostrar uma tela própria e neutra ("Resultado aguardando liberação", ícone de relógio âmbar, botão para o Evento de origem); `page.tsx` passou a repassar o `event` já presente na URL (antes ignorado).
- Ao liberar, a mesma rota/página já entrega a experiência completa (inclusive Desempenho por Assunto e Revisão das Questões) sem nenhuma alteração adicional — arquitetura de fonte única já garantia isso.
- Nenhuma migration foi criada, alterada ou executada. Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` sem erros novos nos arquivos alterados (warnings pré-existentes confirmados idênticos ao `HEAD`), `git diff --check` sem problemas reais.

### Correção crítica — TopCoins também subordinados ao Evento — ✅ Implementado em 2026-08-24

- **Investigação empírica no banco operacional (somente leitura):** zero registros em `topcoin_earnings` para tentativas com `event_id` preenchido — confirma que a persistência já estava correta. A causa raiz real era de **fluxo pós-submit**: o frontend decidia mostrar o modal de TopCoins apenas por `typeof earned_topcoins === "number"`, sem uma flag explícita de precedência do Evento; e mesmo bloqueado, o fluxo redirecionava para a página de Resultado, que já disparava o countdown "Nossas corujas..." antes de mostrar o bloqueio.
- **Ordem de decisão explícita no backend** (`submit/route.ts`): calcula `isEventAttempt` e `eventResultReleased` primeiro; deriva `result_access: "blocked_by_event" | "available"`, retornado no payload. Consulta a `topcoin_earnings` só executa quando `result_access === "available"` — dupla proteção mesmo contra lançamento inesperado.
- **Frontend** (`app/meus-simulados/[id]/page-client.tsx`): checa `result_access === "blocked_by_event"` antes de qualquer TopCoins — quando bloqueado, não abre modal de TopCoins, não navega para Resultado, não inicia countdown; mostra direto "Simulado concluído" / "Seu resultado ainda não foi liberado pelo professor..." com CTA "Voltar para Meus Eventos" (mesmo padrão de `FullScreenModal` já usado por `disqualified`/`admin_terminated`).
- **Proteção adicional:** acesso direto/recarregamento da página de resultado enquanto bloqueado zera o countdown de preparação imediatamente ao detectar `EVENT_RESULT_BLOCKED`.
- Simulados avulsos, Jornada e Eventos já liberados: comportamento normal preservado sem alteração (`result_access` só é `"blocked_by_event"` quando `isEventAttempt && !eventResultReleased`).
- Nenhuma migration foi criada, alterada ou executada — `result_access` é apenas um campo de resposta HTTP. Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` sem erros novos (mesmos 5 erros pré-existentes já confirmados via `git stash` em tarefa anterior desta sessão), `git diff --check` sem problemas reais.

### Correção — regressão: "Zerar tentativas" do Evento parava de funcionar após trocar o Simulado — ✅ Implementado em 2026-08-25

- **Reportado pelo usuário via captura de tela:** modal "Cronograma do Evento" — define 0 tentativas, confirma, mensagem de sucesso aparece, mas o número volta ao valor anterior.
- **Reproduzido com dado real do banco operacional (somente leitura):** Evento "Inss - Simulado 2" — `simulado_id` atual do Evento diferente do `simulado_id` das tentativas existentes do participante (tentativas criadas antes de uma troca de Simulado feita pelo Admin via a ação de encerramento administrativo, entrega anterior desta sessão).
- **Causa raiz:** `setEventParticipantAttemptsCount`/`resetEventParticipantHistory` (`app/api/admin/events/[id]/participants/[studentId]/route.ts`) filtravam tentativas por `.eq("simulado_id", simuladoId)` usando o Simulado **atual** do Evento — tentativas de antes da troca (com `simulado_id` antigo) ficavam invisíveis para o SELECT/DELETE, que afetavam zero linhas sem erro. A API respondia sucesso com `attempts_total: 0` fixo (nunca verificado); a recontagem real feita por `router.refresh()` (já corretamente escopada só por `event_participant_id`) revertia o número.
- **Correção:** removido `.eq("simulado_id", simuladoId)` das três consultas afetadas — escopo passa a ser só `student_id + event_id + event_participant_id`, exatamente como o comentário original da função já dizia ser a intenção. Validado com o dado real: a nova consulta encontra corretamente as tentativas existentes.
- Nenhuma migration foi criada, alterada ou executada. Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` limpo, `git diff --check` sem problemas reais.

### Isolamento contextual de tentativas — implementado em código, migration pendente de execução (2026-08-25)

- Cada associação do Simulado a uma Jornada ou Evento constitui uma execução contextual independente para o aluno. A execução avulsa forma um terceiro tipo de vida.
- Jornada passa a persistir `simulado_attempts.student_jornada_simulado_id`; Evento mantém `event_id + event_participant_id`.
- Detalhe, criação, retomada, limite, cronogramas, resultados, perfil administrativo e TopCoins foram recortados pelo contexto.
- `/meus-simulados` e `/meus-resultados` não deduplicam mais vidas distintas apenas por `simulado_id`; links carregam `?jornada=` ou `?event=`.
- Migration criada e ainda não executada: `supabase/migrations/20260825080000_contextualize_simulado_attempts.sql`.

### Desempenho por Assunto e Revisão no resultado de Evento — corrigidos (2026-08-25)

- Evento liberado passou a receber o mesmo `gabarito` e os mesmos dados de assunto/revisão do pipeline oficial do Simulado, mesmo com `show_answer_key_on_finish = false`.
- A rota usa o Simulado histórico da tentativa contextual, preservando resultado após troca do Simulado vinculado ao Evento.
- Evento bloqueado continua sem exposição de conteúdo protegido. Jornada e avulso permanecem subordinados às configurações normais do Simulado.
- Nenhuma migration foi criada para esta correção e nenhuma migration foi executada.

### Tipografia premium global com Inter (2026-08-25)

- `app/layout.tsx` carrega Inter uma única vez via `next/font` e aplica a classe/variável no `body`. Todo o sistema herda a mesma fonte: Admin, autenticação, Aluno, Professor, páginas públicas, execução, resultados, modais, relatórios e impressão.
- A escala compartilhada em `app/globals.css` usa texto 14/20 peso 400, subtítulo 18/28 peso 600, título laranja 24/32 peso 600 e H1 fluido 28–32px peso 700. `/meus-eventos` usa as classes especializadas dessa camada no cabeçalho e nos cards, sem `font-black` em textos pequenos.
- Não existe exceção tipográfica por rota ou papel. `AppShell` deixou de carregar fontes, e `PremiumModal` deixou de decidir tipografia pelo pathname.
- `/professor/eventos` e `/professor/eventos/[id]` tiveram H1, eyebrows, subtítulos, métricas e textos informativos ajustados para pesos 400/600/700, removendo `font-black` sem alterar o painel, polling, filtros ou ações.
- Modais e textos instrucionais também ficam cobertos pelo token global. Pesos `font-black`/`font-extrabold` são limitados globalmente a 700, de modo que componentes novos já nascem na configuração aprovada.
- PDFs de Simulado, resultado e anotações registram o asset oficial `public/fonts/Inter.ttf` para pesos 400/700; a licença está em `public/fonts/Inter-OFL.txt`. Impressão, apresentação, relatórios HTML, página pública por token e e-mails também priorizam Inter.
- Alteração exclusivamente visual: nenhuma API, autenticação, regra de Evento/Jornada/Simulado ou persistência foi modificada.
### Dashboard premium do Professor por Evento — 2026-08-25

- `/professor/eventos/[id]` possui abas reais para Visão geral, Participantes e Questões / revisão, preservadas durante o polling de dez segundos.
- Métricas e ranking usam exclusivamente a tentativa oficial de cada participante. O desempate considera mais acertos e menor tempo total com precisão de milissegundos; empates exatos compartilham posição.
- A listagem individual usa tabela, busca, filtro, paginação e modal consolidado. A revisão começa sem dados e revela gabarito, distribuição e mini dashboard somente por ação do professor.
- A aba Participantes apresenta tabela premium responsiva resumida em posição, aluno, situação, nota e ação `Ver`, com seletor local `Por nota` (padrão) / `Ordem alfabética`. Os três primeiros do modo por nota recebem troféus Lucide em ouro, prata e bronze; todas as demais métricas continuam disponíveis no mesmo modal de detalhes. Paginação de 10/25/50 itens e navegação primeira/anterior/próxima/última página foram preservadas.
- O detalhe individual do participante usa modal claro premium, responsivo e acessível, com oito cards consolidados e tratamento visual para valores ausentes, sem mudança na API ou nos cálculos.
- A API continua protegida por `requireEventManager`; não houve mudança de schema, migration ou serviço externo.
- O dashboard usa a interface clara institucional e exibe durações em `HH:MM:SS`; milissegundos permanecem restritos ao cálculo interno de desempate.
- O acabamento visual segue o painel premium aprovado para apresentação: hero amplo decorado, largura máxima de `1760px`, métricas brancas alinhadas, faixas segmentadas e situação ao vivo em superfície aquecida pelo laranja institucional.
- Em 2026-08-26, `Questões / revisão` recebeu o modo aula premium completo: estado inicial neutro, tesourinha local reversível, quatro níveis de tamanho para enunciado/alternativas, revelação verde/vermelha com coruja oficial na correta, gabarito, métricas e minigráficos de dez barras por alternativa calculados sobre os dados reais já entregues pela API. Polling, permissões, cálculos e contratos permaneceram inalterados.

## 27/08/2026 — Enquadramento do banner da área do professor

- Eventos passaram a armazenar posição horizontal e vertical normalizada do banner, sem modificar ou duplicar o asset original.
- Criação e edição de Evento exibem prévia na máscara real, com arraste limitado pelo excedente calculado do `object-fit: cover`, cancelamento e restauração do padrão.
- A dashboard do professor aplica o mesmo enquadramento persistido; registros anteriores permanecem em `50% 50%`, reproduzindo o `object-center` existente.
- Correção de vínculo: o backend administrativo passou a retornar o banner e as coordenadas efetivamente gravados, e a interface só confirma o ajuste quando o ID persistido corresponde ao banner selecionado.
- Correção de restauração: as leituras administrativas e da dashboard do professor não utilizam cache; ao sair e voltar à tela, o modal carrega a posição atual do banco em vez de retornar à posição central original.
- A migration `supabase/migrations/20260827100000_add_professor_banner_position.sql` é a fonte oficial das colunas X/Y; nenhuma migration adicional foi necessária para as correções de integração.

## 27/08/2026 — Unificação das imagens de card dos Eventos

- O seletor fixo baseado em `EVENT_COVERS` foi removido da criação e da edição; existe apenas o seletor administrável **Imagem do card do Evento**.
- As quatro imagens antigas — Saúde, Policial, Tribunais e Administrativo — permanecem disponíveis como registros `event_card` da biblioteca nova.
- `card_image_id` é obrigatório para novos Eventos e validado nas APIs administrativas. Durante a transição, a listagem do aluno prioriza a biblioteca e preserva o asset indicado por `cover_key` quando a FK ainda estiver nula.
- A migration de expansão `supabase/migrations/20260827110000_unify_event_card_images.sql` faz backfill somente quando o registro equivalente já existe em `system_images`; ela não falha sem bootstrap, não aplica `NOT NULL` e não remove `simulado_events.cover_key`. O bootstrap envia os quatro arquivos ao Storage, cadastra apenas os registros ausentes e conclui somente FKs nulas. A consolidação destrutiva permanece pendente de comprovação operacional.
- O banner da área do professor e seu enquadramento permanecem independentes e inalterados.

## 27/08/2026 — Controle do simulado na dashboard do professor

- A dashboard `/professor/eventos/[id]` ganhou menu flutuante clean **Controle do simulado**, próximo a **Ver como aluno** e fora da máscara do banner.
- O menu exibe o estado efetivo e permite alternar entre **Liberação manual** (`blocked`) e **Liberação imediata** (`released`), encerrar Evento ativo e reabrir Evento encerrado com novo término futuro.
- A mudança para liberação imediata usa `releasePendingEventResults()` e alcança também resultados pendentes já concluídos. Voltar à liberação manual não oculta resultados que já possuem `result_released_at`.
- Encerramento preserva tentativas em andamento; reabertura preserva participantes, tentativas, resultados, liberações, histórico e política. Helpers compartilhados em `lib/server/simuladoEvents.ts` atendem às APIs de Admin e Professor.
- Todas as ações são protegidas por `requireEventManager`, confirmadas em modal claro e aplicadas visualmente somente após sucesso real do backend. Nenhuma migration foi criada.

## 27/08/2026 — Canvas dark premium unificado da área administrativa

- `/admin/jornadas/[id]` permanece como referência visual e não teve seu layout funcional redesenhado. O shell das rotas administrativas dark passou a reutilizar seu fundo profundo em camadas (`#010308`/`#030711`), glow laranja discreto, textos claros, bordas translúcidas e tratamento dark de campos.
- A aplicação é centralizada no ramo administrativo do `AppShell` pela classe global `et-admin-dark-content`: toda página que monta o shell do Admin recebe o padrão sem exceções ou listas por pathname. A única família reutilizável é `.et-admin-dark-*` (`page`, `bg`, `hero`, `panel`, `card`, botões, campos e progresso); a família antiga `.et-dark-admin-page` foi removida dos componentes e do CSS. Rotas de foco que não montam o shell mantêm sua finalidade específica. `Sidebar`, `Header`, regras de negócio e APIs não foram alterados.
- `PageHeader` e `PremiumCard` usam a variante Jornada como padrão administrativo; `MetricCard` foi consolidado na estrutura compacta aprovada e botões renderizados dentro do shell recebem a mesma altura, raio, peso, borda, gradiente e glow da referência. Áreas de Aluno, Professor e páginas públicas não são afetadas.
- A consolidação não se limita aos botões: a camada administrativa também normaliza integralmente canvas, suavização tipográfica, headers, painéis, cards, caixas de ícone, inputs, textareas, selects/opções, foco, placeholders, rings, tabelas, cabeçalhos, linhas alternadas, hover, divisores, cores de texto e sombras com os valores reais do detalhe de Jornada.
- `/admin/alunos` deixou de manter seu tema paralelo azul: canvas, grade decorativa, hero, métricas e painel da tabela agora reutilizam literalmente as superfícies, bordas, sombras e glows extraídos do detalhe de Jornada. Os cards métricos também repetem a composição compacta da referência — ícone Lucide em caixa de gradiente `40px`, label de `10px`, valor `text-xl`, descrição `text-xs` e gap de `12px` — preservando busca, abas, ordenação, paginação e ações.
- Importação, geração, duplicatas, variações, configurações, taxonomias, Alunos, Jornadas, Eventos, Questões e Simulados passam a compartilhar a mesma base quando renderizados no Admin. Área do aluno, professor, páginas públicas e resultados permanecem inalterados.
- A página individual `/admin/alunos/[id]` também foi migrada diretamente: o canvas e o hero azul próprios, cards com borda/glow azul e superfícies de modal isoladas foram substituídos pela família global derivada da Jornada. As rotas administrativas de Ajuda, Logs, Professores, Eventos, Raio-X, Questões, Simulados e formulários de Jornada passaram a consumir o canvas global em vez de declarar um fundo de página próprio.
- Os efeitos visuais também são globais: `et-admin-dark-icon-box-*` centraliza gradiente, borda, halo da caixa e `drop-shadow` do próprio SVG; caixas de ícone Lucide em gradiente já existentes também herdam o acabamento dentro do shell. `et-admin-dark-chart`, `et-admin-dark-chart-bar`, `et-admin-dark-progress-*` e o tratamento Recharts centralizam trilhos, barras, retângulos, áreas, linhas, curvas, pontos, grids, labels, tooltips e brilho. Gráficos SVG próprios podem usar `data-admin-chart`. Cores de erro, sucesso, alerta e informação continuam locais apenas quando carregam significado funcional.
- Regra de continuidade: nenhuma página administrativa nova deve criar tipografia, paleta, sombra, glow, caixa de ícone ou aparência de chart paralela. O visual base é sempre consumido do shell, dos componentes compartilhados e da família `et-admin-dark-*`; CSS local fica restrito a estados funcionais e composições realmente específicas.
- Nenhuma migration foi criada ou alterada.
- Nenhuma migration foi executada durante esta atualização visual e documental.
- Nenhuma API ou regra de negócio foi alterada.
- Auditoria em duas passagens concluída sobre o inventário de rotas administrativas e módulos dark: a primeira localizou superfícies e componentes legados; a segunda confirmou o escopo único do `AppShell` e a cobertura dos componentes compartilhados. Variações locais remanescentes representam estados semânticos, conteúdo especializado ou rotas de foco, e não outro canvas/tema dark.
- A hierarquia textual, cards de estatística/lista, filtros, badges, tabelas e botão de alerta foram incorporados à família global. O radial do hero agora também é responsabilidade do token global, evitando repetição no `PageHeader`.
- Em `/questoes/revisar` e `/questoes/[id]/editar`, o `QuestionEditor` passou a destacar estados destrutivos e o gabarito **Errado** com vermelho Ferrari `#FF2800`, borda `#FF6047`, texto branco e glow mais evidente. O ajuste cobre alternativa Certo/Errado, faixa de gabarito, remoção de imagem, descarte, confirmação destrutiva e métricas vermelhas, sem alterar lógica ou dados.

## 28/08/2026 — Evento acessível em Meus Simulados e menu compacto do aluno

- [x] Participações em Eventos ativos aparecem em `/meus-simulados` identificadas pelo nome do Evento e substituem o card avulso do mesmo Simulado, evitando duplicidade visual.
- [x] Iniciar, retomar ou refazer por esse card preserva `?event=` e usa exclusivamente o contador `event_id + event_participant_id`; vidas avulsas e de Jornada continuam independentes.
- [x] Resultado de Evento permanece oculto no card até a liberação individual pelo professor.
- [x] O cronograma administrativo informa explicitamente que o total mostrado pertence somente ao Evento.
- [x] Drawer mobile do aluno atualizado para composição clean premium, sem modificar permissões, rotas ou o menu desktop.
- [x] Nenhuma migration foi criada, alterada ou executada.

## 02/09/2026 — Correção estrutural de composição da Interface Dark Premium

- [x] A normalização global deixou de apagar o background de todos os `main` e `div` diretos do conteúdo administrativo; somente o wrapper explícito `.et-admin-dark-page` é neutralizado pelo canvas do `AppShell`.
- [x] Fullscreens, overlays, drawers, painéis fixos e camadas decorativas Dark preservam seus backgrounds próprios; modais mantêm o backdrop translúcido deliberado.
- [x] O fullscreen **Selecionar questões** de `/simulados/[id]/editar` mantém superfície opaca e contém sua rolagem, sem encadear o scroll para a página inferior.
- [x] Nenhuma funcionalidade, API, migration, asset, `Sidebar` ou `Header` foi alterado.

## 02/09/2026 — Importador com IA: provas separadas por linhas de X

- [x] O importador reconhece condicionalmente linhas com 6 ou mais `x` como separadores, inclusive maiúsculas e caracteres espaçados, sem alterar o splitter usado quando o delimitador não existe.
- [x] A numeração inicial isolada é removida dos novos blocos, enquanto o cabeçalho `ANO - BANCA - ÓRGÃO - CARGO` permanece no enunciado.
- [x] Ano, banca e órgão recebem fallback pelo cabeçalho estruturado, preservando hífens internos no nome do órgão.
- [x] `body.blocks` continua sem recoalescência no `analyze-batch`.
- [x] Os dropdowns dos padrões de importação receberam camada local acima do card de texto bruto, sem alteração dos componentes compartilhados.
- [x] Nenhuma migration foi criada, alterada ou executada.

## 02/09/2026 — Interface clara nas ferramentas de criação de questões

- [x] `/questoes/importar`, `/questoes/gerar-ia` e `/questoes/nova` usam canvas, cabeçalho, cards, campos, dropdowns e áreas de edição em tema claro clean.
- [x] Cards de prévia, metadados, alternativas, tópicos avaliados e modais locais foram harmonizados com superfícies brancas, bordas suaves e contraste em tons de slate.
- [x] Cores de erro, alerta, informação e sucesso permanecem reservadas aos respectivos estados funcionais.
- [x] APIs, persistência, autenticação e regras de criação/importação não foram alteradas.
- [x] Nenhuma migration foi criada, alterada ou executada nesta atualização visual.

## 02/09/2026 — Exclusão de alternativas nos editores de questões

- [x] Criação manual, edição/revisão e importação com IA exibem ação visível **Excluir** em alternativas de múltipla escolha.
- [x] A exclusão fica disponível somente acima do mínimo de quatro alternativas; questões Certo/Errado preservam suas duas assertivas fixas.
- [x] Após excluir, as alternativas restantes são renumeradas em sequência e o gabarito continua vinculado ao item correto remanescente.
- [x] Nenhuma API, migration ou regra de persistência foi alterada.

## 02/09/2026 — Unicidade de assuntos por disciplina

- [x] O mesmo nome de assunto pode existir em disciplinas diferentes.
- [x] A unicidade continua obrigatória dentro da mesma disciplina pelo par `(discipline_id, name)`.
- [x] Migration `20260902180000_scope_subject_name_uniqueness_by_discipline.sql` criada e não executada nesta etapa.

## 02/09/2026 — Compatibilidade da inscrição pública de Evento

- [x] Falhas no carregamento inicial deixam de produzir card vazio e passam a exibir mensagem com tentativa novamente.
- [x] A página possui fallback de viewport para navegadores anteriores a `dvh` e campo de e-mail com 16 px em telas móveis.
- [x] Proxy público, API, confirmação por token e reCAPTCHA permaneceram inalterados.
- [x] Nenhuma migration foi necessária para esta correção.

## 28/08/2026 — Feedback idempotente na reentrada da pré-inscrição de Evento

- [x] Reenviar o mesmo e-mail enquanto existe uma intenção válida não deixa mais o fluxo dependente de um sucesso sem estado: a API retorna `confirmation_pending` e a interface abre explicitamente **Confira seu e-mail**.
- [x] O botão **Continuar** passou a declarar `type="submit"`; antes, o tipo padrão `button` do componente compartilhado fazia o clique não disparar request. O botão também deixa de ficar silenciosamente desabilitado enquanto o reCAPTCHA carrega e passa a exibir o erro explícito já previsto.
- [x] Diagnóstico de localhost documentado: as variáveis reCAPTCHA estão configuradas, mas a chave usada em desenvolvimento deve autorizar explicitamente o domínio `localhost`. Nenhum bypass, segredo versionado ou alteração externa foi realizado.
- [x] Novo envio confirmado pelo Resend retorna `confirmation_email_sent`; ambos os estados usam mensagem pública genérica, sem revelar se existe conta.
- [x] Cooldown de 60 segundos, reCAPTCHA, normalização do e-mail, token com hash, validade de 24 horas e índice único parcial foram preservados.
- [x] Intenção expirada continua sendo substituída por nova intent e novo token; intenção consumida permanece fora do recorte pendente e segue o fluxo oficial existente.
- [x] Nenhuma migration foi criada, alterada ou executada.
## 02/09/2026 — Questões, assuntos e compatibilidade da inscrição pública

- [x] Importador, gerador por IA e criação manual usam interface clara clean e permitem excluir alternativas excedentes, preservando o mínimo de quatro.
- [x] O importador reconhece linhas de seis ou mais `x` como separador opcional e extrai o cabeçalho estruturado de prova sem alterar o splitter legado.
- [x] Assuntos passam a ser únicos por disciplina pela migration `20260902180000_scope_subject_name_uniqueness_by_discipline.sql`, criada e não executada nesta etapa.
- [x] A página pública de Evento apresenta fallback e nova tentativa quando seu carregamento inicial falha, com ajustes seguros de viewport e fonte para iOS.
- [x] Nenhum fluxo de autenticação, confirmação ou reCAPTCHA foi enfraquecido.
- [x] `/simulados/[id]/editar` possui fluxo unificado **Adicionar questões**, com criação manual em sequência, seletor do Banco preservado e importador de IA contextual que publica e vincula diretamente ao simulado.
- [x] O importador de IA continua enviando para revisão quando aberto diretamente, sem o parâmetro de contexto do simulado.

## Correção do fluxo de inscrição por Evento — 2026-09-04

- [x] Sessão conflitante é encerrada automaticamente somente depois da validação server-side da intent.
- [x] First-access inline usa cookie HttpOnly escopado e sobrevive a refresh.
- [x] `confirm-registration` verifica writes críticos, bloqueia duplo submit e não retorna sucesso sem caminho de senha.
- [x] Falhas posteriores à mudança de senha preservam retomada e informam o estado correto.
- [x] Login automático trata erro e ausência de sessão.
- [x] Reenvio orienta uso do link mais recente e possui observabilidade sanitizada.
- [x] Nenhuma migration foi necessária.

## Automação, operação, acesso, lembretes e participantes dos Eventos — 2026-09-04

**Implementada localmente / aguardando publicação.**

- [x] Início e encerramento automático por horário — já garantidos em tempo real por `effectiveEventStatus()` (pré-existente); novo cron diário `GET /api/admin/events/status-job` fecha o gap de persistência de `status`/`started_at`/`closed_at`, de forma idempotente e sem nunca sobrescrever ação manual.
- [x] Controles (iniciar/encerrar/reabrir) do Admin e do professor atribuído — comportamento pré-existente, auditado e documentado (não alterado).
- [x] Admin acompanha qualquer Evento no mesmo painel operacional do professor, via novo guard `requireEventManagerPage` — sem dashboard duplicada, sem professor artificial, sem impersonation (Admin permanece `role=admin`). Abre em **nova guia** (`?popup=1`), sem sidebar/menu Admin, reaproveitando o mecanismo já existente em `AppShell.tsx`.
- [x] Destino inicial do aluno prioriza Evento único relevante (`/meus-eventos/[id]`); mais de um Evento relevante vai sempre para `/meus-eventos`.
- [x] `/meus-eventos` ordena active → scheduled (por proximidade) → resto, com glow discreto no card prioritário.
- [x] **Lembretes são enviados manualmente pelo Admin.** Não existe lembrete automático — a implementação anterior (~12h antes, cron de reminder) foi removida por decisão de produto (2026-09-04) antes de qualquer publicação. Permanece: botão "Enviar lembrete agora" (Admin-only), cooldown global de 6h contado a partir do último lote manual bem-sucedido, cronômetro server-side, proteção contra duplo clique/retry, registro durável (`simulado_event_reminders` + `simulado_event_reminder_recipients`).
- [x] **Correção (2026-09-04): a UI reconhece 3 estados** (available/cooldown/sending). Um "sending" mais velho que 5 minutos é reconciliado sob demanda para `failed` (sem cron), preservando recipients já enviados. Corrigido bug em que qualquer erro de INSERT no ledger (não só violação real de índice único) era relatado como "envio em andamento".
- [x] **Migration `20260904140000_create_simulado_event_reminders.sql` aplicada em produção (2026-09-04)** e homologada com um envio manual real (92/92 destinatários, cooldown iniciado corretamente, RLS confirmado bloqueando `anon`).
- [x] Busca e ordenação A→Z de participantes já inscritos em `/admin/eventos/[id]`.
- [x] Card de Evento em `/admin/eventos` mostra o número de participantes inscritos (agregado em uma única query, sem N+1); Evento sem participante mostra `0`.
- [x] Admin pode editar (nome, e-mail, WhatsApp, status) e excluir professor (`/admin/professores`). Exclusão física só é possível sem vínculo com Eventos (regra do próprio schema, `ON DELETE RESTRICT`); havendo vínculo, a UI oferece desativação como alternativa segura. `profiles.role` nunca muda.
- [x] Nenhuma alteração em Hotmart, Jornada, Simulados, Resultados, TopCoins, recovery, reCAPTCHA ou nos fluxos de autenticação estabilizados na Sprint anterior.

## Bug estrutural corrigido — tentativa representativa do Evento — 2026-09-06

**Implementado localmente, com testes; aguardando commit.**

- [x] **Bug corrigido:** `representative_attempt_id` era gravado na **criação** da tentativa (`.is(..., null)`), então uma primeira tentativa `disqualified`/`expired`/`abandoned` bloqueava permanentemente uma segunda tentativa `completed` de virar o resultado oficial. Casos reais (Evento "3º Simulado de Processo Civil") corrigidos pontualmente por backfill manual antes desta entrega de código — ver auditoria específica desta conversa.
- [x] **Regra final:** tentativa representativa = primeira tentativa `completed` + `counts_toward_limit = true`. Consumir tentativa (contar no `max_attempts`) é independente de gerar resultado oficial — `in_progress`/`disqualified`/`expired`/`abandoned` continuam consumindo normalmente, só não geram resultado.
- [x] Único ponto de escrita: `consolidateEventRepresentativeAttempt()` (`lib/server/simuladoEvents.ts`), chamado só por `POST .../attempts/[attemptId]/submit`, depois de persistir `completed`+`counts_toward_limit`. Valida o próprio candidato recebido (não confia só no chamador), preserva representante já válido, substitui o inválido via compare-and-swap. `POST .../attempts` não grava mais o campo nem na criação nem na retomada.
- [x] Dashboard do Professor/Admin ajustado (leitura): sem representante válido nem tentativa em andamento, usa a mais recente só para exibir a situação real (nunca escreve).
- [x] Reauditado o banco de produção: 218 participantes de Evento, **0 inconsistentes** depois da correção.
- [x] Testes específicos criados: `tests/event-representative-attempt/event-representative-attempt.spec.ts` (11 casos). Regressão confirmada: `event-operations` (24), `event-acquisition-session` e `event-professor-assignment` — 50/50 passando.
- [x] Documentação corrigida: trechos que descreviam o bug antigo como "trava de preservação"/regra vigente em `Sprint-evento-de-simulado.md` e neste arquivo foram reescritos.
- [ ] **Pendência de produto registrada, não implementada nesta correção:** o limite máximo de tentativas (`max_attempts`) hoje pertence ao Simulado; há decisão futura de movê-lo para Jornada/Evento, preservando a semântica de consumo/resultado oficial descrita acima. Fora do escopo desta Sprint.
- [x] Validado: `npx tsc --noEmit` limpo, `eslint` limpo nos arquivos alterados. `npm run build` completo — ver resultado nesta mesma entrega.
- [ ] Não commitado, não publicado nesta entrega.

## Anulação/desanulação de questão e propagação de gabarito — 2026-09-06

**Implementado localmente, com testes; aguardando commit.**

- [x] **Regra final (resolve contradição entre `docs/modules/MASTER_SIMULADOS.md` e a afirmação de que `result_snapshot` nunca muda):** edições editoriais comuns não recalculam nada; alterar gabarito, anular questão no Simulado e desanular são as três exceções que propagam e recalculam — matriz completa em `docs/Sprint-resultados.md`.
- [x] **Banco ≠ Simulado:** `questions.status` (editorial) nunca propaga para `simulado_questions.status` (operacional) em nenhuma direção — confirmado por auditoria de código antes de implementar, e por teste automatizado.
- [x] Motor de correção único: `lib/simuladoScoring.ts` (puro, testável, usado pelo submit e pelo reprocessamento). Nunca soma/subtrai em cima do resultado anterior; nunca trata `is_correct` armazenado como fonte de verdade — só a resposta originalmente selecionada + gabarito/status vigentes. Isso garante, por construção, que a bonificação manual de dados aplicada antes desta funcionalidade existir (questão `ET3582`, Evento "3º Simulado de Processo Civil") não pode ser duplicada quando essa mesma questão for anulada oficialmente.
- [x] Orquestração: `lib/server/simuladoQuestionReprocessing.ts`, novos endpoints Admin (`/api/admin/simulados/[id]/questions/[relationId]/annul`) e Professor (`/api/professor/events/[id]/questions/[relationId]/annul`, escopado ao Evento gerenciado).
- [x] Corrigidos dois bugs reais encontrados na auditoria: `PATCH /api/admin/questions/[id]/answer` alterava gabarito sem reprocessar nada; `POST .../attempts/[attemptId]/answers` só bloqueava resposta a questão anulada no client, nunca no servidor.
- [x] Removida `app/lib/utils/recalculate-question-results.ts` (função antiga de reprocessamento por gabarito, falha: não atualizava `simulado_answers.is_correct`, usava snapshot cacheado como fonte).
- [x] UI: botão Anular/Desanular no editor Admin do Simulado e no Modo Aula do Professor; resultado do aluno mostra "QUESTÃO ANULADA" em vez de certa/errada; `AppShell` reconhece os 3 novos tipos de notificação no mesmo mecanismo já usado por `event_result_released`.
- [x] TopCoins reconciliados via `resyncTopCoinEarnings()` existente (idempotente) — nenhuma lógica nova de moedas criada.
- [x] Testes: `tests/simulado-scoring/simulado-scoring.spec.ts` (16, execução real) + `tests/simulado-question-annulment/simulado-question-annulment.spec.ts` (18, auditoria estrutural). Regressão completa: 107/107 passando (todas as suítes de Evento/tentativa representativa/professor + as novas).
- [x] **Nenhum dado alterado em produção nesta entrega** — a auditoria da bonificação histórica foi só leitura (SELECT), usada como prova de regressão para os testes.
- [x] Nenhuma migration necessária — `simulado_questions.annulled_at/annulled_by/annulment_reason` e `simulado_results.had_live_rule_change/last_reprocessed_at/reprocess_reason` já existiam desde a migration original da tabela, sem código usando-os até agora.
- [x] Validado: `npx tsc --noEmit` limpo, `eslint` limpo, `npm run build` limpo (101/101 páginas).
- [ ] **Bloqueador pré-existente, não introduzido por esta Sprint:** `app/simulados/[id]/editar/page-client.tsx` já tinha 2 erros de lint (`react-hooks/set-state-in-effect`) antes desta entrega, em `useEffect`s não relacionados às mudanças feitas aqui — confirmado comparando com o HEAD anterior. Fora do escopo desta correção.
- [ ] Não commitado, não publicado nesta entrega.

## Fechamento — atomicidade, concorrência, alerta no Banco, ranking (2026-09-06)

**Implementado localmente, com testes; aguardando commit.**

- [x] **Atomicidade:** decisão explícita de **não** duplicar `lib/simuladoScoring.ts` em SQL/RPC (o Supabase usa connection pooling, então só uma transação de chamada única daria atomicidade real, forçando essa duplicação) — em vez disso, serialização real (compare-and-swap nativo do Postgres/MVCC) + idempotência recuperável (uma falha no meio nunca corrompe dado, só deixa "ainda não recalculado", corrigível reexecutando). Decisão registrada e explicada em `docs/Sprint-resultados.md`.
- [x] **Bug real corrigido:** `setSimuladoQuestionAnnulment()` não verificava se o `UPDATE` condicional de fato afetou uma linha — a requisição perdedora de uma corrida acreditava erroneamente ter aplicado a transição. Corrigido com `.select("id").maybeSingle()` + rejeição explícita quando `null`.
- [x] **Teste real de concorrência** (execução via `Promise.all`, não só leitura de código): `tests/simulado-question-annulment/concurrency.spec.ts` — anular×anular, desanular×desanular, anular×desanular, 10 repetições sem falha. Simulação fiel da semântica Postgres (documentada como tal — banco de teste/homologação não disponível nesta sessão sem aplicar migration ou tocar produção, ambos fora de escopo).
- [x] **Alerta no Banco de Questões** (`/questoes`): resumo agregado "⚠ Anulada em N simulado(s)", derivado do `select` já existente (sem N+1). O selo "Anulada" por Simulado individual já existia antes desta Sprint; só faltava o resumo agregado.
- [x] **Teste real de ranking**: `tests/simulado-question-annulment/ranking.spec.ts` — `rankedParticipants()` extraída para `lib/eventRanking.ts` (mesma lógica, só movida) para ser testável por execução; cenário completo do pedido + empate real + idempotência.
- [x] Testes da bonificação histórica (ET3582) reexecutados sem alteração — continuam protegidos.
- [x] Regressão completa: **119/119 passando** (todas as suítes anteriores + concorrência + ranking + alerta do Banco).
- [x] Validado: `npx tsc --noEmit` limpo, `eslint` limpo nos arquivos desta rodada, `npm run build` limpo.
- [ ] **Bloqueadores pré-existentes reconfirmados, não introduzidos por esta Sprint:** os mesmos 2 erros em `app/simulados/[id]/editar/page-client.tsx`; e 71 problemas (52 erros, 19 warnings) pré-existentes em `app/questoes/page-client.tsx`, confirmados idênticos comparando com o HEAD anterior à mudança.
- [ ] Não commitado, não publicado nesta entrega.

## Fechamento cirúrgico — notificação por revisão + fim do bypass da rota antiga — 2026-09-07

**Implementado localmente, com testes; aguardando commit e aplicação da migration.**

- [x] **Ponto 1 corrigido:** `student_notifications.revision_id` (nova coluna, entra na chave de unicidade `(student_id, type, reference_id, revision_id)`) — retry da mesma revisão não duplica; uma revisão futura distinta sobre a mesma tentativa, mesmo com o mesmo `type` (ex.: anular a questão X e depois a questão Y no mesmo Simulado), agora gera uma notificação nova em vez de sobrescrever silenciosamente a anterior (gap real da entrega de 2026-09-06). Identidade gerada uma única vez, no momento exato da transição/mudança (`simulado_questions.status_revision_id`, `questions.answer_key_revision_id`) — nunca um timestamp gerado a cada tentativa de reprocessamento. `event_result_released` preservado via sentinela `NOT NULL DEFAULT` (não `NULL`, que quebraria a idempotência existente desse tipo).
- [x] **Ponto 2 corrigido:** `PUT /api/admin/simulados/[id]/questions` não escreve mais `simulado_questions.status` diretamente — passou a chamar `setSimuladoQuestionAnnulment()`, o mesmo serviço central das rotas dedicadas de Admin/Professor. Corrida perdida vira aviso (`status_change_warnings`), nunca um `UPDATE` por fora do serviço. Pré-aplicação (Simulado ainda sem resultados) continua sem custo real, porque `reprocessSimulado()` já retorna cedo quando não há tentativas `completed`.
- [x] **Auditoria completa (varredura real, não lista mantida à mão):** todo arquivo sob `app/`/`lib/` que referencia `simulado_questions` foi varrido por escrita de `status` fora de um `INSERT` de vínculo novo — nenhum outro ponto de escrita restante além do motor central.
- [x] Migration nova: `supabase/migrations/20260907140000_notification_revision_identity.sql` (`status_revision_id`, `answer_key_revision_id`, `revision_id` + índice único de 4 colunas) — **criada, não aplicada**.
- [x] Testes novos: `tests/simulado-question-annulment/notification-revision.spec.ts` (6 casos) e `tests/simulado-question-annulment/legacy-route-bypass.spec.ts` (6 casos).
- [x] Regressão completa desta rodada: as 5 suítes já existentes desta Sprint + as 2 novas (62 testes em `tests/simulado-question-annulment` + `tests/simulado-scoring`) + as 5 suítes de Evento/professor explicitamente pedidas para reconfirmação (73 testes) = **135/135 passando**.
- [x] Validado: `npx tsc --noEmit` limpo, `npm run build` limpo (mesmas rotas de antes), `eslint` nos arquivos tocados nesta rodada: 0 problemas.
- [ ] Nenhuma migration aplicada remotamente. Nenhum dado de produção alterado. Não commitado, não publicado, não deployado.

## Recuperação de falha parcial — pending_reconciliation_at portado para a main — 2026-09-07

**Implementado localmente, com testes; aguardando commit e aplicação da migration.**

- [x] **Bloqueador real fechado:** antes desta correção, uma queda de processo no meio de `reprocessSimulado()` (ex.: na tentativa 37 de 100) deixava `simulado_questions.status` já mudado mas resultados parcialmente reconciliados, sem nenhum marcador objetivo de pendência — e uma nova tentativa de anular a mesma questão era rejeitada como no-op ("já está anulada"), sem retomar o que faltava.
- [x] `simulado_questions.pending_reconciliation_at` (nova coluna) marcado no MESMO `UPDATE` do compare-and-swap de status, junto com `status_revision_id` (reaproveitado, não uma segunda identidade) — limpo só depois que o reprocessamento terminar com sucesso.
- [x] `processPendingReconciliationForSimulado()`/`getPendingReconciliationSummary()` novas em `lib/server/simuladoQuestionReprocessing.ts`; `GET`/`POST /api/admin/simulados/[id]/reconciliation` novo, Admin-only.
- [x] `setSimuladoQuestionAnnulment()` tenta concluir automaticamente qualquer pendência antes de aceitar uma nova transição contraditória (nunca empilha revisões inconclusas); uma falha do reprocessamento depois que o status já mudou não é mais reportada como erro genérico — vira `pendingReconciliation: true`, recuperável.
- [x] **Bug real corrigido ao testar:** `resyncTopCoinEarnings()` rodava num loop separado ao final de `reprocessSimulado()` — uma falha no meio do loop principal deixava alunos já corrigidos sem resync, e o retry nunca mais tentava para eles (o resultado já parecia correto). Corrigido: resync agora roda dentro do loop, por tentativa, deduplicado por aluno, antes do ponto onde a falha pode interromper aquela tentativa.
- [x] Nenhum motor de scoring duplicado — `lib/simuladoScoring.ts` continua a única fonte, inalterado.
- [x] Migration nova: `supabase/migrations/20260907130000_simulado_question_annulment_reconciliation.sql` (`pending_reconciliation_at` é o único campo estrutural novo; o restante normaliza colunas já existentes) — **criada, não aplicada**. Ordem numérica (130000 antes da já existente 140000) segura: ambas usam `add column if not exists`, comutativas.
- [x] Teste novo, execução real (transpila e roda o motor real com Supabase falso em memória): `tests/simulado-question-annulment/reconciliation-recovery.spec.ts` — 5 testes cobrindo execução sem falha (baseline), falha determinística na 37ª de 100 tentativas + retry + estado final idêntico ao baseline, nova revisão após recuperação, bloqueio de transição contraditória com self-heal automático, e recovery concorrente.
- [x] Regressão completa: 67 testes em `tests/simulado-question-annulment` + `tests/simulado-scoring` (62 anteriores + 5 novos de recovery) + 73 testes das suítes de Evento/professor explicitamente pedidas para reconfirmação = **140/140 passando**.
- [x] Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` nos arquivos tocados nesta rodada: 0 problemas.
- [x] Busca por `hotmart`/`HOTTOK` no diff desta rodada: zero ocorrências. Nenhum código da worktree `Sistema`/branch `hotmart-homologacao` foi copiado — só usada como referência de leitura para os conceitos (marcador de pendência, retomada, idempotência).
- [ ] Nenhuma migration aplicada remotamente. Nenhum dado de produção alterado. Não commitado, não publicado, não deployado.

## Incidente de truncamento silencioso de simulado_answers — corrigido no código, dados de produção pendentes — 2026-09-07

**Implementado localmente, com testes; aguardando commit. Dados de produção deste incidente ainda NÃO corrigidos — etapa controlada separada.**

- [x] **Incidente real confirmado em produção:** a anulação real da questão `ET3582` (3º Simulado de Processo Civil, `event_id=6e1acbae-…`) reduziu incorretamente a nota de 113 dos 135 resultados oficiais já liberados deste Simulado (maior redução: −10 pontos). A questão anulada em si ficou correta; o dano foi em outras questões, sem relação com a anulação.
- [x] **Causa raiz confirmada:** `reprocessSimulado()` buscava `simulado_answers` de todas as tentativas do Simulado numa única consulta sem paginação. 135 tentativas × 12 questões ≈ 1620 linhas excederam o limite padrão de resposta do PostgREST/Supabase (tipicamente 1000), cortado **silenciosamente, sem erro**. Respostas reais e presentes no banco viraram "em branco" para o motor.
- [x] **Corrigido:** `fetchAllPages()` (nova, privada) pagina por `.range()` com `.order("id")` (determinístico) até esgotar, conferindo o total carregado contra o `count` exato do Postgres — nunca um `.limit()` maior, funciona para qualquer volume futuro. Aplicada às 3 consultas do motor que escalam com tentativas (`simulado_attempts`, `simulado_answers`, `simulado_results`).
- [x] Distinção preservada, auditada no modelo de dados: branco real (aluno nunca respondeu) nunca tem linha em `simulado_answers` — confirmado em `POST .../attempts/[attemptId]/answers`. A defesa de completude compara linhas carregadas × `count` exato, nunca "tentativas × questões" (que classificaria brancos reais como corrupção).
- [x] **`reconcileCurrentRevision()` (nova):** reprocessa uma revisão já concluída (`pending_reconciliation_at = null`) reaproveitando o `status_revision_id` vigente — sem mudar `status`, sem gerar revisão nova. Valida que a revisão informada ainda é a vigente no banco antes de agir (rejeita revisão superada). Exposta pelo endpoint **já existente** `POST /api/admin/simulados/[id]/reconciliation` (campos opcionais `simulado_question_id` + `expected_revision_id`) — nenhuma rota nova.
- [x] `lib/simuladoScoring.ts` não foi alterado. Fallback ID→LABEL (auditado em rodada anterior) não foi tocado — não era a causa.
- [x] Teste novo, execução real, mesma escala do incidente: `tests/simulado-question-annulment/large-answer-set.spec.ts` — 135×12=1620 respostas; reproduz o corte de 1000 linhas do padrão antigo; prova que o motor atual carrega as 1620 completas sem branco artificial; confere tentativas nas posições 1/50/84/85/100/135 (cruzando a fronteira de página); bonificação histórica preservada; reexecução da mesma revisão idempotente.
- [x] Outras consultas de volume auditadas (não alteradas, fora do fluxo de reprocessamento): `app/api/professor/events/[id]/route.ts` (dashboard do Modo Aula, mesmo padrão `.in()` sem `.range()` sobre `simulado_answers`/`simulado_results` — risco real em Eventos muito grandes, não corrigido nesta rodada); listagens de `simulado_event_participants` (1 linha/pessoa, risco mais distante); `resyncTopCoinEarnings()` auditada e confirmada segura (escopada por aluno+simulado, nunca escala com o total de participantes).
- [x] Regressão completa: 70 testes em `tests/simulado-question-annulment` + `tests/simulado-scoring` (67 anteriores + 3 novos de volume) + 73 testes das suítes de Evento/professor = **143/143 passando**.
- [x] Validado: `npx tsc --noEmit` limpo, `npm run build` limpo, `eslint` nos arquivos tocados nesta rodada: 0 problemas.
- [x] Busca por `hotmart`/`HOTTOK` no diff: zero ocorrências.
- [ ] **BLOQUEADOR para homologação:** os 135 resultados deste Simulado em produção continuam com os números incorretos produzidos pelo incidente até `reconcileCurrentRevision()` ser executado deliberadamente contra produção — não feito nesta rodada, por instrução explícita. `ET3582` permanece `annulled`.
- [ ] Nenhuma migration aplicada remotamente. Nenhum dado de produção alterado. Não commitado, não publicado, não deployado.


## 07/09/2026 — Fechamento posterior da reconciliação de produção — ET3582

- [x] Pendência do incidente acima encerrada: conforme confirmação do responsável, a reconciliação foi executada com sucesso contra o Supabase de produção usando `reconcileCurrentRevision()` do módulo real commitado. Resultado final: `status = annulled`; `revision_id = e60acda3-428d-45c6-b669-f1bee17837ea`.
- [x] Para execução local fora do bundler do Next.js, o shim `server-only` foi criado temporariamente, utilizado e removido imediatamente; não permaneceu em `node_modules` nem em arquivo versionado. Nenhum código do repositório ou arquivo versionado foi alterado pela execução. A entrada anterior permanece como registro histórico.

### Pré-commit do painel de Eventos — correção final de questionStats (2026-09-09)

Pendência operacional resolvida em leitura: `questionStats` considera uma conclusão oficial válida por aluno ou, sem conclusão válida, uma tentativa realmente ativa na janela de dez minutos. Exclui stale, extras, vínculos inválidos, desclassificados e expirados. Insights continua estritamente separado. Regra e evidências: `Sprint-evento-de-simulado.md`, seção 109. Dívida histórica de referências permanece sem escrita no banco. Arquivo protegido `app/questoes/nova/page-client.tsx` fora do commit; nenhuma migration ou deploy manual nesta etapa.


- Visão geral do professor (2026-09-09): KPIs semânticos, barras percentuais contínuas e donut de conclusão; banner e outras abas preservados. Detalhes em `docs/Sprint-evento-de-simulado.md`, seção 'Visão geral do professor — refinamento visual'. Sem API/migration/commit/push/deploy.

- Refino visual complementar da Visão geral (2026-09-09): KPIs compactos com sparklines decorativos, barras com sombra semântica, donut encorpado e menor espaçamento. Detalhes em `docs/Sprint-evento-de-simulado.md`. Banner e funcionamento preservados.

## Auditoria de acesso à Jornada — 2026-09-09

Contrato canônico preservado: `/minhas-jornadas/[studentJornadaId]` e `GET /api/student/jornadas/[id]` usam **`student_jornadas.id`**, nunca `jornadas.id`. A listagem retorna `id` da matrícula e `jornada_id` da definição; o card usa `id`. O Server Component repassa o parâmetro sem conversão e o client chama a API com o mesmo valor. A API filtra `student_jornadas.id` e `student_id` autenticado. Não há tentativa alternativa de resolução por ID da definição.

SELECT remoto autorizado comprovou que `cd23889d-f091-4fca-911c-cd6c789c5853` é uma matrícula `active`, vinculada à Jornada de Teste (`3d618a08-7259-467e-8211-9cbf72b2e250`), com 3 itens no cronograma. O schema observado já tem `jornadas.max_attempts = 3` e não tem `simulados.max_attempts`: a consulta de detalhe em HEAD falha com `42703` nessa coluna removida; a consulta local da sprint de tentativas retorna a matrícula. Não foi verificada a revisão efetivamente implantada em produção; a incompatibilidade foi reproduzida executando o SELECT do HEAD. Nenhuma migration ou escrita remota foi executada nesta auditoria.

A API antes convertia inclusive erro SQL em 404. Agora erros de consulta, de tentativas e de resultados retornam 500 genérico com registro técnico; matrícula inexistente/de outro aluno ou cancelada mantém 404 seguro. `paused` retorna 403 com mensagem explícita e preserva os registros históricos; `expired` mantém a consulta histórica e bloqueia itens não concluídos. Falhas de rede no client encerram o carregamento com erro explícito. Não existe fallback de limite para a coluna antiga nem para tentativas ilimitadas.

A busca global encontrou quatro construtores de retorno/detalhe: card de Minhas Jornadas e card do dashboard usam o `id` da matrícula; Voltar do Simulado usa `?jornada=` (ID da matrícula); resultado usa `payload.jornada.student_jornada_id`. Todos seguem o mesmo contrato. Não foram encontrados construtores adicionais para essa rota em e-mails/notificações. Links administrativos por `jornada_id` continuam identificando a definição administrativa, não a matrícula.

Removidos o CTA “Ver simulados avulsos”, a sugestão de resolver novo avulso e sua contagem de disponibilidade no dashboard. Histórico, resultados, anotações e retomada legada são preservados. Descrições antigas que permitiam novas execuções avulsas estão superadas pela regra de Jornada/Evento. O bloqueio servidor de novo início avulso permanece na API de tentativas.

Correção de acesso: `app/api/student/jornadas/[id]/route.ts`, `app/minhas-jornadas/page-client.tsx`, `app/minhas-jornadas/[id]/page-client.tsx`, `app/api/student/dashboard/route.ts`. Testes: `tests/student-journey-access.spec.ts` (13 casos); suíte de limites contextual preservada. A conclusão em produção depende da implantação coordenada do código compatível, não autorizada nesta tarefa. A migration de tentativas preexistente não deve ser reexecutada automaticamente.

Validação desta correção: TypeScript e build aprovados; lint sem novos diagnósticos comparado ao início da tarefa; diff-check aprovado. Foram executados 105 testes: 101 passaram, incluindo os 13 novos de acesso e 17 de limites; 4 falharam. Três são expectativas textuais já incompatíveis com HEAD (painel Realizando, reenvio de código de cadastro e e-mail de matrícula); a quarta é timeout de interface em cadastro público, fora do fluxo alterado, sem causa atribuída a esta correção. Não declarar a suíte ampliada integralmente aprovada. O fluxo de Jornada foi validado por testes da API com mocks e contratos de links; o SELECT real confirmou a matrícula e o cronograma, sem autenticar/impersonar o aluno. Não houve homologação visual autenticada em produção. Arquivo protegido de nova questão preservado por SHA-256; sem nova migration, escrita remota, commit, push ou deploy.

## Fechamento autorizado — código compatível com o schema observado

Confirmados novamente por SELECT: `jornadas.max_attempts` e `simulado_events.max_attempts` existem (amostra 3); `simulados.max_attempts` não existe. A migration local é somente um artefato versionado nesta entrega: não executar nem reparar seu histórico. A consulta ao histórico por API retornou PGRST106, pois `supabase_migrations` não está exposto; o registro da aplicação permanece uma pendência operacional.

O usuário autorizou um único commit e push para `origin/main`, com verificação posterior do deployment automático da Vercel. As afirmações anteriores “sem commit/push/deploy” descrevem as etapas anteriores. Nenhum deploy manual está autorizado. A alteração do Criador Manual e seus trechos documentais permanecem fora deste commit. Regressão repetida: 101/105 passaram, incluindo 30/30 focais; as mesmas quatro falhas anteriores permaneceram. Não há nova falha identificada no escopo. Homologação autenticada depende de navegador/sessão disponível; não criar sessões por impersonação.

Fechamento local (02/10/2026): npx.cmd tsc --noEmit PASS; npm.cmd run build PASS (112 paginas; acesso de rede somente para fonte); Playwright local 817/817 PASS e nova spec repetida 29/29 PASS apos revisao dos delimitadores SQL; ESLint comparado com HEAD em 49 arquivos, 107 -> 104 diagnosticos, nenhum novo; git diff --check PASS. Inventario final: 57 arquivos (49 codigo/testes, 7 documentos, 1 migration nova). Sem migration executada, escrita em producao, commit, push ou deploy.

## 01/01/2027 — Inscrição direta em Eventos (publicação autorizada em 01/01/2027; homologação do proprietário pendente)

Conta ativa é vinculada ao Evento ao informar o e-mail, sem login nem token, e toda nova inscrição passa a ter um e-mail padrão de confirmação. Sem migration.

**Fechamento complementar:** pedidos públicos não invalidam links de primeiro acesso existentes; a resposta pública é a mesma com ou sem falha do provedor, pois o e-mail sai depois dela (`after()`); reenvios têm espera e limite por aluno. Na inserção de compradores antigos da Hotmart, o envio continua desmarcado por padrão.

**Conferências:** token derivado por HMAC-SHA256 com `REGISTRATION_TOKEN_SECRET`, disponível só no servidor e sem valor alternativo no código. Testes de primeiro acesso, Eventos, senha, integridade e Hotmart aprovados. Nos testes de Jornadas, 173 passaram e 1 falhou: `tests/jornada-release-modes.spec.ts:611` compara o código com o HEAD anterior às modalidades de liberação e está desatualizado desde a publicação delas; a rota testada não foi alterada.

Regra, limitações e testes: `docs/Sprint-evento-de-simulado.md`, 01/01/2027.
