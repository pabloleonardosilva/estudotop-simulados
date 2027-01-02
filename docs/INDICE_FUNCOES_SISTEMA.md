# ARQUIVO MESTRE — ÍNDICE DE FUNÇÕES E DEPENDÊNCIAS

## Fechamento técnico e homologação de produção (21/09/2026)

- Raiz oficial de trabalho: `D:/Projetos_Software/estudotop-simulados/Sistema/`, única worktree, branch `main`, sincronizada com `origin/main`.
- Supabase operacional único: `estudotop-simulados` (ref `uphqihoqzwqjzmsimaug`). O projeto de testes descartável `estudotop-simulados-playwright` foi excluído após homologação; infraestrutura genérica de testes automatizados permanece no código.
- Vercel Production Branch: `main`; domínio oficial `https://simulados.estudotop.com.br`.
- Jornada + Simulado, Evento de Simulado e integração Hotmart (concessão, idempotência, reversão) homologados em produção. Nova política Git: `main` é branch padrão; branch/worktree separada é exceção de alto risco (`docs/01-POLITICA-GIT.md`, Seção 7.1).
- Resumo consolidado completo: `docs/status-atual.md`, entrada "Fechamento técnico e homologação de produção — setembro/2026".

## Integridade cadastral e concessão de acessos (01/01/2027; publicação autorizada em 01/01/2027; homologação do proprietário pendente)

- **Concessão Hotmart:** `app/lib/server/hotmart/processor.ts` — `evaluateHotmartPurchaseStanding` (situação da compra), `loadHotmartPurchaseStanding`, `checked` (gravação conferida), `processHotmartEvent` e `reprocessHotmartTransaction`.
- **Webhook:** `app/api/webhooks/hotmart/route.ts` — reserva, conclusão e retomada da notificação.
- **E-mail da compra:** `app/lib/server/hotmart/email.ts` — confere compra, acesso e conta antes de enviar.
- **E-mail de matrícula:** `lib/server/jornadaEnrollment.ts` — `buildJornadaEnrollmentEmail`, `loadJornadaEnrollmentEmail` e `isAccountRestricted`; modelos em `app/lib/email/jornadaEmailTemplates.ts`.
- **Link de primeira senha:** `getFirstAccessLink` em `lib/server/eventEnrollment.ts`, compartilhado entre Eventos e Jornadas.
- **Teste:** `tests/cadastro-concessao-acessos.spec.ts`. Regras: `docs/Sprint-integridade-cadastral-e-concessao-de-acessos.md`.

### Etapa 2 — direitos de acesso (implementada em 01/01/2027, concorrência corrigida em 02/01/2027; publicação autorizada em 02/01/2027; migration não autorizada; homologação do proprietário pendente)

- **Cálculo do acesso:** `app/lib/server/hotmart/accessRights.ts` — `applyJornadaRights`, `applyEventRights`, `evaluateExistingEnrollment` (recompra), `coveredTerm` (prazo efetivo), `recordAdminRight`, `restoreAdminRight`, `isAdministrativeRestriction`, `hasEarlierCommercialRight` e `updateRightTerms`.
- **Operações simultâneas:** no mesmo arquivo, `writeEnrollment` e `writeParticipant` (gravação condicional) e `pauseBeforeRetry`. Toda gravação da situação de uma matrícula ou participação feita pela Hotmart ou pelo Admin passa por elas.
- **Concessão e mudança financeira:** `processor.ts` — `grantJornada`, `grantEvent`, `changeCommercialRight`, `applyFinancialState`, `syncJornadaSchedule`, `resumeJornadaSchedule` (renovação), `hasPreviousChargeback`, `isPossibleInstallment`, `withdrawDuplicateRight`, `closeFinancialState`, `settleConcurrentFinancialState` e `recoverFinancialState` (retomada pelo painel).
- **Painel:** `accessRightsSummary` e `canReprocessTransaction` em `app/admin/configuracoes/hotmart/page-client.tsx`.

## Filtros compartilhados e seleção de questões do Simulado (30/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Controles de filtro (Banco, Revisar e Simulado):** `app/components/questions/QuestionFilterControls.tsx` (`QuestionSearchField`, `SimpleSelectDropdown`, `SubjectFilterDropdown`, `TopicFilterDropdown`, `BoardFilterDropdown`, `OrgaoFilterDropdown`, `YearFilterDropdown`, `DifficultyFilterDropdown`, `MissingTopicsFilter`, `SelectedFilterTags`). Substitui as versões locais citadas em seções anteriores.
- **Regras de filtro (Banco e Simulado):** `lib/questions/question-filters.ts` (`questionMatchesFilters`, `buildTopicIdsByQuestion`, `topicInFilterScope`). Questões a Revisar mantém a própria regra de busca.
- **Seleção do Simulado:** `lib/questions/simulado-question-picker.ts` (`buildPickerResults`, `applyPickerFilterPatch`, `paginatePickerQuestions`); tela em `QuestionBankModal`, `linkQuestions`, `addSingleQuestion` e `addSelected` de `app/simulados/[id]/editar/page-client.tsx`.
- **Modelo e criação manual no Simulado:** `app/simulados/components/SimuladoQuestionComposer.tsx`, com `QuestionEditor` (prop `creation`) e `QuestionTemplatePicker` (prop `dark`).
- **"Usar como modelo" (regra canônica: Banco de Questões):** `lib/questions/question-template.ts` (`bankTemplateInitialState`, `templateInspirationBoardId`, `bankTemplatePayload`, `bankTemplateHref`, `findEstudoTopBoard`). Usada por Banco, Questões a Revisar, Criador Manual e Simulado. Substitui as versões locais de `app/questoes/nova/page-client.tsx` citadas em seções anteriores e a publicação automática de 11/06/2026.
- **Validação única do editor:** `validateQuestionBeforePersist`, em `app/components/questions/QuestionEditor.tsx`.
- **APIs:** `GET /api/admin/questions?context=simulado-editor` (leitura paginada das Jornadas) e `POST /api/admin/simulados/[id]/questions` (sem duplicata; devolve `relations` e `added_count`).
- **Testes:** `tests/simulado-question-picker.spec.ts` e `tests/simulado-question-picker-ui.spec.ts` (este exige `npm run build`).
- **Regras:** `docs/Sprint-simulados.md`, 30/12/2026. Sem migration.

## Modalidades de liberação dos Simulados da Jornada (03/12/2026; migration aplicada em produção; commit e push em main autorizados; homologação em produção pendente)

**Configuração:** `jornadas.release_mode`, por Jornada, aplicada a todas as suas matrículas. O cronograma individual (`calcReleaseSchedule`, data-limite de 7 dias, janela encerrada) **não mudou**; a modalidade decide apenas se um Simulado `locked`, com `scheduled_release_at <= hoje`, ainda depende da conclusão do anterior. Em todas, o 1º Simulado é liberado na entrada.

| Modalidade | Valor | Regra |
|---|---|---|
| Liberação por cronograma | `schedule_only` | Libera na data programada, sem exigir a conclusão dos anteriores. |
| Liberação progressiva | `schedule_and_previous` | Data programada **E** anterior concluído (por status `completed` ou por tentativa `completed` que conta para o limite). É a regra anterior à Sprint, sem alteração. |
| Liberação progressiva com acesso integral | `schedule_and_previous_full_release` | Progressiva até a data programada do **último Simulado da matrícula** (maior `order_number`); nessa data, o `release-job` libera todos os ainda bloqueados, inclusive o último, sem exigir conclusão, acesso ou tentativa. |

**Padrões e compatibilidade:** o default do banco é `schedule_and_previous`, então as Jornadas existentes (e inserções feitas por código anterior) mantêm o comportamento atual. Novas Jornadas começam em `schedule_and_previous_full_release`, opção inicial aplicada pela interface (`NEW_JORNADA_RELEASE_MODE`) e pelo `POST /api/admin/jornadas` quando o campo não é enviado. Valor ausente ou desconhecido é lido como `schedule_and_previous` (`resolveReleaseMode`). A duplicação copia a modalidade da origem. Valores validados no banco (`jornadas_release_mode_check`) e no servidor (`isReleaseMode`, 400 em valor inválido).

**Funções (`app/admin/jornadas/utils.ts`, puras):** `RELEASE_MODES`, `RELEASE_MODE_LABELS`, `LEGACY_RELEASE_MODE`, `NEW_JORNADA_RELEASE_MODE`, `isReleaseMode`, `resolveReleaseMode`, `finalScheduledReleaseAt` (data do último Simulado da sequência) e `releaseRequiresPrevious(mode, finalReleaseAt, today)`.

**Mecanismos:**
- `release-job` (`app/api/admin/jornadas/release-job/route.ts`): lê `jornadas.release_mode` junto com a matrícula. Se `releaseRequiresPrevious` é falso, libera sem consultar o anterior; senão segue exatamente o caminho anterior (status do anterior, tentativa que conta e sincronização do progresso). A data do último Simulado é lida uma vez por matrícula, só na modalidade com acesso integral. Continuam iguais a transição condicional `locked → available` (idempotência e concorrência), o e-mail único por `release_email_sent_at`, o bloqueio de matrículas não `active` ou vencidas e o cron diário às 07:00 UTC.
- Inalterados e coerentes com as três modalidades: conclusão de tentativa (`simuladoAttemptCompletion.ts`, libera o seguinte com data atingida), matrícula manual e Hotmart (1º Simulado, ou todos com janela encerrada), vínculo de novo Simulado, recálculo por duração ou prova, liberação manual e desfazer liberação.
- `PATCH /api/admin/jornadas/[id]`: valida `release_mode`. Havendo matrículas e mudança de valor sem `confirm_release_mode_change: true`, responde **409** com `release_mode_change` (atual, nova, matrículas, matrículas ativas e válidas, Simulados que se tornam elegíveis e e-mails possíveis), calculado por `computeReleaseModeImpact` só com leitura e os mesmos critérios do job. Nada é gravado antes da confirmação. A auditoria registra `release_mode_from`/`release_mode_to`.
- API do aluno (`app/api/student/jornadas/[id]/route.ts`): `locked_late` ("Atrasado") só quando `releaseRequiresPrevious` é verdadeiro; a resposta inclui `release_mode`, `final_release_at` e `reference_date` (o mesmo "hoje" UTC usado nos status, para a tela comparar datas). A lista `GET /api/student/jornadas` também devolve `release_mode` e, portanto, também depende da coluna.

**Troca de modalidade:** nenhum Simulado liberado volta a ser bloqueado; tentativas, resultados e datas programadas não mudam; as liberações decorrentes ocorrem na próxima execução do `release-job`, só para matrículas `active` e válidas, com no máximo um e-mail por Simulado.

**Interface:** `app/admin/jornadas/ReleaseModeCards.tsx` (novo) no painel "Planejamento da Jornada" de criação e edição: três cards (calendário, lista de verificação, cadeado aberto), rádios nativos, card inteiro clicável, foco visível, três colunas com o painel a partir de 672 px (container query `@2xl`) e empilhados abaixo. A edição mostra um modal de confirmação com a prévia. O detalhe da Jornada exibe a modalidade (antes, "Progressão: Sequencial" e "Liberação progressiva" fixos). Área do aluno (`app/minhas-jornadas/[id]/page-client.tsx`): textos de orientação por modalidade; na Progressiva, os textos anteriores ficam idênticos.

**Nomes padronizados (admin e aluno, `RELEASE_MODE_LABELS`):** "Liberação por cronograma", "Liberação progressiva" e "Liberação progressiva com acesso integral". No detalhe administrativo da Jornada, a linha de configuração passou a se chamar "Modalidade".

**Comunicação com o aluno (ajuste final de 03/12/2026; só textos, nenhuma regra alterada):**
- `app/minhas-jornadas/[id]/page-client.tsx`: `releaseModeGuidance(jornada, simulados)` alimenta o quadro abaixo dos cards e a seção "Como funciona". Por cronograma: ordem livre, sem concluir os anteriores. Progressiva: o primeiro é liberado no início e os próximos exigem data programada **e** conclusão do anterior. Acesso integral: `integralReleasePhase` distingue antes da data do último Simulado (progressão + data em destaque), data atingida com Simulados ainda bloqueados (rotina ainda não executada ou falha parcial: liberação prevista para a próxima rotina, sem exigir o anterior) e todos liberados ("Todos os Simulados da sua Jornada estão liberados…"). "Tudo liberado" decorre do estado real dos Simulados, nunca só da data. Matrícula expirada: regra da modalidade e aviso de fim de prazo, sem prometer liberações.
- Card bloqueado (`CardAction`): data futura "Será liberado em", mais "e após a conclusão do anterior" quando a modalidade ainda exige e o anterior não foi concluído (não no Simulado da data da liberação integral). Data atingida: "Data programada" com a condição real ("Conclua o anterior para liberar", "… ou aguarde a liberação integral em dd/mm/aaaa" ou "Liberação automática na próxima rotina de processamento"). Resumo da aba Dados: "Próxima liberação" sem data passada e linha "Liberação integral (prevista)". Introdução: "liberados conforme o cronograma" na modalidade por cronograma. Modal de atraso: data e condição.
- `app/minhas-jornadas/page-client.tsx`: descrição substituta por modalidade (a descrição cadastrada prevalece).
- `app/components/StudentJourneyExplainerModal.tsx`: a etapa 4 busca as Jornadas ativas do aluno; uma modalidade mostra o nome e a regra; modalidades diferentes orientam a consultar "Como funciona" de cada Jornada; sem Jornada ativa ou sem resposta, mantém o texto geral.
- `app/api/student/simulados/[id]/route.ts`: só a mensagem do 403 mudou (decisão, código e permissões iguais). Data futura: "Liberação prevista para dd/mm/aaaa". Data atingida: condição real (anterior pendente, liberação integral ou próxima rotina). Qualquer falha na montagem da mensagem cai no texto genérico.
- Preservados sem alteração: boas-vindas, descrições, destaques ("Cronograma progressivo") e orientações cadastrados pelo administrador. **Ao trocar a modalidade, o administrador deve revisar manualmente esses textos** (ex.: a mensagem da Jornada "PCMG - Missão Distintivo" descreve a regra progressiva). Nenhum campo, alerta ou validação foi criado para isso.

**Não alterado (verificado):** e-mails e mecanismo de envio (os enviados não mencionam a conclusão do anterior; `jornadaWelcomeTemplate`, único que diz "O ideal é concluir o simulado anterior", não tem chamadores), Eventos, Hotmart, limites de tentativas, liberação de resultados, TopCoins, Ajuda da Coruja, RLS e cron. **Melhoria futura registrada:** um e-mail consolidado quando vários Simulados são liberados juntos (hoje é um por Simulado).

**`/meus-simulados` (último ajuste de consistência, 03/12/2026; só comunicação):**
- `lockedReleaseCondition` (em `app/admin/jornadas/utils.ts`, pura) devolve a condição de um Simulado bloqueado:
  - `scheduled`, `scheduled_after_previous` e `scheduled_full_release`, para data futura;
  - `awaiting_previous`, `awaiting_previous_or_full_release` e `awaiting_routine`, para data atingida.
- Ela reutiliza `releaseRequiresPrevious`, não exige o anterior no Simulado da data da liberação integral e não decide liberação.
- `GET /api/student/simulados` lê `release_mode` e o cronograma de cada matrícula ativa e válida, e considera o anterior concluído pelo status ou por tentativa que conta para o limite. Devolve `release_condition` e `full_release_at` só para Simulados de Jornada bloqueados.
- Se a leitura extra falhar, o erro é registrado e a lista sai sem a condição, sem 500. Nesse caso, a tela não mostra data passada como previsão.
- `app/meus-simulados/page-client.tsx` (`lockedReleaseText`), na mesma caixa de data:
  - "Será liberado em", com "e após a conclusão do anterior" ou "Data da liberação integral" quando cabe;
  - ou "Data programada", com "Conclua o anterior para liberar", "… ou aguarde a liberação integral em dd/mm/aaaa" ou "Liberação automática na próxima rotina de processamento".
- Eventos e Simulados liberados não mudaram. A lista não inclui matrículas expiradas, pausadas ou canceladas (filtro já existente). Todos os demais campos da API são idênticos aos do `HEAD` (teste).

**Migration:** `supabase/migrations/20261203150000_add_jornada_release_mode.sql`. Adiciona a coluna `text not null default 'schedule_and_previous'` e a constraint dos três valores, idempotente, em `begin/commit`, sem escrever em cronogramas, tentativas ou resultados. Validada num PostgreSQL isolado (PGlite) com 11/11 verificações; leitura de produção confirmou que a coluna e o nome da constraint ainda não existem. **Ordem obrigatória:** aplicar a migration antes da publicação do código, que lê a coluna (o código anterior continua funcionando com ela aplicada). **Aplicada em produção em 03/12/2026, às 22h28 UTC (19h28 em Brasília)**, com autorização do proprietário e backup confirmado por ele. Registro no histórico do Supabase: versão `20261203222838`, nome `add_jornada_release_mode`; o arquivo local mantém o nome `20261203150000_…` e o cabeçalho original "PREPARADA, NÃO EXECUTADA", porque migrations não são editadas. Resultado: coluna `text not null default 'schedule_and_previous'`, constraint com os três valores e as 6 Jornadas em `schedule_and_previous`. Contagens e hashes de Jornadas, cronogramas, matrículas, tentativas e resultados ficaram iguais aos de antes, e nenhum `updated_at` mudou.
- **Erro de salvamento resolvido:** a mensagem "Jornada não encontrada", vinda do `PATCH` local que lia a coluna ainda inexistente, deixou de ocorrer após a migration (confirmado pelo proprietário).
- **Versões diferentes:** a versão registrada (`20261203222838`) difere do nome do arquivo (`20261203150000`) sem efeito no banco nem em migrations futuras, porque o histórico remoto já não espelha a pasta local e o SQL é idempotente. Nada foi renomeado nem reconciliado.
- **Após a homologação:** o administrador colocou "PCMG - Missão Distintivo" em Liberação progressiva com acesso integral; as outras 5 Jornadas continuam em Liberação progressiva.

**Testes:** `tests/jornada-release-modes.spec.ts` (42: as três modalidades, equivalência com o `release-job` e a API do aluno do commit `f884104`, troca nos seis sentidos, API, duplicação, permissões, concorrência, matrículas inválidas, preservação dos arquivos não alterados e da migration) , `tests/jornada-release-modes-ui.spec.ts` (19: telas reais de criação e edição de 1920 a 375 px, teclado, contraste, persistência e modal de confirmação) e `tests/jornada-release-modes-student.spec.ts` (21: telas reais do aluno nas três modalidades, antes, na data e depois da liberação integral, liberação parcial, Atrasado, matrícula expirada, troca de modalidade, textos personalizados preservados, ausência de frases contraditórias, celular, lista, modal explicativo e mensagem de bloqueio da API).

## Modo Print de Simulados — botão "Captura para slide" com cópia para o PowerPoint (03/12/2026; homologado pelo proprietário, inclusive a colagem no PowerPoint; commit e push em main; validação em produção pendente)

**Homologação e pendências:** o proprietário homologou a captura, o botão único "Captura para slide" e a colagem efetiva no PowerPoint. Sprint encerrada com commit único e push em `main` (deploy automático da Vercel, sem deploy manual). Pendente: conferência em produção (HTTPS, sessão autenticada e imagens do Storage). Sem migration nem alteração no banco.

**Tela:** `/simulados/[id]/print?popup=1&mode=slide&question=N` (aberta pelo botão **Printar** de `/simulados/[id]/editar`).

**Barra (unificação visual, 03/12/2026):** Sair do modo printar | **Captura para slide** · Lista contínua | ‹ · N / total · › · Imprimir. Existe um único botão **"Captura para slide"**, na posição original do seletor (à esquerda de "Lista contínua"), com ícone de câmera (`Camera` do `lucide-react`). Ele tem a mesma altura, padding, raio e texto dos demais botões; o destaque vem só da cor: fundo `#FFF1E4`, borda `#EA914B` e texto `#B04E0B`, uma variação um pouco mais escura da referência `#BC550C` para atingir contraste AA (~4,8:1). No hover, fundo `#FFE6CF`; ao pressionar, deslocamento de 1px. Sem sombra nem animação contínua. O antigo botão "Copiar questão" ao lado de "Imprimir" foi removido.
- **No modo slide:** é um `<button>` que captura a questão exibida e copia o PNG para a área de transferência, sem recarregar nem mudar a URL. Estados aguardando/capturando/sucesso/erro aparecem pelo ícone (câmera, girando, check, alerta), por `aria-busy`, pelo flash e pelo toast. O rótulo fica fixo.
- **Na Lista contínua:** é um link para `mode=slide` (mantém a questão da URL). O primeiro clique só volta ao slide, sem copiar; os cliques seguintes capturam.

**Diagnóstico (03/12/2026):** a barra não tinha ação de cópia de imagem. A implementação de cópia usada anteriormente pelo proprietário **não foi localizada** nas fontes disponíveis localmente: histórico Git, inclusive o reflog desde 30/04/2026 e a branch Hotmart; pacotes `Pacotes/Sistema_*.zip` de julho a setembro; backups. A busca cobriu `ClipboardItem`, `clipboard.write`, `html2canvas`, `toBlob` e `flash`. Ao recuperar o comportamento, apareceu um obstáculo técnico real: o **html2canvas 1.4.1 aborta** com `Attempting to parse an unsupported color function "lab"` ao capturar elementos estilizados com classes do **Tailwind 4**, que gera cores em `lab()`/`oklch()`. Qualquer captura do slide por html2canvas falhava inteira. Raio-X e Modo Apresentação não são afetados porque desenham cartões próprios com cores em hexadecimal.

**Implementação (reaproveita o motor do Modo Apresentação; nenhum terceiro motor de captura):**

| Arquivo | Papel |
|---|---|
| `app/simulados/[id]/print/PrintSlideCopy.ts` (novo) | `findSlideFrame` (retângulo 16:9 de `PrintSlideFrame`); `measureCaptureFontSize`; `renderSlidePng`; `copySlideQuestionToClipboard`. |
| `app/simulados/[id]/print/PrintToolbar.tsx` | Botão "Captura para slide" (estados `idle/copying/copied/error`, trava contra clique duplo; na Lista contínua, link de volta ao slide), flash discreto (420 ms, respeita `prefers-reduced-motion`) e toast "Questão copiada! Ctrl + V no PowerPoint.", ambos **somente depois** de o navegador confirmar a escrita. Em erro, toast com a causa e nova tentativa liberada; detalhe técnico só no console. Flash e toast ficam fora da barra (cujo `backdrop-blur` prenderia elementos `fixed`) e são `no-print`. |
| `app/questoes/[id]/preview/question-image-capture.tsx` | Só passaram a ser exportados `waitForImages`, `renderCardPng` (com parâmetro opcional `prepareClone`, não usado pelo Modo Apresentação) e `CAPTURE_TOO_LONG_ERROR`. A escrita no clipboard foi centralizada em `writeCapturePngToClipboard` (`ClipboardItem` com Promise, que preserva o gesto do usuário). `copyQuestionCaptureToClipboard` delega a ela com a mesma lógica. |
| `app/simulados/[id]/print/page.tsx` | Fonte do modo slide restaurada para `Aptos, "Aptos Display", Arial, Helvetica, sans-serif`, como aprovado em 21/06. O commit `29c497b` (27/08) a tinha trocado por Inter. Nenhuma outra mudança. |

**Como a captura funciona:**
- Captura exatamente o retângulo 16:9 exibido, em escala 3× (o PNG tem 3× o tamanho do retângulo em px CSS), com fundo branco opaco. Não inclui barra, botões, toast, flash, barra de rolagem nem o indicador do Next.js.
- Se a questão cabe na tela (mesmo critério do `PrintSlideScaler`), a imagem usa exatamente a fonte exibida.
- Se há rolagem interna, a fonte é reduzida **só no clone** até o conteúdo inteiro caber, com piso de 1/96 da largura do slide (cerca de 10 pt num slide de 13,33"). Se nem assim couber, nada é copiado e o usuário vê "A questão não cabe inteira em um slide com fonte legível…" (sem corte silencioso).
- No clone: rolagem zerada, `overflow` oculto, cores `lab/oklch/lch/oklab/color()` convertidas para `rgb` pelo canvas do navegador e tamanho arredondado para cima (< 1 px), para não sobrar pixel transparente.
- A tela, o `PrintSlideFrame` e o `PrintSlideScaler` não mudam.

**Testes:** `tests/print-slide-copy.spec.ts` monta o Server Component real do Modo Print (Supabase e autenticação substituídos por stubs) com React 19, html2canvas e o CSS do build, no Chromium. A área de transferência é a real do navegador.
- **Cobertura:** questão pequena, média, grande com rolagem (conteúdo inteiro, sem barra e sem corte), com imagem, HTML rico (estilo inline neutralizado), tela intacta após a captura, comparação com o print da tela, fonte Aptos.
- **Fluxo:** cinco capturas sucessivas navegando pela barra (cada uma corresponde à questão exibida; voltar à questão 2 reproduz a mesma imagem), capturas repetidas sem recarregar, cliques rápidos (uma única escrita).
- **Erros sem sucesso falso:** escrita bloqueada com nova tentativa, imagem que não carrega, questão longa demais, navegador sem suporte.
- **Outros:** resoluções de 1280×720 a 1920×1080 com zoom de 125% e 150%; Lista contínua; barra; impressão.
- **Colagem real:** o grupo "colagem real" abre **Chrome e Edge instalados, com janela**, confere a imagem na área de transferência do Windows e cola no **PowerPoint** via COM (apresentação temporária, fechada sem salvar). Resultado: forma tipo 13 (imagem) em 16:9. Por abrir janelas e sobrescrever a área de transferência, esse grupo só roda com `PRINT_PASTE_REAL=1`.

## Catálogo global de Tópicos paginado — `fetchAllTopics` (21/11/2026, com etapa complementar; commit e push em main; homologação visual pendente)

**Defeito:** o Gerenciamento de Tópicos (`/topicos`) mostrava 10 dos 16 tópicos do assunto Google Search, enquanto o campo Tópicos Avaliados (`EvaluatedTopicsInput`) sugeria os 16 (por exemplo "Uso do Operador Site").

**Causa raiz (comprovada em auditoria somente leitura no banco operacional):** quatro pontos liam a tabela `topics` inteira em uma consulta única, ordenada por nome. O PostgREST corta a resposta em 1.000 linhas, sem erro. Com 1.081 tópicos, os 81 últimos em ordem alfabética (de "Treinamento de IA" até "Zoom", em 17 escopos) não chegavam às telas. Os 6 tópicos ausentes de Google Search ocupavam as posições 1013 a 1019. Os registros estavam corretos; o `EvaluatedTopicsInput` consulta só o assunto (`?subject_id=`) e por isso não era afetado. O gatilho `trg_questions_sync_topics_on_review` apenas cria tópicos no escopo certo e não tem relação com a divergência.

**Correção:** `lib/server/topicCatalog.ts` → `fetchAllTopics(supabase, columns, { subjectId?, disciplineId?, directOnly?, activeOnly? })` (tipo `TopicCatalogFilters`), somente servidor. Os filtros têm a mesma semântica da consulta original de `GET /api/admin/topics` e são aplicados no banco antes do `.range()`, em todos os lotes: `subject_id = X`, `discipline_id = X`, `subject_id IS NULL`, `is_active = true`, combinados por AND. Reaproveita `fetchAllPages` (`lib/server/supabasePagination.ts`, inalterado): lotes de 1.000 via `.range()`, continua enquanto o lote vier cheio (lote com exatamente 1.000 linhas não encerra) e confere o total com `count: "exact"`. Acrescenta ordem determinística `name, id`, que preserva a ordem por nome que as telas já recebiam e desempata homônimos pela chave primária; exige o `count`; e trava contra laço infinito (lote pedido além do total lança erro). É tudo ou nada: em qualquer falha lança erro, nunca devolve lista parcial.

| Ponto | Arquivo | Alteração |
|---|---|---|
| Gerenciamento de Tópicos | `app/topicos/page.tsx` | Catálogo via `fetchAllTopics` (mesmas colunas). Falha continua derrubando a página, como antes. Uso, filtros e ações inalterados. |
| Filtro de Tópicos do Banco | `app/questoes/page.tsx`; `app/questoes/page-client.tsx` (`QuestoesClient`, `TopicFilterDropdown`) | Catálogo via `fetchAllTopics`. Em falha não há lista parcial (`topics: []`) e o restante do Banco carrega normalmente; a nova prop opcional `topicsLoadError` distingue a falha do catálogo realmente vazio. Com `topicsLoadError`, o filtro de Tópico fica desabilitado com o rótulo "Tópicos indisponíveis" e uma mensagem (`role="alert"`, ligada ao botão por `aria-describedby`): "Não foi possível carregar os tópicos. O filtro por tópico não está sendo aplicado." O link **Tentar novamente** chama `router.refresh()`, mecanismo já usado pelo Banco: reexecuta o Server Component e preserva o estado do client, sem recarga automática. Um `?topico=` da URL é descartado pelo efeito já existente, que remove tópicos fora do catálogo, e a mensagem avisa isso; a lista não fica zerada por um filtro sem catálogo. Disciplina, Assunto, pesquisa e listagem inalterados. Sem `topicsLoadError`, o componente é idêntico ao anterior. |
| Filtro de Tópicos da Revisão | `app/questoes/revisar/page.tsx` | Catálogo via `fetchAllTopics`. Falha continua lançando erro, como antes. |
| API (modal do Banco no editor de Simulados; `EvaluatedTopicsInput`) | `app/api/admin/topics/route.ts` | **Toda** combinação do GET (global, `subject_id`, `discipline_id`, `direct`, `active`) passa por `fetchAllTopics`, com os filtros no banco. Contrato `{ ok, message, topics }`, autenticação e mensagem de erro (`500`, "Não foi possível carregar os tópicos.") inalterados. POST, PATCH e DELETE não mudaram. |

**Não alterado:** `EvaluatedTopicsInput`, `fetchAllPages`, `fetchAllQuestions`, a cópia própria do filtro de Tópico da Revisão, regras de tópicos, gatilhos, funções SQL, RLS e dados. Nenhuma migration.

**Etapa complementar (mesma data; publicada no mesmo commit da Sprint):**
- **(1) Consulta por disciplina:** na primeira etapa, só o GET global era paginado, e `?discipline_id=<id>` sem `direct=true` continuava em consulta única. A disciplina Informática tinha 1.053 tópicos (1.057 na revalidação), então essa consulta seria truncada. Nenhum consumidor a usava. Corrigido levando os filtros ao `fetchAllTopics` (acima).
- **(2) Banco de Questões:** uma falha no catálogo aparecia como filtro vazio. Corrigido com `topicsLoadError` (acima).
- **Ajuste de harness:** em `tests/optional-subject-classification.spec.ts`, o carregador passou a fornecer o `topicCatalog` real em vez de um stub vazio. A asserção existente do GET `direct=true` não mudou.

**Testes:** `tests/topic-catalog-pagination.spec.ts`, 65 casos: 36 da primeira etapa, dos quais 3 dos GETs filtrados foram reescritos para o novo comportamento paginado, e 29 da etapa complementar. Usa um Supabase em memória que corta respostas em 1.000 linhas e respeita `range`, ordem, filtros e `count`; o mock registra os filtros de cada lote.
- **Primeira etapa:** 0, 1, 500, 999, 1.000, 1.001, 1.081, 2.000 e 2.001 registros; homônimos atravessando lotes; ativos e inativos; erro no 1º e no 2º lote; lote curto; `count` ausente; servidor que nunca esvazia (sem laço infinito); total que muda entre lotes; páginas `/topicos` (1.081, Google Search com 16 e uso contado), `/questoes` e `/questoes/revisar` executadas com o código real; contratos estáticos do modal de Simulados e do `EvaluatedTopicsInput`.
- **Complementar, Problema 1:** Informática com 0, 999, 1.000, 1.001, 1.053, 1.500 e 2.001 tópicos, com o filtro `discipline_id` presente em todos os lotes; homônimos de outra disciplina não vazam; `active`, `direct` e combinações (AND, inclusive as contraditórias, que devolvem vazio como antes); disciplina vazia; erro no 1º e no 2º lote; divergência de contagem.
- **Complementar, Problema 2 no servidor:** vazio legítimo, com tópicos, acima de 1.000, as três falhas (restante do Banco preservado) e filtros da URL.
- **Complementar, Problema 2 no navegador:** o `QuestoesClient` real com React 19 no Chromium. Cobre mensagem visível e acessível; ausência de "Nenhum tópico disponível" em falha; listagem completa preservada; `?topico=` com falha; "Tentar novamente" só por clique e recuperação; vazio legítimo normal; filtro de Tópico filtrando a listagem com Disciplina e Assunto; `?topico=` aplicado com catálogo carregado; filtro desabilitado sem escopo.
- **Verificação contra o código anterior:** contra a primeira etapa, 9 casos falham. Contra o código anterior à etapa complementar, 23 casos falham, exatamente os das duas correções.

## Assunto opcional e Tópicos diretos da Disciplina — BANCO E APLICAÇÃO IMPLEMENTADOS; SPRINT FECHADA EM 01/10/2026 (homologação manual dos fluxos de edição aprovada; demais telas pendentes — ver "Fechamento" abaixo)

**Estado real:** migration `supabase/migrations/20260930120000_topics_discipline_optional_subject.sql` **executada e validada** no banco operacional (`uphqihoqzwqjzmsimaug`) em 30/09/2026 às 12:58 UTC, via `apply_migration` do Supabase. Ledger `supabase_migrations.schema_migrations`: versão `20260930125843`, nome `topics_discipline_optional_subject`; o texto registrado tem md5 idêntico ao arquivo local (`94a0195310da997505648e46cc25caa6`), mesmo padrão de versão gerada no momento da aplicação já usado por `atomic_attempt_transitions`. O comentário "PREPARADA, NÃO EXECUTADA" no cabeçalho do arquivo reflete o momento da preparação e não é editado, para preservar a equivalência com o ledger. **A aplicação foi implementada no código local (sem commit/deploy)**; validada por TypeScript, build, ESLint sem regressão e testes automatizados em memória. **Não houve homologação em navegador** (sem sessão administrativa disponível e sem ambiente de testes isolado; ver "Validação").

**Pós-flight (banco real):** 916 tópicos, todos com `discipline_id` e coerentes com o assunto, 0 tópicos diretos; 3.861 questões, 3.859 com disciplina derivada do assunto e 0 divergentes; ET3642 e ET2686 (sem assunto) permanecem sem disciplina, sem inferência. Hashes de `questions`, `topics` e `subjects` (ids, assuntos, tópicos, `is_active`, `updated_at`) idênticos antes e depois: nenhum dado existente foi reclassificado nem teve `updated_at` alterado. RLS e policies de `topics`, `questions`, `subjects` e `disciplines` inalterados. Funções novas e `rename_topic_and_question_references` com EXECUTE apenas para `postgres` e `service_role`; `sync_topics_from_question_review` manteve os grants que já tinha. Teste real em bloco revertido (nenhum dado persistido): gravação só com `subject_id` deriva a disciplina (tópico e questão); upsert `onConflict subject_id,normalized_name` funciona; divergência explícita é rejeitada; tópico direto, sync direto, rename direto, duplicidade de tópico direto e `RESTRICT` na exclusão de disciplina se comportam como previsto.

**Modelo alvo:**

```
DISCIPLINA (obrigatória em novos salvamentos)
├── ASSUNTO (opcional) → TÓPICOS
└── TÓPICOS DIRETOS
```

A ausência de Assunto é `subject_id = NULL`. É proibido criar assunto artificial ("Sem assunto", "Geral", "Outros", "Não informado", "Não classificado", "N/A"). A mesma Disciplina pode misturar questões com e sem Assunto.

**Schema antes da migration (auditado em 30/09/2026 no banco operacional):** `topics.subject_id NOT NULL` (FK `subjects`, CASCADE) e sem `discipline_id`; `questions` sem `discipline_id` (a Disciplina da questão só existe via `subject_id → subjects.discipline_id`); `questions.evaluated_topics text[]` sem FK, identidade do tópico = (assunto principal, nome normalizado); `question_subjects` N:N. Dados: 5 disciplinas, 41 assuntos (todos com disciplina), 916 tópicos, 3.861 questões (2 sem assunto, 84 multiassunto, 0 multidisciplina, 101 com assunto principal fora de `question_subjects` — anomalia histórica fora do escopo), 187 tópicos com nome repetido em assuntos distintos da mesma disciplina.

**Estrutura instalada pela migration:**

- `topics.discipline_id uuid NOT NULL` (FK `disciplines`, `ON DELETE RESTRICT`), backfill via assunto; `topics.subject_id` passa a nullable. Trigger `trg_topics_set_discipline` (`set_topic_discipline_from_subject`) deriva a Disciplina do Assunto e rejeita divergência explícita. Unicidade: `unique_topics_subject_normalized_name` preservado; novo `unique_topics_discipline_normalized_name (discipline_id, normalized_name) WHERE subject_id IS NULL`.
- `questions.discipline_id uuid NULL` (FK `disciplines`, `ON DELETE RESTRICT`), backfill via assunto; as 2 questões históricas sem assunto permanecem `NULL` (nenhuma disciplina inferida). Nullable de propósito: a obrigatoriedade para novos salvamentos ficará na API. Trigger `trg_questions_set_discipline` (`set_question_discipline_from_subject`) com a mesma regra de derivação.
- `trg_subjects_propagate_discipline` (`propagate_subject_discipline_change`, SECURITY DEFINER): mover Assunto de Disciplina atualiza tópicos e questões dele; remover a Disciplina de um Assunto que tem tópicos é bloqueado.
- `sync_topics_from_question_review`: ramo com Assunto idêntico ao atual; ramo novo sem Assunto e com Disciplina cria/reativa tópicos diretos (`ON CONFLICT (discipline_id, normalized_name) WHERE subject_id IS NULL`). Trigger passa a observar também `discipline_id`.
- `rename_topic_and_question_references`: tópico direto renomeia somente questões com `subject_id IS NULL` da mesma Disciplina.
- Backfill não altera `updated_at` nem dispara sincronização. RLS, policies e grants existentes não mudam. Compatível com o código atual, que continua gravando apenas `subject_id`.
- Pré-flight, pós-flight e rollback (cenário A reverte; cenário B aborta sem destruir dados) estão no próprio arquivo, em comentários.

**Regras implementadas (valem para todos os fluxos de criação/edição):**

- **Disciplina obrigatória** em todo novo salvamento; **Assunto opcional**; **Tópicos obrigatórios somente ao salvar** (abrir editor não valida nem salva — guarda de `saveAllTrigger`; desde 01/10/2026 `handledSaveAllTriggerRef`, ver hotfix abaixo).
- **Mudou Disciplina → limpa Assunto(s) e Tópicos. Mudou o Assunto principal → limpa Tópicos** (inclui nenhum→algum e algum→nenhum). O "contexto classificatório" é o Assunto principal (`primarySubjectId`, `lib/questions/question-subjects.ts`), porque é ele que define o catálogo de tópicos no `EvaluatedTopicsInput` e no sync do banco; incluir/remover Assunto secundário não troca o catálogo e preserva os tópicos (multiassunto preservado, sem redesenho). **Nunca remapear tópico pelo nome.** Em edição individual a limpeza é imediata e sem modal; em massa exige confirmação.
- **Catálogo de tópicos:** com Assunto, tópicos do Assunto principal; sem Assunto, somente tópicos diretos da Disciplina (`topic.discipline_id = X AND topic.subject_id IS NULL`). Nunca os dois juntos.
- **Legado sem Disciplina** (ET3642, ET2686): abre normalmente para correção; nenhum dado é inferido; o salvamento exige Disciplina.

**Onde está implementado:**

| Área | Arquivos | O que mudou |
|---|---|---|
| Validação comum | `lib/questions/question-subjects.ts` | `resolveQuestionDiscipline` (Disciplina obrigatória; Assuntos opcionais e todos da mesma Disciplina; sem `discipline_id`, deriva dos Assuntos — compatível com chamadores antigos). `getQuestionDisciplineIds` usa `questions.discipline_id` primeiro. `formatQuestionSubjects` não devolve mais "Sem assunto". |
| APIs de questão | `app/api/admin/questions/route.ts` (POST), `[id]/route.ts` (PATCH/GET) | Gravam `discipline_id` e `subject_id` opcional. O PATCH recusa, quando a Disciplina ou o Assunto principal mudam, tópico herdado da classificação anterior que não existe no catálogo novo (nunca remapeia; tópico novo digitado continua permitido e o sync o cria no catálogo certo). |
| Edição em massa | `app/api/admin/questions/bulk/route.ts`; modais em `app/questoes/page-client.tsx` (Banco e Fila) e `app/questoes/revisar/page-client.tsx` | Assunto em massa limpa `evaluated_topics` só das questões cujo Assunto principal muda; nova aba **Disciplina em massa** (Banco) limpa Assuntos e Tópicos das questões que mudam de Disciplina. Classificação validada antes de qualquer escrita. Confirmação (`QuestionActionModal`, tom `warning`) informa quantas questões terão tópicos limpos; Cancelar não altera nada. Resposta devolve `topicsClearedIds`. Publicação exige Disciplina (a chave `blockedSubjectIds` foi mantida por compatibilidade e agora significa "sem disciplina"). |
| Tópicos | `app/api/admin/topics/route.ts`; `app/topicos/page.tsx` e `page-client.tsx` | Escopo por Assunto ou por Disciplina (`GET ?discipline_id=&direct=true`); POST/PATCH exigem Disciplina e aceitam Assunto opcional; duplicidade, uso e exclusão respeitam o escopo. Tela com "Assunto (opcional)" e a opção "Nenhum — tópico direto da disciplina" (modo de visualização, não categoria). |
| Catálogo no editor | `app/components/questions/EvaluatedTopicsInput.tsx` | Nova prop `disciplineId`; chave de catálogo `subject:<id>` ou `discipline:<id>` (`topicCatalogKey`/`topicCatalogUrl`). Consumidores que passam só `subjectId` mantêm o comportamento. |
| Editores | `QuestionEditor.tsx` (inline de Revisar/Editar), `InlineQuestionEditor` em `app/questoes/page-client.tsx`, Criador Manual `app/questoes/nova/*`, `app/questoes/[id]/editar/page.tsx`, criação manual em `app/simulados/[id]/editar/page-client.tsx` | Regras de limpeza, rótulo "Assunto(s) (opcional)", validação por Disciplina e payload com `discipline_id`. "Usar como modelo" do Banco abre o Criador Manual pré-preenchido (`/questoes/nova?modelo_id=`), com Disciplina, Assunto(s) e Tópicos da questão-modelo; o antigo `UseAsTemplateModal` foi removido em 01/10/2026 (ver "Correção cirúrgica integrada" abaixo). `QuestionTemplatePicker` usa a Disciplina própria. |
| Filtros | `app/questoes/*`, `app/questoes/revisar/*`, modal do Banco em `app/simulados/[id]/editar/page-client.tsx` | `topicInFilterScope`: com Assunto(s) → tópicos desses Assuntos; só com Disciplina → tópicos diretos; sem ambos → Tópico desabilitado. Trocar Disciplina limpa Assunto e Tópico. `buildTopicIdsByQuestion` liga questão sem Assunto aos tópicos diretos da sua Disciplina (homônimos isolados). Composição `AND` preservada. |
| Importador IA | `app/questoes/importar/page-client.tsx`; `app/api/admin/questions/import/save/route.ts` | Análise exige só Disciplina; questões sem Assunto são enviadas (não descartadas). O save resolve a Disciplina com uma única consulta de Assuntos por lote. Prompt da IA inalterado. |
| Gerador IA | `app/questoes/gerar-ia/page-client.tsx`; `app/api/admin/questions/generate-ai/route.ts` | Assunto opcional. Com Assunto, prompt idêntico; sem Assunto, a única frase alterada é "sobre conteudos da disciplina X" (nenhum Assunto inventado). |
| Variações/Raio-X/clone | `app/api/admin/questions/[id]/variations/route.ts`, `[id]/variacoes/page-client.tsx`, `app/admin/raio-x-provas/[id]/page-client.tsx`, `app/api/admin/exam-analyses/[id]/clone/finalize/route.ts`, `[id]/detect-evaluated-topics/route.ts` | Herdam a Disciplina da origem; a linha "Assunto" é omitida dos prompts quando não há Assunto. No Raio-X saiu o bloqueio "Assunto obrigatório" e cada questão envia os próprios Assuntos (antes o lote herdava os da primeira questão); a Disciplina da análise é o padrão. "Não classificado" do Raio-X (classificação da análise) foi preservado. |
| Exclusão de Disciplina | `app/api/admin/disciplines/route.ts` | `RESTRICT` mantido; mensagem amigável citando quantas questões/tópicos estão vinculados; erro `23503` nunca é exposto. |
| Contagem | `app/disciplinas/page.tsx` | `questions(count)` pela Disciplina própria, numa única consulta agregada. Corrige também truncamento pré-existente: a consulta antiga lia no máximo 1.000 questões. |
| Resultado do aluno | `app/api/student/simulados/[id]/resultado/route.ts` e `attempts/route.ts`; `app/meus-simulados/[id]/resultado/page-client.tsx` | Contrato inalterado (`subject`, `discipline`), com `discipline` vindo da própria questão. `buildSubjectTopicPerformance` agrupa por `subject:<nome>` quando há Assunto e por `discipline:<nome>` quando não há (card com rótulo "Tópicos da disciplina"); cada questão em um único grupo. Cabeçalho vira "Desempenho por Assunto e Disciplina" só quando existe grupo de Disciplina. **Raio-X (01/10/2026):** a API devolve também `direct_topics` (`buildDirectTopicGroups`: questões sem Assunto, agrupadas pelo id da própria Disciplina, tópicos deduplicados por `canonicalizeTopicLabel`; legado sem Disciplina não gera grupo), independente do gabarito; o card "Conteúdos cobrados nesta prova" lista "Tópicos da disciplina · <Disciplina>" e o contador "Assuntos" continua contando só Assuntos. |
| PDFs/print/preview/detalhe | `app/lib/pdf/simulado-result-pdf.ts`, `app/lib/pdf/simulado-admin-pdf.ts`, `app/simulados/[id]/print/page.tsx`, `SimuladoDetailActions.tsx`, `app/simulados/[id]/page.tsx`, `preview/*`, `app/questoes/[id]/preview/*`, `QuestionDisplayCard.tsx`, `app/professor/eventos/[id]/preview/page.tsx` | Sem Assunto, o nível é omitido (nunca "Sem assunto"/null/undefined); Disciplina vem da questão. Distribuições por assunto contam a questão sem Assunto no nível da sua Disciplina. |

**Sem alteração (revalidado):** Jornadas (usam `simulados.discipline_id`); Eventos — execução, ranking, Insights e dificuldade por tópico usam só `evaluated_topics`; correção, reprocessamento e snapshots; CRUD/duplicação de Simulados; view `question_bank_view` (não consumida). Código morto não alterado: `ManualQuestionModal` (singular) em `app/simulados/[id]/editar/page-client.tsx` e `lib/pdf/simulado-result-pdf.ts` (nenhum import).

**Consultas:** nenhuma N+1. Consultas fixas novas: `resolveQuestionDiscipline` (1 leitura de Assuntos ou Disciplina por salvamento/lote); PATCH lê o catálogo do novo contexto somente quando a classificação muda e há tópico herdado; bulk lê a classificação atual das questões selecionadas (1); exclusão de Disciplina faz 2 contagens `head`. Os embeds novos (`discipline:discipline_id`, `questions(count)`) foram validados por leitura no PostgREST real, sem ambiguidade.

**Validação (30/09/2026):** `npx tsc --noEmit` PASS; `npm run build` PASS; ESLint nos 45 arquivos alterados: 221 → 221 diagnósticos, zero novos por arquivo/regra; `git diff --check` PASS exceto `EvaluatedTopicsInput.tsx` (arquivo CRLF marcado `-text`: o CR de cada linha editada é acusado; o último commit desse arquivo, `5e2fb34`, produz o mesmo resultado; 0 espaço real no fim). Testes: `tests/optional-subject-classification.spec.ts` (26 casos, código real transpilado com Supabase em memória: validação, API de tópicos, PATCH, bulk, resultado misto, filtros, catálogo) 26/26; suíte local completa (`PLAYWRIGHT_LOCAL_ONLY=1`) 760/762, com 2 falhas em `export-txt-question-bank.spec.ts` que auditam o estado Git de `app/questoes/page-client.tsx` (falham com qualquer diff pendente nesse arquivo; não testam comportamento). Suítes que exigem o projeto Supabase de testes (excluído) não foram executadas. **Navegador: não executado.**

**Pendências conhecidas:** homologação manual das telas não confirmadas no fechamento (ver "Fechamento da Sprint" abaixo); o envio do Raio-X ao banco não envia `evaluated_topics` e é recusado pela regra de tópicos obrigatórios (pré-existente, fora do escopo); questões sem Disciplina e sem Assunto (legado) não aparecem nos cards de desempenho por assunto/disciplina (continuam nos totais gerais); edição em massa grava `questions` e `question_subjects` em chamadas separadas (sem transação única, como antes).

### Correção cirúrgica integrada — Questões (01/10/2026)

**1. Estado desatualizado após salvar (editar → salvar → editar → salvar exigia F5).** Causa comprovada por rastreamento: o PATCH devolvia só `{ ok, message }`; o Banco mesclava na cópia local apenas os campos editados (`discipline_id`, `subject_id`, `subject_ids`...), mas a relação embutida `subjects`/`question_subjects` continuava a anterior — e o select da listagem do Banco nem traz `subject_id`. Ao reabrir, `extractQuestionSubjects` lia a relação antiga, o editor reenviava o Assunto anterior junto com os tópicos novos e a proteção do PATCH ("tópico da classificação anterior") recusava corretamente. No Revisar, o `QuestionEditor` era remontado a partir do item da fila, que nunca era atualizado. **Correção no ponto canônico:** o PATCH (`app/api/admin/questions/[id]/route.ts`) relê a questão após gravar (`SAVED_QUESTION_SELECT`, mesmo formato das listas: relações de Banca, Assunto, `question_subjects` com Disciplina, alternativas e `updated_at`; `review_comment` fica de fora porque é salvo por chamada própria depois) e a devolve em `question`. `QuestionEditor` ganhou `onPersisted(question)`; Revisar (`handlePersisted`) substitui o item da fila; o `InlineQuestionEditor` do Banco aplica `result.question` por último nos dois caminhos de salvamento. **Concorrência:** a questão não tem controle de versão (`updated_at`/ETag) no PATCH — a proteção existente é a guarda de tópicos da classificação anterior, que permanece intacta e continua recusando uma classificação realmente desatualizada (teste SS05). Nada de `reload()`, `router.refresh()`, sobrescrita forçada ou nova tentativa cega.

**2. "Usar como modelo" no Banco usa o Criador Manual canônico.** O botão do card navega para `/questoes/nova?modelo_id=<id>&retorno=<url atual do Banco>`. `app/questoes/nova/page.tsx` carrega a questão-modelo no servidor (`getBankTemplate`, `modelo_id` validado como UUID; `retorno` aceito só se começar com `/questoes`) e `page-client.tsx` (`bankTemplateInitialState`) inicializa o mesmo formulário de "Nova questão": banca Estudo TOP, ano atual, status **Rascunho** (opção exibida só nesse modo), Disciplina, Assunto(s), Tópicos, dificuldade, tipo, enunciado, imagem e alternativas (com imagens) da modelo. Não copia id, código, datas, vínculos com Simulados, comentário/explicação nem revisão. Ao salvar, o POST envia `source_origin: "bank"`, `use_as_template: true` (regra de duplicidade exata), `orgao` da modelo e `inspiration_board_id` pela cadeia `templateInspirationBoardId`: modelo externa → banca original; Estudo TOP com inspiração → mantém; Estudo TOP sem inspiração → `null` (se o admin trocar a banca para outra que não Estudo TOP, a inspiração vai `null`). A questão original nunca é alterada (só leitura). Rascunho local por modelo (`estudotop:draft:questoes:nova:modelo:<id>`), sem misturar com o rascunho de "Nova questão". Faixa informativa: "Baseada em <código>", "Inspirada na banca <nome>", "Órgão". "Voltar" retorna ao Banco com os filtros. Sem banca Estudo TOP cadastrada, o Criador deixa a banca vazia e avisa na primeira edição (regra existente de `markTemplateEdited`). **Por que página e não modal:** o modal antigo era uma segunda implementação (sem Status, Ano, Banca, imagens ou inserir/remover alternativa); reaproveitar a rota do Criador elimina a duplicação de markup e garante as mesmas validações. **`UseAsTemplateModal` removido** (comprovadamente morto após a troca: único uso era esse botão). O picker "Usar como modelo" da própria tela Nova questão e o fluxo do editor de Simulados não mudaram.

**3. Alinhamento vertical de campos.** Causa estrutural: rótulos fora do padrão `et-clean-label` (11px / line-height 14px) herdavam o line-height do corpo (24px) — a regra `.et-clean-metadata :where(label)` normaliza só o tamanho da fonte — e ficavam 10px mais altos que os de `SearchableSelect`/`PremiumSelect`, desalinhando os controles de uma mesma linha. Corrigido na origem: `SubjectMultiSelect` (rótulo claro com `et-clean-label`), rótulos "Ano" e "Dificuldade" de `app/questoes/nova/page-client.tsx` (mesma classe dos selects). No editor inline do Banco (Dark): a célula de Assuntos tinha rótulo duplicado externo + componente na variante clara; passou a `SubjectMultiSelect dark label=...` (rótulo idêntico ao de `SimpleSelectDropdown`), e o "Ano" usa o mesmo rótulo e a altura `h-12` dos selects vizinhos (era `h-11`). Barra de filtros do Banco conferida: já consistente, sem mudança. Importador IA (ajuste posterior ao commit da Sprint, após homologação visual apontar o desalinhamento): a linha de metadados da questão importada usava rótulos `<span>` próprios (`text-[10px]`, line-height herdado de 24px, `gap-1`), deixando os controles 6px abaixo do de Assuntos (`SubjectMultiSelect`: 14px + `mb-2`); Tipo e Dificuldade tinham `h-10` (40px) contra 48px dos inputs (mínimo do `.et-clean-metadata`) e de Assuntos. Corrigido só no Importador: rótulos Tipo/Banca/Órgão/Ano/Dificuldade com `et-clean-label`, wrappers `grid gap-2` (mesma separação de 8px do padrão), Tipo e Dificuldade `h-12`; o botão "Cadastrar" da Banca perdeu o `mt-1` para manter a distância de 8px até o input. O chip de Assunto continua abaixo do seletor (`align-items: start` da grade), sem deslocar o topo. Homologação visual pendente. Nenhuma margem/translate/padding avulso.

**Validação (01/10/2026):** `tsc` PASS; `build` PASS; ESLint nos 7 arquivos desta correção comparado ao snapshot anterior: zero novos (Banco 76 → 68, removidos 8 `any` do modal); `git diff --check`: somente `EvaluatedTopicsInput.tsx` (CRLF `-text`, pré-existente); `tests/optional-subject-classification.spec.ts` 35/35 (9 novos: SS01–SS05, UM01–UM14); suíte local 769/771 (as 2 falhas de auditoria Git do `export-txt`, já conhecidas). Migration intocada (md5 `94a0195310da997505648e46cc25caa6`). **Homologação visual autenticada pendente** (sem navegador nesta etapa).

**Hotfix — editor inline fechava sozinho (01/10/2026).** Sintoma (localhost): no Banco, clicar "Editar" abria o editor, que voltava sozinho à visualização instantes depois. O estado de edição é `inlineEditingIds` (`QuestoesClient`); só três pontos o alteram: o botão Editar/Fechar edição, `onCancel` e `onSaved`. Quem fechava era `onSaved`, chamado por um **salvamento involuntário**: o efeito de `saveAllTrigger` do `InlineQuestionEditor` usava a guarda booleana `hasMountedRef` (commit `84a453b`, já no HEAD). O React StrictMode, ligado por padrão no `next dev` (App Router), executa o efeito de montagem duas vezes com o mesmo ref; a segunda execução encontrava `hasMountedRef = true` e, se a barra "Salvar questão"/"Salvar todas as alterações" já tivesse sido usada na sessão (`saveAllTrigger > 0`), chamava `saveImmediate()` → PATCH → `onSaved` → editor fechado (+ `router.refresh()`). Independe de filtros e da classificação da questão. Pré-existente: reproduzido igual com o arquivo do HEAD. Ficou mais visível após a correção do estado canônico, porque antes o PATCH involuntário costumava ser recusado pela proteção de tópicos (classificação desatualizada) e o editor permanecia aberto com mensagem de erro. Em produção (sem StrictMode) não ocorria. **Correção:** a guarda passou a guardar o último valor atendido (`handledSaveAllTriggerRef`, iniciado com o valor da montagem); o efeito só salva quando `saveAllTrigger` difere desse valor, o que é idempotente sob a dupla execução. A correção do estado canônico e a barra de salvamento foram preservadas. Testes no navegador com React 19 real (em `tests/optional-subject-classification.spec.ts`): abrir e aguardar não gera PATCH/`onSaved`/`onCancel` com `saveAllTrigger` 0, 1 e 3, com e sem StrictMode; três cliques na barra geram exatamente três salvamentos. Suíte local 773/775 (mesmas 2 falhas de auditoria Git do `export-txt`).

**Fechamento da Sprint (01/10/2026).** Homologação manual realizada pelo usuário no localhost e **aprovada** para os fluxos de edição: o editor inline permanece aberto após clicar em Editar; abrir o editor não provoca salvamento involuntário; salvamentos sucessivos funcionam sem F5; o estado recém-salvo fica imediatamente disponível para nova edição; alterar a classificação e editar novamente funciona sem refresh. **Não confirmados manualmente** (permanecem pendentes de homologação): "Usar como modelo" pelo Criador Manual, alinhamento visual dos campos, Importador/Gerador IA, Raio-X, Configurações → Tópicos, resultado do aluno e PDFs sem Assunto. Migration já executada em 30/09/2026 e versionada neste fechamento sem nova execução (md5 `94a0195310da997505648e46cc25caa6`). Sprint consolidada em um único commit em `main`.

### Correção — resultado do aluno com questões sem Assunto (01/10/2026, homologação pendente)

**Sintomas observados** (Simulado 01 - Português - IBGP, tentativa de Jornada concluída em 01/10/2026): Raio-X com "Assuntos: 0" e "Nenhum assunto foi identificado neste simulado."; Desempenho por Assunto com "O gabarito e os detalhes por questão não estão disponíveis para este simulado.". Leitura (somente SELECT) no banco operacional: 10 questões, todas `subject_id NULL`, Disciplina Português, `evaluated_topics` preenchidos (texto); resultado e snapshot íntegros (10 entradas); `show_answer_key_on_finish = false` no Simulado.

**Causas (distintas):**
1. **Raio-X — defeito.** `GET /api/student/simulados/[id]/resultado` montava `subjects` só com `questions.subject_id`; questões sem Assunto não forneciam nenhum conteúdo à tela.
2. **Desempenho por Assunto — regra de produto, não defeito.** `ResultSubjects` mostra `LockedResult` quando o gabarito não é liberado (`show_answer_key_on_finish` falso e não é Evento liberado); o desempenho é calculado a partir de `gabarito`, que a API não envia nesse caso. Independe de Assunto: o agrupamento por Disciplina (`buildSubjectTopicPerformance`) já funciona quando o gabarito é liberado. Regra preservada; liberar ou não o gabarito desse Simulado é decisão do Admin.

**Correção:** API ganhou o campo aditivo `direct_topics` (`buildDirectTopicGroups`, não exportada, em `route.ts`); `app/meus-simulados/[id]/resultado/page-client.tsx` (`ResultExamXRay`) lista os tópicos diretos por Disciplina, mostra um segundo selo "N tópico(s) da disciplina" e ajusta a frase-resumo só quando há tópicos diretos. Sem tópicos diretos, o card é idêntico ao anterior. Nenhuma mudança em correção, notas, snapshots, tentativas, gabarito, PDFs, Jornadas ou Eventos; nenhuma migration; nenhuma escrita no banco.

**Superfícies:** resultado imediato/oficial/Jornada/Evento usam a mesma rota e a mesma tela (corrigidas na origem). PDF do aluno e Revisão das Questões dependem do gabarito (inalterados). Preview admin (`app/simulados/[id]/preview/page-client.tsx`) tem implementação própria: o desempenho já agrupa por Disciplina, mas o bloco "Assuntos revisados" mostra "Assuntos indisponíveis no preview" quando nenhuma questão tem Assunto — não alterado (fora do fluxo do aluno; pendente de decisão).

**Testes:** 13 novos em `tests/optional-subject-classification.spec.ts` (blocos "RS": rota real com Supabase em memória e render real do Raio-X/Desempenho com `react-dom/server`): cenários A/B/C, homônimos, múltiplos tópicos, anulada, em branco, legado, gabarito bloqueado, tentativa imediata/oficial, Jornada, Evento liberado/bloqueado e contrato. Validação na retomada: `tsc` PASS, `build` PASS, ESLint dos arquivos afetados sem erros ou diagnóstico novo (12 avisos; HEAD: 13), `git diff --check` PASS, suíte local 788/788 (PLAYWRIGHT_LOCAL_ONLY=1; grep do Git no PATH do processo). A primeira execução teve 787 aprovados e uma falha ambiental por grep ausente; reexecução integral aprovada após ajuste exclusivo do PATH. **Navegador/homologação autenticada: não executada.**

### Migração "Português para Concursos" — EXECUTADA MANUALMENTE E AUDITADA (01/10/2026)

| Etapa | Estado |
|---|---|
| Auditoria prévia (somente leitura, `uphqihoqzwqjzmsimaug`) | Concluída e revalidada antes da execução (último pré-flight 22:49 UTC) |
| Backups | Etapa de preparação (sha256 `d466cdfe…cb8ff`) e pré-execução (sha256 `9ca6d039…02d7`), ambos verificados e idênticos linha a linha |
| Migration | `supabase/migrations/20261001230000_portugues_para_concursos_classification.sql` (md5 `28693048445d0e103a561ca33a4ae474`; somente dados) |
| Teste isolado | 33/33 em PostgreSQL isolado (PGlite 0.5.8 / PG 18.3, em memória) |
| Execução | **Manual, pelo SQL Editor do Supabase, em 01/10/2026 às 22:52:14 UTC** (o `apply_migration` da ferramenta de IA foi recusado pelo controle de permissões) |
| Auditoria pós-execução | Concluída, sem divergências |
| Ledger `supabase_migrations.schema_migrations` | **Não registrada** (execução manual) — decisão: apenas documentar, sem `migration repair` |
| Homologação visual | Pendente |

**Escopo e decisões do usuário:** criar o assunto "Português para Concursos" (id `38b30a5e-78fb-4e25-b9cb-dcc2cfa44e4a`) na disciplina Português (`2e2ef950-faee-4ef6-89c1-d5327aea1800`); mover para ele os 14 tópicos diretos usados (mesmos ids); atribuí-lo às 10 questões ET3916–ET3925 preservando `evaluated_topics`; criar os 10 vínculos em `question_subjects`; excluir o assunto de teste "Teste - Pablo", seu tópico "Bla Bla" e os tópicos diretos sem uso "Azeite de Oliva", "Gaffarinha" e "Teste - Concordância". Somente dados: nenhuma alteração de estrutura, RLS, grants, funções ou triggers; nenhuma mudança em gabaritos, regras de divulgação, Jornadas ou Eventos; nenhuma outra disciplina tocada. Questões sem Assunto continuam tecnicamente permitidas; a correção do resultado do aluno para esse modelo está registrada na seção anterior.

**Fatos comprovados que definem o desenho:** nenhum trigger limpa `evaluated_topics` (a limpeza ao trocar Assunto está só na aplicação: edição em massa e editores — não usar para esse tipo de operação). `trg_questions_sync_topics_on_review` faz upsert de tópicos no escopo da questão ao mudar `subject_id`; por isso a migration move os tópicos **antes** das questões e o rollback devolve os tópicos **antes** de remover o Assunto (ordem invertida comprovadamente cria 14 tópicos duplicados). Nenhuma FK aponta para `topics`. Os registros excluídos só apareciam nas próprias linhas (varredura de todas as colunas texto, JSON e uuid do schema `public`).

**Proteções da migration:** transação única; `set local timezone = 'UTC'`; linhas bloqueadas (`for update`); pré-condições por id e md5 de cada questão/tópico (estado idêntico ao backup), inventário exato, assunto inexistente, ausência de dependências das exclusões e de tentativa `in_progress`; contagem de linhas afetadas em cada passo; pós-condições e md5 antes/depois, na mesma transação, de Simulados, vínculos de Simulado, tentativas, resultados, respostas, alternativas, demais disciplinas e `question_subjects` alheios. Sem `CASCADE` efetivo.

**Auditoria pós-execução (somente leitura, 01/10/2026 ~22:58 UTC):** comparação com o backup de pré-execução por md5 de cada linha e linha a linha via PostgREST, ignorando só `subject_id` e `updated_at` (mudanças previstas):
- 14 tópicos com mesmos ids, nomes, `normalized_name`, `is_active`, `created_at` e disciplina, todos no novo assunto; 10 questões com conteúdo, código e status idênticos, `evaluated_topics` idêntico (md5 agregado `564b6934ce64c51262fb063a8393c5c5`) e o novo assunto; 10 vínculos, um por questão.
- 4 tópicos de teste e "Teste - Pablo" excluídos; sem homônimos recriados, sem duplicatas, sem tópicos diretos remanescentes em Português, sem tópicos órfãos.
- 43 alternativas (gabaritos), vínculos do Simulado, Simulado, Jornada e matrícula idênticos; 2 tentativas, 2 resultados e 20 respostas idênticos ao backup.
- Totais: 3.922 questões (inalterado), tópicos 967 → 963 (−4), 42 assuntos (+1 −1); última atualização fora de Português anterior ao backup.
- Execução única e atômica: assunto, questões e tópicos com o mesmo timestamp `2026-10-01 22:52:14.867633 UTC`; `pg_stat_statements` registra cada instrução da migration concluída exatamente uma vez.

**Erro `relation "_ppc_questions" does not exist` visto no SQL Editor:** as tabelas `_ppc_*` são temporárias (`on commit drop`). O erro veio de uma execução separada, após o `commit`, de trecho que referencia `_ppc_questions` (ex.: o bloco `DO` isolado); essa execução falhou na primeira referência e não alterou dados (comprovado pela auditoria acima). Uma segunda execução completa teria duas chamadas registradas.

**Ledger e reaplicação:** a migration não consta no ledger, como as demais execuções manuais do projeto (o ledger já não espelha os arquivos locais). Por decisão do usuário, não foi feito `migration repair` nem escrita direta no ledger. O comentário "Estado: PREPARADA, NÃO EXECUTADA" no cabeçalho do arquivo reflete a preparação e não é editado, para preservar o arquivo executado (md5 acima). **Não executar o arquivo novamente**: se reaplicado por engano (ex.: `supabase db push`), as pré-condições abortam a transação sem alterar dados (o assunto já existe; os tópicos e questões não estão mais no estado do backup).

**Artefatos fora do repositório** (`D:/Projetos_Software/estudotop-simulados/Backups/2026-10-01-portugues-para-concursos/`, sem dados pessoais): `backup.json` e `pre-execucao/backup.json` (disciplina, assunto de teste, 18 tópicos, 10 questões completas, alternativas, vínculos, Simulado, Jornada; tentativas/resultados/respostas só como id + sha256 da linha), `export-backup.cjs` (somente leitura; `verify` confere hash, contagens e hash por linha), `rollback.sql` (sha256 `22ce837b…94cc`; restaura os excluídos com ids e datas originais; aborta se o novo Assunto tiver sido usado; **não executado**), `teste-local/` (schema reproduzido e roteiro dos 33 testes).

**Impacto nos resultados:** notas, respostas e snapshots não mudam (snapshots não guardam Assunto nem tópico). A apresentação dos resultados, que lê a classificação atual, passa a mostrar "Português para Concursos" para essas questões.

**Observações externas registradas:** durante a preparação o Simulado IBGP passou de 1 para 2 tentativas concluídas e `show_answer_key_on_finish` passou a `true`, por ação externa a esta tarefa; a migration não altera configurações de gabarito.

## Infraestrutura test-only: ambiente de integração seguro concluído (Fase 6B, encerrada em 18/09/2026)

- A infraestrutura de testes de integração construída pelas Fases 6B.1 a 6B.6-F está concluída e validada: guard anti-produção fail-closed (6B.1), admin sintético real (6B.2), fixtures/sessão browser reais (6B.3), isolamento determinístico de IA (6B.4), auditoria e triagem da suíte completa (6B.5), e as correções cirúrgicas de fragilidades/testes desatualizados/fixtures/cleanup do smoke (6B.6-A a 6B.6-E).
- Rerun integral final (Fase 6B.6-F): suíte Playwright completa, 773/773 PASS (100%), zero resíduos temporários, zero chamadas externas reais (OpenAI/Hotmart/Resend/reCAPTCHA), contra o Supabase de teste descartável. Detalhes completos: docs/status-atual.md, entrada da Fase 6B.6-F.
- Cada subsistema mantém sua própria entrada detalhada abaixo (6B.4 e 6B.3); as Fases 6B.1/6B.2/6B.5/6B.6-A a 6B.6-E têm suas entradas apenas em docs/status-atual.md.
- Pendência explícita, fora desta fase (registrada em 17-18/09/2026): integração da branch técnica `reconcile/main-hotmart` com `main` (merge/push/deploy) era uma fase separada, não iniciada. **Fechamento posterior (21/09/2026):** a integração já está em `main` e a Hotmart está homologada em produção — ver seção "Fechamento técnico e homologação de produção (21/09/2026)" no topo deste arquivo e `docs/status-atual.md`.

## Infraestrutura test-only: isolamento de IA (Fase 6B.4, 17/09/2026)

- Ponto único de decisão, código de produção: lib/server/ai/aiProvider.ts. getAiTestMode()/isAiFakeModeActive() só retornam "fake"/"fake-error" quando TEST_AI_MODE tem um desses dois valores E globalThis.__ET_TEST_SUPABASE_ENV_APPROVED__ === true — flag que só tests/helpers/next-test-env.cjs define, e só depois que assertSafeSupabaseTestEnvironment() aprova o processo do servidor Next. Este arquivo nunca importa nada de tests/; produção (que nunca carrega esse preload) nunca ativa o fake por acidente, mesmo com a variável definida.
- requestChatCompletion(payload) substitui, em app/api/admin/questions/import/analyze/route.ts e analyze-batch/route.ts, o fetch direto a api.openai.com; fora do modo fake, comportamento idêntico ao anterior (mesmo endpoint, mesmos headers, mesmo shape `{ ok, status, json }`). fakeDifficultyLevel()/fakeDifficultyLevels(n) (fixo em 3, domínio 1-5) são usados por lib/utils/question-difficulty-ai.ts, cujo cliente OpenAI passou a ser instanciado sob demanda (nunca no carregamento do módulo) para nunca lançar quando OPENAI_API_KEY fica vazia no processo de teste. Não cobertos por esta fase, por não serem atingidos pelos specs de import-ai/question-bank: explain, generate-ai, [id]/variations, [id]/detect-evaluated-topics, exam-analyses/*.
- Defesa contra escape de rede: tests/helpers/next-test-env.cjs substitui o fetch global do processo do servidor para lançar antes de qualquer requisição real a *.openai.com quando TEST_AI_MODE está ativo — não depende de page.route() (não intercepta fetch feito pelo servidor Next). TEST_AI_MODE entra no allowlist de tests/helpers/supabase-test-environment.cjs (aceito em .env.test.local, repassado ao servidor Next por createNextTestEnvironment) sem participar da checagem de identidade do projeto Supabase.
- Verificação local sem rede: npm run test:ai-fake-unit (12 casos: guard antes da ativação, produção/default inalterados, estrutura fake válida com gabarito, dificuldade fake no domínio 1-5, erro simulado sem fetch, chamada real preservada fora do modo fake, sem necessidade de OPENAI_API_KEY, mensagem de erro sem segredos, determinismo). Guard: 48 casos (4 novos desta fase). Smoke real autorizado: scripts/smoke-test-ai-fake.cjs (npm run test:ai-fake:smoke) executa analyze-batch/route.ts real em processo com TEST_AI_MODE=fake, Auth real do admin sintético e leitura real restrita a exam_boards/questions/question_alternatives/profiles/auth.user; fixture mínima por runId (test-domain-fixtures.cjs) fornece a banca. Detalhes de execução, validações e pendências: docs/status-atual.md, entrada da Fase 6B.4.

## Infraestrutura test-only: fixtures e browser (Fase 6B.3, 17/09/2026)

- tests/helpers/test-domain-fixtures.cjs: createTestDomainFixtures(runId), create e cleanup. Disciplina/assunto/banca/questao/vinculo/duas alternativas, nomes sinteticos, IDs estaveis por run, ledger em memoria e remocao estritamente por IDs e propriedade. Guard antes de cada operacao; reaproveitamento e cleanup idempotentes. Dificuldade explicita e evaluated_topics vazio evitam IA e criacao de topicos.
- tests/helpers/test-browser-auth.cjs: prepareTestBrowserState, login normal pelo SDK SSR com anon/publishable, usuario/profile validados e cookies reais para servidor local. Estado gravado somente em test-results/browser-auth/admin.json ignorado; sem service role no browser. Nao altera usuario/profile nem cria outro admin.
- playwright.preview.config.ts + tests/question-bank/admin-preview.smoke.spec.ts: npm run test:preview executa apenas smoke de /disciplinas e preview, confirma conteudo sintetico e redirecionamento sem cookies, fecha browser e limpa fixtures em finally. tests/helpers/preview-test-env.cjs conserva preload anti-dotenv e limita fetch a Supabase autorizado/loopback. Traces, video e screenshots desativados.
- npm run test:fixtures-unit executa tests/helpers/test-domain-browser.test.cjs (10 casos locais sem rede); guard e auth continuam com 44 e 21 casos. Efeitos automaticos de question_code_pool/sequence explicitamente autorizados, nunca manipulados manualmente; logs inevitaveis e admin persistente sao preservados. Detalhes de execucao/cleanup em docs/status-atual.md.

## Infraestrutura test-only: admin sintetico (Fase 6B.2, 17/09/2026)

- Configuracao: .env.test.example documenta TEST_ADMIN_EMAIL/TEST_ADMIN_PASSWORD; somente .env.test.local ignorado ou variaveis explicitas do processo podem conter valores reais. O guard das seis variaveis Supabase permanece obrigatorio antes de Auth Admin e login; os dois campos novos nao sao enviados ao Next.
- Provisionamento explicito e idempotente: scripts/setup-test-admin.cjs (npm run test:admin:setup), somente auth.users e public.profiles (full_name sintetico exigido por NOT NULL). Fixture persistente exclusiva do projeto descartavel, sem aluno/professor ou outros dados de dominio; nao executa ao importar modulo. Usuario existente deve ter a senha local configurada; nao ha reset automatico de senha.
- Autenticacao central: tests/helpers/test-admin-auth.cjs, getTestAdminAccessToken/getTestAdminAuthHeaders. Login normal com anon key, token de usuario distinto de anon/service role, cache em memoria ate 60 segundos antes da expiracao e invalidacao por mudanca do conjunto de configuracao. Nao grava sessao, nao loga tokens e nao fornece service role ao browser.
- Consumidores HTTP: adminRequest/postJson em tests/master-registrations/helpers.ts e chamadas GET/DELETE/PATCH nos specs de cadastros/questoes; import-ai utiliza postJson. Rotas da aplicacao e requireAdmin nao foram alterados. Playwright de integracao nao guarda traces autenticados.
- Smoke explicito: scripts/smoke-test-admin.cjs (npm run test:admin:smoke), handler GET de busca de bancas e requireAdmin reais, logger em memoria para impedir escrita de auditoria fora do escopo. Esperado 401 sem Bearer, 401 com token invalido, 200 com admin; sem fixture de dominio. Nao provisiona automaticamente. Testes locais sem rede: npm run test:auth-unit; regressao do guard: npm run test:guard.
- Preview exige cookies/sessao browser e permanece pendente. Status de execucao remota, validacoes e bloqueios: entrada da Fase 6B.2 em docs/status-atual.md. Nenhum segredo, UUID ou identificador de usuario e documentado.

## Infraestrutura test-only: protecao Supabase (Fase 6B.1, 17/09/2026)

- Fonte central: tests/helpers/supabase-test-environment.cjs. assertSafeSupabaseTestEnvironment compara o conjunto efetivo com TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY e TEST_SUPABASE_SERVICE_ROLE_KEY; loadSafeSupabaseTestEnvironment le somente .env.test.local, aceita apenas as seis variaveis Supabase e recusa conflitos herdados antes de alterar o ambiente. Nenhum cliente/rede e criado pelo guard.
- Consumidores: playwright.config.ts e tests/master-registrations/helpers.ts (tres specs de integracao). createNextTestEnvironment limpa variaveis herdadas fora da lista permitida; tests/helpers/next-test-env.cjs impede o Next 16.2.4 de carregar outros arquivos dotenv, inclusive em workers e recargas. Revalidar esse contrato ao atualizar Next. Servidor existente nunca e reutilizado.
- Configuracao futura: preencher .env.test.local a partir de .env.test.example com os dois conjuntos correspondentes do projeto descartavel. Nao copiar .env.local. Alternativamente fornecer as seis variaveis explicitamente no processo. Nunca fornecer o projeto operacional como TEST_SUPABASE_*. Nenhuma credencial real fica no Git.
- Verificacao local: npm run test:guard usa node:test, fixtures ficticias e mocks de filesystem, sem Playwright, banco ou rede. Requer Node com node:util.parseEnv (20.12+; validado com Node 24). Para os 33 specs locais, definir PLAYWRIGHT_LOCAL_ONLY=1 no processo do runner; nao carrega env de teste nem inicia servidor. O modo padrao falha fechado sem autorizacao explicita.
- Fora do escopo: autenticacao HTTP/browser, usuarios, fixtures, mocks OpenAI, execucao integrada e scripts de homologacao Hotmart. Nenhuma migration. Estado e limites: docs/status-atual.md, entrada da Fase 6B.1.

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

## Sistema oficial de interfaces

O EstudoTOP possui exatamente duas bases visuais: **Dark Premium** (`.et-interface-dark`) e **Clean Premium** (`.et-interface-clean`). A fonte da verdade é `app/globals.css`; `AppShell.tsx` declara a base dos shells e `PageBackground.tsx` a aplica em páginas administrativas. `.et-admin-dark-*`, `.et-admin-clean-content`, `.student-theme` e `.teacher-theme` permanecem como aliases e camadas de compatibilidade. Contrato completo: `docs/Sprint-interface-grafica.md`.


### Acabamento editorial Admin Clean - 07/09/2026

Fonte central: app/globals.css, escopo et-admin-clean-content. PageBackground variant=light ativa et-clean-page/container; PageHeader e PremiumCard light herdam hero, titulos e superficies. Campos, botoes, editor, alternativas, metadados, metricas e topicos usam a familia semantica et-clean-*. Consumidores: /questoes/importar, /questoes/nova, /questoes/gerar-ia e fullscreen de criacao manual em lote do Simulado; importacao contextual herda a mesma rota. Tokens --et-interface-* sao reutilizados; --et-clean-* concentram bordas, glows, sombras, canvas e raios complementares. Nao aplicar essa camada ao Aluno/Professor nem aos cards Dark vinculados a simulados. Contrato, arquivos, medidas e limites de validacao: docs/Sprint-interface-grafica.md, secao de 07/09/2026.


### Metadados e topicos Admin Clean - refinamento de 07/09/2026

Distribuicao semantica central em globals.css: et-clean-metadata-grid/fields e et-clean-meta-year/board/agency/subjects/compact. Ordem do importador: Tipo, Banca, Orgao, Ano, Assuntos, Dificuldade. Campos textuais expansivos e curtos compactos; quebra por largura do bloco. Valores desktop em Inter 13px/500, sem herdar tracking dos labels. et-clean-topics-panel/label e tokens --et-clean-topics-surface/border/shadow refinam somente o azul tecnico dos topicos. Contrato e validacoes: docs/Sprint-interface-grafica.md, ajuste cirurgico de 07/09/2026. Escopo exclusivo et-admin-clean-content, sem alteracao funcional.

**Projeto:** EstudoTOP Simulados  
**Arquivo:** `docs/INDICE_FUNCOES_SISTEMA.md`  
**Status:** versão inicial — mapa funcional para manutenção  
**Objetivo:** orientar qualquer alteração futura no sistema, indicando onde cada função aparece, quais arquivos são impactados, quais regras devem ser preservadas e quais áreas precisam ser testadas.

---

## 0. REGRA OFICIAL DE MANUTENÇÃO

Antes de alterar qualquer recurso do sistema:

1. Consultar este índice.
2. Identificar todas as telas, componentes e APIs relacionadas ao recurso.
3. Alterar somente os arquivos necessários.
4. Evitar corrigir uma tela isolada quando o mesmo comportamento existe em outras telas.
5. Validar a sintaxe e o pacote final.
6. Atualizar este arquivo sempre que uma função for criada, alterada, removida, movida ou padronizada.
7. Sempre que for enviado um ZIP com alterações no sistema, enviar também a pasta `docs/` com este arquivo atualizado.

Regra prática:

> Se uma função aparece em mais de uma tela, ela deve ser tratada como função compartilhada, mesmo que hoje esteja duplicada no código.

---

## 0.1 GOVERNANÇA TÉCNICA OFICIAL

**Função:** definir as normas permanentes para desenvolvimento, documentação, versionamento, banco de dados, assets, Sprints e deploy do EstudoTOP Simulados.

**Diretório oficial:** `docs/`

**Regra de precedência:** em caso de conflito entre instruções antigas, documentos de Sprint, práticas informais ou histórico de conversas, prevalece `docs/00-CONSTITUICAO-TECNICA.md` e, em seguida, a política especializada aplicável.

### Documentos oficiais

| Documento | Função |
|---|---|
| `docs/00-CONSTITUICAO-TECNICA.md` | Autoridade máxima da governança técnica; define princípios, fontes oficiais e o Estado Oficial do Projeto. |
| `docs/01-POLITICA-GIT.md` | Regras oficiais de versionamento para alterações por ZIP, Codex e Claude Code, incluindo commit, push e rastreabilidade. |
| `docs/02-POLITICA-MIGRATIONS.md` | Normas para banco e migrations; define `supabase/migrations/` como único diretório oficial para novas migrations. |
| `docs/03-POLITICA-ASSETS.md` | Organização dos recursos visuais; define `public/` como única estrutura oficial de assets usados em runtime. |
| `docs/04-POLITICA-DESENVOLVIMENTO.md` | Fluxo oficial de desenvolvimento, incluindo as 10 etapas obrigatórias de toda Sprint e a regra de alterações cirúrgicas. |
| `docs/05-POLITICA-DOCUMENTACAO.md` | Normas para criação, atualização e organização da documentação técnica e do índice funcional. |
| `docs/06-POLITICA-DEPLOY.md` | Processo oficial de homologação, publicação, segurança, monitoramento e rollback. |
| `docs/07-CHECKLIST-SPRINT.md` | Checklist obrigatório para encerramento de qualquer Sprint. |
| `docs/08-CHECKLIST-DEPLOY.md` | Checklist obrigatório antes, durante e depois de qualquer deploy. |

### Fontes oficiais consolidadas

- **Código:** raiz oficial do projeto em `Sistema/`.
- **Assets públicos:** `public/`.
- **Novas migrations:** `supabase/migrations/`.
- **Documentação:** `docs/`.
- **Índice funcional:** `docs/INDICE_FUNCOES_SISTEMA.md`.
- **Banco operacional:** projeto Supabase atualmente utilizado pelo sistema.

### Regras de manutenção

- Toda pessoa ou ferramenta de IA deve consultar a Constituição, a política especializada e este índice antes de alterar o projeto.
- Documento aprovado permanece estável e só deve ser alterado quando surgir uma mudança permanente na regra correspondente.
- Código e documentação devem evoluir juntos.
- Toda Sprint deve informar explicitamente se criou ou alterou migration.
- Commit, push, migration e deploy exigem os níveis de autorização definidos nas políticas oficiais.

### Consolidações realizadas (2026-07-10)

- O SQL avulso `performance-indexes.sql` (raiz do projeto) foi convertido na migration oficial `supabase/migrations/20260710120000_add_question_performance_indexes.sql` (índices de performance do módulo de questões: listagem administrativa, classify-difficulty e detecção de duplicatas por fingerprint) e removido da raiz. Dois índices de `question_subjects` do arquivo original foram omitidos por redundância com `question_subjects_question_id_idx` e `question_subjects_subject_id_idx`, já existentes no banco operacional. **A migration ainda NÃO foi executada; sua execução depende de autorização explícita (MIG-012).**

### Sprint Segurança do Banco — migrations preparadas (2026-07-10)

Correções dos quatro bloqueadores críticos de segurança identificados na auditoria de produção, preparadas como migrations oficiais em `supabase/migrations/`:

| Migration | Bloqueador corrigido |
|---|---|
| `20260710124000_restrict_admin_update_auth_user_email.sql` | RPC `admin_update_auth_user_email` executável por PUBLIC/anon/authenticated (account takeover); passa a ser exclusiva de `service_role`. A RPC não possui consumidores no código atual — a alteração de e-mail usa `auth.admin.updateUserById`. |
| `20260710124100_protect_exam_contests_and_positions.sql` | Policies `USING true` e grants de anon/authenticated em `exam_contests` e `exam_positions`; tabelas passam a ser acessíveis apenas via service role (APIs `/api/admin/exam-contests` e `/api/admin/exam-positions`, protegidas por `requireAdmin`). |
| `20260710124200_protect_question_alternatives_answer_key.sql` | Exposição pública de `question_alternatives.is_correct` (gabarito); remove a policy pública de SELECT e os grants de anon/authenticated. Nenhum cliente browser consulta a tabela — alternativas chegam ao aluno somente por `/api/student/**`. |

**Atualização 2026-07-10:** as três migrations foram **executadas manualmente no SQL Editor do Supabase** (ordem 124000 → 124100 → 124200) e **revalidadas por SELECT em catálogos**: ACLs finais `{postgres, service_role}` na função e nas três tabelas, policies abertas removidas, policy administrativa `is_admin()` preservada em `question_alternatives`. **Os quatro bloqueadores críticos estão encerrados; banco pronto para preview.** Produção segue pendente de homologação (DEP-003/DEP-012) e dos objetos funcionais ausentes (`student_help_messages`, `profile-avatars`). As versões não constam no ledger `supabase_migrations.schema_migrations` (execução manual não registra; ver `docs/status-atual.md`).

---

## 1. ARQUIVOS GLOBAIS DO SISTEMA

### 1.0.1 Assets públicos estáticos

- `public/` é a única pasta de assets estáticos servida pelo Next.js.
- URLs `/images/...` resolvem arquivos em `public/images/...`.
- URLs `/jornadas/...` resolvem arquivos em `public/jornadas/...`.
- A estrutura incorreta `app/public` foi removida.
- O header específico da tela Nova Jornada fica em `public/jornadas/page/header-bg.webp` e é servido por `/jornadas/page/header-bg.webp`.

### 1.0 Tipografia e escala de fonte (padronizada 2026-06-04)

**Arquivo principal:** `app/globals.css`

**Fonte oficial global:** Inter em todo o sistema, carregada uma única vez por `next/font` em `app/layout.tsx`. O `body` e o token Tailwind `--font-sans` usam `--font-estudotop-inter`; Admin, autenticação, Aluno, Professor, execução, resultados, páginas públicas, modais, impressão e relatórios não possuem exceção tipográfica.

**Escala tipográfica — hierarquia oficial:**

| Uso | Classe Tailwind | CSS |
|---|---|---|
| H1 de página | `text-2xl font-semibold tracking-tight` | 24px / 600 / -0.6px |
| H2 de seção | `text-lg font-semibold tracking-tight` | 18px / 600 / -0.45px |
| Label uppercase | `text-[10px] font-black tracking-widest uppercase` | 10px / 900 / 1.2px |
| Corpo principal | `text-base font-normal` | 16px / 400 |
| Corpo secundário | `text-sm font-normal` | 14px / 400 |
| Texto auxiliar | `text-xs font-normal` | 12px / 400 |
| Botão primário | `text-sm font-bold` | 14px / 700 |
| Botão secundário | `text-sm font-semibold` | 14px / 600 |
| Valor de destaque | `text-sm font-bold` | 14px / 700 |
| Número de métrica (cards) | `text-3xl font-black` | 30px / 900 (display) |

**Classes utilitárias CSS** (definidas em `globals.css` como `.et-h1`, `.et-h2`, `.et-label`, `.et-btn-primary`, `.et-btn-secondary`, `.et-value`, `.et-muted`, `.et-nav-label`): usam `!important` implícito por especificidade — válidas como alternativa para padronizar sem alterar classes Tailwind no JSX.

**Camada tipográfica premium global (2026-08-25, revisada):** `app/layout.tsx` carrega Inter por `next/font` e a aplica no `body`, tornando a fonte independente de shell, papel ou rota. `app/globals.css` mantém os utilitários semânticos `et-student-*`/`et-teacher-*` e a escala oficial de 14/20 peso 400 para texto, 18/28 peso 600 para subtítulos, 24/32 peso 600 para títulos laranja e H1 fluido 28–32px peso 700. `font-black`/`font-extrabold` são normalizados globalmente para o peso seguro 700.

**Cobertura de modais e instruções:** todo conteúdo herda Inter diretamente do `body`, incluindo Admin, autenticação, Ajuda, Perfil, Jornadas, Eventos, execução, resultados e overlays. `PremiumModal` usa `font-sans`, ligado ao mesmo token global, sem inspeção de rota e sem exceções.

**PDFs e saídas independentes do DOM:** `public/fonts/Inter.ttf` contém a fonte variável oficial e `public/fonts/Inter-OFL.txt` preserva sua licença SIL OFL. `SimuladoPdfReport`, `simulado-result-pdf` e `student-notes-pdf` registram Inter nos pesos 400/700 no React PDF (**limitação comprovada em 2026-10-09:** como os dois pesos apontam para a `Inter.ttf` variável e o React PDF não aplica eixos de variação, o peso 700 é renderizado como 400 — não há negrito real nesses PDFs; não corrigido, fora de escopo. O PDF do Raio-X usa `Inter-Regular.ttf`/`Inter-Bold.ttf` estáticas numa família própria, ver §18.5); os geradores PDF binários legados também declaram Inter nos recursos tipográficos. Impressão, apresentação, página pública por token, relatórios HTML e templates de e-mail também declaram Inter como primeira família. Permanecem apenas fallbacks funcionais de glifos para emoji e fonte monoespaçada em blocos de código, sem constituírem exceções à tipografia da interface.

**Arquivos já corrigidos (2026-06-04):**
- `app/admin/raio-x-provas/nova/page-client.tsx` — H1 `text-3xl font-black md:text-4xl` → `text-2xl font-semibold`
- `app/admin/alunos/page-client.tsx` — H1 `text-3xl font-bold` → `text-2xl font-semibold`
- `app/admin/alunos/novo/page.tsx` — H1 `text-3xl font-bold` → `text-2xl font-semibold`
- `app/admin/alunos/[id]/page-client.tsx` — H1 `text-3xl font-bold` → `text-2xl font-semibold`
- `app/questoes/page-client.tsx` — H1 `text-2xl font-bold md:text-4xl` → `text-2xl font-semibold`
- `app/simulados/[id]/editar/page-client.tsx` — H1 `text-3xl font-black md:text-4xl` → `text-2xl font-semibold`
- `app/simulados/components/SimuladoShell.tsx` — H1 modo dark `font-black md:text-4xl` → `font-semibold` (sem md:text-4xl)

**Regra:** nunca usar `text-3xl`, `text-4xl`, `text-5xl` ou `font-black` / `font-extrabold` em títulos H1 de página. Esses pesos/tamanhos são reservados para números de display em cards de métricas.

---

### 1.1 Layout, shell, navegação e footer

**Função:** estrutura global do sistema autenticado, menu lateral, topo, área principal e rodapé.

**Arquivos envolvidos:**

- `app/layout.tsx`
- `app/components/AppShell.tsx`
- `app/components/Header.tsx`
- `app/components/Sidebar.tsx`
- `app/components/MobileSidebar.tsx`
- `app/globals.css`

**Regras de manutenção:**

- Alterações de tonalidade global, sidebar, header, footer e fundo principal devem começar por esses arquivos.
- Se o footer ficar com tonalidade diferente da página, verificar primeiro `AppShell.tsx` e depois `globals.css`.
- Se a barra de rolagem da sidebar ficar grosseira, verificar `Sidebar.tsx`, `AppShell.tsx` e `globals.css`.
- Não alterar rotas do menu sem revisar `Sidebar.tsx` e `MobileSidebar.tsx`.
- **`isActive` no Sidebar:** a função usa `pathname === path || pathname.startsWith(path + "/")`. Para rotas pai (ex: `/admin/alunos`) que têm subrotas filhas com item próprio no menu (ex: `/admin/alunos/novo`), usar `isActive("/admin/alunos") && pathname !== "/admin/alunos/novo"` para evitar que o item pai fique ativo na página filha. Padrão já aplicado em: Jornadas, Alunos.
- **Ramo administrativo dark (atualizado 2026-08-27):** a antiga seleção visual por `isDarkPremiumRoute` foi eliminada. Depois dos retornos exclusivos de Professor e Aluno, o ramo restante autenticado é o Admin e sempre renderiza shell `bg-[#03070D]`, conteúdo `et-admin-dark-content` e footer `border-white/[0.08] bg-[#0B111C]/90`. Assim, home administrativa, Alunos, Jornadas, Eventos, Professores, Configurações, Logs, Ajuda, Raio-X, Simulados, Questões, Disciplinas, Assuntos, Tópicos e Bancas não dependem de cadastro manual de pathname para receber o tema.
- **Canvas dark premium unificado (2026-08-27):** depois dos ramos exclusivos de Aluno e Professor, todo o ramo administrativo do `AppShell` recebe obrigatoriamente `et-admin-dark-content`, sem manutenção de listas ou exceções por pathname. O canvas reutiliza os valores reais de `/admin/jornadas/[id]` (`#010308`, `#030711`, glow laranja `rgba(249,115,22,.055)` e seleção laranja sutil), neutraliza o background conflitante do wrapper raiz e harmoniza superfícies, bordas, textos, campos e botões. A família oficial reutilizável é formada por `et-admin-dark-page`, `et-admin-dark-bg`, `et-admin-dark-hero`, `et-admin-dark-panel`, `et-admin-dark-card`, `et-admin-dark-card-strong`, `et-admin-dark-button-*`, `et-admin-dark-input/select/textarea` e `et-admin-dark-progress-*`; a família paralela legada `et-dark-admin-page` foi removida. Rotas de foco que deliberadamente não montam o shell — execução/preview funcional, impressão e relatório isolado — preservam o layout especializado; área do aluno, professor e páginas públicas não são consumidoras.
- **Rotas de foco (`isFocusRoute`, atualizado em 30/12/2026):** renderizam sem sidebar, header e `.et-admin-dark-content`. Inclui os dois previews de Simulado: `/simulados/[id]/preview` e `/professor/eventos/[id]/preview`. Detalhes: `docs/Sprint-evento-de-simulado.md`, 30/12/2026.
- **Componentes-base do Admin:** `PageHeader` e `PremiumCard` adotam `jornada` como variante padrão; `MetricCard` reproduz diretamente o card compacto da referência (superfície `#040A12/90`, borda `.065`, ícone Lucide em caixa de gradiente 40px, label 10px, valor 20px e descrição 12px). A camada do shell normaliza também a geometria e os acabamentos dark/laranja do `PremiumButton` apenas dentro do Admin.
- **Cobertura visual completa:** `et-admin-dark-content` normaliza, dentro do ramo Admin, superfícies claras residuais, rings, textos, campos, selects e opções, estados de foco, tabelas completas (head, body, zebra e hover), botões e suavização tipográfica. `PageHeader` e `PremiumCard` usam literalmente o painel `#040A12/92`, borda `white/[.065]`, raio 24px, sombra e glow radial laranja da referência — não existe tema azul paralelo nesses componentes.
- **Aplicação concreta em Alunos:** `/admin/alunos` e `/admin/alunos/[id]` utilizam o mesmo canvas em camadas, grade de `.045`, hero `#040A12/92`, cards `#040A12/90`, bordas `white/[.065]`, sombras e composição métrica compacta da referência de Jornada (Lucide 20px, caixa em gradiente 40px, label 10px, valor 20px e descrição 12px). O detalhe individual deixou de declarar canvas, gradientes e cards azuis próprios; nenhuma regra de filtro, busca, edição, atribuição, status, paginação ou acesso foi alterada.
- **Composição e fullscreen Dark (corrigido em 2026-09-02):** o shell neutraliza exclusivamente o background do filho direto que declara `.et-admin-dark-page`. A normalização não alcança mais todo `main`/`div` descendente, preservando backgrounds legítimos de fullscreens, overlays, drawers, painéis fixos e camadas decorativas. Modais mantêm backdrop translúcido intencional; fullscreens de trabalho usam superfície opaca, viewport integral e rolagem própria contida. Contrato completo em `docs/Sprint-interface-grafica.md`.
- **Glows e visualizações:** caixas de ícone usam obrigatoriamente `et-admin-dark-icon-box` com variações semânticas laranja, ciano, verde, vermelho e roxo. O token ilumina a borda, o halo da caixa e o próprio traço do SVG via `drop-shadow`; caixas Lucide em gradiente existentes dentro do Admin também são alcançadas globalmente. Gráficos e barras reutilizam `et-admin-dark-chart`, `et-admin-dark-chart-bar` e `et-admin-dark-progress-*`. No Recharts, grid, labels e tooltip são normalizados e o glow cobre barras, retângulos, áreas, curvas, linhas, pontos e símbolos; gráficos SVG próprios podem declarar `data-admin-chart` para consumir o mesmo acabamento. Cor semântica local continua permitida somente para comunicar estado funcional, sem substituir ou desligar os efeitos globais.
- **Footer da área do aluno (adicionado 2026-07-12):** o ramo compartilhado de aluno no `AppShell.tsx` renderiza um rodapé claro após o conteúdo, com fundo `#faf8f5`, cartão branco translúcido, borda slate e identificação institucional em laranja. Ele aparece nas páginas comuns da área do aluno; rotas de execução e resultado que usam layout focado continuam sem o shell global.
- **Regra para páginas novas:** páginas administrativas comuns devem montar o `AppShell` e reutilizar `PageHeader`, `PremiumCard`, `MetricCard`, `PremiumInput`, `PremiumSelect`, `PremiumTable` e `PremiumButton`; não criar canvas, paleta ou tema dark paralelo. Apenas rotas funcionalmente focadas que já bypassam o shell podem manter layout próprio.
- **Proibição de sobrescrita local:** páginas do Admin não devem declarar uma segunda paleta, glow, sombra, tipografia ou tratamento de chart para reproduzir o design institucional. Variações locais são aceitas apenas quando representam estado funcional real; a base visual deve vir de `et-admin-dark-content`, dos componentes compartilhados e da família `et-admin-dark-*`.
- **"Ajuda" reexibida no menu do aluno (atualizado em 2026-08-17):** o item `Ajuda` aparece novamente no menu superior desktop (`lg+`) pela implementação original em `app/components/Header.tsx`: `DesktopNavItem` chama `onOpenHelp`, conectado pelo `AppShell` ao estado que monta `HelpCenterModal`, sem mudança de rota. `SHOW_STUDENT_HELP_MENU = true` controla o item; o sininho permanece oculto separadamente por `SHOW_STUDENT_HELP_NOTIFICATIONS = false`. APIs, tickets, notificações e painel `/admin/ajuda` não foram alterados.
- **Rótulos compactos no menu superior do aluno (2026-07-17):** no header desktop, os itens foram abreviados para `Meu Painel`, `Jornadas`, `Simulados`, `Anotações` e `Resultados`, preservando ícones, rotas e estados ativos. A redução diminui a largura mínima ocupada pela navegação em notebooks.
- **Responsividade do menu superior do aluno (atualizada 2026-07-17):** abaixo de `lg` permanece o header compacto; entre `lg` e `xl` (1024–1279px), logo/controles ficam na primeira linha e a navegação completa ocupa uma segunda linha; a partir de `xl` (1280px), o header fica em **uma única linha compacta** (92px) e, a partir de `2xl`, volta à composição de uma linha grande (112px). O `AppShell` acompanha as alturas de 88/136/92/112px para manter conteúdo e footer corretos. Ver seção 1.2.
- **Modal explicativo inicial responsivo (2026-07-17):** `StudentJourneyExplainerModal` não força mais altura mínima de 760px em notebooks. O card respeita `100dvh`, possui rolagem interna de contingência e separa ilustração panorâmica de título/descrição em HTML; usa composição horizontal em desktop/notebook e vertical em tablet/celular, mantendo cabeçalho, fechar, setas e paginação acessíveis em 1366×768 e em viewports menores.


**Checklist de teste:**

- [ ] Página inicial/admin carrega com sidebar.
- [ ] Menu lateral desktop funciona.
- [ ] Menu mobile funciona.
- [ ] Footer mantém o mesmo fundo externo da página.
- [ ] Páginas claras não foram escurecidas por engano.
- [ ] Páginas escuras continuam com fundo premium.

---

### 1.2 Responsividade premium para notebooks 1366px (2026-07-17)

**Função:** camada de densidade visual para telas de notebook, ativa apenas na faixa `@media screen and (min-width: 1024px) and (max-width: 1366px)`, preservando o visual premium em telas maiores, tablets e mobile.

**Arquivos envolvidos:**

- `app/globals.css` — bloco final "RESPONSIVIDADE PREMIUM PARA NOTEBOOK (1024px–1366px)" com todas as regras.
- `app/components/AppShell.tsx` — aplica `et-admin-sidebar-slot` no wrapper da sidebar admin e `et-laptop-density` nos `<main>` do shell admin e do aluno.
- `app/simulados/[id]/preview/page-client.tsx`, `app/meus-simulados/[id]/page-client.tsx`, `app/meus-simulados/[id]/resultado/page-client.tsx` — rotas de foco (fora do shell) que aplicam `et-laptop-density` no próprio container raiz.

**Como funciona:**

- `.et-admin-sidebar-slot aside` — reduz a largura da sidebar admin de 288px (`w-72`) para 256px apenas na faixa de notebook, sem alterar `Sidebar.tsx` (arquivo protegido, não modificado).
- `.et-laptop-density` — reduz somente os espaçamentos de maior escala dentro da área de conteúdo: `p-10`→28px, `p-8`→24px, `p-16`→40px, `px-10`/`py-10`→28px, `px-8`→24px, `py-12`→32px, `gap-10`/`gap-9`→24px, `gap-8`→20px. Como a família oficial `.et-admin-dark-*`, sua regra não-camada em `globals.css` vence as utilities do Tailwind v4.
- O modificador `screen` na media query garante que impressão e PDFs não sejam afetados.

**Header da Área do Aluno em uma linha (2026-07-17):**

- A partir de `xl` (1280px), o header desktop do aluno usa **uma única linha compacta de 92px** (logo 52px, itens de menu `h-[46px]`/`text-[13.5px]`, TopCoins 38px, avatar 34px, Sair 44px), tudo via classes Tailwind responsivas em `Header.tsx`; em `2xl` (1536px+) volta à composição de uma linha grande de 112px já existente.
- A composição de **duas linhas (136px)** permanece apenas como fallback entre `lg` (1024px) e `xl` (1280px), onde uma linha única não cabe com legibilidade.
- O `AppShell` acompanha as alturas: 88px (< lg), 136px (lg–xl), **92px (xl–2xl)** e 112px (2xl+) no `min-h` do conteúdo do aluno.
- Em 1366px o header **não pode quebrar em duas linhas** — testar essa resolução antes de mexer no header do aluno.

**Tela de execução do simulado em notebook (2026-07-17):**

- Dentro da faixa 1024–1366px, `app/meus-simulados/[id]/page-client.tsx` usa as classes `et-laptop-exam-*` (definidas no bloco de banda do `globals.css`, inertes fora da faixa): `et-laptop-exam-topbar` (header da prova com 96px de altura mínima e paddings menores), `et-laptop-exam-badge` (escudo 56px), `et-laptop-exam-title` (título 20px, sem `truncate` e com quebra natural), `et-laptop-exam-stat` (cards com 58px de altura, ícones lucide 26px e valores 16px) e `et-laptop-exam-grid` (coluna lateral 310px → 284px, aplicada só fora do modo foco).
- `et-laptop-exam-heading` ocupa o espaço flexível e mantém `min-width: 0`; `et-laptop-exam-stats` é uma faixa `nowrap` com gap de 10px. Tempo decorrido/restante usam 132px cada e Progresso usa 190px, impedindo que um card caia sozinho para uma segunda linha. Fora da faixa, as larguras-base também foram reduzidas e o título usa escala responsiva menor (21–26px), preservando o nome completo.
- Título, status, tempo decorrido, tempo restante, progresso, mapa da prova, modo foco e recursos de apoio são preservados — apenas a densidade muda.

**Regras de manutenção:**

- Não usar `zoom` nem `transform: scale(...)` para densidade — apenas esta camada.
- Não reduzir a escala tipográfica oficial (seção 1.0) por causa de notebook.
- Nova rota de foco (renderizada sem o AppShell) que precise da densidade de notebook deve adicionar `et-laptop-density` ao seu container raiz.
- Paddings com prefixo responsivo (`md:p-7`, `xl:px-8` etc.) não são atingidos pela camada — se uma tela ficar densa demais em 1366px, preferir ajustar as classes da própria tela.
- Testar 1366×768 antes de entregar alterações visuais amplas; nada pode quebrar em 1920/1536/1440/1280/1024/768/mobile.

**Checklist de teste:**

- [ ] Em 1366px: sidebar admin com 256px e conteúdo sem aperto.
- [ ] Em 1366px: cards, heroes e grids com paddings/gaps reduzidos, visual premium preservado.
- [ ] Em ≥1440px: nenhum efeito da camada (espaçamentos originais).
- [ ] Em ≤1023px e mobile: nenhum efeito da camada.
- [ ] Impressão da prévia de simulado e PDFs inalterados.

---

## 2. SISTEMA VISUAL / INTERFACES

### 2.0 Página de Login (`/login`)

**Função:** tela pública de acesso, com autenticação via `supabase.auth.signInWithPassword`, redirecionamento por role (`/dashboard` admin, `/aluno` estudante), tratamento de `must_change_password` (→ `/alterar-senha`) e de perfis inativos/bloqueados, e log de eventos via `/api/system/security-event`.

**Bloqueio explícito (2026-07-13):** para perfis de aluno, o login consulta `students.status` antes de encaminhar ao fluxo de primeiro acesso. Quando o status é `blocked`, encerra imediatamente a sessão recém-criada e informa: “Seu cadastro está bloqueado em nosso sistema. Por isso, seu acesso não é possível.” A verificação também permanece no tratamento de perfil inativo, cobrindo inconsistências entre `students.status` e `profiles.is_active`.

**Arquivo único:** `app/login/page.tsx` (client component autossuficiente; sem AppShell/Sidebar/Header).

**Estrutura visual (Sprint Login 2026-07-11):** duas colunas — esquerda institucional (gradiente laranja) com a logo oficial `public/images/Logo 04 -transp.png` renderizada via `next/image` (o nome com espaços funciona; o otimizador `/_next/image` foi validado), frase "Simulados com cara de aprovação." e card escuro "Correção + Resultado + Diagnóstico = Aprovação"; direita com o formulário ("Entrar no sistema", e-mail, senha, Entrar, links `/esqueci-senha` e `/cadastro`). No mobile as colunas empilham (institucional primeiro) — a coluna esquerda deixou de ser `hidden` em telas pequenas. Lógica de autenticação, redirecionamentos e links inalterados.

### 2.1 Interface escura de Questões (implementada)

**Função:** visual dark premium do Banco de Questões, filtros, cards de questões, seleção em massa e dashboard estatística.

**Status:** ✅ Interface dark aplicada em 2026-05-28.

**Arquivos principais:**

- `app/questoes/page-client.tsx`
- `app/questoes/page.tsx`
- `app/components/questions/SubjectMultiSelect.tsx`
- `app/components/questions/RichTextEditor.tsx`
- `app/components/ui/SelectionGhostBar.tsx`
- `app/components/ui/PremiumModal.tsx`
- `app/components/ui/PremiumButton.tsx`

**Padrão de tokens:**

- O arquivo `page-client.tsx` define um `const darkCard` local (dentro do componente `QuestoesClient`) que substitui o uso do `qCard` de `lib/ui/question-tokens.ts`.
- Os componentes globais (`PageBackground`, `PageHeader`, `PremiumCard`, `PremiumSelect`) **não foram modificados** — foram substituídos por HTML/divs customizados diretamente no JSX da página.

**Componentes auxiliares locais (todos atualizados para dark):**

- `QuestionStatCard` — 4 tons: `orange`, `amber`, `green`, `purple`.
- `PremiumSearch` — input de busca com `bg-white/[0.04]` e bordas translúcidas.
- `SubjectFilterDropdown` — dropdown de assuntos com fundo `#0D1B2E`, itens dark e **busca por texto** (input de pesquisa dentro do dropdown, adicionado em 2026-05-28). Logo em seguida, na mesma linha da barra de filtros, `TopicFilterDropdown` (Tópico, adicionado em 2026-09-24 — dependente do(s) assunto(s) selecionado(s), ver seção 5.1.3). **Bug corrigido (2026-06-11):** o botão (caixa) tinha classes extras `focus:border-orange-500/50 focus:ring-4 focus:ring-orange-500/10` que não existem em `SimpleSelectDropdown` (Disciplina) nem em `BoardFilterDropdown` (Banca), deixando a caixa "Assuntos" visualmente diferente das demais na mesma linha de filtros. Removidas para que as três caixas usem exatamente a mesma classe (`group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 text-left text-sm font-semibold text-white/70 shadow-sm outline-none transition duration-200 hover:-translate-y-0.5 hover:border-white/[0.14]`).
- **Dropdown "Dificuldade" (linha 2 dos filtros) — Bug corrigido (2026-06-11):** o botão e o painel usavam `bg-[#0D1926]` (sólido), destoando das demais caixas da mesma linha (Órgão, Ano, Status) que usam `bg-white/[0.04]` no botão e `bg-[#0D1B2E]` no painel. Botão padronizado para a mesma classe de `YearFilterDropdown`/`SimpleSelectDropdown` (acima); painel padronizado para `absolute left-0 top-full z-[9999] mt-2 w-full min-w-0 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:min-w-72`.
- ~~`SortControl`~~ — **removido em 2026-06-04**; substituído pela barra premium de ordenação (toggle buttons) posicionada abaixo do card de filtros.
- `FeedbackBox` — feedback de sucesso/aviso/erro com cores translúcidas (10% opacidade).

**Dashboard estatística (5 métricas — ordem atualizada 2026-06-04):**

- Questões filtradas (`filteredQuestions.length`) — tom violeta — 1º card. *(substituiu a faixa "Os filtros encontraram X questões")*
- Publicadas (`published`) — tom verde — 2º card.
- Na fila (`ready_to_publish`) — tom âmbar — 3º card.
- Aguardando revisão (`pending_review`) — tom roxo/violeta — 4º card.
- Rascunho (`draft`) — tom laranja — 5º card.

Grid: `sm:grid-cols-2 lg:grid-cols-5`. A faixa violeta "Os filtros encontraram X questões" foi removida do card de filtros.

**Separação visual entre cards (efeito LED):**

- Cada card está dentro de `<div className="relative isolate">` com um `<div>` de glow absoluto posicionado atrás (`-z-10`).
- Glow padrão (laranja): `absolute -inset-[3px] -z-10 rounded-[2.25rem] bg-gradient-to-b from-orange-400/[0.07] via-white/[0.025] to-transparent blur-[14px]`.
- Glow azul (questão com imagem pendente): dois layers — externo `blur-[32px] from-blue-400/30` + interno `blur-[8px] from-blue-300/50`.
- Efeito: luz ambiente laranja suave emana do topo de cada card, criando separação visual no scroll sem bordas visíveis extras.
- Aplicado em 2026-05-28. Não remover sem substituir por separador equivalente.

**Padrão gold standard de card de questão (aplicado em 2026-06-04 a todos os locais dark):**

Card wrapper:
```
rounded-[2rem] border border-white/[0.07] bg-white/[0.03] backdrop-blur-sm shadow-xl shadow-black/30 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/[0.12]
```

Footer (rodapé sticky do card):
```
border-t border-white/[0.06] bg-black/10 backdrop-blur-sm
```

**Locais que aplicam este padrão (atualizado 2026-06-04):**

| Arquivo | Componente | Antes | Depois |
|---|---|---|---|
| `questoes/page-client.tsx` | `const darkCard` | — | Gold standard (referência) |
| `components/questions/QuestionEditor.tsx` | `<article>` | `bg-[#0A1525]` sólido, sem blur, sem hover | `bg-white/[0.03] backdrop-blur-sm`, hover lift, transition 300ms |
| `admin/raio-x-provas/[id]/page-client.tsx` | `QuestionCard` | `bg-[#0C1E34]` sólido, sem glow LED | `bg-white/[0.03] backdrop-blur-sm` + `relative isolate` + glow LED adicionado |

**Regra permanente:** qualquer novo card de questão em interface dark deve seguir o padrão gold standard: `bg-white/[0.03] backdrop-blur-sm`, envolvido por `<div className="relative isolate">` com o glow gradient absoluto.

**Regras:**

- A tela usa fundo `#07111F` com glows decorativos.
- A dashboard estatística pertence à página `Questões`, não à página `Revisar questões`.
- A interface deve continuar compatível com: filtros, seleção múltipla, edição em massa, mudança de resposta, envio para fila, publicação/despublicação, exclusão.
- Quando houver mudança visual em alternativas, replicar a lógica também em Revisar Questões, Preview do Simulado e Execução do Simulado.

---

### 2.2 Interface escura de Revisar Questões (implementada)

**Função:** visual dark premium da tela de Revisar Questões, idêntico ao padrão de Questões.

**Status:** ✅ Interface dark aplicada em 2026-05-28.

**Arquivos principais:**

- `app/questoes/revisar/page-client.tsx` — migrado para dark completo em 2026-05-28
- `app/questoes/revisar/page.tsx`
- `app/components/questions/RichTextEditor.tsx`
- `app/components/questions/SubjectMultiSelect.tsx`
- `app/components/ui/SelectionGhostBar.tsx`

**Padrão implementado:**

- `PageBackground`, `PageHeader`, `PremiumCard` **removidos do import** — substituídos por HTML/divs dark customizados.
- `qCard` de `lib/ui/question-tokens.ts` **removido** — substituído por classes dark inline.
- Fundo: `#07111F` com overlay `#0A1525` nos cards.

**Efeito LED (separação de cards):**

- Mesmo padrão de Questões: `<div className="relative isolate">` com glow absoluto.
- **Laranja** (`from-orange-400/[0.07]`) — questões normais.
- **Azul** (`from-blue-400/[0.07]`) — questões com `isQuestionImagePending(question) === true`.
- A variável `imagePending` é computada no início do `return` de `ReviewQuestionCard`.

**Filtro (atualizado 2026-06-11 — paridade total com Questões):**

Layout do card de filtros idêntico ao de Questões (mesma ordem, mesma grid, mesmos componentes):

- **Row 1 (2026-09-25 — busca isolada, mais larga):** `RevisarSearch` (busca), sozinha em `grid md:grid-cols-2` — ocupa metade do painel em telas médias/largas em vez de dividir a linha com os filtros categóricos.
- **Row 2:** `SimpleSelectDropdown` (Disciplina) · `FilterSubjectDropdown` (Assunto) · `TopicFilterDropdown` (Tópico, 2026-09-24 — ver seção 5.1.3) · `BoardFilterDropdown` (Banca)
- **Row 3:** `OrgaoFilterDropdown` (Órgão) · `YearFilterDropdown` (Ano) · Dificuldade (dropdown inline) · `SimpleSelectDropdown` (Status)
- **Chips bar:** assuntos selecionados exibidos como chips removíveis, com botão X em cada chip (`onClick → setFilterSubjectIds(current.filter(id => id !== s.id))`)
- **Botão Limpar** (direita, standalone): `hasActiveFilters` controla o disabled. A faixa violeta "Os filtros encontraram X questões" foi removida em 2026-06-04 — a contagem agora fica no 1º card do dashboard.

Componentes locais definidos no arquivo, na ordem: `RevisarSearch` → `SimpleSelectDropdown` → `BoardFilterDropdown` → `YearFilterDropdown` → `FilterSubjectDropdown` → `OrgaoFilterDropdown` → `TopicFilterDropdown`.

Estados correspondentes: `filterText: string`, `filterBoardIds: string[]`, `filterOrgaos: string[]`, `filterSubjectIds: string[]`, `filterTopicIds: string[]`, `filterDisciplineId: string`, `filterDifficultyLevels: string[]`, `filterYears: string[]`, `filterStatus: string`.

URL persistida via `params.append()` para arrays: `banca`, `assunto`, `topico`, `dificuldade`, `ano`.

**Questões de imagem pendente:**

- Usar `isQuestionImagePending` de `@/lib/questions/image-pending`.
- Chip azul "⚠ Imagem ausente" no header do card.
- Dois layers de glow: halo externo `blur-[32px] from-blue-400/30` + halo interno `blur-[8px] from-blue-300/50`.
- Card com `border-blue-400/60 ring-2 ring-blue-400/25 shadow-2xl shadow-blue-900/40`.

**Regras:**

- O padrão visual das alternativas deve ser idêntico entre Questões, Revisar Questões, Preview e Execução.
- Não criar um terceiro padrão visual de alternativas.
- Qualquer novo filtro adicionado em Questões deve ser replicado em Revisar Questões.

---

### 2.3 Interface escura de Simulados

**Função:** visual premium dark das telas de simulados, listagem, detalhe, preview e execução.

**Arquivos principais:**

- `app/simulados/page-client.tsx`
- `app/simulados/page.tsx`
- `app/simulados/components/SimuladoCard.tsx`
- `app/simulados/components/SimuladoShell.tsx`
- `app/simulados/[id]/page.tsx`
- `app/simulados/[id]/editar/page-client.tsx`
- `app/simulados/[id]/preview/page-client.tsx`
- `app/meus-simulados/[id]/page-client.tsx`
- `app/meus-simulados/[id]/resultado/page-client.tsx`

**Atualização visual — 2026-06-09:**

- A interface de **Consultar Simulados** (`app/simulados/page-client.tsx`) passou a usar o mesmo esquema visual premium da Sprint Jornadas: fundo preto/azul profundo, grid sutil, hero superior com acento laranja/azul, card de filtros glassmorphism e botão primário em gradiente laranja para criar novo simulado.
- A interface de **Novo Simulado** (`app/simulados/novo/page-client.tsx`) passou a usar `SimuladoShell variant="dark"`, cards dark, campos dark e resumo lateral no mesmo padrão premium.
- O componente `app/simulados/components/SimuladoShell.tsx` foi refinado para usar o novo fundo premium nas telas dark de Simulados. Essa alteração impacta as telas que já usam `variant="dark"`, especialmente detalhe do simulado.
- O componente `app/simulados/components/SimuladoCard.tsx` recebeu ajuste de variante dark para aproximar cards administrativos do novo padrão visual.
- A tela de **Editar Simulado** (`app/simulados/[id]/editar/page-client.tsx`) recebeu ajuste de fundo/hero para manter consistência com o novo padrão.
- A abertura de `/simulados/[id]/editar` carrega somente o simulado, suas questões vinculadas e taxonomias. O banco completo de questões publicadas, as métricas e as exclusões por Jornada são buscados sob demanda por `GET /api/admin/questions?context=simulado-editor`, protegido por `requireAdmin`, ao abrir **Selecionar questões** ou **Criar questão**. Os filtros e a seleção existentes permanecem inalterados.

**Dropdowns de configuração (01/10/2026, homologação visual pendente):** em `/simulados/novo` e `/simulados/[id]/editar`, `SearchableSelect`/`PremiumSimpleSelect` (variante clara) abriam painéis misturados ao texto da página. Havia duas causas: (1) o painel `.et-clean-popover` tem `bg-white`, que a regra global `.et-admin-dark-content :where(.bg-white)` torna 3,5% opaco; (2) o `SimuladoCard` dark (`isolate overflow-hidden`) e a `PremiumSection` do editar (`overflow-hidden`) cortavam o painel e o deixavam sob a seção seguinte. Correções: regra global `.et-admin-dark-content .et-clean-popover:not(.et-admin-clean-content .et-clean-popover)` com fundo sólido `#0D1B2E`, borda `white/9%` e sombra forte, os mesmos valores da variante `dark` dos selects. Vale para todo painel claro dentro do admin dark, enquanto as telas Clean Premium continuam com o painel branco. `SimuladoCard` dark e `PremiumSection` recebem `has-[[role=listbox]]:z-30 has-[[role=listbox]]:overflow-visible`, que só tem efeito enquanto um dropdown está aberto. O brilho decorativo da `PremiumSection` foi movido para uma camada própria com recorte, para não vazar nesse estado. Componentes dos selects, `z-index`, busca e clique não foram alterados.

**Regras:**

- Card de simulado na listagem deve ser clicável e abrir o simulado.
- Botões internos do card devem manter suas ações usando `stopPropagation` quando necessário.
- Preview do Simulado e Execução do Simulado devem exibir alternativas com o mesmo padrão visual.
- Questões de múltipla escolha devem exibir letra da alternativa.
- Questões Certo/Errado não devem ser tratadas como A/B/C/D.

---

### 2.4 Interface escura de Jornada

**Função:** visual premium dark das Jornadas no admin.

**Arquivos principais:**

- `app/admin/jornadas/page-client.tsx`
- `app/admin/jornadas/page.tsx`
- `app/admin/jornadas/[id]/page-client.tsx`
- `app/admin/jornadas/[id]/page.tsx`
- `app/admin/jornadas/[id]/editar/page-client.tsx`
- `app/admin/jornadas/nova/page-client.tsx`
- `app/admin/jornadas/types.ts`
- `app/admin/jornadas/utils.ts`
- `app/components/AppShell.tsx`
- `app/components/Sidebar.tsx`

**Regras:**

- Cards de Jornadas na listagem devem ser clicáveis e abrir `/admin/jornadas/[id]`.
- Botões internos do card devem manter suas ações próprias.
- Detalhe da Jornada deve manter:
  - hero premium;
  - coruja integrada ao topo;
  - cards superiores compactos;
  - lista de simulados com liberação por dia;
  - alunos matriculados, exibindo inicialmente 5 registros e permitindo expandir/recolher a lista pelo botão "Ver todos";
  - progresso geral;
  - configurações.
- Na lista administrativa de simulados da Jornada, os estados visuais devem representar apenas o cronograma geral: simulados com data já vencida aparecem como **Liberado**; todos os simulados futuros aparecem como **Programado**. Não usar **Bloqueado** nessa lista administrativa, porque bloqueio depende de matrícula/progressão individual do aluno e deve aparecer apenas em contextos do aluno/matrícula.
- Na tela de detalhe `/admin/jornadas/[id]`, todo o card de cada simulado vinculado é clicável e abre o detalhe administrativo em `/simulados/[id]`, tanto para itens liberados quanto programados. O card usa um único link acessível; a indicação interna “Abrir simulado” não deve ser transformada em link aninhado.
- Footer em Jornada deve usar o mesmo fundo externo da página.
- A tela `/admin/jornadas/[id]/editar` deve permanecer no padrão dark premium de Jornadas, inclusive nas abas **Informações** e **Simulados**. O gerenciamento da ordem dos simulados não deve voltar para interface clean/clara.

**Atualização aplicada — Nova Jornada premium (2026-06-09):**

- A rota `/admin/jornadas/nova` passa a usar interface dark premium específica para criação de Jornada, baseada no layout aprovado da sprint.
- Arquivo impactado: `app/admin/jornadas/nova/page-client.tsx`.
- A tela possui hero superior com textura/imagem `header-bg.webp`, overlay escuro, ícone de rotas/jornadas e botão Voltar.
- Abaixo do hero, há esteira de progresso em 3 etapas: `Criar Jornada`, `Adicionar Simulados`, `Atribuir Alunos`; somente a primeira etapa fica ativa nessa tela.
- O formulário principal exibe: Nome da Jornada, Descrição, Tipo da Jornada, Nome do concurso, Duração da Jornada em dias, Quantidade planejada de simulados e Data da prova opcional.
- O seletor de tipo da Jornada usa cards premium: `Jornada Geral` e `Concurso específico`. O tipo padrão é `contest`, mantendo o comportamento da tela planejada; se o usuário escolher `general`, o concurso é limpo/desabilitado.
- A coluna lateral `Resumo da Jornada` reflete em tempo real: nome, abrangência, concurso, duração, simulados planejados, data da prova, data efetiva D-7 e status inicial `Rascunho`.
- O botão principal continua criando a Jornada via `POST /api/admin/jornadas` e redirecionando para `/admin/jornadas/[id]/editar`, sem alterar API ou regra de negócio.
- Não foram alteradas APIs, banco de dados, listagem de jornadas, detalhe da jornada ou edição da jornada.

---

## 3. QUESTÕES — FUNÇÕES PRINCIPAIS

### 3.1 Banco de Questões

**Função:** listar, filtrar, selecionar, editar, publicar/despublicar, excluir e enviar questões para simulados.

**Arquivos principais:**

- `app/questoes/page-client.tsx`
- `app/questoes/page.tsx`
- `app/api/admin/questions/route.ts`
- `app/api/admin/questions/[id]/route.ts`
- `app/api/admin/questions/[id]/answer/route.ts`
- `app/api/admin/questions/[id]/difficulty/route.ts`
- `app/api/admin/questions/bulk/route.ts`
- `app/api/admin/simulados/[id]/questions/route.ts`

**Funções internas relevantes em `page-client.tsx`:**

- filtros por busca, disciplina, assunto, banca, dificuldade, status, ano e resposta;
- seleção múltipla;
- publicação/despublicação;
- edição em massa;
- exclusão em massa;
- mudança de resposta correta;
- classificação de dificuldade;
- modo uma por vez / múltiplas;
- **editor inline dark** (`InlineQuestionEditor`) — redesenhado em 2026-05-28.
- **Visualizar** abre o Modo Apresentação (seção 35), onde fica a ação **Copiar questão como imagem** (PNG no padrão Raio-X Clean, sem gabarito) — seção 35.5.

**Editor inline (`InlineQuestionEditor`) — detalhes:**

- Componente: `function InlineQuestionEditor` dentro de `app/questoes/page-client.tsx`.
- Visual: dark glass (`bg-[#0A1322]`), mesmo tema da página de Questões.
- Layout: container com barra superior (eyebrow laranja + ações) + corpo com seções empilhadas.
- Seções: grade de metadados (Tipo/Disciplina/Assuntos/Banca/Ano) → Dificuldade+Status → Enunciado (RichTextEditor) → Alternativas → Comentário do professor.
- Alternativas dark: múltipla escolha = borda/fundo emerald translúcido na correta; Certo/Errado = botões com emerald/red translúcidos.
- Gerar com IA: botão violeta → chama `/api/admin/questions/explain`; `generatingAI` state controla loading.
- Salvar: chama `save()` com modal de confirmação via `setActionModal`; Publicar: chama `save("published")`.
- Indicador de rodapé: "As alterações são salvas automaticamente." (decorativo — indicador de contexto).

**Regras:**

- Filtro de assuntos deve permitir seleção múltipla.
- Filtro de assuntos deve mostrar contagem com base nos demais filtros aplicados.
- **Chips de assunto no filtro** têm botão X para remover individualmente (`onClick → setSubjectIds(current.filter(id => id !== subject.id))`). Padrão replicado em `questoes/revisar/page-client.tsx` com `setFilterSubjectIds`.
- Filtros e buscas não devem limitar artificialmente a 300 registros quando a regra esperada for buscar em todo o banco.
- Edição em massa deve salvar e atualizar a tela imediatamente.
- **"Preparar para fila" NÃO existe no Banco de Questões (`/questoes`).** Essa opção é exclusiva da tela `/questoes/revisar`. Foi removida do rodapé dos cards em `questoes/page-client.tsx` em 2026-06-08. O workflow correto é: questões chegam à fila de publicação apenas pelo fluxo de revisão.
- **"Editar em massa" (BulkEditModal)** só aparece na barra fantasma quando `selectedIds.length > 1`. Com apenas 1 selecionada, a opção não faz sentido.
- **BulkEditModal** tem três abas: Status / Assunto / Banca. Na aba Assunto usa `SubjectMultiSelect` (multi-select dark) para selecionar múltiplos assuntos, igual ao restante do sistema. A aba Banca mantém lista de radio. Envia via `metadata.subject_ids` ou `metadata.exam_board_id` para `/api/admin/questions/bulk` (caminho `metadata` já suportado).
- **Edição inline simultânea (`inlineEditingIds: string[]`)**: substituiu `inlineEditingId: string | null`. Múltiplos editores podem estar abertos ao mesmo tempo. O botão "Salvar" integrado na `SelectionGhostBar`:
  - `inlineEditingIds.length > 1` → "Salvar todas as alterações" (primeira ação da barra) — `setSaveAllTrigger(t + 1)` dispara `saveImmediate()` em todos os editores abertos sem modal de confirmação
  - `inlineEditingIds.length === 1` → "Salvar questão" (mesmo mecanismo)
  - O `count` da `SelectionGhostBar` inclui `inlineEditingIds.length` para manter a barra visível mesmo sem seleção
  - **Bug corrigido (2026-09-25) — abrir "Editar" disparava validação/salvamento indevido:** `saveAllTrigger` é um contador único no componente pai (`QuestoesClient`), nunca reiniciado, compartilhado por todos os `InlineQuestionEditor` abertos simultaneamente. O `useEffect([saveAllTrigger]) { if (!saveAllTrigger) return; saveImmediate(); }` de cada editor rodava também na **montagem** (todo `useEffect` executa ao menos uma vez ao montar, independentemente de o valor ter "mudado"). Um editor aberto **depois** de qualquer clique anterior em "Salvar todas as alterações"/"Salvar questão" nessa mesma sessão de navegação herdava `saveAllTrigger` já maior que zero via prop e chamava `saveImmediate()` imediatamente ao abrir — sem o usuário ter pedido — inclusive rodando a validação de tópicos obrigatórios (`evaluatedTopics.length === 0`) e exibindo o modal "Tópicos obrigatórios" apenas por ter sido aberto. **Isso explica a inconsistência observada:** questões editadas antes de qualquer salvamento em lote na sessão nunca disparavam nada ao abrir; questões editadas depois de ao menos um desses cliques disparavam sempre — a diferença nunca esteve na questão em si, mas em `saveAllTrigger` já ser >0 no momento em que aquele editor específico montava. Corrigido com uma guarda de montagem (`hasMountedRef`): a primeira execução do efeito apenas marca que o componente montou e retorna, sem chamar `saveImmediate()`; execuções seguintes (ou seja, mudanças reais de `saveAllTrigger` enquanto o editor já está aberto) continuam chamando `saveImmediate()` normalmente. **Abrir/editar nunca mais valida ou salva sozinho; a obrigatoriedade de tópicos (e as demais validações de `save()`/`saveImmediate()`) continua bloqueando exclusivamente o clique explícito em Salvar/Publicar/"Salvar todas as alterações".** **Atualização 01/10/2026:** a guarda booleana falhava em desenvolvimento (React StrictMode executa o efeito de montagem duas vezes com o mesmo ref); substituída por `handledSaveAllTriggerRef` — ver "Hotfix — editor inline fechava sozinho" no topo deste índice.
- Questões Certo/Errado não devem exibir A/B/C/D.
- Alternativa correta deve ter marca visual da corujinha quando aplicável.
- **"Arquivar selecionadas" na barra de seleção (adicionado 2026-10-09):** no ramo de seleção comum do Banco (inclusive filtro Publicadas; não aparece na fila `ready_to_publish`), entre "Editar em massa" e "Enviar para rascunho", variante `secondary` com ícone `Archive`. `archiveSelected` considera só as questões selecionadas carregadas e **ignora as já arquivadas** (se todas já estiverem arquivadas, apenas avisa). Sempre confirma por `QuestionActionModal` (tom `warning`), informando quantas serão arquivadas, quantas foram ignoradas e quantas têm vínculos com Simulados (preservados). Cancelar não chama a API. `runArchiveSelected` reutiliza a mesma regra do botão individual: `PATCH /api/admin/questions/bulk` com `status="archived"` (nunca `DELETE`). Só os `updatedIds` devolvidos mudam para `archived` localmente; as não processadas continuam selecionadas com aviso de sucesso parcial; falha da API mostra erro sem alterar a lista. Após sucesso: `notifyPublicationQueueUpdated()` + `router.refresh()` (indicadores do servidor). Botão desabilitado durante o processamento (`archivingSelected`). Nenhuma alteração em `simulado_questions`. Testes: `tests/bulk-archive-discard-selection.spec.ts`.
- **Botão "Arquivar"/"Desarquivar" (adicionado 2026-06-10):** no rodapé do card de cada questão em `questoes/page-client.tsx`, função `toggleQuestionArchiveStatus` alterna `status` entre `archived` e `draft` via `PATCH /api/admin/questions/bulk`. Questões `archived`: (1) não aparecem no seletor "Selecionar questões" de `/simulados/[id]/editar` (que já busca apenas `status="published"`); (2) são bloqueadas no backend ao tentar vincular a um simulado — `POST /api/admin/simulados/[id]/questions` rejeita `status === "archived"` com a mensagem "Questões arquivadas não podem ser adicionadas a simulados."; (3) continuam sendo retornadas pela busca de duplicatas (`/api/admin/questions/check-duplicate` não filtra por `status`), permitindo detectar duplicidade contra questões arquivadas durante a importação.
- **Rodapé do card "Banco de Questões" — restilizado (2026-06-10):** removido o botão "Voltar para revisão" (estado de `toggleQuestionPublishStatus` quando `status === "published"`) — agora o botão "Publicar" só aparece quando `status !== "published"`, já que "Editar" cobre a edição de questões publicadas. Todos os botões do rodapé passaram a usar as novas variantes "premium" (escuras) do `PremiumButton`, no mesmo padrão visual do rodapé do `QuestionEditor.tsx`: `dark` (Editar, Visualizar, Simulado, Usar como modelo, Desarquivar), `dark-primary` (Publicar — gradiente laranja), `dark-warning`/`dark-success` (Anular/Reativar), `dark-danger` (Arquivar, Excluir).
- **`PremiumButton` (`@/components/ui/PremiumButton`) — novas variantes (2026-06-10):** além de `primary | secondary | ghost | danger`, agora suporta `dark`, `dark-danger`, `dark-warning`, `dark-success`, `dark-primary` — réplicas do esquema de cores escuro usado nos botões de rodapé do `QuestionEditor.tsx` (neutro translúcido, vermelho, âmbar, verde-esmeralda e gradiente laranja/âmbar). Usar essas variantes em rodapés de cards escuros (`darkCard`); as variantes originais continuam claras/neutras para uso em formulários e páginas claras.
- **`QuestionEditor.tsx` — botão "Arquivar"/"Desarquivar" no rodapé (adicionado 2026-06-10):** novo `<button>` no rodapé (entre "Anular/Reativar" e "Salvar"), estilizado igual ao botão "Salvar" (neutro translúcido). Função `toggleArchiveQuestion` alterna `status` entre `archived` e `draft` via `PATCH /api/admin/questions/bulk`; ao arquivar, chama `onArchived?.(question.id)` (em `/questoes/revisar` isso remove a questão da fila de revisão via `handleArchived`). Diferente do botão "Descartar" (que sempre arquiva e fecha o modal de confirmação), este é um toggle direto sem modal, dando paridade com o botão equivalente do Banco de Questões.
- **Questões `pending_review` NÃO aparecem no Banco de Questões** — gerenciadas exclusivamente em `/questoes/revisar`. **Questões `ready_to_publish` são acessíveis via URL `?status=ready_to_publish`** — o link "Ver fila de publicação" na sidebar aponta para `/questoes?status=ready_to_publish`, ativando o item corretamente via `isPublicationQueueActive = pathname === "/questoes" && searchParams.get("status") === "ready_to_publish"`. O dropdown de status exibe: Todos / Rascunho / Publicada / Arquivada / **Anuladas no Banco** / **Anuladas em Simulados** (sem `ready_to_publish`) — as duas últimas opções adicionadas em 2026-09-07, ver seção 5.1.2. No servidor (`page.tsx`), `QUESTION_STATUSES = ["draft", "published", "active", "archived", "ready_to_publish", "annulled"]` valida o URL param (mais o sentinel `"annulled_in_simulados"`, tratado à parte — não é um valor real de `questions.status`), enquanto `QUESTION_DASHBOARD_STATUSES` acrescenta `pending_review` exclusivamente à apuração dos cards. A query padrão (sem status) continua excluindo `pending_review` e `ready_to_publish`; no cliente (`questionMatchesFilters`): `if (!fStatus && (qStatus === "pending_review" || qStatus === "ready_to_publish")) return false`.
- **Contagem do dashboard corrigida em 2026-08-17:** o card **Aguardando revisão** usa a contagem exata de `questions.status = pending_review`, no mesmo universo do badge **Revisar** da sidebar. A inclusão desse status na apuração não o torna acessível na listagem padrão nem altera o fluxo exclusivo de `/questoes/revisar`.

**Bug corrigido (2026-05-29) — sidebar "fila de publicação" ativava ao digitar:** ao navegar de `/questoes?status=ready_to_publish` para `/questoes` via soft-navigation do Next.js, o state `status` não era redefinido, causando o URL sync effect incluir `status=ready_to_publish` sempre que qualquer outro filtro mudava (ex: digitação na busca). Corrigido com `useEffect(() => { setStatus(initialFilters?.status ?? ""); }, [initialFilters?.status])` logo após o effect de `setQuestions`.

**Bug corrigido (2026-05-29) — busca não encontrava questões com HTML no enunciado:** `questionMatchesFilters` usava `question.statement` bruto no `searchable`, quebrando com formatação de negrito/itálico ou entidades HTML. Corrigido com função `stripHtml` local que remove tags e decodifica entidades antes do `includes()`. Função `stripHtml` definida imediatamente antes de `questionMatchesFilters` em `page-client.tsx`.

**Bug corrigido (2026-05-29) — publicação silenciosa sem aviso de bloqueio:** `publishSelectedQueueItems` e `publishAllCurrentQueueItems` ignoravam `result.blockedIds` da API bulk. Quando a API rejeita questões sem gabarito único (reseta para `pending_review` silenciosamente), o UI agora exibe modal `"warning"` com códigos das questões bloqueadas. Códigos obtidos buscando em `questions` por ID. Contagem real usa `result.updatedCount ?? result.updatedIds?.length ?? 0`.

**Checklist:**

- [ ] Buscar por texto/código/enunciado.
- [ ] Filtrar por banca.
- [ ] Filtrar por disciplina.
- [ ] Filtrar por vários assuntos.
- [ ] Ver contagem por assunto com filtros aplicados.
- [ ] Filtrar por status.
- [ ] Filtrar por dificuldade.
- [ ] Filtrar por ano.
- [ ] Filtrar por resposta.
- [ ] Selecionar uma questão.
- [ ] Selecionar várias questões.
- [ ] Editar em massa e atualizar tela.
- [ ] Adicionar selecionadas a simulado.
- [ ] Excluir selecionadas.
- [ ] Enviar publicadas para rascunho/despublicar.

---

### 3.2 Revisar Questões

**Função:** revisar questões pendentes ou em fila, corrigir enunciado, alternativas, comentário, metadados e publicar.

**Arquivos principais:**

- `app/questoes/revisar/page-client.tsx`
- `app/questoes/revisar/page.tsx`
- `app/api/admin/questions/[id]/route.ts`
- `app/api/admin/questions/review-comment/route.ts`
- `app/api/admin/questions/explain/route.ts`
- `app/components/questions/RichTextEditor.tsx`
- `app/components/questions/QuestionActionModal.tsx`

**Regras:**

- Dashboard estatística própria da Revisar Questões (atualizado 2026-06-04): 4 cards — Questões filtradas (violet, `filteredQueue.length`) · Pendente de revisão (orange, `stats.pendingReview`) · Na fila (amber, `stats.readyToPublish`) · Em rascunho (slate, `stats.saved`). Grid: `sm:grid-cols-2 md:grid-cols-4`. A faixa violeta "Os filtros encontraram X questões" foi removida — a contagem fica no 1º card. O `StatCard` local aceita `tone: "violet"` (adicionado em 2026-06-04).
- Tesourinha deve funcionar nas alternativas.
- Alternativas Certo/Errado devem usar padrão próprio.
- Alterações feitas no modal devem refletir imediatamente na tela.
- O visual das alternativas deve ser compatível com Questões e Simulados.
- **"Descartar selecionadas" na barra de seleção (adicionado 2026-10-09):** aparece com qualquer seleção (1 ou mais), como última ação, variante `danger` com ícone `Archive`. `ghostCount` mantém a ordem anterior (≥2 selecionadas → fila marcada → visão `ready_to_publish`) e só acrescenta a seleção única como último caso. `confirmDiscardSelected` restringe às selecionadas presentes em `queue` e confirma por `QuestionActionModal` (tom `warning`); Cancelar não chama a API. `runDiscardSelected` aplica a mesma regra do "Descartar" individual do `QuestionEditor`: `PATCH /api/admin/questions/bulk` com `status="archived"`. Apenas os `updatedIds` saem da fila, de `publicationQueueIds` e da seleção e somam em `archivedCount`; as não processadas continuam selecionadas ("Descarte parcial"); falha da API mostra erro sem remover nada. **Não há "Arquivar selecionadas" nesta tela:** descartar e arquivar persistem o mesmo efeito (`archived`) e o botão seria redundante.
- **Alternativas image-only:** `AlternativeEditor` usa `hasContent = hasText || Boolean(image_url?.trim())` para controlar expand/collapse. Estado colapsado mostra `[ imagem ] — clique para editar` quando há imagem mas sem texto.

**Auto-save antes de ações de publicação (atualizado 2026-05-29):**

- `saveHandlersRef` — `useRef<Record<string, { code: string; save: () => Promise<{ ok: boolean; message? }> }>>({})` — registry de save handlers por questão.
- `formPublicationQueue` — itera `saveHandlersRef.current` para cada questão da fila antes de enviar para `ready_to_publish`. Falhas coletadas impedem questões problemáticas de avançar.
- `publishAllReadyQueue` — itera `saveHandlersRef.current` para cada questão do filtro antes de chamar bulk `published`. Mesma lógica: falhas de save coletadas, questões com erro excluídas do batch, resultado mostra contagem real publicada + aviso de ignoradas.
- Publish individual (`publishQuestion` em `ReviewQuestionCard`) — chama `persistQuestion("published")` que salva antes de mudar status.
- **Regra:** nunca publicar ou enviar para fila sem antes tentar salvar tudo não salvo.

**Bug corrigido (2026-05-29) — publicação silenciosa sem aviso de bloqueio:** `publishAllReadyQueue` ignorava `result.blockedIds`. Corrigido: lê `result.blockedIds`, mapeia IDs em códigos via `filteredQueue`/`saveHandlersRef`, exibe modal `"warning"` com lista de bloqueadas. Contagem real usa `result.updatedCount ?? result.updatedIds?.length ?? 0`. `setApprovedCount` incrementa pela contagem real, não pelo total enviado.

---

### 3.3 Criar / Editar Questão

**Função:** criação e edição completa de questão, incluindo tipo, enunciado, alternativas, gabarito, comentário, banca, disciplina, assuntos, ano, dificuldade e status.

**Padrão da criação manual (atualizado 2026-07-12):** ao abrir `/questoes/nova` sem restaurar rascunho ou carregar modelo, o formulário seleciona automaticamente a banca cadastrada equivalente a `ESTUDO TOP` e preenche o ano corrente do navegador. Ambos os campos permanecem editáveis; se a banca não estiver cadastrada entre as bancas ativas, nenhuma banca é selecionada automaticamente.

**Composição visual da criação manual (atualizada 2026-07-12):** `/questoes/nova` usa integralmente o tema dark premium e replica a linguagem do editor inline (`QuestionEditor.tsx`): fundo `#03070D`, card `#081321`, filtros pesquisáveis dark na ordem Tipo → Disciplina → Assuntos → Banca → Ano, linha de Dificuldade e Status, editor rico escuro, alternativas com estados dark, `Tópicos avaliados` em bloco azul e ação de salvar em rodapé sticky laranja. A antiga linha visual de pontuação fixa foi removida. As regras de validação, rascunho, duplicidade, geração de explicação e salvamento permanecem inalteradas.

**Correção visual 2026-08-01:** os editores de enunciado, alternativas e explicação em `/questoes/nova` continuam usando o `RichTextEditor` compartilhado e agora recebem explicitamente `dark`, garantindo contraste coerente da toolbar e de seus controles sobre o card escuro.

**Arquivos principais:**

- `app/questoes/nova/page-client.tsx`
- `app/questoes/nova/page.tsx`
- `app/questoes/[id]/editar/page-client.tsx`
- `app/questoes/[id]/editar/page.tsx`
- `app/components/questions/RichTextEditor.tsx`
- `app/components/questions/SubjectMultiSelect.tsx`
- `app/api/admin/questions/route.ts`
- `app/api/admin/questions/[id]/route.ts`

**Regras:**

- `multiple_choice` usa alternativas com letras A/B/C/D/E quando houver.
- `true_false` usa apenas Certo/Errado.
- Não permitir salvar múltipla escolha sem exatamente uma correta.
- Não permitir alternativas duplicadas quando a validação estiver ativa.
- Tesourinha deve existir na edição quando houver preview/listagem de alternativas cortáveis.
- Editor rico deve preservar conteúdo ao alternar entre visual e HTML.
- **Alternativas podem conter apenas imagem, sem texto.** A validação deve aceitar `alt.text.trim() || alt.image_url?.trim()` — nunca rejeitar alternativa com imagem mas sem texto.

**Regra de validação de alternativas (atualizado 2026-06-03):**

| Arquivo | Condição correta |
|---|---|
| `questoes/nova/page-client.tsx` | `!alt.text.trim() && !alt.image_url?.trim()` |
| `questoes/[id]/editar/page-client.tsx` | `!alt.text.trim() && !alt.image_url?.trim()` |
| `questoes/revisar/page-client.tsx` | `!stripHtml(alt.text).trim() && !alt.image_url?.trim()` |
| `api/admin/questions/route.ts` | `.filter(alt => Boolean(alt.text \|\| alt.image_url))` |
| `api/admin/questions/[id]/route.ts` | `.filter(alt => alt.label && (alt.text \|\| alt.image_url))` |
| `api/admin/questions/import/save/route.ts` | `.filter(alt => alt.text \|\| alt.image_url)` |

**Detecção de duplicatas em `api/admin/questions/route.ts` e `[id]/route.ts` (getDuplicateAlternativeLabelGroups):**
- `normalizeText` substitui `<img>` por `"xximagemxx"` antes de stripHtml — isso faz alternativas só-imagem normalizarem para `"xximagemxx"` (string não vazia).
- A condição de skip deve ser: `!normalized || !normalized.replace(/xximagemxx/g, "").trim()` — pula alternativas cujo conteúdo seja exclusivamente imagens.
- **Bug corrigido (2026-06-04) — falso positivo de duplicata com formatações HTML diferentes:** Alternativas com o mesmo texto mas formatação HTML diferente (ex: uma com `<b>`, outra com `<i>`, outra sem tag) eram incorretamente sinalizadas como duplicatas porque `normalizeText` e `lightNormalizeText` strippam todo HTML. Correção: adicionado `rawHtml` como terceiro nível de agrupamento. A chave de comparação final é `lightNorm + "__" + rawHtml` (HTML normalizado de espaços e lowercased). Alternativas com mesmo texto mas HTML diferente ficam em buckets distintos e NÃO são sinalizadas. Aplicado em ambas as rotas.

`simulados/[id]/editar/page-client.tsx` usa `ManualAlternative` (sem `image_url`) — validação original mantida pois este formulário não suporta imagem em alternativas.

**"Usar como modelo" (implementado 2026-06-08):**

> **Substituído em 01/10/2026:** o botão do Banco agora abre o Criador Manual canônico (`/questoes/nova?modelo_id=<id>`) e o `UseAsTemplateModal` foi removido. As regras abaixo (Banca Estudo TOP, ano atual, `orgao`, cadeia de inspiração, `use_as_template`, rascunho) continuam valendo e foram transferidas para `app/questoes/nova/page-client.tsx` (`bankTemplateInitialState`/`templateInspirationBoardId`). Ver "Correção cirúrgica integrada — Questões (01/10/2026)" no topo deste índice. O texto a seguir é histórico.

- **Status:** ✅ Implementado em `questoes/page-client.tsx`.
- **Componente:** `UseAsTemplateModal` — função local definida antes de `InlineQuestionEditor`.
- **Trigger:** botão "Usar como modelo" (ícone Copy) no rodapé de cada card de questão no Banco de Questões. Estado `useAsTemplateQuestion: any | null` controla abertura.
- **Comportamento:** abre overlay dark `z-[200]` com cópia da questão pré-preenchida: mesmo enunciado, mesmas alternativas, mesmos assuntos (`extractQuestionSubjects`), mesma dificuldade. Banca fixada em "Estudo TOP" (lookup por `/estudo\s*top/i` na lista `boards`), ano fixado no ano atual. Permite editar tudo antes de salvar. **Atualização 30/09/2026:** o modal também carrega e envia Disciplina, Assunto(s) (opcional) e Tópicos avaliados da questão-modelo, com as regras de limpeza ao trocar Disciplina/Assunto. Ver seção "Assunto opcional e Tópicos diretos da Disciplina" no topo deste índice.
- **Salvar:** POST `/api/admin/questions` com `status: "draft"`, `source_origin: "bank"`, `orgao: question.orgao || null`. Ao concluir, exibe feedback de sucesso com o código da nova questão via `setFeedback`.
- **Regra:** se a banca "Estudo TOP" não estiver cadastrada em `exam_boards`, o modal exibe erro orientando o usuário a cadastrá-la.
- **Propagação de `orgao` (2026-06-09):** o campo `orgao` da questão original é enviado junto ao criar a cópia. O mesmo vale para variações do Raio-X e clones de prova — todos usam `analysis.contest_name` como `orgao` ao salvar no banco.
- **Banca de inspiração — `questions.inspiration_board_id`:** coluna `uuid null`, FK para `exam_boards(id)` com `ON DELETE SET NULL` (migration legada `app/supabase_migrations/012_questions_inspiration_board.sql` — fora de `supabase/migrations/`, já aplicada; comentário da coluna: "Banca cujo estilo inspirou uma questão autoral da Estudo TOP. Uso exclusivamente administrativo"). Ao salvar via `UseAsTemplateModal`, `inspirationBoardId` é resolvido como `question.inspiration_board?.id` (se a questão-modelo já era ela própria uma EstudoTOP com inspiração — preserva a cadeia) ou, senão, a própria banca da questão-modelo quando ela não é "Estudo TOP" (`originalBoardId`); se a questão-modelo já é EstudoTOP sem inspiração, o valor enviado é `null`. Persistido em `POST /api/admin/questions` → `inspiration_board_id: clean(body.inspiration_board_id) || null` (`app/api/admin/questions/route.ts`). Carregado sem custo adicional no `SELECT` único de `app/questoes/page.tsx` (`inspiration_board:inspiration_board_id (id, name)`, mesma query de toda a listagem — nenhuma consulta extra). Exibido no card da questão como selo "Inspirada na banca {nome}" (não confundir com o *label* do filtro, que é apenas "Inspiração"). É exclusivamente administrativo — nunca exibido ao aluno, nunca altera `exam_board_id` oficial da questão.
- **Filtro "Inspiração" no Banco de Questões (`/questoes`, já existente — documentado nesta entrada em 2026-09-25 por não constar previamente no índice):** `BoardFilterDropdown` secundário, condicional — só renderiza (`showInspirationBoardFilter`) quando a banca "Estudo TOP" (`estudoTopBoardId`, mesmo lookup por regex) está entre as bancas selecionadas no filtro **Banca** (`boardIds.includes(estudoTopBoardId)`, multiselect). Opções (`availableInspirationBoards`) excluem a própria "Estudo TOP" e só listam bancas com contagem real (`inspirationBoardCounts[id] > 0`) ou já selecionadas — nunca a lista completa de bancas. Estado `inspirationBoardIds` participa de `questionMatchesFilters` em `AND` com todos os demais filtros (busca, disciplina, assunto, tópico, banca, órgão, ano, dificuldade, status — incluindo Anuladas no Banco/Anuladas em Simulados) e dos contadores de faceta de cada dimensão, do mesmo jeito que `subjectIds`/`topicIds`/`boardIds`. Sem inspiração selecionada, questões EstudoTOP com e sem `inspiration_board_id` aparecem normalmente; com uma inspiração selecionada, só passam questões cujo `inspiration_board_id` bate exatamente (questões sem inspiração são excluídas). Um `useEffect` (`!showInspirationBoardFilter && inspirationBoardIds.length > 0`) limpa `inspirationBoardIds` sempre que "Estudo TOP" sai da seleção de Banca — nenhum filtro invisível permanece ativo. Persistido em URL via `?inspirada=<id>` (múltiplos valores), mesmo padrão de `?assunto=`/`?topico=`. Dropdown já é o `BoardFilterDropdown` compartilhado (mesma busca de texto do filtro Banca principal, `instantApply` aplica cada seleção imediatamente sem exigir "Aplicar"). Escopo apenas do Banco de Questões (inclusive a view "Fila de Publicação", mesma tela) — não existe em Revisar Questões nem no modal do Simulado. **Ajuste 2026-09-25:** label alterado de "Inspirada na banca" para "Inspiração" (pedido explícito do usuário; nenhum campo técnico/URL renomeado) e a linha do filtro deixou de usar `xl:grid-cols-4` (um único item ocupando 1 de 4 colunas, com 3 colunas vazias) — passou a `md:grid-cols-2`, mesmo tratamento já usado pela linha de busca isolada (ver seção 19.4.3), evitando o filtro "sozinho" numa linha larga. Nenhuma outra mudança nesta correção — visibilidade, opções, predicado, contadores, limpeza de estado e deep-link já estavam corretos e não foram tocados.

---

### 3.4 Importar Questões com IA / Lote

**Função:** analisar texto colado, separar questões, detectar metadados, detectar duplicidades, editar antes de enviar para revisão.

**Arquivos principais:**

- `app/questoes/importar/page-client.tsx`
- `app/questoes/importar/page.tsx`
- `app/api/admin/questions/import/analyze-batch/route.ts`
- `app/api/admin/questions/import/analyze/route.ts`
- `app/api/admin/questions/import/save/route.ts`
- `app/api/admin/questions/check-duplicate/route.ts`
- `app/components/questions/RichTextEditor.tsx`
- `app/components/questions/SubjectMultiSelect.tsx`
- `app/components/ui/SelectionGhostBar.tsx`

**Regras:**

- Preservar ordem das questões importadas.
- Remover lixo de portal sem remover metadados úteis.
- Detectar duplicidade por enunciado e alternativas.
- Frase `Imagem associada para resolução da questão` deve destacar a questão como requer imagem.
- Botões de seleção devem seguir o mesmo padrão visual dos demais fluxos.
- **Órgão detectado automaticamente (2026-06-02):** o importador extrai `Órgão:` / `Orgao:` do texto bruto, preenche `orgao` no card, permite edição manual antes do envio e salva o valor em `questions.orgao`. As questões antigas podem permanecer com `orgao` nulo.
- **Tópicos avaliados sem sugestão de IA (2026-07-31):** `analyze/route.ts` e `analyze-batch/route.ts` deixaram de pedir `evaluated_topics` ao modelo (prompt e schema JSON não citam mais o campo) e sempre retornam `evaluated_topics: []` para cada questão analisada. O campo continua existindo no card de importação e deve ser preenchido manualmente pelo admin em `EvaluatedTopicsInput` (com autocomplete pelo catálogo de `/api/admin/topics`, sem chamada de IA); a validação que bloqueia o envio para revisão sem tópico preenchido (`missingTopics` em `page-client.tsx`) permanece inalterada. A detecção por IA de tópicos avaliados para questões já existentes (`api/admin/questions/[id]/detect-evaluated-topics/route.ts`, usada fora do importador) não foi alterada.
- **Seleção e sobreposição dos tópicos (2026-08-01):** ao adicionar pelo menos um tópico avaliado, o card não duplicado é selecionado automaticamente para envio; remover tópicos não desmarca uma seleção existente. O card com foco recebe prioridade de empilhamento para que o autocomplete fique visível acima da questão seguinte.

---

### 3.5 Gerar Questões com IA

**Função:** gerar variações ou questões novas por IA, revisar, editar e enviar para revisão.

**Arquivos principais:**

- `app/questoes/gerar-ia/page-client.tsx`

**Padrão visual (02/09/2026):** `/questoes/importar`, `/questoes/gerar-ia` e `/questoes/nova` utilizam interface clara clean em todo o fluxo, incluindo formulários, dropdowns, editores, cards de prévia e modais locais; estados semânticos preservam suas cores funcionais.

**Alternativas (02/09/2026):** criação manual, edição/revisão pelo `QuestionEditor` e importação com IA permitem excluir alternativas excedentes, preservando o mínimo de quatro na múltipla escolha e renumerando as letras após a remoção.
- `app/questoes/gerar-ia/page.tsx`
- `app/api/admin/questions/generate-ai/route.ts`
- `app/api/admin/questions/import/save/route.ts`
- `app/components/questions/RichTextEditor.tsx`
- `app/components/questions/SubjectMultiSelect.tsx`

**Redesign visual (2026-06-08) — tema dark, cards sempre expandidos:**

- `GeneratedQuestionCard` foi redesenhado com tema dark idêntico ao `gerar-ia` / `revisar`:
  - Card wrapper: `rounded-[2rem] border border-white/[0.07] bg-white/[0.03] backdrop-blur-sm shadow-xl shadow-black/30 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/[0.12]`
  - Card selecionado: `border-orange-400/40 bg-white/[0.04] ring-1 ring-orange-400/20`
  - Card duplicado: `border-red-500/40 bg-red-500/[0.06]`
  - Header: chips `border-orange-500/30 bg-orange-500/[0.12]` (banca), `border-white/[0.09] bg-white/[0.05]` (tipo/disciplina/assunto)
  - `PremiumDifficultyStars` para exibir/editar dificuldade
  - Enunciado: `RichTextEditor` sempre visível (sem collapse), dark-styled
  - Alternativas múltipla: `GeneratedAlternativeEditor` com `PremiumScissorsIcon` + `isEliminated` state (`opacity-60` no container + `[&_*]:line-through`)
  - Alternativas Certo/Errado: botões emerald/red dark com OWL_MARK na correta
  - "Resposta correta:" ao final das alternativas, verde ou vermelho conforme gabarito
  - Explicação: seção colapsável se `explanation_text` existe
  - Footer: `PremiumButton variant="secondary"` Descartar + `PremiumButton` Enviar para revisão
- `GeneratedAlternativeEditor`: sub-componente local em `gerar-ia/page-client.tsx`
  - `isEliminated` state: opacidade 60% no container, strikethrough em todos os elementos internos via `[&_*]:line-through [&_*]:decoration-red-500`
  - Botão de gabarito mostra OWL_MARK (correta) ou letra clicável (incorreta)
  - PremiumScissorsIcon: visível ao hover ou quando ativo

**Regras:**

- Recurso de gerar variações com IA não deve desaparecer em alterações de UI.
- Modal animado deve seguir o padrão premium já usado em revisão.
- Nível variado deve poder ser selecionado quando previsto.
- Questões geradas só entram no banco ao enviar para revisão.
- Não regredir para cards colapsáveis: questões sempre exibem editor completo.

---



### 3.6 Raio-X de Provas (documentação consolidada em 2026-06-09)

**Função:** transformar uma prova colada em texto bruto em uma análise editorial completa: questões diagramadas, revisão questão por questão, mapa de cobrança, parecer EstudoTOP, relatório final em landing page/PDF, variações de questões e clone de prova.

**Documentação principal:** `docs/Sprint-raio-x.md` — manual técnico, funcional e operacional completo do módulo.

**Rotas principais:**

| Rota | Função | Arquivos |
|---|---|---|
| `/admin/raio-x-provas` | Listagem das análises, filtros, métricas, ordenação e exclusão. | `app/admin/raio-x-provas/page.tsx`, `app/admin/raio-x-provas/page-client.tsx` |
| `/admin/raio-x-provas/nova` | Nova análise a partir de texto bruto. | `app/admin/raio-x-provas/nova/page.tsx`, `app/admin/raio-x-provas/nova/page-client.tsx` |
| `/admin/raio-x-provas/[id]` | Revisão de questões, Raio-X final, parecer, variações e clone. | `app/admin/raio-x-provas/[id]/page.tsx`, `app/admin/raio-x-provas/[id]/page-client.tsx` |
| `/admin/raio-x-provas/[id]/relatorio` | Relatório final — Versão Tela (landing page). | `app/admin/raio-x-provas/[id]/relatorio/page.tsx`, `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx` |
| `/admin/raio-x-provas/[id]/relatorio?versao=pdf` | Relatório final — Versão PDF (pré-visualização do PDF real + "Gerar PDF"). | `app/admin/raio-x-provas/[id]/relatorio/page.tsx`, `app/admin/raio-x-provas/[id]/relatorio/pdf-version-client.tsx`, `app/lib/pdf/raio-x-report-pdf.ts` |

**Arquivos principais do módulo:**

- `app/admin/raio-x-provas/page-client.tsx` — listagem dark premium, filtros (`FilterSelect`), ordenação por coluna, métricas e exclusão.
- `app/admin/raio-x-provas/nova/page-client.tsx` — formulário de nova análise, normalização, autocomplete/cadastro inline, validação, `StepPct` e overlay de processamento.
- `app/admin/raio-x-provas/[id]/page-client.tsx` — arquivo central do módulo: revisão, `QuestionCard`, `QuestionNavigator`, publicação direta, variações, Raio-X final, Parecer EstudoTOP, relatório e clone.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx` — Versão Tela: landing page final do relatório, backgrounds oficiais e infográficos (não exporta PDF). Desde 2026-11-02 também copia cada questão como PNG (`copyQuestionImage`, `renderQuestionCardPng`, `effectiveBackground`; `html2canvas` com neutralização do gabarito no `onclone`; `H2C_METRICS_PROBE` corrige o texto deslocado no PNG) — ver `docs/Sprint-raio-x.md` §13.8. Também o seletor Dark/Clean (`changeTheme`, classe `rx-theme-*`, overrides `.rx-theme-clean` em `STYLES`); tema inicial vem de `page.tsx` pelo cookie `REPORT_THEME_COOKIE` (`report-model.ts`, junto do tipo `ReportTheme`) — ver §13.9.
- `app/admin/raio-x-provas/[id]/relatorio/report-model.ts` — regras puras do relatório usadas pela Tela e pelo PDF (`buildReportSummary`, `computeDominance`, `moduleTags`, `getQuestionTags`, `questionCorrectLabel`, `isAlternativeCorrect`, `parecerText`, `safeFileName` etc.). Desde 2026-11-01 também `parseRichContent` (HTML da questão → linhas seguras com negrito/itálico/imagens PNG/JPEG embutidas; consumida pela Tela e pelo PDF), `richLineText`, `richContentText` e `UNSUPPORTED_IMAGE_TEXT` — ver `docs/Sprint-raio-x.md` §13.7.
- `app/admin/raio-x-provas/[id]/relatorio/pdf-version-client.tsx` — Versão PDF: gera, pré-visualiza (o próprio Blob) e baixa o PDF.
- `app/lib/pdf/raio-x-report-pdf.ts` — gerador oficial do PDF do Raio-X (React PDF, A4). Ver §18.5.
- `app/admin/raio-x-provas/types.ts` — tipos do módulo.
- `app/admin/raio-x-provas/utils.ts` — labels, status e helpers visuais.
- `app/components/Sidebar.tsx` — item “Raio-X de Provas”.
- `app/components/AppShell.tsx` — `/admin/raio-x-provas/**` recebe o canvas dark pelo ramo administrativo único; não existe mais lista `isDarkPremiumRoute`.

**APIs principais:**

| Endpoint | Arquivo | Função |
|---|---|---|
| `POST /api/admin/exam-analyses/analyze` | `app/api/admin/exam-analyses/analyze/route.ts` | Cria análise, quebra texto em blocos, chama IA, salva análise/questões/dashboard. |
| `GET/PATCH/DELETE /api/admin/exam-analyses/[id]` | `app/api/admin/exam-analyses/[id]/route.ts` | Lê, atualiza, consolida resumo ou exclui análise. |
| `POST /api/admin/exam-analyses/[id]/reprocess` | `app/api/admin/exam-analyses/[id]/reprocess/route.ts` | Reprocessa `summary`, `report` ou `full`. |
| `PATCH /api/admin/exam-analyses/[id]/questions/[questionId]` | `app/api/admin/exam-analyses/[id]/questions/[questionId]/route.ts` | Atualiza questão analisada. |
| `POST /api/admin/exam-analyses/[id]/questions/[questionId]/variations` | `app/api/admin/exam-analyses/[id]/questions/[questionId]/variations/route.ts` | Gera variações de questão. |
| `POST /api/admin/exam-analyses/[id]/clone` | `app/api/admin/exam-analyses/[id]/clone/route.ts` | Gera clone da prova sem salvar no banco. |
| `POST /api/admin/exam-analyses/[id]/clone/variation` | `app/api/admin/exam-analyses/[id]/clone/variation/route.ts` | Gera variação dentro do clone. |
| `POST /api/admin/exam-analyses/[id]/clone/finalize` | `app/api/admin/exam-analyses/[id]/clone/finalize/route.ts` | Salva questões aprovadas e cria simulado clone. |
| `POST/DELETE /api/admin/exam-analyses/[id]/publish` | `app/api/admin/exam-analyses/[id]/publish/route.ts` | Gera/remove token de publicação/link público. |

**Banco/tabelas envolvidas:**

- `exam_analyses` — cabeçalho da análise, metadados, status, dashboard, resumos e relatório.
- `exam_analysis_questions` — questões diagramadas/revisadas, alternativas em JSON, assuntos, gabarito, anulação, imagem e parecer.
- `exam_contests` e `exam_positions` — autocomplete/cadastro inline de concurso e cargo.
- `exam_boards`, `disciplines`, `subjects` — classificação e metadados.
- `questions`, `question_alternatives`, `question_subjects` — destino da publicação direta no banco.
- `simulados`, `simulado_questions` — destino da finalização do clone de prova.

**Regras permanentes do Raio-X:**

- Entrada oficial atual: texto bruto; não há upload/OCR de PDF como fluxo principal.
- Título da análise é automático: `RaioX - Prova - [Concurso] - [Cargo] - [Ano] - [Banca]`.
- Concurso, Cargo, Ano, Banca e Disciplina são obrigatórios.
- O backend sempre normaliza metadados antes de salvar.
- `splitIntoQuestionBlocks()` em `app/lib/utils/question-splitter.ts` é usado no cliente para prévia e no servidor como fonte real da análise.
- **Análise em blocos:** se N blocos forem detectados, o backend deve tentar gerar N questões. Não voltar para chamada única com a prova inteira.
- **Afirmativas I/II/III:** tudo antes das alternativas A-E pertence ao `statement`. Não transformar afirmativas longas em alternativas.
- **`original_number`:** sempre sequencial pela posição (`index + 1`), ignorando número devolvido pela IA.
- **Assunto final:** `subject_ids`/`subject_id` definidos pelo professor têm prioridade sobre `module_name` da IA.
- **Compatibilidade de assuntos:** manter `subject_ids` como fonte principal e `subject_id` como primeiro item para compatibilidade.
- Questões descartadas (`discarded`) não entram nas métricas, dashboard ou relatório.
- Questões anuladas entram como anuladas; ao anular, `answer_key` deve ser limpo.
- `teacher_opinion` é parecer editorial, não tag técnica. Não usar como tag na dobra “O que foi cobrado”.
- **Publicação direta:** questões do Raio-X não devem ir para fila de revisão; publicar com `status: "published"`.
- `orgao` das questões publicadas/variações/clones deve receber `analysis.contest_name || null`.
- `visual_analysis_status` aceita somente `none | pending | applied | review_required | failed`. Nunca usar `not_required` ou `needs_review`.
- PDF oficial do Raio-X fica na rota `/admin/raio-x-provas/[id]/relatorio`; não recriar PDF do dashboard operacional sem autorização.

**Funções e componentes críticos em `[id]/page-client.tsx`:**

| Função/componente | Responsabilidade |
|---|---|
| `saveMetadata` | Atualiza dados editoriais da análise e regenera título. |
| `updateQuestion` | Atualiza estado local de uma questão. |
| `detectDatabaseDuplicates` | Consulta duplicatas no banco e marca questões já existentes. |
| `patchQuestion` | Persiste uma questão analisada. |
| `persistQuestions` | Salva várias questões. |
| `canMarkReviewedWithoutRegeneration` | Decide se análise pode voltar a `reviewed` sem regeneração manual. |
| `saveAnalysis` | Salva status/resumo/metadados da análise. |
| `openRaioXFinal` | Alterna para o modo final validando pendências. |
| `discardQuestion` | Marca questão como descartada. |
| `sendToBank` | Publica questões diretamente no banco via fluxo de import/save. |
| `sendToBankWithModal` | Valida duplicatas/assunto/status e exibe modal antes de publicar. |
| `checkClassification` | Valida se as questões estão classificadas para o relatório. |
| `checkTeacherOpinion` | Valida existência de parecer/insumo editorial. |
| `generateReport` | Gera relatório completo via reprocessamento `report`. |
| `regenerateFinalRaioX` | Regera/consolida a leitura final. |
| `reprocess` | Chama endpoint de reprocessamento. |
| `refazerComNovoTexto` | Reanalisa prova nova a partir de outro texto bruto. |
| `generateVariations` | Gera variações da questão ativa. |
| `RaioXFinalView` | Dashboard final, Parecer EstudoTOP, mapa, relatório e clone. |
| `QuestionCard` | Card de revisão da questão. |
| `VariationReviewPanel` | Revisão/publicação de variações. |
| `CloneProvaModal` | Configuração inicial do clone. |
| `CloneProgressModal` | Progresso de geração do clone. |
| `CloneReviewPanel` | Revisão final do clone antes de salvar. |
| `CloneAlternativeEditor` | Editor de alternativas do clone. |

**Clone de Prova:**

- Recurso implementado em fluxo de duas fases: gerar sem salvar → revisar → aprovar e persistir.
- `POST /clone` gera questões e retorna JSON para revisão, sem gravar no banco.
- `CloneReviewPanel` permite editar enunciado, alternativas, gabarito, dificuldade, assuntos, adicionar questão manual/IA e gerar variações.
- `POST /clone/finalize` salva questões aprovadas, cria simulado e vínculos.
- Simulado clone deve ser rascunho e não deve ser vinculado automaticamente a Jornada.
- Nenhuma questão do clone deve ser salva antes do clique final de aprovação.

**Relatório final / landing:**

- Arquivo central: `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`.
- Usa backgrounds oficiais em `public/images/raio-x/`.
- Constantes relevantes: `HERO_BG`, `SECTION_BLUE_BG`, `SECTION_ORANGE_BG`, `COLORS`.
- Funções auxiliares relevantes: `cleanText`, `cleanBlockText`, `clampText`, `difficultyLabel`, `difficultyTone`, `safeFileName`, `unique`, `getQuestionTags`, `moduleTags`.
- Exportação PDF: Versão PDF (`?versao=pdf`) com os mesmos dados e regras da landing final (`report-model.ts`), nunca do dashboard admin. Arquitetura e paginação em `docs/Sprint-raio-x.md` §13.5 e §18.5 abaixo.

**Pontos de risco:**

- `app/admin/raio-x-provas/[id]/page-client.tsx` é muito grande e concentra vários fluxos; alterar apenas a função/local necessário.
- Renderização de alternativas existe em questão original, variações e clone; testar todos se mudar gabarito, tesourinha, C/E ou RichTextEditor.
- Publicação usa fluxo compartilhado com importação de questões; qualquer mudança no payload deve preservar `temp_id`, `subject_ids`, `subject_id`, `status: "published"` e `orgao`.
- Não confundir `report_content`/relatório final com `dashboard` operacional.
- Reprocessamento `full` pode recriar questões; validar para não misturar prova antiga com prova nova.

**Checklist específico antes de entregar alteração no Raio-X:**

- [ ] Nova análise cria uma análise com N blocos = N questões.
- [ ] Afirmativas e listas permanecem no enunciado.
- [ ] Questão Certo/Errado não vira A/B.
- [ ] Navegação mostra 1..N.
- [ ] Editar enunciado, alternativa, gabarito, dificuldade e assunto funciona.
- [ ] Anular/Desanular funciona e limpa gabarito ao anular.
- [ ] Descartar remove da análise final.
- [ ] Publicar individual e em lote publica direto no banco.
- [ ] Duplicata existente bloqueia publicação e mostra aviso.
- [ ] `orgao` é propagado como concurso da análise.
- [ ] Variações podem ser geradas, editadas, descartadas e publicadas.
- [ ] Raio-X final prioriza assuntos do banco.
- [ ] Relatório abre em `/relatorio` (Versão Tela) e a Versão PDF (`?versao=pdf`) pré-visualiza e baixa o PDF sem cortes.
- [ ] Clone gera sem salvar, permite revisar e só salva no `finalize`.
- [ ] `docs/Sprint-raio-x.md` e este índice foram atualizados quando houver mudança de comportamento.

---


### 3.7 Duplicatas

**Função:** localizar e tratar questões duplicadas.

**Arquivos principais:**

- `app/questoes/duplicatas/page-client.tsx`
- `app/questoes/duplicatas/page.tsx`
- `app/api/admin/questions/duplicates/route.ts`
- `app/api/admin/questions/check-duplicate/route.ts`
- `app/lib/utils/question-formatting.ts`

**Regras:**

- Comparar enunciado e alternativas.
- Considerar normalização de texto.
- Evitar excluir questões sem confirmação.

**Critério de bloqueio (`isBlockingDuplicate`) — ajustado em 2026-06-11:**

- `calculateDuplicateScore` é duplicada localmente em três arquivos: `lib/questions/duplicate-service.ts` (compartilhada por `findBlockingDuplicate`, usada em `generate-ai/route.ts` e `import/save/route.ts`), `app/api/admin/questions/check-duplicate/route.ts` e `app/api/admin/questions/route.ts`.
- **Critério padrão (mantido em todos os fluxos, sem alteração):** bloqueia com base em similaridade de Jaccard — `statementSimilarity >= 0.9`, ou `>= 0.78` com pelo menos 3 alternativas equivalentes, ou `>= 0.72` com 4+ alternativas e `alternativesSimilarity >= 0.9` (ignorando casos genéricos Certo/Errado). Esse critério continua valendo para `/questoes/importar`, `/admin/raio-x-provas`, `/questoes/duplicatas`, `/questoes/gerar-ia`, criação manual em `/questoes/nova` e criação de questão pelo editor de simulado.
- **Exceção — fluxo "Usar como modelo" (`app/questoes/nova/page-client.tsx` em modo modelo do Banco desde 01/10/2026; antes `UseAsTemplateModal`):** o POST para `/api/admin/questions` envia `use_as_template: true`. Apenas nesse caso, `app/api/admin/questions/route.ts` usa `exactMatchOnly` em `calculateDuplicateScore`/`findBlockingDuplicate`, exigindo enunciado normalizado 100% idêntico (`normalizeText`), TODAS as alternativas normalizadas 100% idênticas (mesma quantidade, comparação 1:1 após `normalizeAlternatives` que ordena o array) E mesma `exam_board_id` (banca). Isso evita falso positivo de "questão já existe" ao duplicar uma questão como modelo e alterar seu conteúdo.
- `lib/questions/duplicate-service.ts` e `app/api/admin/questions/check-duplicate/route.ts` permanecem com o critério padrão original, inalterados.
- Ao alterar o critério padrão, replicar em `lib/questions/duplicate-service.ts`, `app/api/admin/questions/check-duplicate/route.ts` e no branch `else` (não-`exactMatchOnly`) de `app/api/admin/questions/route.ts`.

**Bug corrigido (2026-06-12) — `getDuplicatePayload` ignorava questões além da linha 1000:** as buscas em `questions` e `question_alternatives` em `app/api/admin/questions/duplicates/route.ts` não usavam `.range()`, então o limite padrão de 1000 linhas do PostgREST/Supabase truncava o resultado. Com 3.202 questões no banco, as ~2.200 mais recentes (por `created_at`) nunca eram comparadas, deixando duplicatas recentes invisíveis em `/questoes/duplicatas`. Corrigido com paginação em blocos de `FETCH_PAGE_SIZE = 1000` (loop com `.range(from, to)` até a página retornar menos que o tamanho do bloco) para ambas as tabelas.

---

## 4. ALTERNATIVAS / RENDERIZAÇÃO DE QUESTÕES

### 4.1 Renderização de múltipla escolha

**Função:** exibir alternativas com letras e estado visual correto.

**Arquivos onde aparece hoje:**

- `app/questoes/page-client.tsx`
- `app/questoes/revisar/page-client.tsx`
- `app/questoes/[id]/editar/page-client.tsx`
- `app/questoes/[id]/preview/page-client.tsx`
- `app/simulados/[id]/page.tsx`
- `app/simulados/[id]/preview/page-client.tsx`
- `app/meus-simulados/[id]/page-client.tsx`
- `app/meus-simulados/[id]/resultado/page-client.tsx`
- `app/lib/pdf/simulado-result-pdf.ts`

**Regra oficial:**

- Múltipla escolha deve mostrar letras A/B/C/D/E.
- A letra deve seguir o mesmo padrão visual em Questões, Revisar Questões, Preview e Execução.
- Alternativa correta, quando exibida em modo admin/revisão/resultado, deve ter corujinha.

**Ponto de risco:**

- A renderização está duplicada em várias telas. Mudanças futuras devem considerar todas as telas acima.

---

### 4.2 Renderização de Certo/Errado

**Função:** exibir questões Certo/Errado sem tratar como alternativas A/B/C/D.

**Arquivos onde aparece hoje:**

- `app/questoes/page-client.tsx`
- `app/questoes/revisar/page-client.tsx`
- `app/questoes/nova/page-client.tsx`
- `app/questoes/[id]/editar/page-client.tsx`
- `app/questoes/importar/page-client.tsx`
- `app/questoes/gerar-ia/page-client.tsx`
- `app/simulados/[id]/preview/page-client.tsx`
- `app/meus-simulados/[id]/page-client.tsx`

**Regra oficial (atualizada):**

- Certo/Errado deve mostrar apenas `Certo` e `Errado` — nunca A/B/C/D.
- **Layout obrigatório:** Certo à esquerda, Errado à direita, lado a lado (`flex gap-3`).
- **Cores:** Certo correto = verde (`border-emerald-300 bg-emerald-50 text-emerald-800`). Errado correto = vermelho (`border-red-300 bg-red-50 text-red-800`). Não selecionado = neutro (`border-slate-200 bg-slate-50 text-slate-500`).
- **Corujinha:** a alternativa correta exibe `🦉` dentro da bolinha em vez da letra C/E.
- **Modo edição/seleção:** ao clicar numa alternativa assertiva, ela deve se tornar a correta imediatamente (usando `markCorrect` no InlineEditor ou `setAnswerDraft` no card view).
- **Detecção:** função `isTrueFalseQuestion(question)` detecta por `question_type === "true_false"` OU 2 alternativas com labels "c"/"certo" e "e"/"errado".
- **Implementado em:** card VIEW + modo "Mudar resposta" do `page-client.tsx` de Questões; bloco `InlineQuestionEditor` do mesmo arquivo.
- **Pendente de padronização:** `revisar/page-client.tsx`, `simulados/[id]/preview/page-client.tsx`, `meus-simulados/[id]/page-client.tsx` (fora do escopo atual).

---

### 4.3 Tesourinha para cortar alternativas

**Função:** permitir cortar visualmente uma alternativa sem selecionar resposta.

**Arquivos onde deve existir:**

- `app/questoes/page-client.tsx`
- `app/questoes/revisar/page-client.tsx`
- `app/questoes/[id]/editar/page-client.tsx`
- `app/simulados/[id]/preview/page-client.tsx`
- `app/meus-simulados/[id]/page-client.tsx`

**Regra oficial:**

- Deve ser um botão real.
- Deve usar `stopPropagation` quando estiver dentro de área clicável.
- Não pode marcar resposta.
- Deve aplicar risco/opacidade no conteúdo da alternativa.
- Deve funcionar em todas as telas acima, não apenas em Revisar Questões.

**Checklist:**

- [ ] Funciona em Questões.
- [ ] Funciona em Revisar Questões.
- [ ] Funciona em Editar Questão.
- [ ] Funciona no Preview do Simulado.
- [ ] Funciona no Simulado do Aluno.

---

### 4.4 Corujinha da alternativa correta

**Função:** marcar visualmente a alternativa correta com corujinha.

**Arquivos afetados:**

- `app/questoes/page-client.tsx`
- `app/questoes/revisar/page-client.tsx`
- `app/questoes/[id]/editar/page-client.tsx`
- `app/simulados/[id]/page.tsx`
- `app/simulados/[id]/preview/page-client.tsx`
- `app/meus-simulados/[id]/resultado/page-client.tsx`

**Regra:**

- Em áreas administrativas, a alternativa correta pode ser indicada por corujinha.
- Em execução de prova, a corujinha só deve aparecer se a configuração permitir feedback/gabarito.
- Em questões assertivas (Certo/Errado), a corujinha aparece **dentro da bolinha** substituindo a letra C/E quando a alternativa é a correta.
- Constante: `OWL_MARK = "\u{1F989}️"` — definida no topo do arquivo `page-client.tsx` de cada módulo.

---

### 4.5 Inserir / remover alternativa (2026-09-08)

**Função:** em todo editor/importador que edita alternativas de múltipla escolha, permitir inserir uma alternativa vazia ao final (próxima letra disponível) e remover uma alternativa específica, sem depender de reimportação.

**Padrão original (pré-existente, reaproveitado — não duplicado):** `app/components/questions/QuestionEditor.tsx` (`addAlternative`/`removeAlternative`, usado por `/questoes/revisar` e `/questoes/[id]/editar`), `app/questoes/nova/page-client.tsx` e `app/simulados/[id]/editar/page-client.tsx` (modal "Criar questão manualmente") já implementavam o recurso de forma idêntica: limite mínimo de **4** e máximo de **5** alternativas para `question_type = "multiple_choice"`; nova alternativa recebe a próxima letra (`String.fromCharCode(65 + length)`); ao remover, as demais são relabeladas sequencialmente (`String.fromCharCode(65 + índice)`); `is_correct` é uma propriedade do próprio objeto da alternativa (não uma referência externa por label), então o gabarito acompanha automaticamente a alternativa certa através da remoção/relabel, sem lógica extra — se a removida era a correta, nenhuma fica marcada (exige nova seleção antes de salvar).

**Estendido nesta data, replicando exatamente o mesmo padrão (limite 4–5, relabel, gabarito por objeto), para os editores que ainda não tinham o recurso completo:**

- `app/questoes/importar/page-client.tsx` (Importador com IA) — já existia `removeAlternative`; adicionado `addAlternative`. Botão "Adicionar alternativa" abaixo da lista de alternativas de cada card, ao lado do botão "Excluir" já existente por alternativa. Atualiza apenas o estado local (`questions`) — a persistência real ocorre no envio (`Enviar para revisão`/`Arquivar`/`Arquivar selecionadas`), que já envia a lista de `alternatives` vigente para `POST /api/admin/questions/import/save` (nenhuma mudança no endpoint).
- `app/questoes/page-client.tsx` (`InlineQuestionEditor`, editor inline do Banco de Questões) — não tinha nenhum dos dois; adicionados `addAlternative`/`removeAlternative` e os respectivos botões. Persiste via `PATCH /api/admin/questions/[id]` (mesmo endpoint já usado por `QuestionEditor.tsx`, que já substitui `question_alternatives` por completo a cada salvamento — nenhuma mudança no endpoint).
- `app/questoes/gerar-ia/page-client.tsx` (Gerar Questões com IA) — não tinha nenhum dos dois; adicionados via `onChange({ alternatives: ... })` no card (`GeneratedQuestionCard`/`GeneratedAlternativeEditor`, novo prop opcional `onRemove`). Persiste no envio via `POST /api/admin/questions/import/save` (mesmo endpoint do Importador, sem mudança).

**Certo/Errado preserva comportamento próprio, sem alteração:** nenhum dos editores acima exibe os botões de inserir/remover quando `question_type === "true_false"` — o par fixo `Certo`/`Errado` continua sendo o único caminho para esse tipo, como já era.

**Não alterados (já tinham o recurso, verificado e preservado):** `app/questoes/nova/page-client.tsx`, `app/questoes/[id]/variacoes/page-client.tsx`, `app/simulados/[id]/editar/page-client.tsx` (modal de criação manual), `app/components/questions/QuestionEditor.tsx` (e por consequência `/questoes/revisar` e `/questoes/[id]/editar`).

**Fora do escopo desta entrega (recurso ainda ausente, não implementado aqui):** `UseAsTemplateModal` em `app/questoes/page-client.tsx` (fluxo "Usar como modelo") edita texto/gabarito das alternativas mas não tem inserir/remover — não foi alterado por não constar na lista de telas solicitada; registrar como pendência se o fluxo precisar do recurso no futuro. **Resolvido em 01/10/2026:** o modal foi removido; "Usar como modelo" do Banco usa o Criador Manual, que já tem inserir/remover alternativas.

**Persistência:** nenhum endpoint foi alterado — `PATCH /api/admin/questions/[id]` (delete + insert completo de `question_alternatives`) e `POST /api/admin/questions/import/save` já suportavam corretamente inserir, remover e reordenar alternativas antes desta entrega; apenas a UI passou a expor o recurso nos pontos que faltavam. Nenhuma migration foi necessária.

---

### 4.6 Posição do campo "Tópicos da questão" e camada do dropdown (2026-09-08)

**Regra global:** em todo editor/importador de questões com alternativas, o campo "Tópicos da questão" (`EvaluatedTopicsInput`) deve aparecer **depois da última alternativa** (ou depois do bloco Certo/Errado, quando aplicável) — nunca entre o enunciado e as alternativas. Ordem de referência (padrão de `/questoes/revisar`, via `QuestionEditor.tsx`, que já estava correto): Enunciado → Alternativas → Tópicos → Comentário/explicação → demais campos.

**Exceção:** questões sem alternativas mantêm o campo logo após o enunciado (não há bloco de alternativas para posicionar depois).

**Telas auditadas:**
- **Já corretas, preservadas sem alteração:** `app/components/questions/QuestionEditor.tsx` (referência — usado por `/questoes/revisar` e `/questoes/[id]/editar`), `app/questoes/importar/page-client.tsx`, `app/questoes/gerar-ia/page-client.tsx`, `app/questoes/page-client.tsx` (`InlineQuestionEditor`), `app/simulados/[id]/editar/page-client.tsx` (as três telas de criação de questão desse arquivo — modal "Criar questão manualmente", formulário "Usar como modelo" e o card de criação avulsa).
- **Corrigida:** `app/questoes/nova/page-client.tsx` — o bloco de "Tópicos avaliados" estava posicionado entre o enunciado e o bloco de alternativas/Certo-Errado. Movido para depois do bloco de alternativas (incluindo o botão "Adicionar alternativa") e antes do campo "Comentário do professor". Alteração puramente de posição no JSX — nenhum estado, handler ou persistência foi tocado.
- **Não aplicável (sem campo de tópicos):** `app/questoes/[id]/variacoes/page-client.tsx`, `UseAsTemplateModal` em `app/questoes/page-client.tsx` (histórico: modal removido em 01/10/2026; o fluxo usa o Criador Manual, que tem Tópicos).

**Dropdown/autocomplete de sugestões — correção centralizada:** `app/components/questions/EvaluatedTopicsInput.tsx` — o menu de sugestões usava `z-30`, valor baixo demais quando o card que contém o campo (em telas com lista de vários cards, como o Importador e o Gerar IA) disputa camada com cards/painéis vizinhos ou barras flutuantes que já usam `z-40`/`z-[9999]` no padrão do projeto (documentado nesta seção 14.5). Elevado para `z-[9999]` — mesmo padrão já usado por todos os outros dropdowns customizados do sistema (`SimpleSelectDropdown`, `BoardFilterDropdown`, `YearFilterDropdown`, etc.). Correção feita uma única vez, no componente compartilhado — nenhum consumidor precisou de ajuste de camada. **Necessária, mas insuficiente por si só — ver seção 4.9 (2026-09-08): o problema tinha uma segunda causa (stacking context da animação de entrada dos cards), corrigida com portal.**

**Preservado sem alteração:** cores, bordas, comportamento de digitar/selecionar/remover tópico, criação de tópico novo, busca/filtro do catálogo, atalhos de teclado (setas, Enter, `;`, Escape).

---

### 4.7 Padronização textual dos botões de alternativa (2026-09-08)

**Texto oficial, obrigatório em todo editor/importador de questões:**
- Inserir: **"Adicionar alternativa"**
- Remover: **"Remover alternativa"**

Nunca variações como "Adicionar Alternativa", "Inserir alternativa", "Nova alternativa", "Excluir alternativa", "Apagar alternativa", "+ alternativa", ou texto dinâmico com a próxima letra no botão (ex.: "Adicionar alternativa E)"). A letra da nova alternativa é resultado da ação (aparece na bolinha/label do campo criado), nunca parte do nome do botão — nome da ação é estável.

**Inconsistências encontradas e corrigidas (texto apenas — nenhuma lógica, classe estrutural ou comportamento tocado):**
- `app/components/questions/QuestionEditor.tsx` (editor central/referência) — usava **"Adicionar resposta {letra}"** e **"Excluir"**; corrigido para "Adicionar alternativa" e "Remover alternativa" (título do botão e texto visível).
- `app/questoes/importar/page-client.tsx`, `app/questoes/gerar-ia/page-client.tsx`, `app/questoes/page-client.tsx` (`InlineQuestionEditor`) — o botão de inserir mostrava a letra dinâmica ("Adicionar alternativa E)"); removida, mantendo apenas "Adicionar alternativa". O de remover usava `title` como "Excluir alternativa {letra}" (ou, no caso do Gerar IA, nenhum texto visível); padronizado `title="Remover alternativa"` e adicionado/corrigido o texto visível `<span className="hidden xl:inline">Remover alternativa</span>` — mesmo padrão de visibilidade condicional (ícone sempre visível, texto a partir do breakpoint `xl`) já usado por essas telas.
- `app/simulados/[id]/editar/page-client.tsx` (modal "Criar questão manualmente") — o `PremiumButton` de remover mostrava apenas "Excluir"; corrigido para "Remover alternativa". O de adicionar já estava correto ("Adicionar alternativa").
- `app/questoes/[id]/variacoes/page-client.tsx` — o botão de inserir usava o caractere "+" como texto literal ("+ Adicionar alternativa"); substituído por um ícone `<Plus>` (mesmo padrão de ícone usado nas demais telas), mantendo apenas o texto "Adicionar alternativa". O botão de remover já usava `title="Remover alternativa"` — preservado sem alteração.
- `app/questoes/nova/page-client.tsx` — já estava com o texto correto em ambos os botões; nenhuma alteração textual necessária (apenas o reposicionamento do campo de tópicos, feito numa entrega anterior).

**Preservado, não redesenhado:** ícone de cada botão (`Plus`/`Trash2`, exceto o `X` do botão de remover em Variações — ver nota abaixo), tipografia (`text-xs`/`text-sm` `font-semibold`, conforme o botão já usava), cores/tema clean vs dark, alturas, raios de borda, paddings, estados `hover`/`focus`/`disabled` de cada botão — só o texto foi unificado. Nenhum componente `PremiumButton` foi trocado por marcação customizada, nem o inverso.

**Nota (atualizada em 4.8 abaixo):** o botão de remover em Variações usava ícone circular `X` sem texto visível na entrega anterior — na entrega de 2026-09-08 (seção 4.8), essa e outras divergências estruturais foram revisadas e alinhadas ao padrão do Importador com IA.

**Preservado integralmente:** lógica de inserir/remover, limites mínimo/máximo de cada tela (4–5 na maioria; 2 em Variações), ajuste de gabarito na remoção, comportamento Certo/Errado, arquivamento, envio para revisão, parser, tópicos após alternativas, ordenação pt-BR, persistência — nenhum desses pontos foi tocado.

---

### 4.8 Padronização estrutural do bloco de alternativas (2026-09-08)

**Referência visual/estrutural oficial:** o bloco de alternativas do Importador com IA (`app/questoes/importar/page-client.tsx`). Todos os editores/importadores de questões que editam alternativas devem seguir esta estrutura, na mesma ordem, em uma única linha (`flex items-start gap-3`):

1. Badge circular único (`h-7 w-7 rounded-full`) — mostra a letra quando não é a correta (botão clicável, `onClick` marca como correta) ou a coruja (`OWL_MARK`, `span` não-clicável) quando é a correta. **Nunca dois elementos separados** (letra + botão de marcar) — é um único badge com os dois estados.
2. Editor de texto (`RichTextEditor`, `compact`) ocupando a área principal (`min-w-0 flex-1`) — toolbar dentro do próprio campo, não acima.
3. Campos auxiliares específicos da tela (ex.: botão de imagem por alternativa), se a tela já os tiver — posicionados entre o editor de texto e o botão de remover.
4. Botão "Remover alternativa" **por último**, à direita da linha.

Alternativa correta: fundo verde suave (`bg-emerald-50`/`bg-emerald-500/[0.08]` conforme o tema) e borda verde (`border-emerald-200`/`border-emerald-500/30`) no card; badge com fundo verde sólido e coruja branca.

**Divergências encontradas e corrigidas (estrutura, não apenas texto):**
- `app/components/questions/QuestionEditor.tsx` (estado expandido) — o botão "Remover alternativa" vinha **antes** do badge/letra (ordem: remover → letra → texto → imagem). Reordenado para letra → texto → imagem → remover, igual ao Importador. O estado colapsado já estava na ordem correta (letra → prévia clicável → remover) e não foi alterado. O mecanismo de colapsar/expandir (`useState(!hasContent)`, botão "Colapsar") foi **preservado** — não é parte da estrutura da linha de alternativa em si, é um recurso adicional específico deste editor central (usado por `/questoes/revisar` e `/questoes/[id]/editar`), útil para questões com alternativas longas onde o usuário revisa uma questão de cada vez; removê-lo seria uma mudança de comportamento além do pedido de estrutura visual do bloco.
- `app/questoes/nova/page-client.tsx` — tinha **dois elementos separados** para letra e "marcar como correta" (um `<span>` com a letra + um `<button>` redondo com a coruja), nessa ordem: remover → letra (span) → marcar (button) → texto → imagem. Unificado em um único badge (padrão Importador) e reordenado para badge → texto → imagem → remover.
- `app/questoes/page-client.tsx` (`InlineQuestionEditor`, Banco de Questões) — mesma duplicação de `nova` (botão redondo + `<span>{label})</span>` com parêntese literal, prática já vetada por este índice — ver padrão de alternativas em `AGENTS.md`/seção 3.1: "a letra fica dentro da bolinha... não usar o padrão 'A)' como prefixo de texto"). Unificado em um único badge; ordem badge → texto → remover já estava correta, não precisou mudar.
- `app/questoes/[id]/variacoes/page-client.tsx` — estado expandido tinha o botão de remover **antes** do badge (mesmo problema de `QuestionEditor.tsx`); reordenado. O botão de remover usava ícone `X` circular sem texto visível; padronizado para `Trash2` com texto `hidden xl:inline` (mesmo padrão condicional de importar/nova/gerar-ia). O estado colapsado não tinha nenhum botão de remover (só era possível remover após expandir); adicionado, na mesma posição/estilo do estado colapsado de `QuestionEditor.tsx`. Colapsar/expandir (mesmo padrão de `QuestionEditor.tsx`, componentes distintos mas arquitetura idêntica) foi preservado pela mesma razão.
- `app/simulados/[id]/editar/page-client.tsx` (modal "Criar questão manualmente") — usava layout `grid md:grid-cols-[64px_1fr_auto]` (não `flex`) e um botão `PremiumButton` de texto ("Marcar"/"Gabarito") **separado** do badge da letra para marcar a resposta correta, além do badge não ter estado de coruja (mostrava só a letra, mesmo quando correta). Convertido para `flex items-start gap-3`; badge único (letra ou coruja) com `onClick` assumindo a função do antigo botão "Marcar"/"Gabarito" (removido, redundante); editor de texto em `flex-1`; botão de remover (`PremiumButton variant="danger"`, já com o texto oficial) mantido por último. O outro fluxo de criação neste mesmo arquivo ("Usar como modelo"/"Criada a partir de modelo") não tem inserir/remover e usa um formulário de campos avulsos (`PremiumInput`) estruturalmente diferente por natureza — fora do escopo desta padronização (não é um "card de alternativa").
- `app/questoes/gerar-ia/page-client.tsx` (`GeneratedAlternativeEditor`) — já seguia a estrutura do Importador (foi implementado espelhando esse padrão numa entrega anterior); nenhuma mudança estrutural necessária.

**Diferença clean/dark permitida, preservada:** cores de fundo/borda/hover (`slate`/`white` no clean, `white/[0.0X]` no dark), conforme já era. Nenhuma estrutura, ordem ou texto diferem entre clean e dark.

**Preservado integralmente (nenhuma lógica tocada):** `addAlternative`/`removeAlternative`/`markCorrect` (mesmos handlers, apenas religados a elementos JSX reorganizados), limites mínimo/máximo de cada tela, ajuste de gabarito na remoção, Certo/Errado (não usa este bloco — layout próprio, inalterado), arquivamento, arquivar selecionadas, envio para revisão, parser, duplicidade, tópicos após alternativas (posição não tocada), dropdown de tópicos em `z-[9999]`, ordenação pt-BR, persistência, endpoints, banco de dados.

---

### 4.9 Dropdown de tópicos via portal — correção da causa raiz real (2026-09-08)

**Problema reportado:** no Importador com IA, com uma seleção ativa (barra fantasma `SelectionGhostBar` visível), o dropdown de sugestões de "Tópicos avaliados" abria parcialmente **atrás** da barra — mesmo já estando em `z-[9999]` (seção 4.6). Print do usuário confirmou parte das sugestões cobertas pela barra.

**Causa raiz real:** `z-[9999]` só resolve disputas de camada **dentro do mesmo stacking context**. Cada card de questão do Importador tem `motion-safe:animate-[importCardIn_...]`, e o keyframe `importCardIn` (`app/globals.css`) anima `opacity` e `transform`. Pela especificação de CSS, qualquer elemento com uma animação que afeta `opacity`/`transform`/`filter` cria **stacking context próprio** — independentemente de a animação já ter terminado. Isso prende o `z-[9999]` do dropdown (renderizado `position: absolute` dentro do card) ao nível de camada do **card como um todo** (efetivamente `z-30`, do `focus-within:z-30` do próprio card, ou menor). A barra fantasma usa `position: fixed` com `z-[9000]`, fora dessa árvore, então sempre vencia a disputa — subir o z-index do menu para qualquer valor não resolvia, porque ele nunca competia diretamente com a barra no mesmo contexto.

**Solução aplicada — centralizada em `app/components/questions/EvaluatedTopicsInput.tsx`:** o menu de sugestões passou a ser renderizado via `createPortal` diretamente em `document.body`, com `position: fixed` e coordenadas calculadas por `getBoundingClientRect()` do campo (recalculadas ao abrir e, enquanto aberto, a cada `scroll`/`resize` da janela). Ao sair da árvore do card, o menu deixa de estar sujeito ao stacking context da animação — `z-[9999]` volta a ser comparado no nível raiz do documento, acima de qualquer card, painel ou da barra fantasma (`z-[9000]`). ~~Também passou a abrir para cima quando não há espaço suficiente abaixo (menos de 160px) e há mais espaço acima~~ — **decisão revertida em 2026-09-10, ver seção 4.11**: essa inversão fazia o menu cobrir a própria questão em edição na tela de revisão. O portal em si (a parte que resolve o stacking context) permanece inalterado.

**Por que não quebra a barra fantasma:** `app/components/ui/SelectionGhostBar.tsx` não foi tocado — mesmo `z-[9000]`, mesma posição, mesmos botões (Arquivar selecionadas, Enviar para revisão, Limpar seleção, Descartar). A correção não baixou a camada da barra; apenas fez o menu de tópicos escapar do contexto que o prendia, para poder ficar acima dela quando necessário.

**Sem portal de âncora pré-existente no projeto:** os usos de `createPortal` já existentes (`QuestionCodePopupLink.tsx`, `DraftRestoreModal.tsx`, `TopCoinRewardModal.tsx`) são modais de tela cheia centralizados, sem lógica de ancoragem a um campo — não reaproveitáveis para este caso; a lógica de posicionamento foi implementada localmente, apenas neste componente.

**Preservado sem alteração:** busca/filtro do catálogo, seleção de sugestão (`onMouseDown` com `preventDefault` continua evitando que o clique feche o campo antes do clique registrar — comportamento independente da posição do menu no DOM), criação de tópico (`commitDraft`), remoção de tópico selecionado, navegação por teclado (setas/Enter/`;`/Escape), ordenação pt-BR das sugestões, visual (cores, bordas, sombra, hover, item ativo, tipografia) idêntico ao anterior — só a posição/camada de renderização mudou. Nenhum consumidor (`importar`, `gerar-ia`, `nova`, `page-client.tsx`, `QuestionEditor.tsx`, `simulados/[id]/editar`) precisou de alteração — a correção ficou inteiramente dentro de `EvaluatedTopicsInput.tsx`.

---

### 4.10 Dimensões e estrutura do painel do editor — referência oficial: Importador com IA (2026-09-08)

**Regra:** o painel/card de um editor/importador de questões deve ter respiro interno (padding) consistente entre TODAS as suas seções — cabeçalho de metadados, enunciado, alternativas, tópicos, comentário — nunca uma mistura de seções "flush" (coladas na borda do card, separadas só por `border-b`) com outras seções isoladas dentro de um wrapper com padding próprio. Referência de estilo do bloco de metadados editável (Tipo/Banca/Ano/Assuntos/Dificuldade): um "pill" arredondado com borda e fundo em degradê (`rounded-[1.5rem] border border-orange-200 bg-gradient-to-r from-orange-50 via-white to-amber-50 p-3`), inserido dentro do padding geral do card — não uma barra de cabeçalho colada nas bordas do card com `border-b`.

**Causa raiz encontrada em `app/questoes/nova/page-client.tsx` (Criador Manual):** o `<article>` externo do card não tinha padding próprio nem a classe `et-clean-question-body` (usada por `/questoes/importar` e pelo modal de criação manual em `/simulados/[id]/editar`). As duas linhas de metadados (Tipo/Banca/Ano/Assuntos/Dificuldade e Disciplina/Status) ficavam coladas nas bordas do card, separadas do restante do conteúdo (Enunciado em diante) por um `<div>` interno com seu próprio `p-4 md:p-6` — dois ritmos de espaçamento diferentes dentro do mesmo card, o que produzia exatamente a sensação relatada: painéis "colados na margem"/"fragmentados", menos premium que o Importador.

**Correção aplicada, só em `app/questoes/nova/page-client.tsx`:**
- `<article>` externo ganhou `et-clean-question-body` e `p-5` (mesmo padrão de `app/questoes/importar/page-client.tsx` e do modal de criação manual em `app/simulados/[id]/editar/page-client.tsx`).
- Metadados (Tipo/Banca/Ano/Assuntos/Dificuldade) migrados da barra `border-b`/`bg-slate-50/70`/`grid xl:grid-cols-5` para o mesmo "pill" gradiente usado pelo Importador (`et-clean-metadata` + `et-clean-metadata-grid flex flex-wrap items-end gap-3`, com os campos usando os mesmos seletores de largura `et-clean-meta-compact`/`et-clean-meta-board`/`et-clean-meta-year`/`et-clean-meta-subjects` já documentados na seção 5.1/14.5). A classe "Banca" ganhou `et-clean-meta-board` (não tinha classe de largura antes).
- Linha Disciplina/Status também migrada de barra `border-b` para um painel arredondado com margem própria (`rounded-[1.5rem] border border-slate-200 bg-slate-50/70 p-3`), preservando seu próprio grid interno `md:grid-cols-[1fr_240px]` (esses dois campos não têm equivalente direto no Importador, então não usam o "pill" laranja).
- O wrapper do corpo (Enunciado em diante) perdeu o `p-4 md:p-6` próprio no caso normal (o `<article>` já fornece o padding); o caso de "possível duplicata" manteve seu destaque próprio (`border-2 border-red-500/40 bg-red-500/[0.05] p-4 md:p-6`), agora como um realce adicional dentro do padding do card, não mais como a única fonte de padding do corpo.

**Outros editores verificados, sem alteração (já consistentes, cada um com um padrão próprio e internamente coerente — não apresentam a mistura de ritmos encontrada em `nova`):**
- `app/questoes/gerar-ia/page-client.tsx` (`GeneratedQuestionCard`) — usa seções `border-b` com `px-6 py-4`/`px-6 py-5` uniformemente do início ao fim do card (sem wrapper de padding adicional depois); o cabeçalho mostra metadados como badges somente leitura (banca/tipo/disciplina/dificuldade já definidos na geração), não campos editáveis — não há bloco de metadados editável equivalente ao do Importador para comparar diretamente.
- `app/components/questions/QuestionEditor.tsx` (`/questoes/revisar`, `/questoes/[id]/editar`) — mesmo padrão de seções `border-b` com `px-6 py-4`/`px-6 py-5` uniforme (tema dark); consistente internamente, sem mistura de ritmos.
- `app/questoes/page-client.tsx` (`InlineQuestionEditor`) — um único wrapper `space-y-4 p-5` envolve toda a edição (metadados, enunciado, alternativas, tópicos, comentário); já consistente.
- `app/simulados/[id]/editar/page-client.tsx` (modal "Criar questão manualmente") — `<section>` externo já usa `et-clean-question et-clean-question-body ... p-5`; o bloco de metadados (`et-clean-metadata et-clean-metadata-fields`) já fica dentro desse padding (sem o pill laranja do Importador, mas sem o problema de ficar colado na borda). Diferença puramente cosmética (falta só o destaque de cor), não estrutural — não alterado, para manter o diff mínimo.
- `app/questoes/[id]/variacoes/page-client.tsx` — usa `<PageBackground>` sem `variant` (tema dark/"jornada", container `max-w-7xl`) com layout de duas colunas (`grid-cols-[minmax(0,1fr)_370px]`, conteúdo principal + painel lateral fixo de 370px) — uma forma de página estruturalmente diferente das telas de formulário único, mantida como está (comportamento próprio já preservado, conforme já registrado nesta mesma seção do índice para a padronização anterior).

**Preservado integralmente:** todos os handlers e estado (`markTemplateEdited`, `updateQuestion`, `setYear`, etc.) — só classes/wrappers de apresentação foram tocados; estrutura badge → editor → remover das alternativas (seção 4.8); tópicos após alternativas (seção 4.6); dropdown de tópicos via portal (seção 4.9); textos "Adicionar alternativa"/"Remover alternativa" (seção 4.7); Certo/Errado; arquivamento; envio para revisão; parser; ordenação pt-BR; persistência; endpoints; banco de dados — nada disso foi tocado.

---

### 4.11 Dropdown de tópicos sempre para baixo + visual premium + "Preparar para fila" automático na Revisão (2026-09-10)

**Regra definitiva do dropdown:** o dropdown de "Tópicos avaliados" (`EvaluatedTopicsInput.tsx`) abre **sempre para baixo**. Ele pode sobrepor cards subsequentes (fica acima deles por ser renderizado via portal em `document.body`, `z-[9999]`), mas nunca inverte para cima nem cobre a própria questão em edição.

**Causa raiz do bug relatado (dropdown cobrindo a questão atual na Revisão):** a seção 4.9 (2026-09-08), ao resolver o stacking context via portal, também introduziu uma lógica de inversão (`openUpward = spaceBelow < 160 && spaceAbove > spaceBelow`) que abria o menu para cima quando faltava espaço abaixo. Como o campo de tópicos fica perto do fim do card na tela de revisão, essa inversão fazia o menu cobrir boa parte da própria questão — exatamente o problema reportado. **Corrigido:** a função `updatePosition()` (`EvaluatedTopicsInput.tsx`) não decide mais direção — sempre calcula `top: rect.bottom + 4`, com `maxHeight: min(420, max(spaceBelow - 12, 120))` e rolagem interna quando o espaço é pequeno. O restante do portal (coordenadas por `getBoundingClientRect`, recálculo em `scroll`/`resize`, `z-[9999]`) não foi tocado — só a decisão de inverter foi removida.

**Visual premium (aplicado no componente central, variante `dark` — usada em `/questoes/revisar`, `/questoes/[id]/editar` via `QuestionEditor.tsx`, e no editor inline do Banco de Questões):** o dropdown deriva da mesma família visual do card que hospeda o campo — o wrapper "Tópicos avaliados" nesses três consumidores usa `border-blue-400/30 bg-blue-500/[0.05] shadow-inner shadow-blue-950/20` com um glow externo `bg-gradient-to-b from-blue-400/25 via-blue-400/[0.06] to-transparent blur-[10px]` (`QuestionEditor.tsx`, `questoes/page-client.tsx`). O menu (portalizado, fora dessa árvore) reaproveita a mesma paleta: fundo em gradiente `linear-gradient(180deg, rgba(30,58,138,0.32) 0%, rgba(7,17,31,0.97) 55%, rgba(3,9,20,0.98) 100%)` (azul visível no topo, onde encosta no campo, esmaecendo para uma superfície escura de leitura), borda `border-blue-400/30` (mesma cor/opacidade do card), sombra composta (`inset` azul-claro sutil no topo + sombra de profundidade + glow azul externo — nunca só `shadow-black`), `backdrop-blur-sm`, `rounded-2xl` (mesmo raio do card), divisores entre opções em `border-blue-400/[0.10]` (em vez de branco neutro) e scrollbar reaproveitando a classe global já existente `.premium-sidebar-scroll` (nenhuma scrollbar nova criada). Texto das opções com glow branco mais perceptível (`text-white/95` + `text-shadow:0_0_5px_rgba(255,255,255,0.28),0_0_10px_rgba(255,255,255,0.12)`, via classe arbitrária Tailwind, nunca inline style); hover/destaque por teclado mantidos na mesma família azul (`bg-blue-400/[0.10]` hover, `bg-blue-400/[0.18]` destacado — texto laranja no item destacado, mesmo acento já usado no resto do app para item ativo). A variante `light` (Importador, Criador Manual, Gerador com IA, editor de Simulado) **não foi alterada** — mantém o fundo claro original, coerente com o tema claro dessas telas (não virou navy).

**"Preparar para fila" automático em `/questoes/revisar` (novo):** durante a sessão atual, adicionar um tópico avaliado ou alterar o gabarito (`markCorrect`, usado tanto para múltipla escolha quanto para Certo/Errado via `TrueFalseEditor`) ativa automaticamente o switch **"Preparar para fila"** daquela questão (`publicationQueueIds`/`queuedForPublication` — o mesmo estado que já existia, controlado por `togglePublicationQueue`/o botão de switch no card). **O checkbox "Selecionar" (`selectedIds`/`isSelected`) não é alterado** — são dois conceitos independentes na tela (seleção em massa vs. preparação individual para a fila). Novo prop opcional `onAutoPrepareForQueue?: () => void` em `QuestionEditorProps` (`QuestionEditor.tsx`), chamado de dentro de `markCorrect` e do `onChange` de `EvaluatedTopicsInput` (quando `evaluated_topics.length > 0`) — nunca em um `useEffect` de carregamento, então uma questão que já chega com tópico/gabarito preenchido **não** liga o switch automaticamente; só uma edição real feita pelo usuário nesta sessão dispara. A ativação é sempre **ensure** (`ensureQueuedForPublication`, `app/questoes/revisar/page-client.tsx` — só adiciona a `publicationQueueIds` se ainda não estiver lá), nunca um toggle cego: um switch já ligado nunca é desligado pela automação, e remover um tópico depois não desliga. A ação não confirma fila, não altera `status` no banco e não publica — só liga o switch local; o envio (`formPublicationQueue`, PATCH `status: ready_to_publish`) continua exigindo clique explícito em "Formar fila" (com confirmação). `onAutoPrepareForQueue` é opcional e não usado em `/questoes/[id]/editar` (mesmo `QuestionEditor.tsx`) — nenhum efeito lá. **Este recurso é específico de `/questoes/revisar`** — não existe (nem deve existir) no Banco de Questões (`/questoes`), que não tem o conceito de `queuedForPublication`.

**Exportação TXT em lote (novo, `/questoes` — Banco de Questões):** com questões selecionadas (checkbox individual ou "Selecionar todas" já existentes, reaproveitados sem alteração — `toggleQuestion`/`toggleAllVisible`), a barra de seleção (`SelectionGhostBar`) ganha a ação "Exportar TXT". Exporta exatamente as questões em `selectedIds`, na ordem de `filteredQuestions` (a mesma ordem visual da lista, já filtrada por todos os filtros ativos — assunto, banca, ano, dificuldade, órgão, busca, status). Gerado 100% no client (`formatQuestionForTxtExport`, `app/questoes/page-client.tsx`) a partir dos dados já carregados na página (`statement`, `question_alternatives` com `is_correct`/`order_number` reais — nenhuma nova chamada à API). Formato por questão: enunciado (HTML convertido para texto via `stripHtmlForTxtExport` — `<br>`/`</p>`/`</li>` viram quebra de linha, tags removidas, entidades decodificadas, acentos preservados), linha em branco, alternativas em sequência com `*` imediatamente antes da letra da alternativa correta (`*A)`, nunca reconstruído por label — vem sempre de `is_correct`; questão anulada sem nenhuma alternativa marcada como correta não recebe nenhum `*`, nunca inventa gabarito; questão anulada recebe a marca `[QUESTÃO ANULADA]` logo após o enunciado). Certo/Errado usa o mesmo formatador (`*C) Certo`/`E) Errado`, labels reais, nunca convertido para A/B). Separador entre questões: `"\n\n\n\n\n"` (`TXT_EXPORT_QUESTION_SEPARATOR`) — 1 quebra fecha a última linha da questão anterior + 4 linhas em branco antes da próxima. Arquivo `.txt`, UTF-8 com BOM (`TXT_EXPORT_BOM`, para o Bloco de Notas do Windows exibir acentuação corretamente), nome `questoes-<assunto-normalizado>-<data>.txt` quando há exatamente um assunto filtrado, senão `questoes-exportadas-<data>.txt`. Download via `Blob`/`URL.createObjectURL`/`<a download>` (mesmo padrão de `SimuladoPdfReport.tsx`), sem nenhuma API nova. **Limitação registrada:** questões com imagem exportam apenas o texto do enunciado (nenhuma URL/base64 de imagem é inserida no `.txt`) — não há convenção de texto indicativo de imagem já estabelecida no sistema para reaproveitar, então nada foi inventado nesta Sprint.

**Exportação TXT em todas as áreas de questões (2026-10-10):** o exportador foi extraído **sem alteração** de `app/questoes/page-client.tsx` para `lib/questions/txt-export.ts` (`TXT_EXPORT_QUESTION_SEPARATOR`, `TXT_EXPORT_BOM`, `formatQuestionForTxtExport`, `buildQuestionsTxtContent`, `buildTxtExportFileName(nomeDoAssuntoÚnico)`, `downloadQuestionsTxt(questões, nomeDoArquivo)`) — fonte única do formato. Os tipos `TxtExportAlternative.label/text` passaram a aceitar `null` (exigência do tipo da tela Revisar); a saída é idêntica. (No adendo do mesmo dia o arquivo ganhou a linha de identificação dos filtros e a numeração `01)`; o texto de cada questão segue igual — ver "Adendo" abaixo.) **Telas atendidas:** Banco de Questões em todos os status e filtros, inclusive a fila `/questoes?status=ready_to_publish` — o botão já existia ali (vem antes da ramificação por status e o checkbox "Selecionar" não depende de status); e **Revisar questões** (`/questoes/revisar`, `exportSelectedQuestionsAsTxt` em `useCallback`), botão "Exportar TXT" na `SelectionGhostBar` com 1+ selecionadas, antes de "Descartar selecionadas" — exporta as questões de `selectedIds` presentes em `filteredQueue`, na ordem visual; não usa `publicationQueueIds`, não altera status, fila de revisão nem "Preparar para fila". Causa da ausência em Revisar: o recurso foi criado apenas no Banco. **Telas excluídas (justificativa):** Importador, Gerar com IA e Variações (questões ainda não salvas, rascunhos de entrada), Raio-X (`exam_analysis_questions`, entidade própria, com relatório/PDF), editor de Simulado (seleção para compor o simulado) e todas as telas de aluno (resultado/prova — exporia questões e gabarito). Segurança: as duas telas exigem `requireAdminPage`; a exportação usa só dados já carregados, sem endpoint novo. Testes: `tests/export-txt-question-bank.spec.ts` (30), incluindo comparação byte a byte com o formatador original lido do commit `52eb355`.

**Filtro de Status com multisseleção + Selecionar todas na Revisão (2026-10-10).** Telas: Banco de Questões (`/questoes`) e Revisar questões (`/questoes/revisar`) — as únicas listagens administrativas de **questões** com filtro de Status. Os filtros de Status de outras entidades (alunos, jornadas, simulados, logs, ajuda, Hotmart, tentativas de cadastro, Raio-X) não foram alterados: regras distintas e fora do escopo. Campos de **edição** de status continuam seleção única.
- `app/components/questions/StatusFilterDropdown.tsx` (novo): dropdown com checkboxes no mesmo padrão visual/interação do filtro de Ano (rascunho + Limpar/Aplicar, contador laranja), com a linha **Todos** (lista vazia = sem restrição; marcá-la limpa as seleções; sem nenhum status marcado volta a Todos). Rótulo: Todos / nome do status / "N status selecionados".
- `lib/questions/status-filter.ts` (novo, regras puras): `bankStatusMatches` (OU entre os status; mesmo predicado de antes por status — "Publicada" inclui `active`, "Anuladas em Simulados" é derivado de `simulado_questions`; Todos exclui `pending_review`/`ready_to_publish`), `bankStatusLoadPlan` (carga do servidor: um status = mesma consulta de antes; vários = `.in()` da união; "Anuladas em Simulados" exige a carga de Todos), `bankStatusSelectionCovered` (decide se a nova seleção exige recarregar), `parseStatusParams`, `isOnlyStatus`, `reviewStatusMatches`, `parseReviewStatusParams`/`reviewStatusParams` (URL do Revisar: sem parâmetro = Pendente revisão; `status=todos` = Todos; vários = um `status` por valor).
- **Banco:** estado `statusFilters: string[]`; `status` passou a ser derivado (o status único selecionado; vários ou Todos = `""`), preservando literalmente as regras da fila de publicação (`isViewingPublicationQueue`, ramificação da barra de seleção) e do link de edição (`getEditHref`). URL `?status=` repetível (URLs antigas com um status continuam válidas, inclusive `ready_to_publish`). "Fila de publicação" segue fora do seletor e só aparece quando já está selecionada. Novo: quando a seleção pede questões não carregadas pelo servidor (ex.: entrou por `?status=archived` e marcou Publicada), a página recarrega com a URL atual — antes a lista ficava vazia. Contadores por status mantidos (agora como selo de cada opção).
- **Revisar:** `filterStatus: string[]` (padrão `["pending_review"]`), OU entre os status; "Publicar N questão(ões)" só aparece quando a fila de publicação é o **único** status selecionado (nunca publica pendentes junto); "Limpar filtros" volta a Pendente revisão.
- **Selecionar todas (Revisar):** mesmo checkbox geral do Banco ("Selecionar questões exibidas", mesma marcação/classes, "N selecionada(s) • M exibida(s)"), mesma regra: atua sobre as questões exibidas na página atual (`paginatedQueue`, já filtrada) — marca todas, desmarca todas; nesta entrega, sem estado intermediário (o Banco também não tinha; o adendo abaixo acrescentou o estado intermediário e a seleção de todas as filtradas nas duas telas). Mexe só em `selectedIds`, nunca em `publicationQueueIds` ("Preparar para fila"), status ou API. A barra inferior e as ações em massa (inclusive Exportar TXT) continuam usando `selectedIds`.
- Testes: `tests/status-filter-selection.spec.ts` (19), com equivalência ao predicado antigo para um status (todas as combinações de status/anulação).

**Adendo — seleção de todas as filtradas, identificação e numeração no TXT (2026-10-10).**
- **Diagnóstico:** Banco e Revisar já recebem do servidor **todas** as questões dos filtros (o Banco busca em lotes de 1000 até o fim; o Revisar carrega a fila inteira) e paginam no navegador (40 por página). O "Selecionar questões exibidas" atuava só na página atual. Não há consulta nova: os ids do conjunto filtrado já estão em memória, sem risco de lotes duplicados/omitidos.
- **Seleção global (Banco e Revisar):** na linha do checkbox geral, "Selecionar todas as N questões filtradas" (`selectAllFilteredQuestions`: `selectedIds` = ids de `filteredQuestions`/`filteredQueue`; `globalSelection = true`); a linha passa a dizer "Todas as N questões filtradas estão selecionadas." e há "Limpar seleção". Checkbox da página com estado intermediário (`indeterminate`) quando parte da página está selecionada. Trocar de página não reduz a seleção. **Mudar qualquer filtro desfaz a seleção global** e avisa (ajuste durante a renderização por `filterSelectionKey`, sem efeito); seleção vazia encerra o modo global. A exportação continua sendo "selecionadas ∩ lista filtrada", na ordem visual.
- **Ações em massa na seleção global:** a rota `PATCH/DELETE /api/admin/questions/bulk` recebe todos os ids numa só requisição e usa `.in("id", ids)` sem lotes (com milhares de UUIDs o filtro na URL tem dezenas de KB; a troca de status tem várias etapas não transacionais) — **não é segura** para milhares de questões e **não foi alterada**. Por isso, na seleção global, as ações que alteram dados ficam **desabilitadas** com aviso explícito: Banco — `GLOBAL_SELECTION_BLOCKED_ACTIONS` aplicado por `blockForGlobalSelection` sobre a lista de ações (Publicar questão, Publicar fila, Edição em massa, Rascunho, Adicionar ao simulado, Editar em massa, Arquivar selecionadas, Enviar para rascunho, Excluir); Revisar — Edições em massa e Descartar selecionadas. Ficam ativos Exportar TXT e Limpar seleção. Seleções feitas por página mantêm o comportamento anterior. Ampliar essas ações para milhares de ids exige mudança na rota (lotes) e autorização específica.
- **TXT (`lib/questions/txt-export.ts`):** 1ª linha = filtros aplicados (`buildTxtExportFilterLine`; partes vazias omitidas, unidas por " - ", sempre uma única linha; sem filtros: "Todas as questões"), seguida de uma linha em branco; questões numeradas `01) `, `02) `… (`txtExportQuestionNumber`, mínimo dois dígitos, sem truncar 100/1000; contínua; independente do código da questão), com o mesmo separador, BOM, MIME e texto por questão (`formatQuestionForTxtExport` inalterado). Cada tela monta a linha em `buildTxtFilterLine` com nomes legíveis (nunca ids), na ordem da tela — Banco: Busca, Disciplina, Assuntos, Tópicos, Bancas, Inspiração, Órgão, Ano, Dificuldade, Status, Sem tópicos avaliados; Revisar: o mesmo sem Inspiração. Vale também para exportação parcial (só as selecionadas, numeradas a partir de 01). 2.000 questões ≈ 174 KB.
- **Limitação conhecida (desempenho):** no Banco, a regra que exibe "Adicionar ao simulado" (`selectedIds.every(... questions.find(...))`, preexistente) custa selecionadas × carregadas por renderização — ~12-19 ms com 2.000 selecionadas e ~160 ms com 10.000 × 10.000 (medido em 10/10/2026; escala real: 2.804 questões no Banco, 1.338 na fila de Revisar). Não bloqueante hoje; melhoria futura: indexar status por id ou pular a regra na seleção global.
- Testes: `tests/global-selection-txt.spec.ts` (25) — 1, 20, 100 e 2.000 questões (numeração, sem duplicar/omitir, texto/gabarito/anulada preservados), linha de identificação, falha na geração sem download parcial, seleção global/parcial/paginação/mudança de filtro, ações bloqueadas e rota inalterada; `tests/export-txt-question-bank.spec.ts` atualizado (assinatura com a linha de filtros e arquivo numerado; o texto de cada questão segue comparado byte a byte com o formatador original).

**Preservado integralmente:** regra de rascunho/localStorage (a ativação automática do switch não grava nem lê rascunho, não passa por `updateQuestion` de forma diferente do que já existia); semântica de fila (`queuedForPublication`/preparação local ≠ `ready_to_publish` ≠ `published`); checkbox "Selecionar" (`selectedIds`/`isSelected`/`toggleSelectQuestion`, inalterado); comportamento do Importador (seção 3.22/19.22, não tocado — continua selecionando a questão para o fluxo próprio do Importador, um conceito diferente de "Preparar para fila"); `SelectionGhostBar.tsx` (não tocado); filtros do Banco (não tocados); exportação TXT (seção acima, não tocada nesta correção); scoring/ranking/Insights/PDF/simulados (fora do escopo, não tocados).

---

## 5. FILTROS E BUSCAS

### 5.1 Filtros do Banco de Questões

**Arquivos:**

- `app/questoes/page-client.tsx`
- `app/questoes/page.tsx`
- `app/components/questions/SubjectMultiSelect.tsx`

**Regras:**

- Busca considera código, nome/enunciado e texto relevante.
- Assuntos permitem múltipla seleção (multi-select com busca).
- **Banca permite múltipla seleção** (multi-select com busca — `BoardFilterDropdown`, atualizado 2026-05-28).
- **Dificuldade permite múltipla seleção** (multi-select com checkboxes, inline no componente).
- **Ano permite múltipla seleção** (`YearFilterDropdown`, atualizado 2026-05-28).
- **Disciplina e Status:** single-select via `SimpleSelectDropdown` (dropdown customizado dark premium — substituídos de `<select>` nativo em 2026-05-29). Mesma aparência visual dos demais filtros.
- **`SimpleSelectDropdown`:** componente local (duplicado em `questoes/page-client.tsx` e `questoes/revisar/page-client.tsx`). Props: `label`, `value`, `onChange`, `options: { value, label }[]`. Fecha ao selecionar. Checkmark laranja na opção ativa. Sem Limpar/Aplicar. **Deve ser usado para TODOS os selects nessas páginas — nenhum `<select>` nativo deve aparecer no tema dark.** Em `page-client.tsx`, cobre: Tipo, Disciplina, Banca (no `InlineQuestionEditor`) + Status (nos filtros). Em `revisar/page-client.tsx`, cobre: Tipo, Disciplina, Banca (no `ReviewQuestionCard`) + Status (nos filtros de topo).
- Contagem por assunto, disciplina, banca e ano respeitam os filtros ativos (cascata).
- **Ordem dos filtros (atualizada 2026-06-11):** busca → disciplina → assunto → banca → (segunda linha) órgão → ano → dificuldade → status.
- **Grid de filtros (atualizado 2026-05-29):** ambas as linhas usam `grid gap-4 md:grid-cols-2 xl:grid-cols-4`, produzindo colunas de largura igual e alinhamento visual perfeito. A busca não tem mais a largura inflada do padrão anterior `lg:grid-cols-[minmax(260px,1.25fr)_repeat(3,minmax(0,1fr))]`.
- **Regra de alinhamento:** todo grid de filtros deve usar colunas iguais — proibido usar `minmax(260px,...) repeat(N,...)`. Aplicar: 4 itens → `md:grid-cols-2 xl:grid-cols-4`; 3 itens → `md:grid-cols-3`; 2 itens → `md:grid-cols-2`.
- Todos os status incluindo `pending_review` são carregáveis no Banco de Questões.
- Sem limite artificial: `page.tsx` usa `fetchAllQuestionPages()` com loop de 1000/página.
- Anos disponíveis no dropdown são calculados respeitando todos os outros filtros ativos.
- `yearCounts` (adicionado 2026-06-11) — contagem por ano, respeita tudo exceto ano. Exibida como badge em cada opção do `YearFilterDropdown`, mesmo padrão de `boardCounts`/`subjectCounts`.
- Estados: `boardIds: string[]`, `yearFilters: string[]`, `difficultyLevels: string[]`, `subjectIds: string[]`.
- URL params: `banca`, `ano`, `dificuldade`, `assunto` são todos multi-value (append).
- Container de filtros **não deve usar `overflow-hidden`** — ver seção 14.5.



**Padronização visual oficial dos filtros/cards dark — 2026-06-11:**

As telas dark de Questões, Revisar Questões e o seletor de questões dentro de Editar Simulado devem usar o padrão visual da tela `/questoes/revisar` como referência de largura e campos.

**Container da página/listagem:**
- Usar largura total da área útil do admin, sem `max-w-7xl`/container estreito quando a tela for operacional de banco/revisão.
- Padding base: `px-4 pb-20 pt-6 md:px-8 md:pt-10`.
- Fundo: `#07111F`.

**Card de filtros:**
- `relative z-20 mb-6 rounded-[1.75rem] border border-white/[0.07] bg-white/[0.03] p-5 shadow-xl shadow-black/20 backdrop-blur-sm md:p-6`.
- Grid: `grid gap-4 md:grid-cols-2 xl:grid-cols-4`.
- Não usar `overflow-hidden` em card que contém dropdown.

**Labels de filtro:**
- `mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40`.

**Inputs/selects/dropdowns fechados:**
- Altura: `h-12`.
- Radius: `rounded-2xl`.
- Fundo: `bg-[#0D1926]`.
- Borda: `border-white/[0.08]`.
- Texto: `text-sm font-semibold text-white/80`.
- Hover: `hover:border-white/[0.15]`.
- Foco: `focus:border-orange-400/40 focus:ring-2 focus:ring-orange-400/[0.08]`.
- Não usar `hover:-translate-y-0.5` em campos de filtro; campos devem ficar estáveis.

**Menus dropdown:**
- Fundo: `#0D1B2E`.
- Borda: `border-white/[0.09]`.
- Sombra: `shadow-2xl shadow-black/50`.
- `z-[9999]` ou maior, sem wrapper pai com z-index que crie stacking problemático.

**Cards de questão:**
- Devem ocupar toda a largura útil da tela operacional.
- Usar padrão gold standard dark: `rounded-[2rem] border border-white/[0.07] bg-white/[0.03] shadow-xl shadow-black/30 backdrop-blur-sm`.
- Espaço vertical entre cards: `gap-4` ou `space-y-5`, conforme a lista, mantendo respiro de aproximadamente 16–20px.

**Arquivos sincronizados nesta padronização:**
- `app/questoes/page-client.tsx` — removido container estreito `max-w-7xl`; filtros/campos alinhados ao padrão oficial.
- `app/questoes/revisar/page-client.tsx` — filtros reafirmados como padrão oficial.
- `app/simulados/[id]/editar/page-client.tsx` — modal Selecionar Questões alinhado ao mesmo padrão de filtros.

**Regra permanente:** ao alterar filtros/cards em uma dessas três áreas, conferir e manter paridade visual nas outras duas.


**Mapa de todas as seções de filtro no sistema (atualizado 2026-05-29):**

| Página | Arquivo | Itens | Grid | Observação |
|---|---|---|---|---|
| Banco de Questões | `questoes/page-client.tsx` | 4+4 (2 linhas) | `md:grid-cols-2 xl:grid-cols-4` | Linha 1: busca/disciplina/assunto/banca · Linha 2: órgão/ano/dificuldade/status |
| Revisar Questões | `questoes/revisar/page-client.tsx` | 4+4 (2 linhas) | `md:grid-cols-2 xl:grid-cols-4` | Mesmo padrão de Questões |
| Simulados | `simulados/page-client.tsx` | 4 | `md:grid-cols-2 xl:grid-cols-4` | Busca/Status/Disciplina/Jornada — `SimpleSelectDropdown` (atualizado 2026-06-11) |
| Jornadas | `admin/jornadas/page-client.tsx` | tabs | `sm:grid-cols-4` | Status-tabs (não dropdown) — não é filtro convencional |
| Alunos | `admin/alunos/page-client.tsx` | tabs | `sm:grid-cols-2 xl:grid-cols-4` | Abas de status + busca textual — não é grid de filtros dropdown |

**Regra de alinhamento de filtros (implementada 2026-05-29):** nunca usar `lg:grid-cols-[minmax(260px,1.25fr)_repeat(N,...)]`. Usar sempre colunas iguais: 4 itens → `md:grid-cols-2 xl:grid-cols-4`; 3 itens → `md:grid-cols-3`; 2 itens → `md:grid-cols-2`.

**Funções internas relevantes:**

- `stripHtml(html)` — definida antes de `questionMatchesFilters` em `questoes/page-client.tsx`. Remove tags HTML e decodifica entidades (`&nbsp;`, `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`). Usada dentro de `questionMatchesFilters` para tornar o enunciado pesquisável mesmo com formatação rich text.
- `questionMatchesFilters(question, opts)` — helper centralizado de filtro, definido antes do componente em `page-client.tsx`. Usa `stripHtml(question.statement || "")` no `searchable` (corrigido 2026-05-29).

**Bug corrigido (2026-06-12) — busca não encontrava texto presente apenas em alternativas:** `searchable` em `questionMatchesFilters` incluía apenas `questionCode`, `title`, `name`, `orgao` e `stripHtml(statement)`. Texto presente somente no enunciado de uma alternativa (ex: a alternativa correta de uma questão criada via "Usar como modelo") não era pesquisável, mesmo a questão estando `published`. Corrigido: `searchable` agora também inclui `stripHtml(alt.text)` de cada item em `question.question_alternatives`.
- `disciplineCounts` — contagem por disciplina, respeita apenas busca.
- `boardCounts` — contagem por banca, respeita busca + disciplina + outros (exceto banca).
- `subjectCounts` — contagem por assunto, respeita tudo exceto assunto.
- `availableYears` — anos disponíveis, respeita todos os filtros exceto ano.

**Componentes com busca em enunciado (HTML) — inventário de `stripHtml`/`normalize`:**

| Arquivo | Função/Variável | Trata HTML? |
|---|---|---|
| `questoes/page-client.tsx` | `questionMatchesFilters` → `stripHtml()` | ✅ tags + entidades |
| `questoes/revisar/page-client.tsx` | `stripHtml()` (já existia) | ✅ tags + entidades |
| `simulados/[id]/editar/page-client.tsx` | `stripHtml(question.statement)` | ✅ tags + entidades |
| `components/questions/QuestionTemplatePicker.tsx` | `normalize()` | ✅ tags + entidades (entidades adicionadas 2026-05-29) |

---

### 5.1.1 Barra de ordenação por ano (adicionada 2026-06-04)

**Presente em:**
- `app/questoes/page-client.tsx` — posicionada entre o card de filtros e o seletor "Uma por vez / Múltiplas"
- `app/questoes/revisar/page-client.tsx` — posicionada entre o dashboard de métricas e a lista de questões

**Estado:** `sortOrder: "newest" | "oldest"` — `useState("newest")` puro, sem URL param, sem localStorage. Reseta ao navegar para outra rota e voltar.

**Opções:** "Mais recentes" (ano descendente, padrão) · "Mais antigas" (ano ascendente)

**Campo de sort:** `question.year` (número inteiro). Questões sem `year` são enviadas para o final em ambos os modos.

**Comportamento:**
- Sort aplicado dentro do `filteredQuestions`/`filteredQueue` useMemo — `sortOrder` é dependência.
- Mudança de `sortOrder` reseta `currentPage` para 1 (via useEffect de paginação).
- Não persiste em URL — trocar filtros com sort ativo mantém o sort; sair e voltar reseta para "Mais recentes".
- Em `questoes/page.tsx` o order server-side foi simplificado para `created_at DESC` fixo (o sort de exibição é 100% client-side por `year`).

**Visual:** card `rounded-[2rem] border border-white/[0.07] bg-white/[0.03]` com ícone `Calendar` + label "Ordenar por ano" à esquerda; toggle de dois botões `rounded-xl bg-white/[0.04] p-1` à direita. Ativo: `bg-orange-500 shadow-orange-500/30`. Inativo: `text-white/40 hover:bg-white/[0.06]`.

---

### 5.1.2 Filtros de anulação — "Anuladas no Banco" e "Anuladas em Simulados" (2026-09-07)

Duas opções adicionadas ao dropdown de Status existente (`SimpleSelectDropdown`), sem novo componente e sem alterar layout/grid/estilo dos filtros.

**Distinção conceitual:**
- **Anuladas no Banco** (`value: "annulled"`) — a questão em si tem `questions.status = "annulled"` (mesmo badge/toggle Anular-Reativar já existentes na edição de questão). Carrega server-side via `?status=annulled` (deep-link), igual aos demais valores reais de `questions.status`.
- **Anuladas em Simulados** (`value: "annulled_in_simulados"`) — **não é** um valor de `questions.status`. É verdadeiro quando a questão tem pelo menos um vínculo `simulado_questions.status = "annulled"` (anulação feita dentro de um simulado específico, após aplicação). A própria questão no banco pode continuar `published`/`active`. 100% client-side — não existe `.eq("status", "annulled_in_simulados")` no servidor.

**Arquivos:**
- `app/questoes/page.tsx` — `QUESTION_STATUSES` inclui `"annulled"` (permite deep-link server-side); constante `SIMULADO_ANNULLED_FILTER_VALUE = "annulled_in_simulados"` preservada apenas para o `initialFilters.status` não ser resetado para `""` num deep-link com essa opção — o carregamento server-side cai no branch padrão (abrangente) para esse valor, nunca tenta `.eq("status", ...)` com ele.
- `app/questoes/page-client.tsx` — mesma constante `SIMULADO_ANNULLED_FILTER_VALUE`; helper `questionAnnulledInAnySimulado(question)` — `some()` sobre `question.simulado_questions` checando `status === "annulled"`; usado dentro de `questionMatchesFilters()` (cláusula adicional no `OR` do status) e em `statusFacetCounts` (contador dedicado, incrementado 1x por questão, nunca por vínculo).

**Origem dos dados:** reaproveita o `select()` de `simulado_questions (id, status, order_number, simulados:simulado_id(id,title,status))` que já existia em `page.tsx` para o badge "⚠ Anulada em N simulado(s)" do card — **nenhuma query nova para os vínculos, nenhum N+1**. A inclusão de `annulled` em `QUESTION_DASHBOARD_STATUSES` acrescenta uma consulta fixa de contagem ao dashboard. Como os embeds do PostgREST não duplicam a linha-pai da questão, uma questão anulada em vários simulados aparece **uma única vez** na lista filtrada.

**Composição com outros filtros:** a seleção de Status é única; os dois filtros são usados separadamente. Uma questão que satisfaz ambos aparece em cada seleção. Ambas as opções entram na mesma cláusula `AND` de `questionMatchesFilters` que já combina disciplina/assunto/banca/órgão/ano/dificuldade/busca — comportamento idêntico ao de qualquer outro valor de status.

**Contadores do dropdown:** Anuladas no Banco e Anuladas em Simulados permanecem visíveis inclusive com `(0)`. As demais opções preservam o padrão existente: aparecem se `statusFacetCounts[value] > 0` (ou já selecionadas). Contagem client-side sobre a lista carregada.

**Cautelas de manutenção:** ao alterar `simulado_questions` no `select()` de `page.tsx`, preservar `status` no embed (é a única coluna que `questionAnnulledInAnySimulado` lê). Ao adicionar um novo valor real a `questions.status`, não reutilizar o literal `"annulled_in_simulados"` — é um sentinel reservado, não um status de banco.

---

### 5.1.3 Filtro de Tópico (dependente de Assunto) — 2026-09-24

Novo filtro `Tópico`, posicionado imediatamente após `Assunto` na barra de filtros. Aplicado em três telas com filtro de Assunto real: Banco de Questões (`/questoes`, inclui a view "Fila de publicação" via `?status=ready_to_publish`, mesma tela), Revisar Questões (`/questoes/revisar`) e o modal de seleção de questões do Simulado (`/simulados/[id]/editar`).

**Relacionamento real (sem FK, sem migration):** `questions` não tem `topic_id`. `evaluated_topics` (text[]) guarda o **nome** do tópico; a tabela `topics` (`id, name, subject_id, normalized_name`) é o catálogo por assunto, sincronizado por trigger de banco a partir de `evaluated_topics` (ver seção "create_subject_topics"/`sync_topics_from_question_review`). O filtro traduz nome → id comparando `normalizeTopicComparableName(evaluatedTopicName) === normalizeTopicComparableName(topic.name)`, restrito aos assuntos da própria questão (evita colisão com tópico homônimo de outro assunto). Helper `buildTopicIdsByQuestion(questions, topics)` (duplicado em cada arquivo, mesma lógica) constrói esse mapa uma única vez por render — nenhuma consulta adicional por questão.

**Origem dos tópicos:** `topics` é carregado uma única vez junto com os demais catálogos:
- `app/questoes/page.tsx` e `app/questoes/revisar/page.tsx` — `select("id, name, subject_id")` em `getData()`, passado como prop `topics` ao client.
- `app/simulados/[id]/editar/page-client.tsx` — carregado sob demanda (lazy) junto com `bankQuestions`, via `GET /api/admin/topics` (sem `subject_id`, retorna o catálogo completo), dentro de `loadBankQuestions()`. Falha ao carregar tópicos não bloqueia a abertura do modal (degrada para lista vazia).

**Atualização 30/09/2026 (substitui a dependência abaixo):** o filtro Tópico passa a depender de Disciplina **ou** Assunto — só Disciplina: tópicos diretos da Disciplina; com Assunto(s): tópicos desses Assuntos; sem nenhum dos dois: desabilitado (`topicInFilterScope`). Ver seção "Assunto opcional e Tópicos diretos da Disciplina" no topo deste índice.

**Dependência de Assunto (comportamento original de 24/09/2026):**
- Sem nenhum assunto selecionado, o dropdown de Tópico fica desabilitado (`disabled`) e não lista nenhuma opção — nunca mostra o catálogo inteiro.
- Com um ou mais assuntos selecionados (Assunto é multi-select nas três telas), as opções de Tópico são restritas a `topics.filter(t => subjectIds.includes(t.subject_id))`.
- Um `useEffect` dedicado observa a lista de assuntos selecionados e remove do estado de Tópico qualquer id que não pertença mais a nenhum assunto atualmente selecionado — cobre trocar de assunto, remover um assunto e limpar todos os assuntos, sem código duplicado por caso.

**Participação real no filtro:** `topicIds`/`topicIdsByQuestion` foram adicionados a `questionMatchesFilters` (Banco de Questões), ao predicado inline de `filteredQueue` (Revisar) e a `questionMatchesBankFilters` (modal do Simulado), em `AND` com os demais critérios (busca, disciplina, assunto, banca, órgão, ano, dificuldade, status — incluindo **Anuladas no Banco** e **Anuladas em Simulados**, seção 5.1.2, que continuam funcionando normalmente combinadas com Tópico). Os contadores por faceta (`topicCounts` e os já existentes `subjectCounts`/`boardCounts`/`orgaoCounts`/`yearCounts`/`difficultyCounts`/`statusFacetCounts`) passaram a considerar `topicIds` na mesma posição em que já consideravam `subjectIds`/`boardIds`.

**Componentes:** `TopicFilterDropdown` — novo componente local (não compartilhado, um por arquivo: `app/questoes/page-client.tsx` e `app/questoes/revisar/page-client.tsx`), cópia do padrão já usado por `SubjectFilterDropdown`/`BoardFilterDropdown` (multi-select, busca com `ArrowUp/ArrowDown/Enter/Escape`, chips de contagem, Limpar/Aplicar), com um `disabled` adicional. No modal do Simulado (`app/simulados/[id]/editar/page-client.tsx`) reaproveita `DarkMultiDropdown`, que ganhou um novo prop opcional `disabled` (retrocompatível, default `false`, não muda nenhum consumidor existente).

**Deep-link:** Banco de Questões e Revisar Questões persistem o filtro via `?topico=<id>` (múltiplos valores, mesmo padrão de `?assunto=`), lido em `page.tsx` e devolvido em `initialFilters.topicIds`. O modal do Simulado não usa URL (o filtro de Assunto ali também não usa).

**Performance:** nenhuma consulta nova por questão nem por seleção — `topics` é uma única query por carregamento de página/modal; a tradução nome→id é uma passada única sobre as questões já carregadas.

**Refinamento visual (2026-09-25):** a inclusão de Tópico levava o grid original (`Busca + Disciplina + Assunto + Tópico` em `xl:grid-cols-4`) a sobrar Banca sozinha na linha seguinte. Corrigido separando a busca em sua própria linha (`grid md:grid-cols-2`, mais larga que antes) e movendo os 4 filtros categóricos (Disciplina/Assunto/Tópico/Banca) para a linha seguinte, preenchendo `xl:grid-cols-4` sem sobra — aplicado em `app/questoes/page-client.tsx`, `app/questoes/revisar/page-client.tsx` e no modal do Simulado (`app/simulados/[id]/editar/page-client.tsx`). Nenhuma classe de card/título/label/altura de campo foi alterada, apenas o agrupamento em linhas.

---

### 5.2 Filtros de Revisar Questões

**Arquivos:**

- `app/questoes/revisar/page-client.tsx`
- `app/api/admin/questions/route.ts`

**Regras:**

- A lógica deve ser compatível com Banco de Questões.
- Se filtros forem unificados, testar as duas telas.
- **Filtro de assunto usa `FilterSubjectDropdown`** — componente local **multi-select** com busca e draftIds. Aceita prop `counts: Record<string, number>` para exibir badge de contagem por assunto. Estado: `filterSubjectIds: string[]`. Posicionado na primeira linha, entre Disciplina e Banca (atualizado 2026-06-11).
- **Filtro de banca usa `BoardFilterDropdown`** — componente local multi-select com busca. Aceita prop `counts: Record<string, number>` para exibir badge de contagem por banca. Estado: `filterBoardIds: string[]`.
- **Filtro de órgão usa `OrgaoFilterDropdown`** — componente local multi-select com busca. Estado: `filterOrgaos: string[]`. Posicionado no início da segunda linha (atualizado 2026-06-11).
- **Filtro de ano usa `YearFilterDropdown`** — componente local multi-select. Estado: `filterYears: string[]`. Aceita prop `counts: Record<string, number>` (adicionado 2026-06-11) para exibir badge de contagem por ano, mesmo padrão de `BoardFilterDropdown`/`FilterSubjectDropdown`. Posicionado na segunda linha, após Órgão.
- **Contadores de questões (atualizado 2026-06-11):** `disciplineCounts`, `boardCounts`, `subjectCounts`, `orgaoCounts`, `yearCounts` computados via `useMemo` — mesmo padrão do Banco de Questões. `disciplineCounts` filtra apenas por busca; cada um dos demais filtra por tudo exceto o próprio campo.
- Todos os filtros usam arrays (`string[]`) e URL params com `append` (multi-valor). Padrão idêntico ao Banco de Questões.
- Container de filtros **não deve usar `overflow-hidden`** — ver seção 14.5.

---

### 5.3 Filtros de Simulados

**Arquivos:**

- `app/simulados/page-client.tsx`
- `app/api/admin/simulados/route.ts`
- `app/api/admin/simulated-tests/route.ts`

**Detalhes:**

- Componente de filtro: `FilterPanel` (definido localmente em `simulados/page-client.tsx`).
- 4 itens: Busca (texto) · Status · Disciplina · Jornada.
- Grid (atualizado 2026-06-11): `grid gap-4 md:grid-cols-2 xl:grid-cols-4` — 4 colunas iguais.
- **Status, Disciplina e Jornada usam `SimpleSelectDropdown`** (atualizado 2026-06-11) — mesmo componente dropdown customizado dark premium do Banco de Questões (`Check`/`ChevronDown` de `lucide-react`, menu `absolute z-[9999]`). Duplicado localmente em `simulados/page-client.tsx`. Antes usavam `<select>` nativo.
- Container `<section>` do `FilterPanel` usa `relative z-20 overflow-visible` (não usar `isolate` nem `overflow-hidden`) para que o menu `z-[9999]` do dropdown fique acima da listagem de cards abaixo — ver seção 14.5.

**Regras:**

- Busca/listagem não deve limitar artificialmente os resultados quando houver mais dados.
- Card do simulado deve ser clicável.

---

### 5.4 Painel "Distribuição por assunto" (adicionado 2026-06-11)

**Função:** quadro no lado direito mostrando a quantidade de questões vinculadas ao simulado, agrupadas por assunto (mesmo padrão visual de barra do `SelecaoStatusBar`).

**Arquivos:**

- `app/simulados/[id]/page.tsx` — server component. Computa `subjectDistribution` a partir de `questions[].questions.subjects.name` (via `normalizeSubjectDisplayName`, copiada localmente — função pura sem hooks). Renderizado como card extra no `<aside>`, entre "Insights" e `SimuladoDetailActions`, com o mesmo estilo `overflow-hidden rounded-[1.55rem] border border-slate-900 bg-slate-950 ... ring-1 ring-orange-400/20`.
- `app/simulados/[id]/editar/page-client.tsx` — `currentSubjectDistribution` (`useMemo`, depende de `relations`), definido logo após `subjectCounts`. Renderizado em novo `SidebarPanel` ("Banco de Questões" / "Distribuição por assunto"), entre "Performance e Analytics" e "Ações Rápidas".

**Regras:**

- Distribuição calculada a partir das questões **atualmente vinculadas** ao simulado (`relations`/`simulado_questions`), não da seleção do modal "Selecionar questões" (esse painel já existia, em `SelecaoStatusBar`, e não foi alterado).
- Nomes de assunto normalizados com `normalizeSubjectDisplayName`; sem assunto, a questão é contada no nível da própria Disciplina (atualização 30/09/2026 — nunca "Sem assunto").
- Não confundir com "Desempenho por assunto" (`preview/page-client.tsx`, `SimuladoPdfReport.tsx`) — feature distinta de performance do aluno, não tocada.

---

## 6. SELEÇÃO EM MASSA

### 6.1 Seleção em massa de Questões

**Arquivos:**

- `app/questoes/page-client.tsx`
- `app/components/ui/SelectionGhostBar.tsx`
- `app/components/questions/QuestionActionModal.tsx`
- `app/api/admin/questions/bulk/route.ts`
- `app/api/admin/simulados/[id]/questions/route.ts`

**Funções esperadas:**

- Selecionar questão individual.
- Selecionar todas visíveis.
- Editar selecionadas em massa.
- Adicionar selecionadas ao simulado.
- Excluir selecionadas.
- Despublicar/enviar para rascunho.
- Atualizar tela imediatamente após salvar.

---

### 6.2 Seleção em massa na Importação / IA

**Arquivos:**

- `app/questoes/importar/page-client.tsx`
- `app/questoes/gerar-ia/page-client.tsx`
- `app/components/ui/SelectionGhostBar.tsx`

**Regra:**

- Manter padrão visual e comportamental da barra fantasma.

---

## 7. SIMULADOS

### 7.1 Listagem de Simulados

**Arquivos:**

- `app/simulados/page-client.tsx`
- `app/simulados/page.tsx`
- `app/simulados/components/SimuladoCard.tsx`
- `app/api/admin/simulados/route.ts`

**Regras:**

- Card deve ser clicável.
- Botões internos devem continuar funcionando.
- Botão `Incluir em Jornada` deve continuar disponível na listagem.
- Visual deve seguir interface escura de simulados quando aplicável.

---

### 7.2 Detalhe do Simulado

**Arquivos:**

- `app/simulados/[id]/page.tsx`
- `app/simulados/[id]/editar/page-client.tsx`
- `app/simulados/[id]/preview/page-client.tsx`
- `app/api/admin/simulados/[id]/route.ts`
- `app/api/admin/simulados/[id]/questions/route.ts`
- `app/api/admin/simulados/[id]/questions/reorder/route.ts`

**Regras:**

- Deve listar questões do simulado com renderização consistente.
- Botão `Gerenciar/Editar` não deve perder retorno ao detalhe quando combinado com Jornada.
- Reordenação deve preservar ordem correta.
- **Seletor de questões na edição (atualizado 2026-06-10):** cada card do modal **Selecionar questões** deve exibir, no rodapé do card, o histórico de simulados aos quais aquela questão já pertenceu/pertence. A informação deve ser discreta, em tamanho menor, usando os dados de `question.simulado_questions[].simulados` já carregados em `app/simulados/[id]/editar/page.tsx`. Não alterar botões, filtros, seleção, gabarito, tags ou renderização das alternativas para esse ajuste.
- **Filtro do seletor de questões (corrigido 2026-06-10):** o modal **Selecionar questões** deve usar a mesma lógica de assunto/disciplina do Banco de Questões: considerar tanto `questions.subject_id` quanto os vínculos em `question_subjects`. As questões já vinculadas ao simulado atual continuam visíveis no resultado dos filtros, marcadas como **Já vinculada**, porém não podem ser selecionadas novamente. Não voltar a filtrar a lista por `usedIds`, pois isso causa divergência entre `/questoes` e o seletor do simulado.

---

### 7.3 Preview do Simulado

**Arquivos:**

- `app/simulados/[id]/preview/page-client.tsx`
- `app/simulados/[id]/preview/page.tsx`
- `app/simulados/[id]/preview/SimuladoPdfReport.tsx`

**Regras:**

- Deve simular experiência do aluno.
- Alternativas devem seguir padrão visual de Questões/Revisar.
- Tesourinha deve funcionar.
- Feedback imediato deve respeitar configuração do simulado.
- Anti-cheat/visibilidade deve continuar funcionando.
- Resultado/PDF não devem quebrar ao alterar renderização de alternativas.

---

### 7.4 Execução do Simulado pelo Aluno

**Arquivos:**

- `app/meus-simulados/[id]/page-client.tsx`
- `app/meus-simulados/[id]/page.tsx`
- `app/api/student/simulados/[id]/route.ts`
- `app/api/student/simulados/[id]/attempts/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/answers/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/submit/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/focus-violation/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/owl-help/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/abandon/route.ts` (novo, 2026-09-10)
- `supabase/migrations/20260909170000_atomic_attempt_transitions.sql` (novo, 2026-09-10; criada e não executada)

**Engine de tentativas blindada transacionalmente + abandono explícito (2026-09-10):** `answers`, `focus-violation` e `submit` deixaram de fazer `UPDATE`/`INSERT` diretos em dois passos e passaram a chamar, via `supabase.rpc(...)`, 4 funções PostgreSQL da migration acima — `save_student_attempt_answer`, `record_student_attempt_focus`, `complete_student_attempt` e (nova rota) `abandon_student_attempt` — todas travando a linha da própria tentativa (`SELECT ... FOR UPDATE`) antes de qualquer leitura/escrita, `security invoker set search_path = ''`, revogadas de `public`/`anon`/`authenticated` e concedidas só a `service_role` (nunca chamáveis diretamente do browser). Corrige: erro de contagem de respostas que virava "zero" silenciosamente; `UPDATE`s de submit/desclassificação sem condicionar a `status = in_progress` (podiam sobrescrever tentativa já terminal); submit não-atômico (INSERT do resultado e UPDATE da tentativa em dois passos separados, sem garantia conjunta). `complete_student_attempt` usa concorrência otimista (`updated_at` esperado) — se a tentativa mudou desde a leitura que alimentou o cálculo em TypeScript, rejeita para o cliente reenviar, nunca persiste sobre estado desatualizado. Scoring pedagógico continua 100% em TypeScript (`lib/simuladoScoring.ts`); a transação só persiste o resultado já calculado. Nenhuma coluna/tabela/status/contador novo — `max_attempts` continua só em Jornada/Evento, `counts_toward_limit` continua a fonte de verdade do consumo.

**Botão "Abandonar simulado" + "Voltar" interno (2026-09-10):** na tela de execução (`StickyHeader`), um botão "Abandonar simulado" e um ícone "Voltar" acionam o mesmo handler (`requestAbandon`), que abre um modal de confirmação (`AbandonAttemptModal`, reaproveitando `PremiumModal`) antes de qualquer chamada ao servidor. O texto do modal usa uma estimativa client-side (`answered_count/total_questions > 0.5`) só para escolher a mensagem certa — `POST .../abandon` sempre recalcula o consumo com autoridade a partir das respostas persistidas. Ao confirmar, navega para o contexto de origem (Evento > Jornada > `/meus-simulados`). Refresh, fechamento de aba, troca de visibilidade e queda de conexão nunca disparam abandono automaticamente — só o aviso nativo `beforeunload` do navegador. `abandoned` nunca gera `simulado_results`/`representative_attempt_id`/TopCoins.

**Correção da race de retomada (2026-09-10):** `GET/POST .../attempts/route.ts` — a segunda consulta de resume (busca a tentativa candidata por ID) passou a revalidar `.eq("status", "in_progress")`, não confiando mais só no filtro da primeira consulta; uma tentativa que virasse terminal entre as duas nunca mais é devolvida como retomável.

**Regras:**

- Alternativas devem seguir padrão visual comum.
- Tesourinha deve funcionar sem selecionar alternativa.
- Caderno de anotações deve estar visível durante a resolução.
- Anti-cheat não pode ser quebrado.
- Salvamento de resposta deve continuar funcionando.
- Finalização deve preservar cálculo de nota.
- O enunciado no `QuestionCard` da execução usa a classe compartilhada `richtext-editor`, assim como admin e preview. Isso preserva quebras de linha existentes dentro do HTML salvo (inclusive dentro de `<p>`) sem reescrever o conteúdo ou alterar `normalizeHtml`.
- **Voltar da tela de instruções (2026-07-16):** com contexto de Jornada (`?jornada=` na URL), o botão "Voltar" leva para `/minhas-jornadas/[studentJornadaId]?tab=simulados` (Etapa 02 · Simulados já ativa); sem contexto, mantém `/meus-simulados`. A página `/minhas-jornadas/[id]` aceita `?tab=dados|simulados|resultados|info` como aba inicial (validado em `page.tsx`, tipo `JornadaTab`).

**Anti-cheat de foco e visibilidade (atualizado 2026-07-18):**

- `document.visibilitychange` continua registrando imediatamente troca de guia e minimização.
- `window.blur` cobre o uso de outra janela ou aplicativo enquanto o simulado permanece visível. A perda de foco só vira ocorrência quando permanece contínua por 10 segundos; recuperar o foco antes desse prazo cancela o timer sem chamar a API.
- Durante a tolerância, o componente local `WindowBlurCountdownOverlay` cobre a prova com um alerta de alto contraste e contagem regressiva grande de 10 a 1. O número é calculado pelo prazo absoluto (`Date.now() + 10s`), evitando deriva do `setInterval`; recuperar o foco remove imediatamente overlay, intervalo e timeout.
- O alerta informa que chegar ao fim registra uma saída e que a terceira saída encerra e contabiliza a tentativa. O overlay usa `role="alert"`, `aria-live="assertive"` e respeita `prefers-reduced-motion`.
- Se `visibilitychange` ocorrer durante a tolerância do `blur`, o timer pendente é cancelado e apenas a ocorrência imediata é registrada. A trava temporal em `lastViolationTime` permanece como segunda camada contra duplicidade.
- A contagem continua sendo persistida por `POST /api/student/simulados/[id]/attempts/[attemptId]/focus-violation`, que valida aluno, ownership, simulado e tentativa em andamento no servidor. A terceira ocorrência mantém a desclassificação existente.
- O aviso informa explicitamente que outra janela, aplicativo, guia ou minimização é considerado saída da prova. A tela de instruções diferencia troca de guia/minimização imediata da tolerância de 10 segundos para outra janela/aplicativo.
- O card de segurança das instruções também orienta manter a janela do simulado maximizada e proíbe sua exibição lado a lado com outra janela; trata-se de orientação ao aluno, sem modificar os eventos ou a tolerância do anti-cheat.

**Ajuda da Coruja na execução real (atualizado 2026-07-18):**

- `simulados.owl_help_limit` guarda o limite manual definido pelo admin. Com `owl_help_enabled = true`, POST/PATCH exigem inteiro positivo; com o recurso desabilitado, o limite é gravado como `null`. A sugestão inicial continua sendo 10% das questões, mínimo 1 (`getDefaultOwlHelpLimit`), mas o valor salvo é soberano. Simulados antigos habilitados com limite nulo usam temporariamente essa fórmula por `resolveOwlHelpLimit`.
- `owl_help_enabled` e `owl_help_limit` são propagados ao cliente pela query de `app/meus-simulados/[id]/page.tsx`, por `GET /api/student/simulados/[id]`, pelo snapshot persistido/retornado em `POST /api/student/simulados/[id]/attempts` e pelo detalhe da Jornada. `sanitizeAttempt` também retorna `owl_help_used_count` e `owl_help_data` para restaurar o estado ao retomar a tentativa.
- **Coruja voadora com regra de 10 segundos:** a coruja (`OwlHelpFlyingPrompt`, componente local de `page-client.tsx`, imagem oficial `/images/coruja-ajuda.jpg`) aparece após 10 segundos na mesma questão elegível. Movimento do mouse, cliques, resposta, tesourinha, caderno e digitação não reiniciam a contagem; somente a troca de questão reinicia o período. Finalizar a tentativa cancela o fluxo, abrir a própria Ajuda esconde/reinicia a chamada, e questões já ajudadas, sem créditos ou `true_false` não exibem a coruja.
- **Animação:** primeiro a coruja surge grande no centro da área principal com fade/scale; depois percorre o trajeto até a faixa inferior entre o card e a navegação, reduz ao tamanho final, pousa com movimento leve e exibe o balão "Você tem direito a X ajuda(s). Clique aqui!". Não existe overlay, `fixed inset-0` ou backdrop-blur; o componente não ocupa a coluna de Caderno/Mapa/Modo foco nem cobre permanentemente alternativas ou navegação. `prefers-reduced-motion` mostra diretamente a posição final.
- **Preview (30/12/2026):** `app/simulados/[id]/preview/page-client.tsx` importa o mesmo `OwlHelpFlyingPrompt`, exportado deste arquivo, e simula o uso em memória. Não há card lateral. Alterar o componente afeta o aluno e o preview. Saída por `eventExitUrl` quando aberto pelo Evento. Detalhes: `docs/Sprint-simulados.md`, 30/12/2026.
- O clique abre modal de confirmação; confirmar chama `POST /api/student/simulados/[id]/attempts/[attemptId]/owl-help`, que valida no servidor: ownership e tentativa em andamento, simulado habilitado, limite salvo (ou fallback apenas quando nulo), questão pertencente à tentativa, questão não `true_false` e pelo menos duas alternativas erradas. O servidor escolhe as alternativas eliminadas e persiste `owl_help_used_count`/`owl_help_data`.
- Alternativas eliminadas pela Coruja ficam com estilo laranja, selo "Eliminada pela Coruja", não são selecionáveis e não exibem tesourinha. O selo usa a presença do ID em `owl_help_data` como fonte de verdade e permanece visível mesmo se a alternativa já estava selecionada quando a ajuda foi aplicada; o estado selecionado continua preservado. Uma ajuda por questão; questões certo/errado não são elegíveis (modal explica); com limite esgotado a coruja não aparece.
- Cliente, preview, PDF e backend resolvem o limite por `resolveOwlHelpLimit`; a elegibilidade é revalidada no servidor e o cliente nunca recebe `is_correct` nem decide quais alternativas são erradas.

**Relógio recolhível do Modo Foco (2026-07-19):**

- `FocusModeTimer`, componente local de `app/meus-simulados/[id]/page-client.tsx`, começa recolhido quando o aluno ativa **Apagar a luz**.
- No lugar do tempo aparece um botão premium com o ícone inequívoco `AlarmClock`, no mesmo ponto central superior. O botão acessível **Exibir o relógio por 5 segundos** revela o timer atual; após 5 segundos ele volta automaticamente ao ícone.
- O relógio usa posicionamento `absolute` no topo da execução, em vez de `fixed`: permanece ancorado à faixa inicial da prova e sai naturalmente da tela quando o aluno rola a página.
- Sair do Modo Foco desmonta o componente e cancela qualquer timeout pendente. O timer oficial continua atualizando normalmente enquanto está visualmente recolhido; nenhuma regra de contagem ou expiração é alterada.
- Migration `supabase/migrations/20260718120000_add_simulados_owl_help_limit.sql` executada com sucesso no banco operacional, conforme confirmação do responsável em 2026-07-19.

**Anti-cheat configurável por simulado (2026-08-24):** os dois mecanismos de foco descritos acima deixaram de ser globais e fixos.

- `simulados.anti_tab_switch_enabled` (controla `document.visibilitychange`) e `simulados.anti_window_blur_enabled` (controla `window.blur`/`WindowBlurCountdownOverlay`, tolerância de 10s), ambos `boolean not null default true` — migration `supabase/migrations/20260824070000_add_simulado_anti_cheat_toggles.sql` (criada, **não executada** nesta entrega). Ausência/`null` (simulado antigo) é tratada como ativo (`!== false`) em todo o frontend, e o backend nunca grava `false` por ausência do campo no payload (`parseBooleanDefaultTrue`).
- Toggles "Detectar ALT+TAB / troca de guia" e "Detectar janelas lado a lado" em bloco "Segurança da execução", em `/simulados/novo` e `/simulados/[id]/editar`, ligados por padrão; resumo lateral e `/simulados/[id]` exibem "ALT+TAB / guias" e "Janelas lado a lado" (Ativo/Inativo). `POST /api/admin/simulados/[id]/duplicate` preserva os dois valores do original.
- Propagados ao aluno por `app/meus-simulados/[id]/page.tsx`, `GET /api/student/simulados/[id]` e `POST /api/student/simulados/[id]/attempts` (`buildSimuladoSnapshot`). Nesta última, os dois campos entram em `simulado_attempts.settings_snapshot` no início da tentativa e, a partir daí, uma tentativa retomada usa preferencialmente esse snapshot (`booleanFromSnapshotOrSimulado`) em vez da configuração atual do simulado — uma alteração administrativa no meio da prova não muda as regras já aceitas naquela tentativa.
- `app/meus-simulados/[id]/page-client.tsx`: o efeito de anti-fraude ganhou `if (!antiTabSwitchEnabled) return;` no handler de `visibilitychange` e `if (!antiWindowBlurEnabled) return;` no handler de `blur` — desligado, nenhum timer é aberto e nenhuma violação é registrada por aquele mecanismo específico; o `focus-violation` (API) não foi alterado, continua sendo o cliente quem decide chamar ou não. O card de regras antes de iniciar (`RulesScreen`) mostra texto e severidade (`danger`/`default`) conforme os dois toggles, incluindo o caso dos dois desligados (sem ameaça de desclassificação por foco). Preview admin (`/simulados/[id]/preview`) replica a mesma condição para a simulação de `visibilitychange` que já existia.

---

### 7.5 Resultado do Simulado

**Arquivos:**

- `app/meus-simulados/[id]/resultado/page-client.tsx`
- `app/meus-simulados/[id]/resultado/page.tsx`
- `app/api/student/simulados/[id]/resultado/route.ts`
- `app/lib/pdf/simulado-result-pdf.ts`

**Regras:**

- Resultado deve mostrar resposta do aluno e gabarito conforme configuração.
- PDF deve continuar refletindo acertos, erros, brancos e comentários.
- **Ajuda da Coruja (2026-12-28):** `wasOwlHelpAvailable()` em `resultado/route.ts` define a disponibilidade pela tentativa: uso registrado, depois `settings_snapshot.owl_help_enabled`, depois o Simulado (somente quando o snapshot não tem o campo). Alimenta `behavior_metrics.owl_help_enabled` e `simulado.owl_help_enabled`.
- **Saídas da tela (2026-12-28):** `ResultBehavior` usa somente `focus_violation_count`. `tab_switch_count` registra a mesma ocorrência e não pode ser somado. Duas ou mais saídas = foco comprometido. Testes: `tests/result-feedback-integrity.spec.ts`.

**Regra de duas camadas (2026-07-16):**

- **Resultado imediato:** após o submit, o aluno é redirecionado para `/meus-simulados/[id]/resultado?attemptId=[attemptId]` (com `&jornada=[studentJornadaId]` quando veio de Jornada) e a página exibe a tentativa recém-finalizada. Todos os blocos (nota, Raio-X, Desempenho por Assunto, Comportamento, Revisão, PDF) usam a mesma tentativa.
- **Resultado oficial:** sem `attemptId`, a API retorna a primeira tentativa completa válida (`status = completed` e `counts_toward_limit = true`) — é o resultado usado em Meus Resultados, Jornadas, dashboards e histórico. Tentativas posteriores não substituem o oficial.
- A API valida no backend que a tentativa do `attemptId` pertence ao aluno autenticado, ao simulado da rota e está concluída; caso contrário retorna 404 genérico, sem fallback silencioso.
- Botão do header da página de resultado é dinâmico: **Voltar para a Jornada** (`/minhas-jornadas/[studentJornadaId]`, contexto resolvido pela API — vínculo explícito `?jornada=` validado ou vínculo único) ou **Voltar para Meus Simulados** (simulado avulso).
- Aba Desempenho por Assunto (atualização 30/09/2026: questão sem Assunto entra num card da própria Disciplina, com rótulo "Tópicos da disciplina"; o cabeçalho vira "Desempenho por Assunto e Disciplina" quando existe esse card — ver seção "Assunto opcional e Tópicos diretos da Disciplina"): tópicos para revisar vêm exclusivamente das questões erradas/em branco, todos exibidos no card (sem truncar), consolidação semântica local sem IA, botão "Ir para revisão" removido dos cards e texto explicativo fixo antes dos cards.
- Os cards usam duas colunas em notebooks/desktops abaixo de 1536px e três colunas a partir de `2xl`. Nomes de assunto não usam `line-clamp`, e chips de tópicos têm altura flexível, `max-w-full` e quebra de palavras; assunto e tópico devem aparecer integralmente mesmo quando extensos.
- Na etapa Desempenho por Assunto, a área superior da Coruja reserva espaço para sua projeção acima do card e a navegação da etapa possui camada própria; assim a ilustração não encobre o botão **Anterior** em resoluções de notebook/desktop.
- **Modal de preparação do feedback (2026-07-16; ampliado em 2026-08-28):** quando a página de resultado é aberta com `attemptId` (tentativa recém-finalizada), o componente local `FeedbackPreparingModal` exibe o modal "Nossas corujas estão reunidas montando seu feedback" com contagem regressiva **10 → 0**. O mesmo componente também é exibido no resultado oficial de Evento vindo da notificação interna (`?event=...&releasedNotification=1`), seguido pelo `TopCoinRewardModal` com o ganho já persistido da tentativa oficial. Acessos comuns por Meus Resultados, Jornada e links diretos, sem `attemptId` nem `releasedNotification=1`, continuam sem essa apresentação intermediária.
- Fonte oficial: `docs/Sprint-resultados.md` (seção "Atualização 2026-07-16").
- **Resultado de Evento bloqueado (2026-08-24):** `GET /api/student/simulados/[id]/resultado` bloqueia (`code: "EVENT_RESULT_BLOCKED"`, 403) antes de buscar nota/gabarito/desempenho/revisão sempre que a tentativa é de Evento (`event_participant_id`) sem `result_released_at`. `ResultadoClient` (`page-client.tsx`) captura esse código e mostra tela própria neutra ("Resultado aguardando liberação", não o erro genérico vermelho), com botão de volta ao Evento de origem (`page.tsx` passou a repassar `?event=` da URL, já enviado por `buildResultUrl()` desde a Sprint de Eventos), e zera o countdown "Nossas corujas..." imediatamente ao detectar o bloqueio. Ao liberar, a mesma rota/página entrega a experiência completa sem alteração adicional. Ver `docs/Sprint-evento-de-simulado.md`, seção 90.
- **TopCoins subordinados ao Evento (2026-08-24):** `POST .../attempts/[attemptId]/submit` calcula `isEventAttempt`/`eventResultReleased` e deriva `result_access: "blocked_by_event" | "available"` no payload — ordem de decisão explícita, resolvida antes de qualquer lógica de TopCoins. A consulta a `topcoin_earnings` só executa quando `result_access === "available"` (dupla proteção, somada ao filtro já existente em `resyncTopCoinEarnings`). No frontend (`app/meus-simulados/[id]/page-client.tsx`), `result_access === "blocked_by_event"` é checado antes de `earned_topcoins` — quando bloqueado, não abre modal de TopCoins, não navega para Resultado, não inicia countdown; mostra `FullScreenModal` ("Simulado concluído" / "Seu resultado ainda não foi liberado pelo professor...", CTA "Voltar para Meus Eventos", novo estado `event_result_blocked`, mesmo padrão de `disqualified`/`admin_terminated`). Ver `docs/Sprint-evento-de-simulado.md`, seção 91.
- **Renderer de PDF passou a suportar modo neutro (2026-09-08):** `SimuladoQuestionsPdf`, o componente interno de `app/lib/pdf/simulado-result-pdf.ts` usado por `downloadSimuladoResultPdf`, recebe `student` como opcional. O fluxo do aluno (`downloadSimuladoResultPdf`) continua enviando o `student` real, sem nenhuma mudança — marca d'água pessoal (nome/e-mail/CPF, duas vezes por página) preservada exatamente como antes. Quando `student` não é informado, nenhuma marca d'água é renderizada. Também recebe `showAnswerKey?: boolean` (default `true`) — com `false` (fluxo do Professor/Admin), nenhuma alternativa recebe destaque/coruja de gabarito, mesmo a correta no banco. Ver seção 25, "PDF neutro da prova".

---

### 7.6 Meus Resultados (Área do Aluno)

**Arquivos:**

- `app/meus-resultados/page.tsx`
- `app/meus-resultados/page-client.tsx`
- `app/api/student/resultados/route.ts`

**Regras:**

- Lista um resultado por simulado concluído, agrupado por Jornada; o link "Ver resultado" abre `/meus-simulados/[id]/resultado` **sem** `attemptId` (resultado oficial = primeira tentativa completa válida).
- Abaixo do título há texto fixo explicando a regra da primeira tentativa completa como resultado oficial (2026-07-16); tentativas posteriores servem para revisão/treinamento e não substituem o histórico.
- **Simulados de Evento (2026-08-24):** aparecem mesmo com resultado bloqueado (`result_released_at = null`) — "resultado bloqueado ≠ resultado inexistente". Fonte da tentativa oficial de Evento: primeira `completed` com `counts_toward_limit=true` por `event_participant_id` (mesma heurística de `GET /api/student/simulados/[id]/resultado` sem `attemptId`, não `representative_attempt_id` isolado — ver `docs/Sprint-evento-de-simulado.md`, seção 89). Coluna "Contexto" mostra "Evento de Simulado" + nome do Evento; enquanto bloqueado exibe badge "Resultado aguardando liberação" (sem nota, sem link — a API nunca retornou nota/percentual/gabarito nesta rota); ao liberar, o mesmo item passa a "Ver resultado". Notificação interna de liberação **não implementada**: sem infraestrutura de notificações no projeto — proposta de schema (`student_notifications`) documentada e pendente de autorização.

---

## 8. CADERNO DE ANOTAÇÕES

**Função:** permitir que o aluno faça anotações durante o simulado e veja depois em Minhas Anotações, classificadas pelo simulado.

**Arquivos conhecidos/esperados:**

- `app/meus-simulados/[id]/page-client.tsx`
- possíveis rotas API de anotações, se presentes no projeto atual;
- futura página de `Minhas anotações`, se implementada.

**Regra oficial:**

- O caderno deve aparecer durante a resolução do simulado.
- Deve abrir sem interromper a prova.
- Deve salvar por aluno e por simulado.
- Deve ficar disponível posteriormente em área própria.

**Exportação em PDF (2026-07-17):**

- Em `/minhas-anotacoes`, o botão **"Ver origem"** foi substituído pelo botão **"PDF"** no cabeçalho do simulado ativo (`app/minhas-anotacoes/page-client.tsx`).
- O clique gera e baixa um PDF premium com **todas** as anotações da tela (não só a aba ativa), via `downloadStudentNotesPdf` em `app/lib/pdf/student-notes-pdf.ts` (novo, mesmo padrão técnico de `simulado-result-pdf.ts`: `@react-pdf/renderer`, A4, `pdf(...).toBlob()` + download por `<a>`/`URL.createObjectURL`).
- Estrutura do PDF: capa com `public/images/minhas-anotações.png` (constante `COVER_BG_SRC`; se o asset faltar em runtime há fallback premium sem imagem), painel de dados do aluno, seções por **Jornada** (cada Jornada inicia nova página) contendo os simulados com faixa/acento laranja, chip de contagem de notas e separador visual; **cada simulado inicia em página nova** (exceto o primeiro de cada Jornada, que fica na página do banner da Jornada — ajuste 2026-07-17); simulados sem Jornada entram na seção **"Simulados avulsos"** ao final.
- Notas numeradas por simulado (Nota 1, 2, 3... reiniciando a cada simulado), extraídas dos blocos `[data-note-block]` do caderno (rótulos "Nota N:" removidos) + conteúdo legado dividido por parágrafos; HTML limpo sem tags cruas, preservando quebras; anotações vazias não entram; rodapé fixo (EstudoTOP Simulados · Minhas Anotações · página) e marca d'água discreta com nome/e-mail do aluno.
- A Jornada de cada simulado vem do campo `jornadas` já retornado por `GET /api/student/notes` (primeiro vínculo); nenhuma API foi alterada.

**Comportamento do painel (correção 2026-07-15):** o `NotesPanel` (componente local em `app/meus-simulados/[id]/page-client.tsx`, usado só nessa tela) deixou de ser modal/overlay. No desktop, o controle **Caderno** e o painel expansível ficam dentro da coluna lateral direita, junto de **Mapa da prova** e **Modo foco**, sem deslocar a questão ou a navegação principal. Em telas estreitas, o mesmo bloco é exibido no fluxo responsivo, abaixo da questão, porque não há coluna lateral. Não usa `fixed inset-0`, `backdrop-blur` nem fundo escurecendo a prova; o painel limita a própria altura e usa rolagem interna. O card **Caderno** alterna entre aberto e fechado, com seta de estado; o painel também fecha pelo X e pelo botão "Fechar anotações". Não existe botão manual **Salvar**: alterações são persistidas automaticamente via `PUT /api/student/simulados/[id]/notes` cerca de 700 ms após a última digitação, com fila para mudanças feitas durante uma gravação e feedback de estado. O carregamento permanece via `GET` na mesma API.

**Checklist:**

- [ ] Botão/ícone aparece durante o simulado.
- [ ] Abre painel expansível na coluna lateral direita no desktop (sem modal/overlay/blur).
- [ ] Enunciado e alternativas permanecem visíveis.
- [ ] Permite escrever.
- [ ] Salva.
- [ ] Não marca resposta.
- [ ] Não interfere no cronômetro.

---

## 9. JORNADAS

### 9.1 Listagem de Jornadas

**Arquivos:**

- `app/admin/jornadas/page-client.tsx`
- `app/admin/jornadas/page.tsx`
- `app/api/admin/jornadas/route.ts`

**Regras:**

- Card inteiro deve ser clicável.
- Botões internos devem preservar comportamento.
- Status deve respeitar `draft`, `published`, `archived`.
- Visual deve seguir interface escura de Jornada.

---

### 9.2 Detalhe da Jornada

**Arquivos:**

- `app/admin/jornadas/[id]/page-client.tsx`
- `app/admin/jornadas/[id]/page.tsx`
- `app/admin/jornadas/utils.ts`
- `app/admin/jornadas/types.ts`

**Funções:**

- hero premium;
- métricas superiores;
- simulados vinculados;
- dias de liberação;
- alunos matriculados;
- atribuir aluno;
- cancelar matrícula;
- adicionar dias;
- progresso geral;
- atividade recente;
- configurações;
- footer dark coerente.

**Regras:**

- Publicar Jornada não exige simulado vinculado, conforme decisão atual do projeto.
- Validações de publicação:
  - nome não vazio;
  - duração válida;
  - se houver data de prova, data efetiva não pode estar no passado.
- Duração deve ser configurada/exibida em dias quando essa for a decisão atual da sprint.
- Jornada pode ser Geral ou vinculada a concurso específico.

---

### 9.2.1 Duração, data da prova e cronograma individual (regra vigente desde 01/10/2026)

Esta seção substitui a regra de 2026-07-13/2026-07-17, em que `release_duration_days` era uma janela de liberação configurada manualmente ("Todos os simulados serão liberados em X dias") e a data da prova era soberana mesmo depois da expiração.

**Duração = acesso.** `jornadas.duration_days` é obrigatória e positiva. Ela define o período em que o aluno pode acessar e realizar os simulados: `expires_at = started_at + duration_days`, e a matrícula está expirada quando `expires_at <= hoje`. Essa convenção não mudou.

**Data-limite calculada (sem campo manual).** `limite_base = menor(expires_at, exam_date se houver)` e `data_limite = limite_base − RELEASE_LEAD_DAYS` (7). Se a Jornada acaba antes da prova, manda a expiração. Se a prova vem antes, manda a prova. Sem prova, manda a expiração.

**Funções (fonte única em `app/admin/jornadas/utils.ts`):**
- `RELEASE_LEAD_DAYS`: antecedência D-X (7).
- `calcReleaseDeadline(expiresAt, examDate)`: data-limite do último simulado.
- `isReleaseWindowClosed(referenceDate, expiresAt, examDate)`: `true` quando a data-limite é o dia de referência ou já passou, ou seja, sem janela útil.
- `calcReleaseSchedule(startedAt, linkedCount, expiresAt, examDate, plannedCount)`: cronograma individual. 1º simulado na entrada; demais em `floor(slot × janela / (planejados − 1))` dias, com o último planejado exatamente na data-limite. Repete o mesmo dia quando há mais simulados que dias, e vinculados além do planejado ficam na data-limite (`slot` limitado). Com 1 planejado ou sem janela, tudo cai na entrada.
- `isWithinFinalExamWindow` foi removida (só considerava a prova).

**Consumidores:**
- Matrícula manual (`app/api/admin/jornadas/[id]/students/route.ts`): `releaseAll = isReleaseWindowClosed(started_at, expires_at, exam_date)` libera todos na entrada; caso contrário, só o 1º.
- Hotmart (`app/lib/server/hotmart/processor.ts`, `grantJornada`): usa a expiração comercial já calculada. Só a chamada do cronograma mudou; a lógica comercial ficou intacta.
- Vínculo de novo simulado em Jornada com alunos (`app/api/admin/jornadas/[id]/simulados/route.ts`): a cópia local `calcScheduledRelease`/`isWithinFinalExamWindow`, que ainda usava `duration_days ÷ planejados`, foi removida. Agora usa a regra central com a expiração de cada matrícula.
- Recálculo (`app/api/admin/jornadas/[id]/route.ts`): descrito abaixo.
- Prévia dos cards do detalhe admin (`app/admin/jornadas/[id]/page-client.tsx`): âncora = criação da Jornada às 08:00, com expiração hipotética = âncora + duração. É uma prévia; o cronograma real de cada aluno parte da matrícula dele.

**Recálculo (`PATCH /api/admin/jornadas/[id]`).** Ao alterar `duration_days`, `recalcEnrollmentExpirations` atualiza primeiro o `expires_at` das matrículas ativas. Em seguida, se mudou `exam_date` (inserida, alterada ou removida) ou `duration_days`, `recalcFutureSchedules` reprograma **apenas** os `student_jornada_simulados` `locked` das matrículas ativas (update condicional `status = locked`). Liberados, iniciados e concluídos nunca são alterados nem recolhidos. Se a data-limite do aluno já chegou e a matrícula ainda não expirou, os bloqueados passam a `available` com `released_at` imediatamente. Toda liberação efetiva por recálculo é comunicada ao aluno. A transição usa `update(...).eq("status", "locked").select(...)`, e só as linhas efetivamente transicionadas entram na lista de envio. `sendRecalcReleaseEmails` (no mesmo arquivo, executado em `after()`) usa o template `simuladoReleasedTemplate`, o envio é ignorado se `release_email_sent_at` já estiver preenchido, o sucesso grava a flag com `.is("release_email_sent_at", null)` e a falha grava `release_email_error` sem desfazer a liberação. É o mesmo padrão do `release-job` e da conclusão. Retry ou repetição do PATCH não reenvia, porque o item já não está `locked`. O reenvio administrativo permanece inalterado. Como o servidor exige data da prova ≥ hoje + 8, a liberação imediata por recálculo ocorre, na prática, pela redução da duração.

**`release_duration_days` (coluna legada).** A migration `20260713150000_add_jornada_release_duration.sql` está em uso; a coluna é `NOT NULL`, `> 0` e sem default. Ela não controla mais nada: os formulários não exibem o campo, PATCH ignora o valor enviado, `POST /api/admin/jornadas` grava `duration_days` apenas para satisfazer o `NOT NULL`, e a duplicação continua copiando o valor da origem. Nenhuma migration foi criada; a remoção da coluna fica para uma limpeza futura coordenada com o deploy. Busca final (01/10/2026): o código só **grava** a coluna (`POST /api/admin/jornadas`, `duplicate/route.ts`, `scripts/homologate-hotmart-internal.cjs`), e `tests/jornada-admin-create.spec.ts` a envia num payload que a API ignora. Nenhuma leitura participa de cronograma, data-limite, recálculo, interface ou decisão de liberação.

**Expiração × histórico.** Expirada, a matrícula bloqueia a realização no servidor: `assertStudentJornadaAccess` (`active` + `expires_at > hoje`) em detalhe/início, a checagem explícita em `attempts/route.ts` para início e retomada, e `assertAttemptCommercialAccess` em respostas, submit, comportamento, Coruja e abandono. Isso vale também para simulado liberado e nunca realizado. O resultado (`GET /api/student/simulados/[id]/resultado?jornada=`) continua acessível para matrícula `active` ou `expired`, inclusive vencida por data. Só o bloqueio comercial (`paused`/`cancelled`) oculta o resultado. Em `/minhas-jornadas/[id]`, Jornada expirada não exibe "Refazer simulado"/"Resolver novamente"; "Ver resultado" permanece.

**Cron e expiração:** o `release-job` ignora (conta como `skipped`) candidatos cuja matrícula não está `active` **ou** tem `expires_at <= hoje`. A checagem ocorre antes da sincronização de progresso, da liberação e do e-mail, então matrícula expirada não recebe nova liberação nem e-mail. O cronograma futuro e o histórico ficam intactos, e nada é recolhido.

**Risco conhecido (não alterado):** o Hotmart interpreta `exam_date` como `T00:00:00Z`. Em servidor fora de UTC, a data-limite pela prova recua 1 dia. Na Vercel (UTC) o resultado é correto; o comportamento é anterior a esta Sprint.

**Manutenção:** todo cronograma deve usar `calcReleaseSchedule`. O cron (`release-job`) e os e-mails usam o `scheduled_release_at` já gravado e não recalculam. Liberação manual não desloca as datas dos demais simulados.

**Prévia nos cards do detalhe admin:** o chip "Liberado no dia X" e a data "Liberado em / Liberação programada para" usam `calcReleaseSchedule` com a âncora descrita acima.

**Agendamento em produção:** `vercel.json` chama `GET /api/admin/jornadas/release-job` uma vez por dia às `07:00 UTC`, equivalente a `04h00` no horário de Brasília. A frequência diária é compatível com os limites aplicados atualmente pela Vercel ao projeto. A Vercel envia automaticamente `Authorization: Bearer <CRON_SECRET>` e o endpoint valida o segredo em tempo constante por `verifyCronSecret`; nunca remover essa proteção nem incluir o segredo no repositório.

**Regra mista de progressão (desde 03/12/2026, é a modalidade Progressiva, `schedule_and_previous`; as outras duas modalidades estão na seção "Modalidades de liberação dos Simulados da Jornada", no topo deste índice):** a data prevista e a conclusão do item anterior são requisitos cumulativos. Ao concluir um simulado, `submit/route.ts` marca o item atual como `completed` e libera imediatamente somente o item de ordem seguinte quando `scheduled_release_at` já chegou. A transição atômica `locked → available` evita liberação e e-mail duplicados; o e-mail é processado após a resposta. O `release-job` diário permanece como contingência para quem concluiu antes da data e para reparar progressos históricos a partir de `simulado_attempts`. Se a data chegar sem conclusão do anterior, o item permanece bloqueado; datas posteriores e o fato de ser o último item não dispensam o pré-requisito. Liberação manual pelo administrador permanece uma exceção explícita.

### 9.3 Criar / Editar Jornada

**Arquivos:**

- `app/admin/jornadas/nova/page-client.tsx`
- `app/admin/jornadas/[id]/editar/page-client.tsx`
- `app/admin/jornadas/[id]/simulados/*` quando existir
- `app/api/admin/jornadas/[id]/route.ts`
- `app/api/admin/jornadas/[id]/simulados/route.ts`
- `app/api/admin/jornadas/[id]/simulados/reorder/route.ts`

**Regras:**

- Ao salvar edição, voltar para a tela de ver Jornada.
- Permitir quantidade planejada de simulados.
- Cálculo das liberações deve usar quantidade planejada quando necessário.
- Se o aluno entra quando a data-limite (7 dias antes do primeiro limite entre a expiração dele e a prova) já chegou, liberar todos os simulados de uma vez (ver 9.2.1).
- Criação: "Estratégia recomendada" e "Orientações importantes" vêm preenchidas com textos padrão editáveis (texto simples com "•" e quebras de linha, constante `defaultForm` em `app/admin/jornadas/nova/page-client.tsx`) e são salvas como dado da Jornada. A edição não aplica default: Jornadas existentes mantêm o texto do administrador. Não existe campo "Todos os simulados serão liberados em"; a duração exibe o helper "Período total em que o aluno poderá acessar e realizar os simulados desta Jornada.", e os formulários explicam que o cronograma é calculado por aluno.
- Reordenação de simulados da Jornada usa `PATCH /api/admin/jornadas/[id]/simulados/reorder` com IDs dos vínculos em `jornada_simulados`. Como existe `UNIQUE(jornada_id, order_number)`, a API deve atualizar em duas fases: primeiro mover todos para uma faixa provisória positiva e única, depois gravar `1..N`. Nunca atualizar trocas de posição diretamente em paralelo, pois isso pode gerar conflito temporário e a ordem não persistir.

**Tela `/admin/jornadas/[id]/editar` — regra visual atualizada em 2026-07-08:**

- A edição da Jornada usa `PageBackground`, `PageHeader`, `PremiumCard` e `PremiumInput` com `variant="jornada"`.
- A aba **Informações** deve usar cards, campos, seletores de tipo/categoria, alertas e botão de salvar no padrão dark premium.
- A aba **Simulados** deve usar cards dark para a lista reordenável, banco de simulados, busca, botões de incluir e botão de salvar ordem.
- Ao alterar a reordenação, manter a regra funcional de voltar para a tela de detalhe após salvar, sem alterar rotas/APIs.
- Não aplicar `PageBackground` light ou componentes sem variante dark nessa tela.

**Tela `/admin/jornadas/nova` — regra visual atualizada em 2026-06-09:**

- A criação da Jornada deve manter o visual premium dark com hero, stepper e card lateral de resumo.
- A alteração dessa tela deve ser considerada alteração de `Interface escura de Jornada`; portanto, ao mexer nela, testar também se o shell/footer dark permanece coerente.
- O fluxo funcional permanece: criar como rascunho, enviar os dados para `/api/admin/jornadas`, depois redirecionar para a edição para adicionar simulados.
- Campos obrigatórios e validações de frontend preservados: nome obrigatório, concurso obrigatório quando `scope_type = contest`, duração em dias maior que zero e quantidade planejada maior que zero.

---

### 9.4 Alunos na Jornada

**Arquivos:**

- `app/admin/jornadas/[id]/page-client.tsx`
- `app/admin/alunos/[id]/page-client.tsx`
- `app/api/admin/jornadas/[id]/students/route.ts`
- `app/api/admin/jornadas/[id]/students/[studentId]/route.ts`

**Regras:**

- Deve permitir atribuir aluno dentro da Jornada.
- A lista no detalhe da Jornada exibe inicialmente 5 alunos; o botão "Ver todos" expande os resultados filtrados e permite recolher novamente para 5.
- A matrícula gera no máximo um e-mail imediato. Aluno pendente recebe a comunicação consolidada de aprovação, primeiro acesso, Jornada e simulados já disponíveis; aluno já aprovado recebe apenas a comunicação consolidada da nova Jornada e dos simulados já disponíveis.
- A inserção de aluno pendente executa a aprovação formal no servidor: update condicional `pending + approved_at null`, preenchimento de `approved_at`/`approved_by`, ativação de `profiles.is_active`, exigência de senha definitiva, token individual de primeiro acesso válido por 72 horas e auditoria. O cliente não escolhe o estado de aprovação nem o template.
- Simulados disponíveis no momento da matrícula são cobertos pelo e-mail consolidado e não geram avisos separados. Apenas liberações posteriores continuam enviando o e-mail individual de novo simulado.
- Matrícula cancelada não bloqueia nova inserção: alunos com `student_jornadas.status = "cancelled"` voltam a aparecer nos fluxos de atribuição da mesma Jornada, e o `POST /api/admin/jornadas/[id]/students` deve reativar/recriar o cronograma dessa matrícula cancelada em vez de retornar duplicidade.
- Perfil do aluno deve permitir gerenciar Jornadas em modal único: visualizar matrículas atuais, remover/cancelar matrícula com confirmação e inserir/reinserir o aluno em Jornadas publicadas disponíveis.
- Em `/admin/jornadas/[id]`, a busca de aluno para atribuição usa filtragem client-side (case-insensitive, nome ou e-mail) exibida como lista de resultados com ação "Adicionar"/"Reinserir" por linha (2026-08-21) — não usa mais `<select>` nativo.
- Perfil do aluno deve ter aba/seção de Jornadas.
- Dentro da Jornada do aluno, deve exibir:
  - data de entrada;
  - status da matrícula;
  - data de expiração;
  - datas previstas de liberação por simulado;
  - datas reais de liberação;
  - simulados resolvidos;
  - nota/desempenho;
  - simulados disponíveis, bloqueados, atrasados e pendentes.

**Zeramento administrativo de tentativas (2026-07-15):** no Cronograma individual de `/admin/alunos/[id]`, `set_attempts = 0` representa reset completo do aluno naquele simulado. A interface exige confirmação explícita; a API remove `simulado_answers`, `simulado_results`, `topcoin_earnings` e `simulado_attempts` pertencentes ao par aluno/simulado, ressincroniza TopCoins, limpa `student_jornada_simulados.completed_at` e retira o estado `completed`. O caderno em `student_simulado_notes` e os logs de auditoria não são apagados. Se o item já havia sido liberado (`released_at` ou estado de acesso), retorna a `available` preservando `released_at`; caso contrário permanece `locked`.

**Acesso para refazer:** `student_jornada_simulados.status = completed` é estado de progresso, não bloqueio de acesso. `assertStudentCanStartSimulado` aceita `available`, `in_progress` e `completed`, e também reconhece `released_at` como evidência de liberação. O bloqueio de uma nova tentativa cabe a `simulados.max_attempts` e `counts_toward_limit`. O resultado real continua sendo a primeira tentativa concluída válida que conta para o limite; após o reset não existe resultado real até uma nova conclusão.

**Fonte de verdade da conclusão (2026-07-15):** cadastro administrativo, painel do aluno, lista de Jornadas e detalhe da Jornada só consideram um simulado resolvido quando existe `simulado_attempts.status = completed` com `counts_toward_limit = true`. Um vínculo legado ainda marcado como `student_jornada_simulados.status = completed`, mas sem tentativa válida, é apresentado como disponível/bloqueado conforme sua liberação, sem nota, data de conclusão ou progresso. Ao confirmar `set_attempts = 0` na versão atual, o histórico do par aluno/simulado é excluído integralmente e o vínculo é normalizado.

**Ajuste de consumo preserva o resultado oficial (2026-10-08):** em `setAttemptsCount` (`app/api/admin/student-jornadas/[studentJornadaId]/simulados/[studentJornadaSimuladoId]/route.ts`), `set_attempts > 0` continua contabilizando as tentativas mais antigas do item da matrícula, mas a primeira `completed` + `counts_toward_limit` (ordem `submitted_at`, a mesma da rota de resultado) sempre ocupa uma das vagas. Conclusões anteriores a ela que estejam fora da contagem nunca são recontabilizadas (substituiriam a oficial); quando preciso, mais placeholders `abandoned` são criados para que a contagem seja exatamente o valor pedido. Sem resultado oficial, o comportamento anterior é mantido. O equivalente do Evento é `setEventParticipantAttemptsCount`.

**Reversão administrativa de liberação (2026-07-15):** no Cronograma individual, o administrador pode usar **Desliberar** tanto para liberações manuais quanto automáticas. A interface e a API só aceitam a reversão quando o vínculo está `available`, possui `released_at`, o contador válido está zerado e o **Total real** também é zero — qualquer registro em `simulado_attempts` bloqueia a ação. A reversão restaura `status = locked`, limpa `released_at`, preserva a data prevista e registra auditoria. O item volta a depender da regra mista — data atingida e conclusão válida do anterior — permitindo testar a liberação imediata após uma nova conclusão sem esperar o job diário.

---

### 9.4.1 Integridade central das contas de alunos — 2026-07-13

**Fonte de identidade:** o UUID compartilhado entre `auth.users`, `public.profiles` e `public.students`. E-mail, nome, CPF e telefone são atributos mutáveis; vínculos acadêmicos nunca são recriados por e-mail.

**Serviço central:** `lib/server/studentAccountService.ts` concentra criação/reconciliação, rollback compensatório, validação final de integridade, sincronização de e-mail e contrato sanitizado de erros. É usado por `POST /api/admin/students/create`, `POST /api/auth/confirm-registration`, `PATCH /api/admin/students/[id]` e pela validação anterior a `POST /api/admin/students/[id]/approve`.

**Contrato de erro:** `{ ok:false, code, message, field?, fields? }`. No cadastro público, a ausência de um ou vários campos obrigatórios é retornada em `fields`; a interface lista todos os campos ausentes, destaca-os simultaneamente e remove o destaque individual quando o aluno começa a corrigi-lo. Duplicidades informam explicitamente se o conflito envolve e-mail, CPF ou ambos, sem expor valores ou dados da conta existente. Erros brutos do Supabase/SQL não devem ser enviados ao frontend.

**Código incorreto no cadastro público:** `POST /api/auth/confirm-registration` responde explicitamente que o código está incorreto, cria e envia automaticamente um novo código de 6 dígitos, invalida o anterior somente após o envio e orienta a interface a limpar o campo (`000000` volta a ser apenas o placeholder). Reenvios automáticos repetidos respeitam intervalo mínimo de 60 segundos para evitar abuso de e-mail; durante o intervalo, o usuário deve usar o código mais recente recebido.

### Política central de senhas definitivas (2026-07-13)

- Fonte única: `lib/auth/passwordPolicy.ts`, módulo puro compartilhado por frontend e backend. Regras: 8–64 caracteres, maiúscula, minúscula, número, símbolo Unicode, ausência de três dígitos adjacentes crescentes/decrescentes, ausência de três caracteres idênticos consecutivos e ausência de nome, identificador do e-mail, CPF ou telefone normalizados.
- Componente visual: `app/components/auth/PasswordRequirements.tsx`. Exibe desde o início todas as regras com ícones e texto acessível; estados atendido, pendente e não permitido não dependem apenas de cor. Violações retornadas pelo servidor prevalecem sobre a avaliação local.
- Telas integradas: `/alterar-senha`, `/primeiro-acesso` e `/redefinir-senha`. O botão permanece desabilitado enquanto a política ou a confirmação não forem válidas. Mostrar/ocultar senha continua disponível para senha e confirmação.
- APIs com validação definitiva: `POST /api/auth/complete-password-change`, `POST /api/auth/first-access` e `POST /api/auth/reset-password`. O contexto pessoal é carregado pelo servidor por `lib/server/passwordPolicyContext.ts`, usando o UUID autenticado ou associado ao token; dados pessoais enviados pelo navegador não são usados como fonte de autorização/validação.
- `/redefinir-senha` não chama mais `supabase.auth.updateUser({ password })` diretamente; envia a sessão de recuperação ao endpoint próprio, que valida e atualiza o usuário no Auth Admin.
- `/redefinir-senha` inicializa a sessão antes de liberar o formulário: processa callback PKCE (`code`), `token_hash` de tipo `recovery`, retorno implícito no hash e o evento `PASSWORD_RECOVERY`; também recupera a sessão já persistida caso o cliente Supabase tenha consumido o callback antes do efeito da página. Após aceitar a sessão, remove os parâmetros sensíveis da URL.
- Senhas temporárias: `lib/utils/password.ts` é o gerador oficial. Usa `crypto.randomInt`, garante no mínimo 12 caracteres, inclui obrigatoriamente todas as classes e valida o resultado na política central. `app/lib/utils/password.ts` apenas reexporta a implementação oficial.
- Segurança: senha e confirmação não são gravadas em logs, atividades, banco próprio, URL ou resposta JSON. O reset administrativo deixou de retornar a senha temporária no JSON; o envio existente por e-mail foi preservado.
- No cadastro administrativo `/admin/alunos/[id]`, a **Zona de perigo** oferece a ação confirmada **Resetar senha** antes de desativar e excluir. `POST /api/admin/students/[id]/reset-password` invalida a senha atual com valor temporário criptograficamente seguro, marca `must_change_password`, envia um link de 24 horas para `/primeiro-acesso` e nunca retorna a senha ao navegador. Tokens desse reset carregam `preserve_account_status = true`: ao definir a nova senha, `POST /api/auth/first-access` preserva `students.status` e `profiles.is_active`, impedindo que recuperação de senha reative aluno bloqueado, inativo ou pendente.
- Antes de gerar um reset administrativo, todos os links `first_access` ainda abertos daquele aluno são invalidados. O e-mail de redefinição recebe assunto com data e hora da solicitação para evitar que clientes de e-mail agrupem o novo botão com mensagens antigas; somente o link do envio mais recente permanece utilizável.
- Reutilização: o Supabase Auth não oferece comparação segura com a senha anterior sem nova autenticação; não foi criado hash paralelo nem histórico em texto puro. As demais regras são obrigatórias. Não existe blacklist de senhas comuns nem expiração periódica.
- Fluxo de perfil: não há atualmente tela/modal de alteração voluntária de senha dentro do perfil. Qualquer fluxo futuro em que o usuário escolha senha deve usar o mesmo módulo e componente.
- Testes: `tests/password-policy/password-policy.spec.ts` cobre composição, limites, sequências, repetição Unicode, dados pessoais, exemplos de aceitação, gerador temporário, integração estática dos três backends/frontends e ausência de senha em respostas/logs.

### Recuperação pública de senha com token próprio e Resend (2026-09-03)

- `/esqueci-senha` envia a solicitação a `POST /api/auth/forgot-password`, que só cria recovery quando `students.status = active`, há prova de autorização (`students.approved_at` ou, desde 31/12/2026, `student_created` da Hotmart em `hotmart_history`), `profiles.role = student` e `profiles.is_active = true` (ou quando a conta ativa pertence a Professor). O envio deixou de usar `supabase.auth.resetPasswordForEmail()` e passou ao Resend institucional; o Supabase Auth continua sendo a autoridade que armazena e atualiza a credencial.
- Contas pendentes, inativas, inexistentes ou com perfil incompatível recebem a mesma resposta pública genérica e não recebem e-mail, evitando enumeração de contas e impedindo que a recuperação contorne a aprovação administrativa.
- A migration `supabase/migrations/20260903120000_create_password_recovery_requests.sql` cria armazenamento dedicado, somente com hash SHA-256 do token e fingerprint HMAC do e-mail/IP normalizados. As RPCs restritas ao `service_role` aplicam cooldown de 60 segundos, limite de 5 pedidos por hora, invalidação do token anterior, claim atômico e lease de 5 minutos. Claim abandonado expira em `failed`, nunca volta a ser reutilizável automaticamente.
- O link canônico é `${getPublicAppUrl()}/redefinir-senha?token=...`, expira em 30 minutos e só se torna utilizável após o Resend ser confirmado e `email_sent_at` persistido. Falha de envio encerra o pedido como `failed`; token puro, senha, e-mail e IP não são registrados em logs ou banco de recovery.
- `POST /api/auth/reset-password` aceita o token próprio e mantém compatibilidade com callbacks Supabase anteriores. No fluxo novo, valida token, finalidade implícita pela tabela dedicada, expiração, elegibilidade e política de senha; adquire o claim antes do Auth Admin, marca `used` somente depois do sucesso e libera o claim apenas quando a falha do Auth é conhecida. Se o Auth funcionar e a conclusão falhar, o claim não é liberado e o incidente é registrado como crítico.
- O recovery não ativa conta, não muda `students.status`, não associa Evento e não altera o reset administrativo/first access. A intenção pendente de Evento continua sob responsabilidade do fluxo próprio de ingresso. **Desde 01/01/2027**, a recuperação concluída por link encerra `profiles.must_change_password` do aluno, substituindo a regra de 03/09/2026 de não modificá-lo (`docs/Sprint-cadastro-alunos.md`).
- Testes: `tests/password-recovery/password-recovery.spec.ts` cobre elegibilidade, anti-enumeração, emissão via Resend, contrato SQL de lifecycle/rate limit/claim/lease, ordem segura da troca e regressão estática de Admin e first access.

**Rollback:** criações novas removem, de forma compensatória, confirmação criada pela operação, `students`, `profiles` e Auth quando profile/student ou a validação final falham. Contas preexistentes nunca entram nesse rollback de criação. Alteração de e-mail preserva o UUID, atualiza Auth e `students`, remove confirmações do e-mail anterior e reverte Auth se a persistência em `students` falhar.

**Banco:** `supabase/migrations/20260713090000_student_account_integrity.sql` adiciona unicidade normalizada de e-mail/CPF e views administrativas de diagnóstico. `scripts/sql/student-account-integrity-audit.sql` é somente leitura. `scripts/sql/student-account-integrity-cleanup.sql` é controlado, exclui admins, bloqueia histórico, não remove Auth diretamente e termina em `ROLLBACK` por padrão.

**Regra operacional:** migration e scripts não são executados automaticamente. Primeiro aplicar a migration em janela autorizada, executar a auditoria, revisar cada candidato, reparar UUIDs com histórico e somente então adaptar/autorizar a limpeza. A ausência histórica local da criação de `student_registration_confirmations` permanece uma divergência de baseline a resolver separadamente.

## 9.5 Rotas da área do aluno — pendentes de documentação completa

As rotas abaixo existem no projeto (visíveis no `git status`) mas ainda não têm seção própria neste índice. Documentar ao implementar ou alterar.

| Rota | Localização | Observação |
|---|---|---|
| `/minhas-jornadas` | `app/minhas-jornadas/` | Área do aluno para visualizar jornadas em que está matriculado. |
| `/primeiro-acesso` | `app/primeiro-acesso/` | Criação da primeira senha. Token lido por `useSearchParams()` (31/12/2026), nunca por `window.location`; recusas da API ficam em `first_access_rejected` (`docs/SEGURANCA_LOGS_AUDITORIA.md`). Testes: `tests/first-access/first-access.spec.ts`. |
| `/r/[slug]` | `app/r/` | Shortlinks / redirecionamentos de URL curta. |

**Regra:** ao criar ou alterar qualquer dessas rotas, adicionar a respectiva seção neste índice antes de finalizar a entrega.

---

## 9.6 Modal animado "Como funciona" — Área do Aluno

**Função:** explicar visualmente, em formato de microanimação dentro de modal, a lógica da Área do Aluno: cadastro, inserção em Jornada, simulados dentro da Jornada, liberação gradativa, tela de resultados/diagnósticos e mensagem final da coruja.

**Arquivos envolvidos:**

- `app/components/StudentJourneyExplainerModal.tsx` — componente client do modal informativo, com janela branca premium, 6 telas manuais, navegação por bolinhas, contador discreto, botões para voltar/avançar e conclusão. Cada tela combina uma ilustração panorâmica otimizada em `/images/comofunciona/illustrations/001.webp` até `/images/comofunciona/illustrations/006.webp` com título e descrição em HTML, preservando legibilidade sem atrelar o tamanho do texto à escala da imagem. Em desktop/notebook o card usa composição horizontal; em tablet/celular passa para composição vertical, com rolagem interna apenas quando a altura útil exigir.
- `app/components/AppShell.tsx` — mantém o estado `journeyExplainerOpen` apenas na área do aluno, renderiza o modal junto aos demais modais globais do aluno e controla a abertura automática nas primeiras 10 assinaturas de login do aluno, usando `localStorage` por `user.id` e `last_sign_in_at` para não repetir o modal na mesma sessão de login.
- `app/components/Header.tsx` — não exibe mais o item `Como funciona` no menu do aluno; o modal passa a ser aberto automaticamente pelo `AppShell`.

**Etapas oficiais da animação:**

1. Nossas corujas especialistas criam simulados realistas.
2. Os simulados são organizados na Jornada focada no concurso do aluno.
3. As corujas operacionais inserem o aluno no sistema e na Jornada.
4. Os simulados são liberados aos poucos e o aluno é avisado por email.
5. O aluno resolve o simulado, vê resultados, diagnóstico e, quando houver, correção em vídeo.
6. Mensagem final de boas-vindas, vitória e sabedoria da coruja.

**Regras de manutenção:**

- O modal é informativo; não altera dados, não chama API e não interfere no fluxo de simulados, Jornadas, matrícula, TopCoins ou Central de Ajuda.
- A abertura acontece automaticamente na Área do Aluno nas primeiras 10 vezes que o aluno faz login. Depois da 10ª abertura por login, o modal não deve abrir automaticamente. Não existe mais acesso pelo menu/header.
- Não aplicar este modal em rotas públicas, troca de senha, execução de simulado, resultado ou rotas administrativas sem autorização explícita.
- Manter linguagem curta e visual claro/clean. O modal deve funcionar como uma janela premium de onboarding: uma etapa aparece por vez, sem autoplay e sem coluna lateral com a lista completa. O layout oficial usa overlay escuro com blur, painel claro com degradê sutil, header refinado, ilustração responsiva, texto HTML com tamanho independente, troca manual por fade/blur/scale suave, setas laterais circulares e indicadores inferiores discretos.
- As ilustrações oficiais usadas pelo componente ficam em `/images/comofunciona/illustrations/001.webp`, `/images/comofunciona/illustrations/002.webp`, `/images/comofunciona/illustrations/003.webp`, `/images/comofunciona/illustrations/004.webp`, `/images/comofunciona/illustrations/005.webp` e `/images/comofunciona/illustrations/006.webp`. Os cartazes PNG originais permanecem preservados em `/images/comofunciona/` como fonte visual e não devem voltar a ser exibidos diretamente no modal.
- Não reduzir texto como parte da imagem para fazer o modal caber. Em larguras `lg` ou maiores, manter ilustração e texto lado a lado; abaixo de `lg`, empilhar os dois blocos. A altura do modal deve respeitar o viewport e permitir rolagem interna de contingência sem cortar título, descrição ou controles.
- Se a lógica de Jornada mudar, atualizar as 6 etapas do modal e esta seção do índice.

**Checklist:**

- [ ] Fazer login como aluno e confirmar que o modal abre automaticamente enquanto a contagem daquele aluno for menor ou igual a 10.
- [ ] Confirmar que o item `Como funciona` não aparece mais no menu do aluno.
- [ ] Confirmar que após 10 logins registrados para o aluno o modal não abre automaticamente.
- [ ] Confirmar que não há autoplay e que a troca de tela é manual.
- [ ] Confirmar clique manual nas bolinhas, no botão lateral esquerdo de voltar e no botão lateral direito de avançar, com transição em fade entre as imagens.
- [ ] Confirmar carregamento das ilustrações em `/images/comofunciona/illustrations/001.webp` até `/images/comofunciona/illustrations/006.webp`.
- [ ] Confirmar em 1366×768 que a composição horizontal mantém ilustração, título, descrição e controles legíveis, sem corte.
- [ ] Confirmar em tablet e celular que ilustração e texto são empilhados e que a rolagem interna, quando necessária, não oculta os controles.
- [ ] Confirmar fechamento pelo X e pelo botão final `Entendi`.
- [ ] Confirmar que Central de Ajuda continua abrindo normalmente.
- [ ] Confirmar que admin não vê o botão/modal.

---

## 10. ALUNOS

### 10.–3 Busca de alunos na listagem administrativa (correção 2026-07-13)

**Arquivo:** `app/admin/alunos/page-client.tsx` (busca 100% client-side sobre `students: StudentRow[]` recebido do server component `page.tsx`; não há endpoint de busca).

**Função:** `normalizeSearchValue(value)` — pura, no escopo do módulo. Remove acentos (`NFD` + faixa combinante `̀–ͯ`), aplica minúsculas e remove todo caractere que não seja `[a-z0-9]` (pontos, hífens, barras, parênteses, espaços, `@`, `_`, etc.). Aceita `null`/`undefined`. Não altera dados nem texto exibido.

**Regra de manutenção:** a MESMA normalização é aplicada ao termo digitado E a cada campo comparado — **nome, e-mail, CPF e telefone** — via `includes()` entre valores normalizados. Nunca comparar termo normalizado com campo cru (era a causa do bug). Campos pesquisáveis novos devem passar por `normalizeSearchValue`.

**Preservado:** filtro por status (abas), ordenação (usa valores originais, não a normalização), paginação, contadores, reset de página ao mudar termo.

### 10.–1 Desativação e Exclusão Definitiva de Alunos (Sprint Cadastro 2026-07-11)

**Função:** duas ações administrativas distintas no perfil do aluno (`/admin/alunos/[id]`), com modais premium dark e regras de segurança no backend.

**Desativar aluno (reversível):**
- `students.status = "inactive"` + `profiles.is_active = false` via `PATCH /api/admin/students/[id]` (fluxo de status existente).
- **Semântica corrigida de `isActiveProfile`** em `app/api/admin/students/[id]/route.ts`: somente `active` → `profiles.is_active = true`; `pending`/`blocked`/`inactive` → `false`.
- Diferença de status: `blocked` = bloqueio administrativo/punitivo; `inactive` = conta desativada normalmente. Ambos impedem acesso.
- Guards atualizados para rejeitar `inactive`: `lib/server/supabaseStudentAuth.ts` (getStudentFromRequest — 20 rotas student), `app/lib/server/supabaseStudentAuth.ts` e `lib/server/authGuard.ts` (requireStudentPage). Sessão existente perde acesso a APIs e páginas server-side imediatamente.
- Reativação (status → `active`): reutiliza a mesma conta Auth, restaura `is_active = true`, sem novo usuário e sem tocar no histórico.
- Log em `student_activity_log` indica desativação administrativa; histórico, Jornadas, tentativas e resultados intactos.
- Modal premium âmbar "Desativar aluno?" — acionado pela Zona de perigo ou ao salvar status `inactive` no seletor.

**Regra vigente de exclusão definitiva (2026-12-23) — dois níveis, regra única em `lib/server/studentDeletion.ts`:**
1. **Nível 1 — exclusão simples** (`DELETE /api/admin/students/[id]`): exclui quando não há histórico; com histórico retorna **409 `STUDENT_HAS_HISTORY`** + inventário, sem alterar nada. O 409 é a *detecção* do histórico, não uma recusa definitiva.
2. **Nível 2 — exclusão total com confirmação reforçada** (`POST /api/admin/students/[id]/hard-delete`): o Admin pode excluir definitivamente um aluno **mesmo com histórico**, com senha do Admin validada no servidor e confirmação `EXCLUIR`. Remove os dados operacionais do aluno e preserva apenas os registros que a política manda preservar (logs de auditoria/segurança e registros comerciais Hotmart).

**Finalidade prática — reset total de aluno de teste:** a exclusão definitiva pode ser usada como reset total de um aluno puro de teste, removendo sua conta operacional e seus dados acadêmicos pessoais para permitir novo cadastro posterior com o mesmo e-mail. O caso típico é criar o aluno de teste, aprovar, inserir em Jornada, gravar demonstrações, excluir e cadastrar de novo o mesmo e-mail, percorrendo outra vez cadastro, código, confirmação, primeiro acesso, Jornada e os e-mails transacionais normais. Não há mecanismo especial de e-mail: o sistema se comporta como novo cadastro porque os resíduos bloqueadores (Auth, `profiles`, `students`, confirmações e tentativa de cadastro do e-mail) foram removidos. A desativação continua sendo a ação correta quando se deseja preservar conta e histórico. Registros comerciais Hotmart permanecem protegidos e podem impedir o reset total; o reset deve ser usado preferencialmente em contas sem vínculo Hotmart. Identidades com papel profissional compartilhado não têm Auth/Profile removidos ao excluir somente a condição de aluno.

Regras comuns aos dois níveis (`resolveStudentDeletionTarget`, `countStudentCommercialRecords`):
- `profiles.role = "admin"` → **403 sempre**, antes de senha ou de qualquer escrita.
- **Professor que também é aluno** (mesmo UUID em `profiles`/`professors` e `students`; ver `docs/Sprint-cadastro-alunos.md`): identidade com papel profissional (`profiles.role` diferente de `student`/`admin` **ou** registro em `professors`) → modo `student_condition_only`: remove somente histórico + `students`; **Auth, `profiles` e `professors` nunca são apagados por "Excluir aluno"**. Aluno puro (`role = "student"` ou sem profile, sem `professors`) → modo `full_identity`.
- Registros Hotmart (`hotmart_transactions` por `student_id`/`possible_duplicate_student_id`, `hotmart_access_links`, `hotmart_history`) referenciam o aluno com `RESTRICT` e são preservados (mesma regra da exclusão de Jornada): qualquer registro → **409 `STUDENT_HAS_COMMERCIAL_RECORDS`** antes de apagar qualquer dado. Orientação: desativar.
- Leituras de identificação com erro → 500 "Nenhum dado foi excluído" (nunca classifica identidade por dado incompleto).

**Excluir definitivamente — nível 1 (exclusão simples, sem histórico):**
- `DELETE /api/admin/students/[id]` (mesmo arquivo de rota; `requireAdmin`).
- Verificação de dependências (`STUDENT_HISTORY_CHECKS`, contagens em paralelo por `student_id`): `student_jornadas`, `simulado_attempts`, `simulado_results`, `simulado_feedbacks`, `student_simulado_notes`, `topcoin_earnings`, legadas `attempts` e `student_simulados`. Qualquer vínculo → **HTTP 409 `STUDENT_HAS_HISTORY`** com `dependencies[{type,count}]`, nada é excluído. `student_activity_log` e `simulado_result_change_logs` são metadados com ON DELETE CASCADE e não bloqueiam.
- Ordem segura no modo `full_identity` (idempotente, UUID como identificador; e-mail só para limpar resíduos cadastrais): 1) `student_registration_confirmations` (por `user_id` e e-mail), intents de Evento não consumidas do e-mail e `student_registration_attempts` do e-mail (`removeRegistrationAttemptByEmail`); participações em Evento sem tentativa; 2) `auth.admin.deleteUser` (**Auth primeiro** — falha aqui mantém students/profiles visíveis, nunca produz conta invisível); 3) `students` (cascades); 4) `profiles`; 5) reverificação final das três camadas — sucesso somente com tudo ausente.
- Modo `student_condition_only`: remove participações sem tentativa e `students`; reverifica que `students` sumiu; Auth/profile/professors intactos.
- Proteções: UUID da URL validado, admin → 403, sem exclusão em massa, erros técnicos apenas em log servidor.
- UI: "Zona de perigo" no perfil (separada das ações comuns) + modal vermelho com confirmação forte digitada **EXCLUIR**; em 409 exibe dependências e oferece "Desativar em vez disso" ou "Excluir aluno e todo o histórico"; sucesso redireciona para `/admin/alunos`.

**Excluir aluno e todo o histórico — nível 2 (2026-08-21, revisado em 2026-12-23, irreversível):**
- `POST /api/admin/students/[id]/hard-delete` (`requireAdmin`), rota separada da exclusão simples.
- Exige reautenticação real do Admin: `lib/server/verifyAdminPassword.ts` valida a senha com `signInWithPassword` em um client Supabase efêmero (chave anônima, sem persistir sessão), usando o e-mail obtido do servidor via `requireAdmin` (`AuthAdmin.email`, campo novo e aditivo) — nunca aceita e-mail/senha de outra conta vindos do corpo da requisição. Senha nunca é logada, armazenada ou mantida em estado além do necessário. **Correção (2026-08-21):** o descarte da sessão de verificação usa `signOut({ scope: "local" })`; o escopo padrão `"global"` revoga todas as sessões da conta no servidor e derrubava a sessão real do Admin no navegador após cada exclusão definitiva.
- Também exige o corpo `{ password, confirmation: "EXCLUIR" }`; qualquer divergência rejeita com 400 antes de tocar em qualquer dado. Senha incorreta → **403** "Nenhum dado foi excluído" + `admin.hard_delete_wrong_password` em `security_event_logs` (sem a senha).
- Sequência: `requireAdmin` → UUID → corpo → identificação (`resolveStudentDeletionTarget`: 404/403 admin/500) → senha → bloqueio Hotmart (409) → inventário para auditoria (`STUDENT_HARD_DELETE_INVENTORY`, não bloqueia) → limpeza acadêmica → fase de identidade → reverificação → log.
- **Limpeza acadêmica** (`STUDENT_ACADEMIC_CLEANUP_STEPS`, um `DELETE ... WHERE student_id` em lote por tabela, idempotente — 0 linhas é sucesso), ordem pelas FKs reais (`pg_constraint`, 2026-12-23): `simulado_feedbacks` → `simulado_attempts` (cascateia `simulado_answers` e os `simulado_results`/`topcoin_earnings` da tentativa; precisa vir antes de `student_jornadas` por `student_jornada_simulado_id RESTRICT` e antes de participantes por `event_participant_id RESTRICT`) → `simulado_results` → `topcoin_earnings` → `attempts` (legado, cascateia `answers`) → `simulado_event_reminder_recipients` → `simulado_event_participants` → `student_jornadas` (cascateia `student_jornada_simulados`) → `student_simulados` (legado) → `student_correction_video_progress` → `student_simulado_notes` → `student_notifications`. Results/TopCoins/feedbacks/lembretes cascateariam do Auth, mas são explícitos porque no modo `student_condition_only` o Auth sobrevive.
- **Fase de identidade `full_identity`:** `student_registration_confirmations` (por `user_id` e e-mail), intents de Evento **não consumidas** do e-mail (consumidas ficam como histórico), `student_registration_attempts` do e-mail → Auth (cascateia `students`/`profiles`) → `students` → `profiles` → reverificação das três camadas. Resultado: o e-mail fica livre para novo cadastro.
- **Fase de identidade `student_condition_only`:** apenas `students` (cascateia `student_activity_log`, `simulado_result_change_logs`, tickets de ajuda, notas, vídeo, notificações) e reverificação de que `students` sumiu; Auth/`profiles`/`professors` intactos (`professors.id → auth.users` é `RESTRICT`, defesa adicional no banco).
- **Nunca removidos:** `jornadas`, `jornada_simulados`, `simulados`, `questions`, `simulado_questions`, `simulado_events`; logs `security_event_logs`, `system_activity_logs`, `system_error_logs`, `user_sessions`, `admin_audit_logs` (sem FK para o aluno, retenção de `docs/SEGURANCA_LOGS_AUDITORIA.md`); intents consumidas; registros Hotmart (bloqueiam a operação).
- **Falha e idempotência:** Postgres e Supabase Auth não compartilham transação — não há atomicidade total. Falha na limpeza → 500, identidade intacta (aluno visível e administrável); falha no Auth → 500, histórico já limpo, `students`/`profiles` visíveis; nos dois casos repetir a operação conclui. Execução após sucesso → 404, sem efeito.
- **Auditoria:** `student_hard_deleted` em `system_activity_logs` com ator, aluno, `mode` e inventário `had_history[{type,count}]` (sem senha); falhas em `system_error_logs` com tabela/etapa.
- UI: dentro do modal de exclusão comum, quando há dependências, o botão "Excluir aluno e todo o histórico" abre a segunda modal (nome/e-mail/CPF mascarado, aviso de irreversibilidade, senha do Admin e **EXCLUIR**). O botão final habilita com **EXCLUIR**; a senha é lida do valor real do input no envio, por `ref`, com o campo **não controlado** (um campo controlado apagaria no re-render a senha preenchida pelo navegador sem `onChange`); se vazia, foca o campo e exibe "Informe sua senha de administrador para confirmar.". Erros aparecem em `role="alert"` imediatamente acima dos botões (testes de clique em `tests/student-hard-delete-ui.spec.ts`). A chamada usa `app/admin/alunos/[id]/studentDeletionRequest.ts`: tempo limite de 60 s cobrindo sessão + envio + leitura (aborta o fetch), resposta sem JSON tratada, mensagens por status (400/401/403/404/409/422/500/timeout); `finally` sempre encerra o loading. Sucesso fecha o modal, redireciona para `/admin/alunos` e atualiza a listagem.
- Sem migration. Testes: `tests/student-hard-delete.spec.ts` (rotas reais com Supabase em memória que impõe as FKs reais; 26 casos).

**Contas incompletas (reconciliação) — `lib/server/studentAccountRepair.ts` (novo):**
- `findAuthUserByEmail` (paginação de `auth.admin.listUsers`), `authUserExists`, `reconcileIncompleteStudentAccount`.
- A busca por e-mail usa paginação em lote e, se o Supabase Auth rejeitar um lote por causa de um registro defeituoso, faz leitura isolada das posições daquele lote, ignora somente a posição ilegível e preserva a detecção das demais contas; a criação pelo Auth continua sendo a barreira final contra e-mail duplicado.
- Cenários: (A) inexistente → cria normal; (B) completo → 409; (C) Auth/profile órfão com role student → reconcilia com o MESMO UUID (nova senha temporária, `must_change_password = true`, cria `students`), sem segundo usuário — aplicado em `app/api/auth/confirm-registration/route.ts` (status `pending`) e `app/api/admin/students/create/route.ts`; (D) role ≠ student → 409, nunca converte admin; (E) `students` sem Auth → 409 `ACCOUNT_INCONSISTENT` + log (Auth não recria UUID) — detectado em register, confirm-registration e create; (F) CPF de outro UUID → 409 antes de reconciliar.
- Regras permanentes: nunca apagar apenas `students` de um aluno puro (exceção única: identidade com papel profissional, em que "Excluir aluno" remove somente a condição de aluno — ver regra vigente de exclusão acima); nunca deixar Auth/profile órfãos; nunca converter admin em student; reconciliação idempotente.

**Checklist de manutenção:** ao criar nova tabela com `student_id`, avaliar em `lib/server/studentDeletion.ts` se ela entra em `STUDENT_HISTORY_CHECKS` (bloqueio do nível 1), `STUDENT_HARD_DELETE_INVENTORY` (auditoria) e `STUDENT_ACADEMIC_CLEANUP_STEPS` (respeitando a ordem das FKs), ou se deve ser preservada como `countStudentCommercialRecords`, e cobri-la em `tests/student-hard-delete.spec.ts` (lista `FKS`); ao criar novo guard de aluno, rejeitar `blocked` e `inactive`; listagem `/admin/alunos` mantém aba "Inativos".

### 10.–2 Aprovação explícita do cadastro + e-mail de boas-vindas (Sprint Cadastro 2026-07-11)

**Regra permanente:** *o e-mail de boas-vindas é disparado pelo EVENTO de aprovação inicial do cadastro. Ele nunca deve ser disparado apenas porque o status do aluno mudou para `active`.* Quando a aprovação ocorre como parte da matrícula em Jornada, a comunicação institucional é incorporada ao e-mail consolidado da matrícula e não é enviada separadamente.

**Eventos separados:** aprovação inicial (`pending → active`, envia boas-vindas) · desativação (`active → inactive`, sem e-mail) · reativação (`inactive → active`, sem e-mail, preserva `approved_at`) · bloqueio (sem e-mail) · alteração genérica de status (sem e-mail) · reenvio manual (ação consciente do admin, pode repetir).

**Endpoint de aprovação:** `POST /api/admin/students/[id]/approve` (`app/api/admin/students/[id]/approve/route.ts`) — `requireAdmin`, valida UUID e role student, **idempotente por update condicional** (`id = X AND status = 'pending' AND approved_at IS NULL`; requisição concorrente recebe 409 `STUDENT_ALREADY_APPROVED`). Preenche `students.approved_at`/`approved_by`, ativa `profiles.is_active`, loga `registration_approved` e chama a função central de e-mail. **Falha do Resend NÃO desfaz a aprovação**: retorna `{ ok: true, approved: true, email_sent: false, code: "STUDENT_APPROVED_EMAIL_FAILED" }` e permite reenvio manual.

**Função central:** `app/lib/server/sendStudentWelcomeEmail.ts` — única porta de envio do template institucional (`app/lib/email/studentWelcomeTemplate.ts`), com `source: "approval" | "manual_resend"`. Gera nova senha temporária, marca `must_change_password`, atualiza rastreamento (`welcome_email_attempted_at` sempre; `welcome_email_sent_at` só no primeiro sucesso; `welcome_email_error` sanitizado, limpo em novo sucesso) e loga `welcome_email_sent` / `welcome_email_resent` / `welcome_email_failed`. Usada pela aprovação e por `POST /api/admin/students/resend-welcome` (reescrita para usá-la; reenvio não altera status nem aprovação).

**PATCH genérico de status (`app/api/admin/students/[id]/route.ts`):** o antigo envio condicionado a `must_change_password` foi removido (era a causa do e-mail silenciosamente não enviado); `pending → active` genérico agora retorna 409 `USE_APPROVAL_ACTION`; `inactive → active` loga `student_reactivated` sem contato com o Resend. Sincronização oficial `isActiveProfile`: somente `active` → `profiles.is_active = true`.

**Campos (migration `20260711130000_students_approval_fields.sql`):** `students.approved_at` (só na primeira aprovação; nunca limpo), `approved_by` (FK profiles, SET NULL) e `welcome_email_attempted_at`. Reutilizados: `welcome_email_status`, `welcome_email_sent_at`, `welcome_email_error`. `student_activity_log.event_type` não tem constraint — novos tipos sem migration.

**UI (`app/admin/alunos/[id]/page-client.tsx` + `page.tsx`):** faixa premium âmbar "Este cadastro está aguardando aprovação." com botão **Aprovar cadastro** (visível quando `pending` e `approved_at` nulo); modal de aprovação (laranja/âmbar, "Aprovar e enviar email"); seletor de status intercepta `pending→active` (abre aprovação) e `inactive→active` (abre modal **Reativar aluno**, verde, sem e-mail); card Sistema exibe "Cadastro aprovado em" e o estado do e-mail (enviado/não enviado/falhou + botão de reenvio em falha).

**Testes em futuras alterações:** aprovação idempotente sob duplo clique; nenhuma chamada Resend em reativação/desativação/bloqueio; falha de e-mail mantém aprovação; reenvio não altera status; conta reconciliada não aprovada permanece `pending`.

### 10.0 Interface dark premium — Cadastro e perfil (implementada 2026-05-28, consolidada 2026-05-29)

**Proteção do cadastro público (2026-09-03):** `/cadastro` executa reCAPTCHA v3 com action `public_registration` antes de chamar `POST /api/auth/register`. A API exige o token e o valida por `lib/server/recaptcha.ts` com threshold específico `0.3`; `success = true`, score presente e action exata continuam obrigatórios. O threshold padrão do helper permanece `0.5`, inclusive para a Central de Ajuda. A validação ocorre antes de consultas, gravação de confirmação e envio pelo Resend; confirmação por e-mail, aprovação, regras de duplicidade e demais proteções existentes permanecem inalteradas.

**Função:** visual dark premium para cadastro e visualização/edição de aluno, idêntico ao padrão das telas de Questões e Revisar Questões.

**Rota única consolidada em 2026-05-29:** a rota `app/alunos/` foi eliminada. Toda a gestão de alunos está em `app/admin/alunos/`.

**Arquivos:**

- `app/admin/alunos/novo/page.tsx` — cadastro dark premium (`"use client"`)
- `app/admin/alunos/[id]/page-client.tsx` — perfil dark premium com jornadas + activity log
- `app/admin/alunos/[id]/page.tsx` — server component (4 queries paralelas: aluno + logs + jornadas + jornadas disponíveis)

**Padrão implementado:**

- Fundo: `bg-[#07111F]`
- Eyebrow laranja + título bold branco + descrição `text-white/45`
- Card: `rounded-[2rem] border border-white/[0.07] bg-white/[0.03] backdrop-blur-sm` com glow laranja `from-orange-400/[0.07]`
- Header do card: ícone `bg-orange-500/15 ring-1 ring-orange-500/20 text-orange-400`
- Inputs: `h-12 rounded-2xl border-white/[0.08] bg-white/[0.04] text-white/80 focus:border-orange-500/50 focus:ring-orange-500/10`
- Selects: `appearance-none [color-scheme:dark]` + `<ChevronDown>` absolutamente posicionado
- Textareas: `resize-none pb-7` com contador `{length}/{maxLength}` no canto inferior direito
- Checkbox "Aluno ativo": card dark `border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.05]` com `accent-orange-500`
- Footer do form: ícone Shield + texto "Os dados estão protegidos..." à esquerda; botões à direita
- Notices (sucesso/aviso/duplicata/erro): dark glass com bordas coloridas `border-emerald/amber/orange/red-500/20`

**E-mail status card (perfil):**

- 4 estados: `sent` (emerald) · `sending` (sky) · `failed` (red) · `pending` (amber)
- Classes: `border-{color}-500/20 bg-{color}-500/[0.06]` + ícone `bg-{color}-500/15 text-{color}-400`

**Cards de visualização (modo leitura):**

- `DataRow` — label `text-xs uppercase text-white/35` + valor `text-sm text-white/75`
- Dados do aluno (ícone laranja) + Observações internas (ícone FileText branco/50) + Simulados atribuídos (ícone ClipboardList)

**Componentes locais (duplicados em cada arquivo — não extrair sem instrução):**

- `DarkField` — label + children
- `DarkInput` — input dark com `iconLeft?` e `error?`
- `DarkSelect` — select dark appearance-none + ChevronDown
- `DarkTextarea` — textarea dark com counter (somente quando `value` controlado)
- `DarkNotice` (em `novo/page.tsx`) — notice dark colorido

**Regras:**

- `novo/page.tsx` é `"use client"` (arquitetura anterior mantida — não alterar sem instrução).
- Textarea com counter requer estado controlado no componente pai.
- `[color-scheme:dark]` no select força o browser a usar modo escuro no dropdown nativo.

---

### 10.1 Listagem de alunos (dark premium — implementada 2026-05-29)

**Arquivos:**

- `app/admin/alunos/page.tsx` — server component: busca alunos e passa para o client
- `app/admin/alunos/page-client.tsx` — client component: UI interativa dark premium
- `app/admin/alunos/novo/page.tsx` — cadastro de novo aluno. Desde 15/10/2026: nome, e-mail e telefone (com DDD) obrigatórios; "CPF (opcional)" é validado só quando preenchido.
- `app/api/admin/students/create/route.ts` — no cadastro manual do Admin:
  - CPF ausente, `null` ou vazio é persistido como `null`, sem validação nem duplicidade por CPF;
  - CPF informado segue validação e duplicidade (409 `CPF_ALREADY_EXISTS`);
  - nome, e-mail e telefone são obrigatórios; o telefone exige ao menos 10 dígitos.

  O cadastro público (`/cadastro`) continua exigindo CPF. Testes: `scripts/test-admin-student-create-unit.cjs`.
- `app/api/admin/students/[id]/route.ts`
- `app/api/admin/students/resend-welcome/route.ts`

**Padrão da interface (dark premium):**

- Fundo: `bg-[#07111F]`
- **4 Metric cards** (2+2 mobile, 4-col desktop): Total (sky) · Em Análise (amber) · Ativos (emerald) · Bloqueados (red)
  - Classe por cor: `text-{color}-400 bg-{color}-500/15 ring-{color}-500/20`
- **Tab bar**: Todos · Em análise · Ativos · Bloqueados · Inativos — tabs com contagem live via `useMemo`
  - Ativo: `border-orange-500/40 bg-orange-500/10 text-orange-400`
  - Inativo: `border-white/[0.07] bg-white/[0.03] text-white/50`
- **Search** + botão Filtros — filtra por nome, e-mail e CPF (dígitos) via `useMemo`
- **Tabela** dentro de card dark `rounded-[2rem]` com glow:
  - Coluna Aluno: avatar colorido com iniciais (`getAvatarColor(id)`, `getInitials(name)`) + nome + CPF
  - Coluna Status: badge dark com bolinhas (`bg-emerald-400` para ativo)
  - Coluna Cadastro: data absoluta + "há X dias" com `suppressHydrationWarning`
  - Ações: botão "Abrir ↗" (`ExternalLink`) + kebab `MoreVertical`
- **Paginação**: exibe 30 alunos por página por padrão; seletor oferece 30 ou 50 por página, além de prev/next + indicador de página (orange) e `[color-scheme:dark]`
- `useEffect` reseta `currentPage` quando search, activeTab ou pageSize mudam

**Funções utilitárias (locais em page-client.tsx):**

- `getInitials(name)` — extrai 2 iniciais do nome
- `getAvatarColor(id)` — cor determinística por hash do id (8 cores)
- `formatAbsoluteDate(value)` — data no padrão pt-BR
- `formatRelativeDays(value)` — "há X dias" / "hoje"

**Regras:**

- Aluno pode ser criado manualmente.
- No cadastro administrativo, a API `app/api/admin/students/create/route.ts` gera uma senha temporária, cria o usuário no Supabase Auth com `email_confirm: true`, cria `profiles.must_change_password = true` e envia o e-mail institucional de boas-vindas com login, senha temporária e link para `/login` usando `studentWelcomeTemplate`.
- O e-mail de cadastro administrativo não deve depender de link de confirmação em `/cadastro/confirmar`; o primeiro acesso é feito por login + senha temporária.
- Status: `pending` (Em análise), `active` (Ativo), `blocked` (Bloqueado), `inactive` (Inativo).
- E-mail de boas-vindas no cadastro de aluno é diferente do e-mail de boas-vindas da Jornada.
- A `StudentRow` type é exportada de `page.tsx` e importada em `page-client.tsx`.

---

### 10.2 Perfil do aluno (dark premium — consolidado em 2026-05-29)

**Arquivos:**

- `app/admin/alunos/[id]/page.tsx` — server component com 4 queries paralelas
- `app/admin/alunos/[id]/page-client.tsx` — UI dark premium (versão mais completa, mantida)

**Recursos presentes:**

- Edição de dados cadastrais (nome, e-mail de acesso, telefone, CPF, concursos, observações)
- Visualização e alteração de status de acesso (pending/active/blocked/inactive)
- Jornadas inscritas com barra de progresso
- Modal "Gerenciar Atividades" (renomeado de "Gerenciar Jornadas" em 2026-08-21, mesma lógica) com visualização das matrículas atuais, remoção/cancelamento com confirmação e inserção/reinserção em Jornadas publicadas
- Aba "Atividades atribuídas": cada Jornada em bloco próprio com toggle Expandir/Recolher para o cronograma completo (2026-08-21); botão "Gerenciar Atividades" fica visível mesmo quando o aluno já possui Jornadas
- Histórico de atividades com timeline dark
- Informações do sistema (último acesso, datas, status de e-mail de boas-vindas)

**Atualização aplicada — edição segura do e-mail do aluno (2026-07-09):**

- O modo de edição em `/admin/alunos/[id]` passou a incluir o campo **E-mail de acesso** no card `Dados cadastrais`.
- O frontend normaliza o e-mail com `trim().toLowerCase()` antes do PATCH e bloqueia valor vazio ou formato inválido antes de enviar.
- A API `app/api/admin/students/[id]/route.ts` valida formato, bloqueia duplicidade em `students.email`, atualiza o Supabase Auth via `supabase.auth.admin.updateUserById(id, { email, email_confirm: true })` e depois atualiza `students.email`.
- Se a atualização em `students` falhar depois da alteração no Auth, a API tenta restaurar o e-mail anterior no Auth para reduzir risco de divergência entre autenticação e perfil.
- A alteração de e-mail entra no mesmo fluxo de logs já existente: `student_activity_log` com `event_type = "field_update"` e `system_activity_logs` via `logActivity`, usando o label `E-mail`.
- Não houve migration nova.

**Regras:**

- Deve permitir editar dados do aluno, incluindo o e-mail de acesso.
- Ao alterar e-mail, validar formato, impedir duplicidade e manter Supabase Auth e tabela `students` sincronizados.
- Deve mostrar Jornadas inscritas.
- Deve permitir gerenciar Jornadas do aluno: inserir, reinserir quando a matrícula anterior estiver cancelada e remover/cancelar uma matrícula com confirmação.
- Datas devem ser formatadas de forma segura, sem `Invalid time value`.
- Fluxo de primeiro acesso: o aluno entra em `/login` com a senha temporária; se `profiles.must_change_password = true`, `app/login/page.tsx` deve redirecionar para `/alterar-senha` antes de bloquear por `is_active = false`, e `app/components/AppShell.tsx` deve priorizar esse redirecionamento antes do redirecionamento padrão de rotas públicas.
- Após salvar a senha definitiva em `app/alterar-senha/page.tsx`, a API `app/api/auth/complete-password-change/route.ts` limpa `must_change_password`, ativa o perfil (e, desde 31/12/2026, só ativa aluno pendente vindo do cadastro manual do Admin; inativo, bloqueado e cadastro público pendente são recusados — `lib/server/passwordActivation.ts`) e a tela deve exibir uma confirmação intermediária clara de senha modificada com contagem regressiva animada de 5 segundos antes de encerrar a sessão e redirecionar para `/login`, para o aluno entrar novamente com a nova senha.

### 10.X Tentativas incompletas de cadastro público (2026-09-10, regra de remoção automática ajustada em 2026-09-10)

**Função:** Central administrativa em Configurações → "Tentativas de cadastro" (`/admin/configuracoes/tentativas-cadastro`) para acompanhar pessoas que iniciaram o cadastro público (nome + e-mail enviados, código de confirmação gerado) e ainda não concluíram a criação da conta — nunca simples visitas à página, nunca dados digitados antes do envio voluntário do formulário.

> **Regra definitiva (substitui a redação original desta seção):** a tabela `student_registration_attempts` representa apenas cadastros ainda não concluídos. Quando uma conta de aluno é criada integralmente, qualquer tentativa correspondente ao e-mail normalizado é removida automaticamente, inclusive se a criação ocorrer por fluxo administrativo. **Não existe mais `status`/`stage = 'completed'` persistido nem aba "Recuperados"** — a implementação original desta seção previa manter o registro com `status = completed`; isso foi corrigido nesta mesma Sprint antes de qualquer uso real desse estado (nenhuma linha chegou a ser marcada `completed` em produção).

**Tabela:** `public.student_registration_attempts` (`supabase/migrations/20260910100000_student_registration_attempts.sql` — **já aplicada em ambiente compartilhado** com dados reais; a correção de regra abaixo por isso foi feita em migration **nova**, nunca editando o arquivo já aplicado, conforme `docs/02-POLITICA-MIGRATIONS.md`). Uma linha por `email_normalized` (`lower(btrim(email))`) enquanto a linha existir — o índice único parcial `student_registration_attempts_open_email_unique` (`where status <> 'completed'`) e o `CHECK` de `stage` permanecem na tabela por compatibilidade, mas o `CHECK` de **`status`** foi revisto (migration `20260910120000`, **executada manualmente pelo responsável do projeto**) para não aceitar mais `'completed'` (só `open|contacted|ignored`) — auditoria encontrou uma linha real gravada `completed` pelo RPC antigo ainda ativo em produção, provando que o valor não era vestigial enquanto permitido pelo schema. `status`/`stage = 'completed'` não são mais alcançados por nenhum código novo: a linha é **excluída**, não marcada, no momento da conclusão; a mesma migration inclui um `DELETE` idempotente de qualquer resíduo `completed` pré-existente. Campos: `email`/`email_normalized`, `full_name`, `phone`/`phone_normalized`, `status` (`open|contacted|ignored` — decisão administrativa), `stage` (`confirmation_sent|confirmation_confirmed|account_creation_failed` na prática — etapa técnica real do fluxo, nunca misturada com `status`), `source` (`public_signup|event_signup`) + `source_context_id` (event_id), `first_started_at` (preservado em toda atualização), `last_activity_at`, `confirmation_requested_at`/`confirmation_confirmed_at`/`ignored_at` (`completed_at` existe na tabela mas nunca é escrito — vestigial, mantido por não ter custo/risco remover em migration corretiva), `attempt_count` (submissões voluntárias reais — nunca conta reenvio automático por código errado), `confirmation_send_count` (todo código enviado, incluindo reenvio automático), `last_failure_code`/`last_failure_message` (código interno sanitizado de `StudentAccountErrorCode` — nunca SQL bruto/stack/payload), `admin_contacted_at`/`admin_contacted_by`/`admin_notes`. **Nunca armazena senha, OTP, código de confirmação ou CPF** (minimização — o objetivo operacional é nome/e-mail/telefone). RLS habilitado, `anon`/`authenticated` sem nenhum privilégio — acesso exclusivo via API admin server-side.

**5 funções SQL** (mesmo padrão `security invoker set search_path=''`, revogadas de `public/anon/authenticated`, concedidas só a `service_role` — nunca chamáveis do browser, já auditado no Sprint da engine de tentativas): `upsert_student_registration_attempt` (upsert atômico por `email_normalized`, chamado só quando o servidor efetivamente aceita o cadastro — código gerado e e-mail enviado com sucesso; desde a migration `20260910120000_remove_completed_registration_attempts.sql`, aceita um 6º parâmetro opcional `p_previous_email` — ver "Corrigir dados" abaixo), `touch_student_registration_attempt_resend` (reenvio automático por código incorreto — só soma `confirmation_send_count`, nunca `attempt_count`, nunca muda `stage`), `mark_student_registration_attempt_confirmed` (código validado, antes de tentar criar a conta), `complete_student_registration_attempt` (**DELETE**, não mais UPDATE — remove a tentativa do e-mail normalizado quando a conta é constituída integralmente; idempotente, nunca falha se não existir tentativa; mesmo nome/assinatura de antes, só o corpo mudou via `CREATE OR REPLACE`), `mark_student_registration_attempt_failed` (`createStudentAccount` falhou, com rollback já aplicado pelo próprio serviço — a tentativa permanece recuperável).

**Serviço central:** `lib/server/studentRegistrationAttemptService.ts` (`startOrTouchRegistrationAttempt`, `touchRegistrationAttemptResend`, `markRegistrationAttemptConfirmed`, `removeRegistrationAttemptByEmail` — renomeado de `completeRegistrationAttempt`, mesmo RPC por trás —, `markRegistrationAttemptFailed`) — cada função chama o RPC correspondente e nunca lança: falha aqui é registrada em `system_error_logs` e absorvida, o tracking é secundário e nunca pode quebrar o cadastro real.

**Remoção centralizada em `createStudentAccount` (2026-09-10):** `removeRegistrationAttemptByEmail` deixou de ser chamada em `confirm-registration/route.ts` e passou a ser chamada **dentro de `lib/server/studentAccountService.ts`**, logo após cada um dos dois pontos de retorno de sucesso de `createStudentAccount()` (o branch de reconciliação de conta órfã e o branch de criação nova) — usando `input.email`, o e-mail já validado/persistido pelo próprio serviço, nunca um e-mail arbitrário do cliente. Como `createStudentAccount` é compartilhada por **todos** os consumidores reais (cadastro público via `confirm-registration` e criação administrativa via `/api/admin/students/create`), a remoção passa a cobrir os dois fluxos automaticamente, sem nenhuma lógica duplicada na rota admin. Falha na remoção nunca desfaz a criação do aluno (é posterior e best-effort).

**Pontos de integração (únicos consumidores — não criado nenhum endpoint público novo, o tracking é acoplado aos endpoints reais):**
- `app/api/auth/register/route.ts` — chama `startOrTouchRegistrationAttempt` só depois do código gerado e do e-mail enviado com sucesso (logo antes do `return ok:true`). `source = event ? "event_signup" : "public_signup"`. Aceita `previous_email` opcional no body (ver "Corrigir dados" abaixo).
- `app/api/auth/confirm-registration/route.ts` — dois pontos: (1) no reenvio automático por código incorreto, chama `touchRegistrationAttemptResend`; (2) logo após o código ser validado (`claimedConfirmation`), chama `markRegistrationAttemptConfirmed`. O `catch` de `createStudentAccount` chama `markRegistrationAttemptFailed` reaproveitando o mesmo `studentAccountErrorResponse(error, true)` já calculado para a resposta HTTP (nunca uma segunda sanitização); o sucesso não chama mais nada aqui — a remoção já aconteceu dentro de `createStudentAccount`.
- `app/api/events/[slug]/route.ts` (`POST`, 2026-09-10) — primeira etapa pública do Evento (só e-mail). Logo antes do `return` final de sucesso (`state: "confirmation_email_sent"` — nunca no caminho de cooldown `confirmation_pending`, que não envia e-mail novo), com guard `students.select().eq("email", email)` imediatamente antes (pula a chamada se já existir aluno), chama a nova `startOrTouchEventRegistrationAttempt(supabase, { email, eventId: event.id })`. Essa função lê a tentativa já existente para o `email_normalized` (`status <> 'completed'`) e reenvia o `full_name`/`phone` já conhecidos (nunca vazio por cima de dado real) — protege contra a mesma pessoa reentrando em um Evento diferente depois de já ter fornecido nome/telefone em `/cadastro`. `source = "event_signup"`, `source_context_id = event.id`. Nenhuma coluna nova: `source`/`source_context_id` já existiam desde a migration original. Nunca lança (try/catch interno) — falha aqui nunca bloqueia o envio do e-mail de confirmação nem a criação da intent, que já haviam sido concluídos com sucesso antes desta chamada.
- `lib/server/studentAccountService.ts` (`createStudentAccount`) — único ponto que chama `removeRegistrationAttemptByEmail`, cobrindo cadastro público e administrativo (ver acima). `startOrTouchRegistrationAttempt`/`touchRegistrationAttemptResend`/`markRegistrationAttemptConfirmed`/`markRegistrationAttemptFailed` continuam nunca chamados por `/api/admin/students/create` nem por dentro do próprio `studentAccountService.ts` — só a remoção é compartilhada, nunca a criação de tentativa.

**Enriquecimento sem duplicar (Evento → cadastro geral, 2026-09-10):** a etapa 1 do Evento e a etapa 2 (`/cadastro` → `register`) escrevem no mesmo `upsert_student_registration_attempt` (índice único parcial por `email_normalized`) — a segunda chamada sempre atualiza a linha criada pela primeira (preenche `full_name`/`phone`, preserva `first_started_at`, incrementa contadores), nunca cria uma segunda linha. Mesmo e-mail em dois Eventos diferentes: uma única linha lógica; `source_context_id` reflete o Evento mais recente (sem histórico multi-evento nesta entrega).

**"Corrigir dados" — troca de e-mail antes da conclusão (2026-09-10):** no wizard de `app/cadastro/page.tsx`, voltar de `"code"` para `"form"` e reenviar com um e-mail diferente não deixa o e-mail antigo como lead fantasma. O client guarda em `lastSubmittedEmailRef` (não é estado, não re-renderiza) o e-mail efetivamente enviado no último `/api/auth/register` bem-sucedido desta sessão de formulário; se o novo envio tem um e-mail diferente, o antigo é enviado como `previous_email` no corpo da requisição — nunca adivinhado por nome/telefone, é o contexto real da mesma sessão de formulário. No servidor, `upsert_student_registration_attempt` **renomeia** a tentativa em aberto do e-mail anterior para o novo e-mail (preserva `id`/`first_started_at`, incrementa contadores normalmente) — mas só quando o novo e-mail ainda não tem sua própria tentativa aberta; havendo conflito real (duas tentativas genuinamente distintas), a renomeação é ignorada com segurança e o fluxo normal de upsert pelo novo e-mail segue, sem apagar nem fundir a tentativa antiga indevidamente.

**Proteção de identidades administrativas/professor:** nenhuma checagem nova foi criada — reaproveita a proteção já existente em `createStudentAccount`/`reconcileIncompleteStudentAccount` (`profiles.role <> "student"` → `STUDENT_EMAIL_USED_BY_ADMIN`, cobre admin e qualquer outro papel não-aluno). A API de listagem (`GET /api/admin/registration-attempts`) exclui incondicionalmente qualquer linha com `last_failure_code = 'STUDENT_EMAIL_USED_BY_ADMIN'` — esse e-mail nunca aparece como lead recuperável na central.

**Diferença incomplete × pending:** `students.status = 'pending'` (aguardando aprovação administrativa) é cadastro **concluído** (conta íntegra já existe) — a tentativa correspondente é removida no mesmo instante em que `createStudentAccount` retorna sucesso, exatamente como qualquer outra conclusão. Só aparece na central quem ainda não chegou a esse ponto.

**APIs admin:** `GET /api/admin/registration-attempts` (`requireAdmin`, paginação server-side — padrão 25, máximo 100 —, filtros `search`/`status`/`stage`/`period`, exclusão da identidade protegida, `.neq("status", "completed")` na consulta principal e na métrica `last24h` como **reconciliação defensiva de leitura** (a Central nunca mostra um cadastro já concluído, mesmo que a fonte operacional ainda não tenha removido aquela linha), e métricas globais `open`/`last24h`/`contacted`/`ignored` via 4 consultas `count:"exact", head:true` em paralelo, independentes da página atual — `completed` removida das métricas). `PATCH /api/admin/registration-attempts/[id]` (allowlist de ações `contact|ignore|reopen|note` — nunca permite editar e-mail/nome/telefone/etapa; grava `logAdminAction`; o guard `status === "completed"` permanece como defesa adicional, embora nenhuma linha real deva mais chegar a esse estado). `DELETE /api/admin/registration-attempts/[id]` (remove só o registro de acompanhamento manualmente — nunca `auth.users`/`profiles`/`students`/`student_registration_confirmations`; `logAdminAction`; distinto da remoção automática por conclusão).

**Tela:** `/admin/configuracoes/tentativas-cadastro` (`page.tsx` com `requireAdminPage`, `page-client.tsx` dark premium — mesma linguagem de `/admin/logs`: hero, 4 cards de métrica — **Em aberto / Últimas 24h / Contatados / Ignorados**, sem "Recuperados" —, painel de filtros (sem opção "Concluído"/"Recuperados"), tabela com paginação, modal de detalhe `size="wide"` com linha do tempo derivada dos próprios timestamps — sem "Cadastro concluído", pois essa linha nunca é vista antes da remoção —, copiar e-mail/telefone, link `wa.me/<telefone_normalizado>`, observação administrativa, ignorar/reabrir/marcar contatado/excluir com confirmação). Link adicionado em `app/components/Sidebar.tsx` (**arquivo protegido** — alteração mínima: um novo `NavLink` dentro do grupo "Configurações" já existente, nenhum item removido ou reordenado) com badge de contagem de tentativas em aberto (reaproveita o padrão já existente de `openHelpMessagesCount`, `adminFetch` + `setInterval` de 30s — sem realtime novo).

**Correções visuais (2026-09-10):** campo Busca corrigido na causa raiz (ver 19.4.2 — `<input>` deixou de viver num wrapper com fundo divergente); filtros `Situação`/`Etapa`/`Período` migrados de `<select>` nativo para `PremiumSimpleSelect` (19.4.1); nome ausente (tentativa originada em Evento, sem `full_name` ainda) renderiza `"—"` via `displayFullName()` em vez de string vazia (linha da tabela, título do modal, mensagem de exclusão); modal de detalhe ganhou item explícito `"Origem": "Evento"`/`"Cadastro geral"`.

**Backfill (opcional, não executado):** `scripts/sql/student-registration-attempts-backfill-audit.sql` — script **SELECT ONLY**, reaproveita a view já existente `public.student_registration_orphans_admin` (`supabase/migrations/20260713090000_student_account_integrity.sql`, nunca antes consumida por nenhuma tela) para listar `student_registration_confirmations` legadas sem conta correspondente. Não cria nenhum script de importação automática — a ambiguidade de dados legados não foi resolvida silenciosamente, fica documentada para decisão manual futura.

**Preservado integralmente:** `student_registration_confirmations` (responsabilidade técnica de código/expiração inalterada); `studentAccountRepair.ts` (nenhuma linha tocada); fluxo de cadastro público (`app/cadastro/confirmar/page.tsx` — fluxo de convite, não do código de 6 dígitos, não relacionado); fluxo de Evento; nenhum envio automático de WhatsApp/SMS/e-mail comercial foi criado — a central é 100% manual.

**Critério de aceitação:** após a criação válida de um aluno, `SELECT ... FROM student_registration_attempts WHERE email_normalized = '<mesmo e-mail>'` deve retornar **zero linhas**. Se o cadastro falhar antes da criação íntegra (código confirmado mas `createStudentAccount` falhou, ou rollback), a tentativa permanece disponível para recuperação administrativa.

---

### 10.X.1 Identidade existente também pode ser aluno — professor + aluno, mesmo UUID (2026-09-10)

**Regra definitiva:** uma identidade já cadastrada como professor (`auth.users`+`profiles`, `role="professor"`) pode também possuir uma representação em `public.students`, usando o **mesmo UUID**, sem alterar ou perder o papel profissional. A existência de `students` representa a condição de aluno; `profiles.role` continua representando o papel principal/profissional e nunca é sobrescrito para isso. A condição de aluno só pode ser concedida **depois** de autenticação válida do próprio titular — nunca a partir de um e-mail informado anonimamente em formulário público.

**Decisão arquitetural (sem migration, sem RBAC novo):** `public.students.id` já é `FOREIGN KEY REFERENCES auth.users(id)`, sem qualquer dependência de `profiles.role` — o schema já suporta a identidade compartilhada. Os guards de aluno realmente usados (`getStudentFromRequest` em `lib/server/supabaseStudentAuth.ts`, consumido por todas as rotas `/api/student/**` e `/api/events/**`; `requireStudentPage` em `lib/server/authGuard.ts`) já checam só `students.id`/`students.status`, nunca `profiles.role` — nenhuma alteração foi necessária neles. Os guards de professor/admin (`requireAdmin`, `requireProfessor`, `requireEventManager*`, `requireAdminPage`, `requireProfessorPage`) continuam exigindo `profiles.role` + `profiles.is_active` exatamente como antes, também sem alteração. Não foi criada nenhuma tabela de papéis múltiplos (`profile_roles`/`user_roles`).

**Nova função central:** `ensureStudentRecordForExistingIdentity` (`lib/server/studentAccountService.ts`) — recebe um UUID **já autenticado** na mesma requisição, cria `students` (`status: "active"`, `origin: "Evento de Simulado"`, `origin_event_id`, `origin_registered_at`, `approved_at` — os mesmos valores que um cadastro público novo recebe via Evento) se ainda não existir; idempotente (unique_violation 23505 tratado como sucesso); nunca cria `auth.users`; nunca cria/atualiza `profiles`; sempre chama `removeRegistrationAttemptByEmail` ao final. Diferente de `createStudentAccount`/`reconcileIncompleteStudentAccount`, que continuam intocados e continuam recusando `profile.role !== "student"` no fluxo de cadastro público anônimo (`studentAccountRepair.ts:107`) — proteção contra takeover preservada integralmente.

**Novo fluxo do Evento:**
1. `POST /api/events/[slug]/confirm/route.ts` — quando não há `students` para o e-mail, além do fluxo já existente, agora também verifica `auth.users` (`findAuthUserByEmail`, reaproveitada de `studentAccountRepair.ts`, nenhuma busca nova). Identidade de outro papel (`role !== "student"`) → `next = /login?event=slug`, mensagem neutra "Este e-mail já possui uma conta no EstudoTOP. Entre com sua conta para continuar." (nunca revela o papel). `role === "student"` órfão continua caindo em `/cadastro` (reconciliação já existente, preservada).
2. `app/login/page.tsx` — a chamada a `POST /api/events/join` (antes só `profile.role === "student"`) passa a também acontecer para `profile.role === "professor"`; o fallback de `/api/student/nav-access` continua restrito a `student`.
3. `POST /api/events/join/route.ts` — quando `getStudentFromRequest` não encontra `students`, autentica o Bearer token diretamente, exige `profiles.role === "professor"` + `profiles.is_active` + `professors.status === "active"`, valida `intent.email === e-mail da sessão` **antes** de chamar `ensureStudentRecordForExistingIdentity` — segurança contra takeover: só uma sessão autenticada com a senha real da conta pode conceder a condição de aluno a ela mesma. Log de auditoria (`security_event_logs`, evento `student_identity_extended`) só na criação real, nunca em chamadas idempotentes.
4. `app/components/AppShell.tsx` — o redirect que manda todo professor fora de `/professor/**` de volta para `/professor/eventos` ganhou uma exceção cirúrgica para `/meus-eventos` (destino que o passo 2 produz); nenhuma outra rota de aluno foi liberada, nenhum chooser de perfil foi criado.

**`profiles.is_active` — achado crítico documentado, não contornado:** auditoria de todos os consumidores mostrou que hoje é um **bloqueio global de login** — `app/login/page.tsx` recusa a autenticação inteira, para qualquer `profiles.role`, quando `is_active` é `false`, antes de qualquer lógica de Evento (era exatamente o caso real que motivou esta Sprint). `POST /api/events/join` exige o mesmo campo pela mesma razão: consistência com o login, nunca um atalho. Uma identidade profissional desativada não completa este novo fluxo até reativação administrativa (sem código novo) ou uma decisão arquitetural própria para separar "bloqueio de função profissional" de "bloqueio global de identidade" — fora do escopo desta Sprint.

**Escopo — só professor:** `POST /api/events/join` restringe explicitamente o caminho estendido a `profiles.role === "professor"`. `admin` foi avaliado (a mesma modelagem funcionaria tecnicamente) mas **não ativado** — decisão de produto/segurança separada, não tomada nesta Sprint.

**Pendências conhecidas:** `/alunos/[id]` e `/alunos/[id]/approve` continuam exigindo `profiles.role === "student"` (não alterados) — um admin não gerencia o lado "aluno" de um professor+aluno por essas telas ainda. **Revisão 2026-12-23:** a exclusão (`DELETE /alunos/[id]` e `/alunos/[id]/hard-delete`) passou a tratar professor+aluno no modo `student_condition_only`, removendo só a condição de aluno e preservando Auth/`profiles`/`professors` (ver regra vigente de exclusão); `lib/auth/passwordRecoveryPolicy.ts` idem, não avaliado; uma tentativa de cadastro (`student_registration_attempts`) pode aparecer temporariamente na Central para o e-mail de um professor antes da conversão (a etapa 1 do Evento só verifica `students`, não `profiles`) — sempre limpa automaticamente após a conversão via `ensureStudentRecordForExistingIdentity`, não antes.

**Testes:** `tests/professor-student-identity.spec.ts` (35 casos, estrutural).

---

## 11. E-MAILS

### 11.0 URL pública canônica dos links de e-mail (Sprint Cadastro 2026-07-11)

**Regra permanente:** todo link inserido em e-mail usa exclusivamente `getPublicAppUrl()` de `lib/server/publicAppUrl.ts` — fonte única `NEXT_PUBLIC_APP_URL`, **sem fallback para a origem da request** (o antigo `getAppUrl(request)` fazia e-mails disparados de localhost apontarem para `http://localhost:3000/...`). Se a variável não estiver configurada, o helper lança erro explícito e o envio falha de forma registrada, em vez de entregar link inválido ao aluno. Arquivos que usam o helper: `approve`, `resend-welcome`, `create`, `resend-jornada-email`, `resend-simulado-release-email`, `jornadas/[id]/students`, `jornadas/release-job`, `student-jornadas/[...]/[...]`, e as duas versões de `sendFirstAccessEmail` (`lib/server/` e `app/lib/server/`, que perderam o parâmetro `request`). **Manutenção:** nunca reintroduzir `new URL(request.url).origin` em construção de links de e-mail; novos e-mails devem importar `getPublicAppUrl`. `NEXT_PUBLIC_APP_URL` deve estar definida em todos os ambientes (inclusive `.env.local`).

**Validade entre ambientes (2026-07-17):** tokens aleatórios de 256 bits usados em links próprios de primeiro acesso são persistidos com `hashEmailActionToken` (SHA-256), que não depende de `REGISTRATION_TOKEN_SECRET`. Assim, uma ação iniciada no localhost pode ser validada pela aplicação em produção mesmo quando os segredos dos ambientes são diferentes, desde que ambos usem o mesmo banco operacional. `emailActionTokenHashCandidates` aceita também o HMAC legado para preservar links antigos verificáveis. Códigos numéricos de cadastro continuam obrigatoriamente em `hashRegistrationValue` (HMAC), pois seu espaço reduzido não permite hash simples sem enfraquecer a proteção. Links de recuperação do Supabase continuam sendo emitidos e validados pelo próprio Supabase.

### 11.1 E-mail de cadastro do aluno

**Arquivos:**

- `app/lib/email/studentRegistrationTemplates.ts`
- `app/lib/email/studentWelcomeTemplate.ts`
- `app/api/admin/students/create/route.ts`
- `app/api/admin/students/resend-welcome/route.ts`

**Regra atualizada — primeiro acesso com senha temporária (2026-07-09):**

- O e-mail enviado no cadastro administrativo do aluno deve conter e-mail de login, senha temporária e botão/link para `/login`.
- A senha temporária é gerada por `generateTemporaryPassword()` e usada na criação do usuário no Supabase Auth.
- O aluno deve ser obrigado a trocar a senha porque `profiles.must_change_password` fica `true` até a conclusão em `/api/auth/complete-password-change`.
- Não usar o template de link de confirmação (`adminInviteConfirmationTemplate`) nesse fluxo administrativo de cadastro do aluno.

### 11.2 E-mail de Jornada / liberação de simulado

**Arquivos prováveis:**

- `app/api/admin/jornadas/[id]/students/route.ts`
- `app/api/admin/jornadas/release-job/route.ts`
- `app/api/admin/jornadas/[id]/route.ts` (`sendRecalcReleaseEmails`: liberações por recálculo de prova/duração, desde 01/10/2026)
- templates internos de e-mail, se existentes.

**Regras:**

- E-mail não deve bloquear operação principal.
- Deve ser assíncrono.
- Deve conter cronograma quando for e-mail de Jornada.
- E-mail de liberação de simulado deve conter simulado liberado e cronograma completo.
- Toda liberação efetiva (`locked → available`) é comunicada: cron, conclusão do anterior, liberação manual e recálculo da Jornada. A idempotência usa a transição condicional `status = locked` e `release_email_sent_at`. A falha grava `release_email_error` sem desfazer a liberação. Matrícula expirada não recebe liberação nem e-mail do cron.
- **Identidade visual única (2026-08-21):** `shell()`, exportado de `app/lib/email/jornadaEmailTemplates.ts`, é a única fonte visual de todo e-mail do sistema (Jornada, Evento, cadastro, primeiro acesso/reset de senha). Os arquivos órfãos `lib/email/jornadaEmailTemplates.ts` e `app/lib/email/studentRegistrationTemplates.ts` (nunca importados) foram removidos.

**Remetente e entregabilidade (decisão 2026-07-17, anti-spam):**

- Remetente oficial de TODOS os envios: `EstudoTOP <estudotop@estudotop.com.br>` (caixa real, respondível — substituiu `noreply@`), sempre com `replyTo: "estudotop@estudotop.com.br"`. Aplicado nos 12 pontos de envio (welcome/first-access/registro/confirmação/criação de aluno/jornada/liberações/release-job/reenvios).
- Assuntos **sem emoji** (os prefixos 🦉/🎯 foram removidos de todos os subjects; emojis no corpo dos templates continuam permitidos).
- Autenticação DNS verificada em 2026-07-17: DKIM `resend._domainkey`, SPF em `send.estudotop.com.br` (amazonses, região sa-east-1) e DMARC presente (`p=none`; evoluir para `rua` + `quarantine` é pendência de DNS do domínio). Domínio registrado no Google Postmaster Tools.
- Novos envios devem seguir este padrão: remetente oficial + `replyTo` + assunto sem emoji + versão texto junto do HTML.

### Questões

- `app/api/admin/questions/route.ts`
- `app/api/admin/questions/[id]/route.ts`
- `app/api/admin/questions/[id]/answer/route.ts`
- `app/api/admin/questions/[id]/difficulty/route.ts`
- `app/api/admin/questions/bulk/route.ts`
- `app/api/admin/questions/check-duplicate/route.ts`
- `app/api/admin/questions/duplicates/route.ts`
- `app/api/admin/questions/explain/route.ts`
- `app/api/admin/questions/generate-ai/route.ts`
- `app/api/admin/questions/import/analyze-batch/route.ts`
- `app/api/admin/questions/import/analyze/route.ts`
- `app/api/admin/questions/import/save/route.ts`
- `app/api/admin/questions/review-comment/route.ts`

### Simulados

- `app/api/admin/simulados/route.ts`
- `app/api/admin/simulados/[id]/route.ts`
- `app/api/admin/simulados/[id]/questions/route.ts`
- `app/api/admin/simulados/[id]/questions/reorder/route.ts`
- `app/api/student/simulados/route.ts`
- `app/api/student/simulados/[id]/route.ts`
- `app/api/student/simulados/[id]/attempts/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/answers/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/submit/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/focus-violation/route.ts`
- `app/api/student/simulados/[id]/attempts/[attemptId]/owl-help/route.ts`
- `app/api/student/simulados/[id]/resultado/route.ts`

### Jornadas

- `app/api/admin/jornadas/route.ts`
- `app/api/admin/jornadas/[id]/route.ts`
- `app/api/admin/jornadas/[id]/simulados/route.ts`
- `app/api/admin/jornadas/[id]/simulados/reorder/route.ts`
- `app/api/admin/jornadas/[id]/students/route.ts`
- `app/api/admin/jornadas/[id]/students/[studentId]/route.ts`
- `app/api/admin/jornadas/release-job/route.ts`

**E-mails e rastreabilidade (2026-07-13):**

- **Consolidação na matrícula (2026-07-17):** cada inserção/reinserção em Jornada produz no máximo um e-mail imediato. Se o aluno estava pendente, a rota realiza a aprovação formal e envia “Seu acesso ao EstudoTOP foi liberado — comece sua Jornada”, com link seguro de 72 horas para criar a senha, dados da Jornada e primeiro simulado. Se já estava aprovado, envia “Sua nova Jornada já começou — primeiro simulado disponível”, sem repetir boas-vindas à plataforma.
- Os simulados disponíveis no instante da matrícula são incluídos no e-mail consolidado e recebem `release_email_sent_at` junto com `student_jornadas.welcome_email_sent_at` quando o provedor confirma o envio; não há segundo disparo imediato nem intervalo artificial de 10 segundos.
- Toda liberação posterior, automática ou manual, tenta enviar o e-mail próprio do simulado e só registra `release_email_sent_at` quando o provedor confirma o envio.
- O card **Sistema** do cadastro do aluno apresenta o envio da Jornada e dos simulados, com data de sucesso ou indicação de falha/não envio, usando `student_jornadas.welcome_email_*` e `student_jornada_simulados.release_email_*`.
- Na tela de detalhe da Jornada, o nome de cada aluno é um link para `/admin/alunos/[id]`.

---

## 13. COMPONENTES COMPARTILHADOS

### UI

- `app/components/ui/PageBackground.tsx`
- `app/components/ui/PageHeader.tsx`
- `app/components/ui/PremiumCard.tsx`
- `app/components/ui/PremiumButton.tsx`
- `app/components/ui/PremiumInput.tsx`
- `app/components/ui/PremiumSelect.tsx`
- `app/components/ui/PremiumModal.tsx`
- `app/components/ui/PremiumTable.tsx`
- `app/components/ui/MetricCard.tsx`
- `app/components/ui/StatusPill.tsx`
- `app/components/ui/SelectionGhostBar.tsx`
- `app/components/ui/PremiumLoadingOverlay.tsx`
- `app/components/ui/DraftRestoreModal.tsx` — usa `createPortal(content, document.body)` com mounted guard SSR-safe (2026-05-29)

### Questões

- `app/components/questions/RichTextEditor.tsx`
- `app/components/questions/SubjectMultiSelect.tsx` — suporta prop `dark` (2026-05-29)
- `app/components/questions/QuestionActionModal.tsx`
- `app/components/questions/NewQuestionModal.tsx`
- `app/components/questions/QuestionTemplatePicker.tsx`
- `app/components/questions/FindDuplicatesButton.tsx`
- `app/components/questions/ExplanationAuthorCard.tsx`
- `app/components/questions/StudentExplanationAuthorCard.tsx`




### 13.1 Normalização de nomes de Assuntos — exibição e persistência (atualizado em 2026-06-10)

**Unicidade por disciplina (02/09/2026):** nomes de assuntos deixam de ser únicos globalmente e passam a ser únicos pelo par `(discipline_id, name)`. Assim, disciplinas distintas podem possuir um assunto chamado **Geral**, enquanto duplicatas dentro da mesma disciplina continuam bloqueadas. Migration: `20260902180000_scope_subject_name_uniqueness_by_discipline.sql`.

**Função:** garantir que nomes de assuntos sejam exibidos com conectivos/preposições em minúsculo, sem depender de saneamento imediato do banco.

**Arquivos envolvidos:**

- `app/lib/utils/text.ts` — funções `normalizeEntityName`, `normalizeComparableName` e `normalizeDisplayName`.
- `app/assuntos/page-client.tsx` — cards, edição, mensagens e confirmações da página de Assuntos.
- `app/questoes/page-client.tsx` — chips/tags e dropdowns de assuntos no Banco de Questões, quando aplicável.
- `app/simulados/[id]/editar/page-client.tsx` — seletor de questões para simulado e filtros de assunto, quando aplicável.

**Regra oficial:**

- Persistência/cadastro usa `normalizeEntityName()`.
- Exibição em cards, chips, tags, mensagens e confirmações usa `normalizeDisplayName()`.
- `normalizeDisplayName()` corrige visualmente conectivos/preposições como `e`, `de`, `da`, `do`, `dos`, `das`, `em`, `para`, sem exigir alteração imediata no banco.
- Exemplo esperado: `Internet E Redes de Computadores` deve ser exibido como `Internet e Redes de Computadores`.
- Ao alterar qualquer tela que exiba assunto, procurar por renderizações diretas de `subject.name` ou `item.name` e substituir por `normalizeDisplayName(...)` quando o contexto for nome de assunto.

**Ponto confirmado:**

A tela `/assuntos` possuía mais de uma renderização do nome do assunto. O card fechado/truncado ainda exibia `item.name` diretamente, por isso continuava mostrando `Internet E Rede...` mesmo após correções em outras áreas.

**Checklist:**

- [ ] Card fechado de Assuntos mostra conectivos em minúsculo.
- [ ] Card expandido/edição mostra conectivos em minúsculo nas mensagens.
- [ ] Busca e detecção de duplicidade continuam funcionando por comparação normalizada.
- [ ] Chips/tags de Questões e seletor de Simulados mantêm a mesma regra de exibição.

**Normalização oficial de assuntos Microsoft (atualizado em 2026-06-01):**

- Assuntos canônicos do pacote Microsoft devem usar nomes completos:
  - `Windows` → `Microsoft Windows`
  - `Word` → `Microsoft Word`
  - `Excel` → `Microsoft Excel`
  - `PowerPoint` → `Microsoft PowerPoint`
- A normalização foi aplicada no cadastro individual de assuntos (`app/api/admin/subjects/route.ts`) e no cadastro em massa (`app/api/admin/subjects/bulk/route.ts`).
- O script de banco para sanear dados existentes fica em `RODAR-NO-SUPABASE/011_renomear_assuntos_microsoft.sql`.
- O script preserva vínculos em `questions.subject_id`, `question_subjects`, `questions.subject_ids` quando existir, e também cobre `exam_analysis_questions.subject_id`, `exam_analysis_questions.subject_ids` e `exam_analysis_questions.module_name` quando existirem.
- Prompts/fallbacks do Raio-X de prova foram ajustados para gerar `Microsoft Word`, `Microsoft Excel`, `Microsoft PowerPoint` e `Microsoft Windows` como assuntos principais.
- Não criar novamente assuntos curtos `Windows`, `Word`, `Excel` ou `PowerPoint`; se digitados, as rotas devem persistir automaticamente os nomes completos.

**`SubjectMultiSelect` — prop `dark`:**

- `dark={false}` (padrão): seletor nativo `<select>` + chips violet light — usado em páginas light (`nova`, `editar`, `importar`, `gerar-ia`).
- `dark={true}`: dropdown customizado dark premium com busca + checkmark + **chips violetas dark** — usado em `revisar` (linha 1716, contexto dark).
- O dropdown dark usa `z-[9999]` sem container de z-index — mesmo padrão de `SimpleSelectDropdown`.
- Busca aparece quando `subjects.length > 5`.
- Múltipla seleção via toggle. Chips removíveis com botão X.

**Padrão de tag de assunto (atualizado 2026-05-29):**

Tags de assunto usam estilo violeta em todo o sistema (mesma identidade visual da barra de resultado dos filtros).

| Contexto | Classes |
|---|---|
| Dark (cards escuros) | `rounded-full border border-violet-500/25 bg-violet-500/[0.10] px-3 py-1 text-xs font-bold text-violet-300` |
| Light (cards brancos) | `rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-bold text-violet-600` |

Arquivos atualizados (2026-05-29):
- `questoes/page-client.tsx` — `darkCard.tags.subject` (novo token violeta dark)
- `questoes/revisar/page-client.tsx` — via `SubjectMultiSelect dark`
- `components/questions/SubjectMultiSelect.tsx` — chips violetas em ambos os modos
- `components/questions/QuestionDisplayCard.tsx` — inline violet light
- `simulados/[id]/editar/page-client.tsx` — inline violet light
- `simulados/[id]/preview/page-client.tsx` — inline violet light (2 locais)
- `meus-simulados/[id]/resultado/page-client.tsx` — inline violet light
- `questoes/[id]/variacoes/page-client.tsx` — inline violet light

**Regra:**

- Se uma função se repetir em 3 ou mais telas, considerar criar componente compartilhado antes de fazer novas correções isoladas.

---

## 14. REDUNDÂNCIAS E PONTOS DE PADRONIZAÇÃO IDENTIFICADOS

> Esta seção não significa que os arquivos devem ser apagados automaticamente. Significa que são pontos que exigem cuidado antes de qualquer refatoração.

### 14.1 Renderização de alternativas duplicada

**Situação:** alternativas são renderizadas separadamente em Questões, Revisar Questões, Editar Questão, Preview, Execução e Resultado.

**Risco:** corrigir tesourinha/letras/certo-errado em uma tela e esquecer outra.

**Direção futura:** criar componente compartilhado, por exemplo:

- `QuestionAlternativeList`
- `QuestionAlternativeOption`
- `QuestionStatementBlock`

---

### 14.2 Filtros de questões — lógica compartilhada (parcialmente resolvido)

**Situação:** filtros do Banco de Questões e Revisar Questões têm lógica parecida, mas arquivos separados.

**Atualização:** a função `questionMatchesFilters(question, opts)` foi adicionada em `app/questoes/page-client.tsx` (antes do componente principal) para centralizar o filtro no Banco de Questões. Ela é usada por `filteredQuestions`, `subjectCounts`, `disciplineCounts`, `boardCounts` e `availableYears`.

**Risco restante:** `app/questoes/revisar/page-client.tsx` ainda tem filtro próprio. Ao alterar regras de filtro, replicar na página de revisão também.

**Direção futura:** extrair `questionMatchesFilters` para `app/lib/questions/question-filters.ts` e importar nas duas telas.

---

### 14.3 RichTextEditor usado em muitas telas

**Situação:** `RichTextEditor` é usado em importar, gerar IA, nova questão, editar questão e revisar.

**Risco:** mudança no editor afetar várias áreas.

**Regra:** qualquer alteração em `RichTextEditor.tsx` exige teste em todas as telas que o usam.

**Props:**
- `dark` (bool, padrão `false`): aplica tema escuro na toolbar (botões e fundo translúcidos sobre dark background). Usar em qualquer página de tema dark.
- `compact` (bool, padrão `false`): posiciona a toolbar dentro do container em vez de acima. Usar em editores de alternativas e campos menores.

**Toolbar — padrão obrigatório (2026-05-30):**
A toolbar usa **apenas ícones, sem rótulos de texto**, em qualquer modo (compact ou não). Os `title` dos botões preservam a acessibilidade via tooltip. O `compact` prop não altera mais o visual dos botões — apenas altera a posição da toolbar (acima vs dentro do container).

---

### 14.4 Rotas duplicadas de simulados/admin

**Situação:** existem rotas em `api/admin/simulados` e `api/admin/simulated-tests`.

**Risco:** duas APIs semelhantes evoluírem diferente.

**Ação recomendada:** auditar antes de remover qualquer uma.

---

### 14.4.1 Overlays de fundo `fixed inset-0` cobrindo a sidebar global (corrigido 2026-06-11)

**Situação:** As páginas dark premium do módulo de Simulados renderizam dois `<div>` decorativos de fundo (gradiente radial + grid de pontos) logo no início do `<main>`. Em `app/simulados/[id]/editar/page-client.tsx` e em `app/simulados/components/SimuladoShell.tsx` (variant `dark`, usado por `/simulados/[id]`, `/simulados/novo`, `/meus-simulados`, `/minhas-anotacoes`), esses divs usavam `pointer-events-none fixed inset-0`.

**Causa raiz:** `position: fixed` posiciona o elemento relativo ao viewport, ignorando o `relative` do `<main>` pai. Como o primeiro gradiente termina em `linear-gradient(...,#03070D_100%)` (cor opaca, sem alpha), o div cobre a tela inteira — incluindo a sidebar de navegação à esquerda (`<aside>` do `Sidebar.tsx`, renderizada como irmã anterior no DOM dentro do `AppShell`) — pintando por cima dela com uma cor quase idêntica ao fundo da sidebar (`#03060B`), fazendo o menu lateral "desaparecer" visualmente (continua clicável, pois é `pointer-events-none`, mas fica invisível).

**Correção aplicada em 2026-06-11:** trocado `fixed inset-0` por `absolute inset-0` em ambos os arquivos — o `<main>` que os contém já tem `relative`, então o overlay passa a ficar contido dentro do próprio `<main>` (área à direita da sidebar), igual ao padrão já correto de `app/simulados/page-client.tsx` (que já usava `absolute inset-0`).

**Regra permanente:** overlays decorativos de fundo (`pointer-events-none ... inset-0`) dentro de páginas que vivem sob o `AppShell` devem usar `absolute inset-0` (contido pelo `relative` do `<main>` da própria página), nunca `fixed inset-0` — `fixed` escapa para o viewport inteiro e cobre a sidebar global.

---

### 14.5 Dropdowns absolutamente posicionados dentro de `overflow-hidden` — problema crítico de UX

**Situação:** Containers de filtro usavam `overflow-hidden` combinado com `rounded-*`. Dropdowns customizados (`position: absolute`, `z-[9999]`) dentro desse container ficavam invisíveis e com eventos de ponteiro bloqueados — o usuário não conseguia clicar em nenhum item nem fechar o dropdown.

**Causa raiz:** `overflow: hidden` em um ancestral remove *tanto* a renderização visual *quanto* os pointer-events de qualquer descendente posicionado absolutamente que ultrapasse a bounding box do ancestral.

**Correção aplicada em 2026-05-28:**

- `app/questoes/page-client.tsx` — removido `overflow-hidden` do container de filtros (`<div className="relative mb-6 rounded-[1.75rem]...">`).
- `app/questoes/revisar/page-client.tsx` — removido `overflow-hidden` do container de filtros (`<div className="mb-6 rounded-[2rem]...">`).

**Regras permanentes:**

> Nunca usar `overflow-hidden` em um container que envolve dropdowns customizados com `position: absolute`. O `border-radius` funciona sem `overflow-hidden` se o conteúdo interno não tiver fundo próprio que "vaze" para fora.

> **Stacking context e dropdowns customizados (regra definitiva — 2026-05-29):**
> `backdrop-blur-sm` (e qualquer `backdrop-filter`, `transform`, `opacity < 1`, `filter`, `will-change`) cria um novo stacking context. Dentro desse contexto, cada `<div className="relative z-[X]">` cria um sub-stacking context próprio. O `z-[9999]` do menu dropdown é avaliado *dentro* do stacking context do seu container pai (`z-40`), não globalmente — então um irmão com `z-50` aparece acima do dropdown (`z-40 < z-50`).
>
> **Regra:** Nunca usar `z-[X]` no wrapper imediato (`ref={containerRef}`) de um dropdown customizado. Usar apenas `relative` (sem z-index). O menu absoluto com `z-[9999]` passa a ser avaliado no stacking context do card pai, e `z-9999` bate todos os irmãos. Nunca usar `relative z-50` em filtros inline que contêm dropdowns (como Dificuldade). Corrigido em: `app/questoes/page-client.tsx` e `app/questoes/revisar/page-client.tsx` (2026-05-29).

**Padrão de click-outside obrigatório:**

Todo dropdown customizado absolutamente posicionado deve fechar ao clicar fora. Padrão:

```tsx
const containerRef = useRef<HTMLDivElement>(null);
useEffect(() => {
  if (!open) return;
  function handleOutside(e: MouseEvent) {
    if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
      setOpen(false);
    }
  }
  document.addEventListener("mousedown", handleOutside);
  return () => document.removeEventListener("mousedown", handleOutside);
}, [open]);
// No JSX: <div ref={containerRef} className="relative z-40">
```

**Arquivos monitorados (têm dropdowns customizados):**

- `app/questoes/page-client.tsx` — `SubjectFilterDropdown` (multi-select com busca).
- `app/questoes/revisar/page-client.tsx` — `FilterSubjectDropdown` (multi-select com busca, draftIds).

**Checklist ao criar novo dropdown absolutamente posicionado:**

- [ ] Container pai não tem `overflow-hidden`.
- [ ] Dropdown tem `z-[9999]` ou maior que qualquer elemento ao redor.
- [ ] Click-outside handler com `useRef` + `useEffect` + `document.addEventListener("mousedown")`.
- [ ] Dropdown fecha ao selecionar opção.
- [ ] Dropdown fecha ao pressionar Escape (recomendado).

---

### 14.6 Arquivos `.txt` de instrução dentro da pasta app

**Arquivos detectados:**

- `app/questoes/INSTRUCAO-page-client.tsx.txt`
- `app/questoes/importar/page-client-importar-questoes-novo.txt`
- `app/api/admin/questions/INSTRUCAO-route.ts.txt`
- `app/api/admin/questions/generate-ai/INSTRUCAO-route.ts.txt`

**Risco:** não parecem ser runtime, mas estão dentro de `app`.

**Ação recomendada:** mover para `docs/` em pacote específico, após autorização, para não misturar documentação com código.

---

## 15. CHECKLIST OBRIGATÓRIO POR TIPO DE ALTERAÇÃO

### 15.1 Alterou alternativa/tesourinha/certo-errado

Testar:

- [ ] `app/questoes/page-client.tsx`
- [ ] `app/questoes/revisar/page-client.tsx`
- [ ] `app/questoes/[id]/editar/page-client.tsx`
- [ ] `app/simulados/[id]/preview/page-client.tsx`
- [ ] `app/meus-simulados/[id]/page-client.tsx`
- [ ] `app/meus-simulados/[id]/resultado/page-client.tsx`

### 15.2 Alterou filtros de questões

Testar:

- [ ] Banco de Questões.
- [ ] Revisar Questões.
- [ ] Assuntos múltiplos.
- [ ] Contadores por assunto.
- [ ] Banca + assunto.
- [ ] Disciplina + assunto.
- [ ] Dificuldade + assunto.
- [ ] Busca textual + assunto.

### 15.3 Alterou seleção em massa

Testar:

- [ ] Selecionar uma.
- [ ] Selecionar várias.
- [ ] Limpar seleção.
- [ ] Editar em massa.
- [ ] Excluir.
- [ ] Enviar para simulado.
- [ ] Despublicar/enviar para rascunho.
- [ ] Tela atualiza depois de salvar.

### 15.4 Alterou card clicável

Testar:

- [ ] Clique no card abre detalhe.
- [ ] Botão editar não dispara clique do card.
- [ ] Botão arquivar/excluir não dispara clique do card.
- [ ] Botão incluir em Jornada não dispara clique do card.

### 15.5 Alterou Jornada

Testar:

- [ ] Listagem de Jornadas.
- [ ] Card clicável.
- [ ] Detalhe da Jornada.
- [ ] Publicar/Arquivar.
- [ ] Editar e voltar para detalhe.
- [ ] Atribuir aluno.
- [ ] Adicionar dias.
- [ ] Cancelar matrícula.
- [ ] Simulados vinculados e dias de liberação.
- [ ] Footer dark.

### 15.6 Criou ou alterou dropdown customizado absolutamente posicionado

Verificar:

- [ ] Container pai não tem `overflow-hidden`.
- [ ] Dropdown tem `z-[9999]` ou maior.
- [ ] Click-outside com `useRef` + `useEffect` + `document.addEventListener("mousedown")`.
- [ ] Dropdown fecha ao selecionar.
- [ ] Itens da lista são clicáveis (teste real no browser).
- [ ] Botão Aplicar/Fechar acessível sem scroll horizontal.

---

### 15.7 Alterou o Raio-X de Provas

Testar:

- [ ] Nova análise cria N questões para N blocos detectados.
- [ ] Afirmativas I/II/III permanecem no enunciado.
- [ ] Questões Certo/Errado não viram A/B.
- [ ] Revisão, publicação individual e em lote funcionam.
- [ ] Duplicatas detectadas ao carregar — badge "Já existe no banco" visível, botões Publicar/Enviar ocultos.
- [ ] `orgao` propagado como `contest_name` nas questões publicadas.
- [ ] Variações geradas, editadas, descartadas e publicadas corretamente.
- [ ] Clone gera sem salvar, permite revisar e só persiste no `finalize`.
- [ ] Relatório abre em `/relatorio` (Versão Tela) e a Versão PDF (`?versao=pdf`) pré-visualiza e baixa o PDF sem cortes.
- [ ] `docs/Sprint-raio-x.md` e este índice foram atualizados se houver mudança de comportamento.

---

### 15.8 Alterou AppShell/footer/sidebar

Testar:

- [ ] Página clara de Questões.
- [ ] Página escura de Jornada.
- [ ] Página escura de Simulados.
- [ ] Sidebar desktop.
- [ ] Sidebar mobile.
- [ ] Footer sem tonalidade externa diferente.

---

## 16. REGRA PARA FUTURAS ENTREGAS EM ZIP

A partir deste índice:

- Se modificar apenas código: enviar `app/` com arquivos modificados e `docs/INDICE_FUNCOES_SISTEMA.md` atualizado.
- Se modificar apenas documentação: enviar `docs/INDICE_FUNCOES_SISTEMA.md`.
- Se modificar SQL: enviar SQL separado em pasta própria, como `SQL/` ou `RODAR-NO-SUPABASE/`, nunca escondido dentro de `app`.
- Nunca incluir arquivos inteiros não modificados, salvo pedido explícito.

---

## 17. OBSERVAÇÃO SOBRE REFATORAÇÕES E EXCLUSÕES

Este arquivo identifica redundâncias, mas não autoriza exclusão automática de código.

Regra segura:

1. Primeiro mapear.
2. Depois escolher uma função.
3. Refatorar essa função em pacote próprio.
4. Validar todas as telas afetadas.
5. Atualizar este índice.

Exemplo correto:

- Pacote 1: padronizar renderização de alternativas.
- Pacote 2: padronizar filtros de questões.
- Pacote 3: padronizar cards clicáveis.
- Pacote 4: mover arquivos `.txt` de instrução para `docs/`.


**Ajuste aplicado em 2026-05-30 — fluxo editorial questão por questão:**

- `app/admin/raio-x-provas/nova/page-client.tsx` agora possui campo **Observações iniciais do professor** e overlay/tela premium de processamento com etapas, mini gráficos, barra de progresso e botão **Ver questões analisadas**.
- `app/admin/raio-x-provas/[id]/page-client.tsx` foi reorganizado em dois modos: **Revisar questões** e **Ver Raio-X final**.
- A revisão do Raio-X passou a exibir uma questão por vez, com navegação numerada, progresso, ações por questão e campo **Parecer do Professor**.
- O Raio-X final passou a ficar em um card editorial único e editável, preservando mapa de cobrança e métricas no mesmo bloco visual.
- Botão **Refazer análise** possui duas opções: **Refazer apenas o Raio-X** e **Refazer análise completa**.
- Nova rota `POST /api/admin/exam-analyses/[id]/reprocess` executa reprocessamento parcial ou completo.
- `app/api/admin/exam-analyses/[id]/questions/[questionId]/route.ts` passou a aceitar `teacher_opinion`.
- `RODAR-NO-SUPABASE/013_raio_x_fluxo_revisao_final.sql` adiciona `teacher_opinion` em `exam_analysis_questions`.
- Prompts do Raio-X não tratam mais de adiamentos/cancelamentos; qualquer contexto externo deve ser informado pelo professor nas observações.
- `app/questoes/importar/page-client.tsx` recebeu a opção pseudo-assunto **Prova completa** para iniciar importações de provas inteiras sem criar outra cara para o sistema.

### Atualização — Raio-X usando padrão visual do Importador com IA (2026-05-30)

- `app/admin/raio-x-provas/[id]/page-client.tsx` — o card de revisão de questão do Raio-X foi compactado e realinhado ao padrão visual do Importador com IA: cabeçalho com seleção e badges, barra de metadados Ano/Banca/Dificuldade/Tipo/Status, editor rico compartilhado `RichTextEditor`, alternativas em cards menores com botão circular de gabarito, classificação da IA em bloco compacto e ações no rodapé.
- O Raio-X continua usando o `RichTextEditor` compartilhado em `app/components/questions/RichTextEditor.tsx`, preservando HTML, marca-texto, imagens coladas, código HTML, texto simples e toolbar de formatação.
- A estrutura de revisão permanece em modo questão por questão, mas sem cards gigantes: enunciado com `minRows=3`, alternativas com `minRows=2` e classificação/parecer em bloco recolhível/compacto.

---

## 18. SPRINT RAIO-X DE PROVAS — EXPANSÃO E REFINAMENTO (2026-05-30 a 2026-06-01)

### 18.1 QuestionCard — redesign premium editorial (duas colunas)

**Arquivos:** `app/admin/raio-x-provas/[id]/page-client.tsx`

- `QuestionCard` completamente redesenhado com layout editorial de dois painéis (left/right grid)
- **Painel esquerdo:** Bloco 01 Enunciado (display/edit toggle), Bloco 03 Alternativas (linhas clicáveis), Bloco 05 Parecer do Professor
- **Painel direito:** Bloco 02 Metadados (exibição + modo editar), Bloco 04 Classificação da IA, Bloco 06 Ações rápidas
- Alternativas: click na letra = marcar gabarito; click no texto = toggle editor inline
- Barra de ações fixada no rodapé do card (Descartar, Variações, Publicar, Enviar)
- `isExpanded` removido — layout sempre mostra tudo; edição sob demanda
- Blocos numerados com badges coloridos com glow (01 laranja, 03 sky, 04 violet, 05 laranja)
- Metadados compactos (h-8, text-xs) dentro de seção colapsável
- Gabarito: corujinha (🦉) na alternativa correta em modo Certo/Errado; verde = Certo correto, vermelho = Errado correto
- `OWL_MARK` adicionado ao arquivo

**Regras:**
- Questões com status `pending_review` ou `published` mostram badge de status — botões Publicar/Enviar ficam ocultos para evitar duplicatas no banco
- `sendToBank` e `sendToBankWithModal` passam `temp_id: q.id` no payload para `import/save` (atualizado 2026-06-04)
- Após resposta da API, lê `saved_temp_ids` + `ignored_temp_ids` para determinar quais questões foram aceitas pelo banco (salvas ou já existentes como duplicata) → marca `status = "pending_review"/"published"` → oculta botões
- Questão em `ignored_temp_ids` (duplicata no banco) recebe o mesmo tratamento de "já enviada" — botões ocultados, modal exibe "já consta no banco"
- `sendToBankWithModal` retorna silenciosamente se status já é `pending_review` ou `published`
- Validação de assunto obrigatório antes de qualquer envio

### 18.2 RaioXFinalView — dashboard premium com gráficos interativos

**Arquivos:** `app/admin/raio-x-provas/[id]/page-client.tsx`

- Componente `RaioXFinalView` redesenhado completamente com recharts
- **4 KPI cards uniformes** (removido "Perfil da Prova"): Questões TI, Dificuldade Média, Assunto Dominante, Banca
- **Mapa da Prova:** `BarChart` horizontal recharts com cores e tooltip
- **Composição da Prova:** `PieChart` donut recharts com centro HTML overlay (não SVG text — evita corte no html2canvas)
- **Tabela "O que foi cobrado":** assunto + ícone emoji + questões + tags separadas por vírgula + perfil + stars de dificuldade
- **Insights da IA:** bullets gerados automaticamente dos dados reais
- **Relatório completo:** card com botão "Abrir relatório" (link para `/relatorio`) ou "Gerar relatório completo"
- **Considerações e ajuste da IA:** painel colapsável com textarea professor + comando IA
- `effectiveModules`: recalcula distribuição em tempo real usando `subject_id` do banco (assuntos atribuídos pelo professor) — não usa `module_name` da IA
- `BAR_COLORS`, `topicIcon()`: utilitários locais do componente
- Sem detecção de "formato antigo" — conteúdo sempre exibido normalmente
- **Dependência recharts:** `PieChart`, `Pie`, `Cell`, `BarChart`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `ResponsiveContainer`

**Regras:**
- `checkClassification()`: valida se questões têm `subject_id` antes de gerar Raio-X — abre modal de aviso se não classificadas
- Toda geração (relatório ou mapa) passa pela validação primeiro
- `effectiveModules` usa `subjects` prop para resolver nomes reais dos assuntos

### 18.3 Relatório completo — rota dedicada `/relatorio`

**Arquivos:**
- `app/admin/raio-x-provas/[id]/relatorio/page.tsx` — Server Component, busca `exam_analyses`, questões analisadas, assuntos atribuídos e monta `effectiveModules`, `questions`, totais, imagem e dificuldade média.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx` — Client Component da landing page premium do relatório final.
- `public/images/raio-x/bg-simulados1.png` — background do hero/capa com símbolo da coruja EstudoTOP.
- `public/images/raio-x/bg-simulados2.png` — background azul para dobras analíticas/listas.
- `public/images/raio-x/bg-simulados3.png` — background azul/laranja para conclusão e parecer.

**Funcionalidades:**
- Relatório final exibido como landing page premium dark, em container único com borda externa, fundo contínuo e dobras internas.
- Hero usa `bg-simulados1.png`, com título grande, subtítulo, identificação do concurso/banca/cargo e badges institucionais.
- KPIs principais: Questões de Informática, Assuntos abordados, Dificuldade média e Questões anuladas.
- Seção 01 exibe cards visuais compactos dos assuntos, no padrão do modelo de referência, sem poluir os cards com tags extensas.
- Seção 02 exibe Perfil da prova com Distribuição, Dificuldade geral, Diversidade temática e Nível de exigência. Não usar “cobrança teórica/prática” nem “cobrança predominante” como rótulo fixo.
- Tags consolidadas aparecem na leitura rápida, na dobra “O que foi cobrado dentro de cada assunto” e na lista final de questões, condensando assuntos, tópicos e `knowledge_points`. Pareceres do professor não entram como tag nessa dobra; eles são insumo editorial do Parecer EstudoTOP.
- Seção final lista visualmente as questões da prova com número, assunto, tags, dificuldade, gabarito e alternativas. A etiqueta “Sem imagem” não deve aparecer; mostrar apenas “Com imagem” quando houver imagem. Questões anuladas exibem marca d’água **ANULADA**.
- `editMode`: toggle para editar conteúdo (textarea com HTML/Markdown).
- `saveContent()`: PATCH `/api/admin/exam-analyses/[id]`.
- `regenerate()`: chama `/reprocess` com `mode: "report"`.
- ~~`exportPdf()`: usa `captureAndDownloadPdf("report-document", filename)`~~ — **corrigido em 2026-10-09:** essa função nunca existiu no código desde a baseline Git e a tela nunca exibiu botão de PDF. O PDF agora é a Versão PDF (`?versao=pdf`), ver §18.5.
- `id="report-document"` permanece no container principal da landing; não é usado por nenhum gerador.

### 18.4 Geração do relatório analítico — API e prompt

**Arquivo:** `app/api/admin/exam-analyses/[id]/reprocess/route.ts`

- Novo mode `"report"`: gera laudo analítico completo em Markdown
- `buildProvaData(analysis, modulesSummary, questions, teacherNotes, subjectMap)`:
  - Aceita `subjectMap: Record<string, string>` com nomes reais do banco
  - Agrupa questões por `subject_id → nome do banco` (não por `module_name` da IA)
  - Fallback para `module_name` quando sem atribuição manual
  - Campo `fonteDosAssuntos` informa à IA qual foi a fonte dos dados
- `generateDetailedReport(provaData, command)`: prompt completo de 10 seções, temperature 0.4, max_tokens 6000
  - **Proibições explícitas no prompt:** nunca usar "conceitual vs prático" como classificação
  - Tags + Parecer combinados em narrativa (não listados separadamente)
  - Seção 5 = "Estilo de cobrança da banca" (não "Natureza das questões")
  - Seção 10 = Conclusão com assuntos específicos, sem linguagem genérica
- `buildFallbackMarkdown(provaData)`: fallback sem API
- Busca `subjects` table para resolver `subject_id → nome` antes de chamar a IA
- Aceita `raw_content` no body para `mode: "full"` — atualiza o texto armazenado
- `DELETE` handler: exclui análise + questões

**Regras:**
- Sempre usar `mode: "report"` para o laudo completo; `mode: "summary"` recalcula dashboard
- `buildProvaData` prioriza assuntos do banco sobre módulos da IA
- Nunca usar `mode: "full"` sem confirmação do usuário (descarta questões)

### 18.5 PDF do relatório final — Versão PDF (atualizado 2026-10-09)

**Correção:** a redação anterior desta seção (gerador `captureAndDownloadPdf` com `collectBreakablePoints()`/`findBestBreak()`, "usado em" `relatorio/page-client.tsx`) não correspondia ao código: essas funções de paginação não existem, `captureAndDownloadPdf` nunca teve consumidor e exige elementos `.report-page` que a landing não possui. `app/lib/pdf/captureReportPdf.ts` e `app/lib/pdf/raio-x-pdf.ts` são legados sem consumidores e não foram alterados nem removidos.

**Fluxo real:** card "Relatório final do Raio-X" em `[id]/page-client.tsx` → botões **Versão Tela** (`/relatorio`) e **Versão PDF** (`/relatorio?versao=pdf`); o botão do topo do dashboard ("Ver relatório final") também tem **Versão PDF** ao lado (2026-10-09). A Versão Tela não tem entrada para o PDF. Na Versão PDF, **"Gerar PDF"** fica no cabeçalho fixo, visível desde o primeiro render e habilitado quando o arquivo fica pronto → `relatorio/page.tsx` (mesma autorização e mesma consulta; escolhe o componente por `versao`) → `pdf-version-client.tsx` → `generateRaioXReportPdf()` → Blob exibido no visualizador embutido e baixado por `downloadPdfBlob()` em "Gerar PDF".

**Arquivo:** `app/lib/pdf/raio-x-report-pdf.ts` (`@react-pdf/renderer`, carregado por `import()` dinâmico)

| Função/constante | Responsabilidade |
|---|---|
| `buildRaioXPdfModel(props)` | Modelo do PDF a partir das funções de `relatorio/report-model.ts` (as mesmas da Tela). |
| `RaioXReportDocument` | Documento A4: capa, KPIs, seções 01–05, fechamento; cabeçalho/rodapé fixos com "Página X de Y". |
| `topicBlocks` / `questionBlocks` | Card indivisível quando cabe; senão topo indivisível + restante quebrável. |
| `splitLead` | Divide texto longo em fim de frase (abertura + restante) sem descartar conteúdo. |
| `richLineElements` / `richRunStyle` | (2026-11-01) Renderiza `RichLine[]` de `parseRichContent`: linha só de texto = `Text` com trechos aninhados; linha com imagem = fileira palavra a palavra com `Image` na posição original. Itálico em Helvetica Oblique padrão do PDF quando o texto cabe na WinAnsi. |
| `estimateRichHeight` / `richImageSize` / `splitRichLead` | (2026-11-01) Estimativa com imagens (px→pt, proporcional, ≤ largura e ≤ 45% da altura útil) e divisão do enunciado estruturado no card quebrável sem descartar linhas, imagens ou texto. |
| `renderWithOversizeGuard` | Rede de segurança contra corte: refaz em modo seguro ou falha com `RAIO_X_PDF_OVERSIZE_ERROR`. |
| `registerRaioXPdfFonts` | Família exclusiva `EstudoTopRaioXInter` (Inter estática Regular/Bold). |
| `RAIO_X_PDF_ASSETS` / `loadRaioXPdfAssets` | Capa oficial `coverImage: "/images/pdf/capa_raiox.png"` e mascote, reduzidos no navegador; o banner da capa composta só é carregado se a capa oficial falhar; falha de imagem não bloqueia o PDF. |
| `ImageCover` / `CoverSeal` | Capa oficial em página inteira (`Image` `fixed`, pixels intocados) + selo dinâmico com `analysis.title` e `ID: analysis.id` na faixa preta abaixo dos ícones do rodapé da arte. Só na capa. |
| `generateRaioXReportPdf` / `downloadPdfBlob` | Geração completa no navegador e download do Blob. |

**Assets novos:** `public/images/pdf/capa_raiox.png` (capa oficial, fornecida pelo responsável), `public/fonts/Inter-Regular.ttf` e `public/fonts/Inter-Bold.ttf` (Inter 4.001, mesma build da `Inter.ttf` variável, SIL OFL em `Inter-OFL.txt`).

**Regras:** não alterar registros globais do React PDF (`Font.registerHyphenationCallback`/`registerEmojiSource`); não usar `wrap={false}` em bloco de altura variável sem estimativa + guarda; não usar `minPresenceAhead` (comportamento inconsistente comprovado); Versão Tela e PDF devem ler as mesmas regras de `report-model.ts`.

**Testes:** `tests/raio-x-report-pdf/raio-x-report-pdf.spec.ts` (39 desde 2026-11-01). Detalhes da validação em `docs/Sprint-raio-x.md` §13.5 e §13.7 (fidelidade de formatação e imagens das questões).

### 18.6 Markdown renderer do relatório

**Arquivo:** `app/lib/markdownReport.ts`

- `isHtmlContent(content)`: detecta se o conteúdo é HTML antigo ou Markdown novo
- `markdownToHtml(md)`: converte Markdown → HTML estruturado (H1/H2/H3, tabelas, listas, bold, italic, HR)
- `renderReport(content)`: auto-detecta e renderiza o formato correto
- `REPORT_CSS`: CSS premium para o relatório (H1 com borda laranja, H2 com barra laranja, tabelas, p:empty hidden, espaçamentos compactos)

**Regras:**
- `p:empty { display: none }` é crítico para eliminar parágrafos vazios do Markdown
- Qualquer alteração visual do relatório deve passar por `REPORT_CSS`
- Importar apenas o necessário — `isHtmlContent` foi removido de alguns imports após unificação

### 18.7 Listagem do Raio-X — filtros e exclusão

**Arquivo:** `app/admin/raio-x-provas/page-client.tsx`, `app/admin/raio-x-provas/page.tsx`

- `FilterSelect`: combobox com input tipável + dropdown de sugestões (não `<select>`)
  - Filtra a tabela com correspondência parcial enquanto digita
  - Clique na sugestão preenche e fecha
  - X para limpar individualmente
- Filtros: Concurso, Cargo, Banca, Ano — gerados dos valores existentes no banco
- `buildFilterOptions(analyses)`: cria arrays únicos e ordenados para os filtros
- `FilterOptions` type exportado do `page.tsx`
- `deleteAnalysis(id)`: DELETE `/api/admin/exam-analyses/[id]`, remove do estado local
- Botão excluir: hover na linha → confirmação inline → confirmação → exclusão

**Colunas da tabela (atualizado 2026-06-04):**
- Prova · Banca/Ano · Questões · **~~Assunto Dominante (removida)~~** · Status · Criada em · Ações
- Coluna "Assunto Dominante" foi removida para que o badge de STATUS tenha espaço suficiente e não quebre em duas linhas. Status badge usa `whitespace-nowrap` para garantir exibição em uma linha.
- `colSpan` atualizado de 7 para 6 no estado vazio.
- `min-w-[860px]` → `min-w-[720px]` após remoção da coluna.

**Zebra striping (adicionado 2026-06-04):**
- Linhas alternadas usando índice do `map`: `idx % 2 === 0 ? "bg-[#0C1B2E]/60" : "bg-white/[0.02]"`.
- Linha par (base): `bg-[#0C1B2E]/60` — tom escuro azulado original.
- Linha ímpar (alternada): `bg-white/[0.02]` — overlay branco translúcido sutil, ligeiramente mais claro.
- Hover mantido em `hover:bg-white/[0.045]` para ambos os tipos de linha.

**Ordenação por coluna (adicionado 2026-06-04):**
- Estados: `sortCol: SortCol` e `sortDir: SortDir` (`"asc" | "desc"`), default `created_at desc`.
- `toggleSort(col)`: se mesma coluna, inverte direção; se nova coluna, seta asc.
- `sorted` useMemo: aplica `localeCompare("pt-BR")` para strings e comparação numérica/temporal para questões e datas.
- Colunas clicáveis: Prova, Banca/Ano, Questões, Status, Criada em.
- Ícone: `ArrowUpDown` (inativo), `ArrowUp` (asc ativo), `ArrowDown` (desc ativo) — laranja quando ativo.
- Coluna ativa: `text-orange-300` no label.

### 18.8 Edição de configurações da análise

**Arquivo:** `app/admin/raio-x-provas/[id]/page-client.tsx`

- Modal `editModal` com campos: Concurso, Cargo, Banca, Ano, Disciplina
- Preview do nome gerado automaticamente no padrão `RaioX - Prova - [Concurso] - [Cargo] - [Ano] - [Banca]`
- `saveMetadata()`: PATCH `/api/admin/exam-analyses/[id]` com todos os campos + título regenerado
- Botão "Editar dados" com ícone `Settings2` na barra de ações

### 18.9 Refazer com novo texto

**Arquivo:** `app/admin/raio-x-provas/[id]/page-client.tsx`

- Modal `refazerModal` com textarea para colar novo texto da prova
- Mostra os campos de configuração mantidos (Concurso, Cargo, Banca, Ano) em modo read-only
- `refazerComNovoTexto()`: POST `/reprocess` com `mode: "full"` e `raw_content` do novo texto
- API aceita `raw_content` no body e atualiza o campo armazenado
- Volta automaticamente ao modo "Revisar questões" após conclusão
- **Bug corrigido (2026-06-04) — questões faltantes no reprocessamento:** `refazerComNovoTexto` agora chama `/api/admin/exam-analyses/analyze` (mesmo endpoint da análise inicial) em vez de `/reprocess mode="full"`. Após a nova análise ser criada com sucesso, a análise antiga é deletada via `DELETE /api/admin/exam-analyses/:id` e o router navega para o novo ID (`data.id`). Isso garante idêntica qualidade de análise — todas as questões encontradas na análise inicial serão encontradas no reprocessamento.
- **Alinhamento do modal (2026-06-04):** `REFAZER_STEPS` reduzido de 7 para 6 etapas (removido "Descartando análise anterior"). Título/subtítulo alinhados: "Analisando a prova" / "RAIO-X DE PROVAS · IA EM AÇÃO". Adicionados: animação `progressPulse` no step ativo e barra de estatísticas (TEXTO/DETECTADAS/STATUS) idêntica ao modal da nova análise. Steps renumerados 0–5.

### 18.10 Novos cadastros — Concurso e Cargo com autocomplete

**Arquivos:**
- `app/admin/raio-x-provas/nova/page-client.tsx` — componente `EntitySearch`
- `app/admin/raio-x-provas/nova/page.tsx` — carrega `contests` e `positions` das novas tabelas
- `app/api/admin/exam-contests/route.ts` — GET (busca) + POST (cadastrar)
- `app/api/admin/exam-positions/route.ts` — GET (busca) + POST (cadastrar)
- `RODAR-NO-SUPABASE/015_exam_contests_positions.sql` — tabelas `exam_contests` e `exam_positions`

**Componente `EntitySearch`:** igual ao `BoardSearch` — busca digitando, dropdown de resultados, botão "Cadastrar [nome]" inline quando não encontrado

**Regra:** Concurso e Cargo ficam em tabelas dedicadas (`exam_contests`, `exam_positions`). O `getContests()` e `getPositions()` no `page.tsx` têm fallback para `exam_analyses` se as tabelas ainda não existirem (migration pendente).

### 18.11 RichTextEditor — prop `dark`, toolbar icons-only e melhorias (atualizado 2026-06-04)

**Arquivo:** `app/components/questions/RichTextEditor.tsx`

- Prop `dark?: boolean` (padrão false): aplica estilos escuros na toolbar (botões e fundo translúcidos)
- Toolbar sempre icons-only (sem labels de texto) em qualquer modo — mais compacta e estética
- Bug corrigido: `</span>` → `</mark>` não mais aplicado universalmente — apenas spans com `background-color` amarelo são convertidos para `<mark>`
- Marcador de imagem (`data-image-marker`): cor `#dc2626` (vermelho), tamanho `1.3em`, negrito — destaque visual para "Imagem associada para resolução da questão"
- Mesma atualização em `app/api/admin/exam-analyses/[id]/reprocess/route.ts` → `markImageHints()`
- **Sublinhado adicionado (2026-06-04):** botão `Underline` inserido entre Itálico e Marca-texto em `TextToolbar`. `applyCommand` aceita `"underline"`. Prop `onUnderline` adicionada ao `TextToolbar`.
- **Bug corrigido — campo em branco ao voltar do modo HTML (2026-06-04):** O `<div>` do editor agora é **sempre mantido no DOM** (não mais condicional). Em modo HTML, o div recebe `display: none` e `contentEditable={false}`. Ao voltar para o modo visual, `toggleHtmlMode` define `ref.current.innerHTML` diretamente antes de `setHtmlMode(false)`, eliminando a dependência de `pendingHtmlRef` para esse caso.

**Onde usar `dark={true}`:** qualquer page com fundo escuro (`bg-[#07111F]`, `bg-[#0D1B2A]`, etc.)

### 18.12 UX/UI — Raio-X compactado e renomeado

**Arquivo:** `app/admin/raio-x-provas/[id]/page-client.tsx`, `app/admin/raio-x-provas/page-client.tsx`

- Fundo: `#07111F` → `#0D1B2A` (azul-marinho suave, menos contraste)
- Cards: `#0B1424` → `#0C1E34`
- Títulos: `text-3xl/4xl font-black` → `text-xl/2xl font-bold`
- Labels uppercase: `tracking-[0.28em]` → `tracking-[0.12em]`
- Barra de ações compacta: botões `py-1.5` com ícones
- Notificação de feedback: toast fixo canto superior direito (`fixed right-5 top-5 max-w-xs`)
- Tab selector: ciano `bg-sky-300` → `bg-blue-600` (sem competir com o laranja)
- Botões renomeados com ícones sugestivos:
  - "Editar configurações" → "Editar dados" (`Settings2`)
  - "Refazer com novo texto" → "Inserir nova prova" (`ClipboardList`)
  - "Refazer análise" → "Reanalisar prova" (`BarChart3`)
  - "Regenerar relatório" → "Gerar relatório completo" (`FileText`)
  - "Recalcular dados" → "Atualizar mapa de cobrança" (`BarChart3`)
  - "Ver relatório completo" → "Abrir relatório" (`Eye`)

### 18.14 Migrations pendentes — estado atual (2026-06-01)

**ATENÇÃO:** Duas migrations precisam ser executadas manualmente no Supabase para desbloquear funcionalidades:

| Migration | Arquivo | Efeito se não rodar |
|---|---|---|
| **014** | `RODAR-NO-SUPABASE/014_raio_x_visual_status.sql` | Análise de prova falha com constraint error (`visual_analysis_status_check`). Workaround ativo no código: usa `"needs_review"` e `"not_required"` em vez dos novos valores |
| **015** | `RODAR-NO-SUPABASE/015_exam_contests_positions.sql` | Botões "Cadastrar concurso" e "Cadastrar cargo" falham silenciosamente. Agora mostram mensagem de erro explicativa |

**Workarounds ativos enquanto migrations não rodam:**
- `normalizeVisualAnalysisStatus()` em `reprocess/route.ts` retorna `"not_required"` / `"needs_review"` (valores da constraint antiga)
- `normalizeVisualStatus()` em `analyze/route.ts` faz o mesmo
- `EntitySearch.create()` em `nova/page-client.tsx` agora exibe o erro da API em vez de falhar silenciosamente
- Após rodar as migrations, atualizar as funções para usar os novos valores: `"none"`, `"review_required"`, `"pending"`

### 18.15 EntitySearch — feedback de erro no cadastro

**Arquivo:** `app/admin/raio-x-provas/nova/page-client.tsx`

- Adicionado estado `createError` ao `EntitySearch`
- Se o POST falhar (tabela inexistente, constraint, etc.), exibe mensagem de erro vermelha inline abaixo do botão
- Antes: falha silenciosa — usuário clicava e nada acontecia

### 18.13 Raio-X final — distribuição por assuntos do banco

**Arquivo:** `app/admin/raio-x-provas/[id]/page-client.tsx`

- `effectiveModules` (useMemo): recalcula distribuição dos tópicos usando `subject_id → nome do banco`
- Prioridade: `subject_id` atribuído pelo professor > `module_name` da IA
- Inclui `knowledge_points` de cada questão nos módulos calculados (campo `d.points`)
- Coluna "O que foi cobrado": exibe `knowledge_points` separados por vírgula, com primeira letra maiúscula
- Props adicionadas ao `RaioXFinalView`: `questions` (RaioXQuestion[]) e `subjects` (SubjectOption[])
- Fallback: se sem atribuições manuais, usa `modulesSummary` do banco normalmente

**Regra:** o Raio-X reflete SEMPRE os assuntos que o professor atribuiu, não os módulos detectados pela IA.

---

## 19. SPRINT EDITOR CENTRAL E PADRONIZAÇÃO UI (2026-06-01)

### 19.1 QuestionEditor — componente central de edição de questões

**Arquivo:** `app/components/questions/QuestionEditor.tsx`

**Objetivo:** extrair `ReviewQuestionCard` de `revisar/page-client.tsx` para um componente compartilhado. Qualquer mudança visual ou funcional no editor se propaga automaticamente para todas as páginas que o usam.

**Exportações do arquivo:**
- `default QuestionEditor` — componente principal
- `type Alternative` — tipo das alternativas
- `type Discipline`, `Subject`, `Board` — listas de seleção
- `type Question` — questão recebida do servidor
- `type EditableQuestion` — estado editável interno
- `type QuestionEditorProps` — props do componente
- `toEditableQuestion(q: Question): EditableQuestion` — conversor

**Props:**

| Prop | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `initialQuestion` | `Question` | ✅ | Questão recebida do servidor |
| `disciplines` | `Discipline[]` | ✅ | |
| `subjects` | `Subject[]` | ✅ | |
| `boards` | `Board[]` | ✅ | |
| `storageKey` | `string` | — | Chave do localStorage para draft. Padrão: `estudotop:draft:questoes:editor:{id}` |
| `onSaved` | `(msg: string) => void` | — | Callback após salvar |
| `onPublished` | `(id: string) => void` | — | Callback após publicar; recebe o id da questão |
| `onArchived` | `(id: string) => void` | — | Callback após descartar |
| `onError` | `(msg: string) => void` | — | Callback de erro |
| `queuedForPublication` | `boolean` | — | Toggle "Preparar para fila" |
| `onTogglePublicationQueue` | `(id: string) => void` | — | Acionado pelo toggle |
| `isSelected` | `boolean` | — | Checkbox de seleção |
| `onToggleSelect` | `() => void` | — | Acionado pelo checkbox |
| `index` | `number` | — | Número da questão (#01, #02...) no header |
| `onRegisterSave` | `fn` | — | Registro do save handler (para "Salvar todos" do revisar) |

**Comportamento interno:**
- Gerencia seu próprio estado (`useState<EditableQuestion>`)
- Save: `PATCH /api/admin/questions/:id` + `PATCH /api/admin/questions/review-comment`
- Campo `orgao`: carregado de `questions.orgao`, editável no editor central e sincronizado quando o valor chega do servidor em uma questão já montada no cliente.
- Publish: `PATCH status="published"`
- Archive: `PATCH /api/admin/questions/bulk` com `status="archived"`
- Validação: assunto, banca, ano, enunciado, gabarito, textos de alternativas
- Draft: `useLocalDraft` com debounce 900ms
- Gerar explicação IA: `POST /api/admin/questions/explain`

**Sub-componentes internos (não exportados):**
- `AlternativeEditor` — alternativa com tesourinha, corujinha, toggle expand/collapse, imagem
- `TrueFalseEditor` — botões Certo/Errado com corujinha
- `ImageUrlEditor` — input de URL + paste de imagem base64
- `ActionModal` — modal de confirmação dark (`bg-[#0B111C]`, `border-white/[0.08]`) — migrado de light-themed em 2026-06-04. Ícone usa tons dark: emerald para aprovar, red para descartar, orange para salvar.

**Páginas que usam `QuestionEditor`:**

| Página | storageKey | Observações |
|---|---|---|
| `questoes/revisar/page-client.tsx` | `estudotop:draft:questoes:revisar:{id}` | Passado via prop para manter compatibilidade com drafts antigos |
| `questoes/[id]/editar/page-client.tsx` | `estudotop:draft:questoes:editar:{id}` | Mantém chave original |
| Fase 4 planejada: `admin/raio-x-provas/[id]/page-client.tsx` | — | Aguardando implementação |
| Fase 5 planejada: `questoes/importar/page-client.tsx` | — | Apenas edição individual pós-análise |

**Regras de manutenção:**
- Qualquer mudança em visual de alternativas, tesourinha, corujinha, validação ou layout do editor deve ser feita EXCLUSIVAMENTE aqui.
- Não duplicar a lógica em páginas individuais.
- Se uma página precisar de comportamento diferente (ex: endpoint de save diferente), adicionar prop em vez de copiar o componente.

**Bug corrigido (2026-06-12) — alternativa com imagem colada (sem texto) bloqueava envio para revisão:** `stripHtml` remove tags `<img>` por completo, então uma alternativa cujo `text` contém apenas `<img>` (imagem colada via `RichTextEditor`, sem usar o campo `image_url`) era tratada como vazia por `validateBeforePersist`, disparando "Todas as alternativas/assertivas precisam ter texto ou imagem." mesmo com imagem visível. Adicionado helper `hasInlineImage(html)` (`/<img[^>]*>/i.test`) e usado em três pontos de `QuestionEditor.tsx`: (1) `validateBeforePersist` (linha ~617) — `!stripHtml(a.text).trim() && !hasInlineImage(a.text) && !a.image_url?.trim()`; (2) `hasText`/`hasContent` em `AlternativeEditor` (linha ~352) — afeta expand/collapse; (3) placeholder do estado colapsado (linha ~386) — mostra `[ imagem ]` em vez de `Vazia` quando há `<img>` inline.

---

### 19.2 Migração questoes/revisar para QuestionEditor

**Arquivo:** `app/questoes/revisar/page-client.tsx`

**O que mudou:**
- `ReviewQuestionCard` removido (era ~800 linhas)
- Sub-componentes removidos: `AlternativeEditor`, `TrueFalseEditor`, `ImageUrlEditor`, `ActionModal`, `stripHtml`
- Tipos removidos: `EditableQuestion`, `ActionModalState`
- Constantes removidas: `OWL_MARK`, `PROFESSOR_PREFIX`, `REVIEW_TEXT`
- Helpers removidos: `getQuestionCode`, `relabelAlternatives`, `getNextAlternativeLabel`, `trueFalseAlternatives`, `toEditableQuestion`
- Imports removidos: `ClipboardEvent`, ícones redundantes, `RichTextEditor`, `ExplanationAuthorCard`, `extractQuestionSubjectIds`, `isQuestionImagePending`, `DraftRestoreModal`, `useLocalDraft`
- `MemoizedReviewQuestionCard` → `MemoizedQuestionEditor = memo(QuestionEditor)`
- `SimpleSelectDropdown` (nos filtros) permanece — é uma cópia local usada nos filtros de topo, não no editor

**O que foi preservado:**
- Toda a lógica de filtros (busca, disciplina, banca, assuntos, dificuldade, status, ano, tipo)
- Seleção em massa e barra fantasma
- "Salvar todos" (`registerQuestionSave` / `onRegisterSave`)
- "Formar fila" e "Publicar fila"
- Paginação
- `renderDifficultyStars`, `normalizeFilterText`, `getQuestionSearchText` (usados nas estatísticas e filtros)

---

### 19.3 Migração questoes/[id]/editar para QuestionEditor

**Arquivos:**
- `app/questoes/[id]/editar/page-client.tsx` — reescrito (~120 linhas)
- `app/questoes/[id]/editar/page.tsx` — atualizado SELECT

**O que mudou em `page-client.tsx`:**
- Removidas: todas as variáveis de estado individuais (`questionType`, `disciplineId`, `subjectIds`, `statement`, etc.)
- Removidas: todas as funções de save/validate/publish/archive
- Removidos: todos os blocos JSX de edição (Classificação, Enunciado, Alternativas, Explicação)
- Mantidos: navegação Anterior/Próxima, barra de info da fila, `PageHeader`, `PageBackground`
- `onPublished`: navega para próxima questão da fila (`withQueueHref`)
- `onArchived`: navega para próxima questão da fila
- `onSaved`: exibe banner de sucesso no topo

**O que mudou em `page.tsx`:**
- SELECT expandido para incluir `review_comment` e `exam_boards:exam_board_id(id, name)`
- Necessário para que `toEditableQuestion` resolva corretamente `exam_board_id` e `review_comment`

---

### 19.4 SearchableSelect — componente centralizado de select com busca

**Arquivo:** `app/components/ui/SearchableSelect.tsx`

**Objetivo:** substituir `<select>` nativos e `SimpleSelectDropdown` por um combobox que permite digitar para filtrar e selecionar da lista.

**Props:**

| Prop | Tipo | Padrão |
|---|---|---|
| `label` | `string` | — |
| `value` | `string` | obrigatório |
| `onChange` | `(value: string) => void` | obrigatório |
| `options` | `{ value: string; label: string }[]` | obrigatório |
| `placeholder` | `string` | `"Selecione"` |
| `dark` | `boolean` | `false` |
| `className` | `string` | `""` |
| `disabled` | `boolean` (2026-09-10) | `false` |

**Temas:**
- `dark={true}`: fundo `#0D1B2E`, texto branco, selecionado laranja — usar em `QuestionEditor`, raio-x, páginas dark
- `dark={false}` (padrão): fundo branco, borda cinza, selecionado laranja suave — usar em `importar`, páginas light

**Comportamento:**
- Clique no botão → abre dropdown com input de busca focado automaticamente
- Digitar → filtra opções em tempo real (case-insensitive)
- Selecionar → fecha dropdown, atualiza valor, limpa busca
- Click fora → fecha dropdown, limpa busca
- Checkmark laranja na opção selecionada

**Onde já está em uso (atualizado 2026-06-04):**
- `app/questoes/revisar/page-client.tsx` — `SimpleSelectDropdown` local dos filtros (não migrado — filtros têm layout próprio)
- `app/components/questions/QuestionEditor.tsx` — Tipo, Disciplina, Banca
- `app/questoes/importar/page-client.tsx` — campo ASSUNTO por questão
- `app/admin/raio-x-provas/[id]/page-client.tsx` — "Assunto no banco" em `QuestionCard` (migrado de `<select>` nativo em 2026-06-04)
- `app/simulados/[id]/editar/page-client.tsx` — Assunto e Banca no painel de filtros + formulário de questão manual (migrados de `PremiumSelect` em 2026-06-04)

**Mapa completo de filtros de Assunto/Banca/Órgão (auditado 2026-06-04):**

| Página | Filtro | Componente | Busca? |
|---|---|---|---|
| `questoes/page-client.tsx` | Assunto | `SubjectFilterDropdown` local | ✅ |
| `questoes/page-client.tsx` | Banca | `BoardFilterDropdown` local | ✅ |
| `questoes/page-client.tsx` | Órgão | `OrgaoFilterDropdown` local | ✅ |
| `questoes/revisar/page-client.tsx` | Assunto | `FilterSubjectDropdown` local | ✅ |
| `questoes/revisar/page-client.tsx` | Banca | `BoardFilterDropdown` local | ✅ |
| `questoes/revisar/page-client.tsx` | Órgão | `OrgaoFilterDropdown` local | ✅ |
| `admin/raio-x-provas/[id]/page-client.tsx` | Assunto no banco (QuestionCard) | `SearchableSelect dark` | ✅ (corrigido 2026-06-04) |
| `simulados/[id]/editar/page-client.tsx` | Assunto (filtro banco) | `SearchableSelect` | ✅ (corrigido 2026-06-04) |
| `simulados/[id]/editar/page-client.tsx` | Banca (filtro banco) | `SearchableSelect` | ✅ (corrigido 2026-06-04) |
| `simulados/[id]/editar/page-client.tsx` | Assunto (form questão) | `SearchableSelect` | ✅ (corrigido 2026-06-04) |
| `simulados/[id]/editar/page-client.tsx` | Banca (form questão) | `SearchableSelect` | ✅ (corrigido 2026-06-04) |
| `questoes/importar/page-client.tsx` | Assunto por questão | `SearchableSelect` | ✅ |
| `components/questions/QuestionEditor.tsx` | Disciplina, Banca, Tipo | `SearchableSelect dark` | ✅ |

**Regra:** usar `SearchableSelect` em TODO select novo ou existente que tenha mais de 5 opções. Para 2-3 opções (ex: Tipo de questão), `SearchableSelect` também é válido pois oferece UX consistente.

---

### 19.4.1 PremiumSimpleSelect — dropdown premium sem busca, para listas curtas (2026-09-10)

**Arquivo:** `app/components/ui/PremiumSimpleSelect.tsx`

**Motivação:** ao corrigir os filtros `Situação`/`Etapa`/`Período` de `/admin/configuracoes/tentativas-cadastro` (`<select>` nativo — menu do navegador, fora do padrão dark premium), nenhum componente existente cobria "poucas opções, sem necessidade de busca, dropdown 100% customizado": `PremiumSelect` (`app/components/ui/PremiumSelect.tsx`) é, ele mesmo, um `<select>` nativo apenas estilizado por CSS (`et-admin-dark-select`/`et-clean-field`) — abre o menu nativo do navegador ao clicar, apesar de listado como componente obrigatório "Todos os selects"; `SearchableSelect` (19.4) sempre exige um campo de busca interno, UX desnecessária para 3–5 opções.

**Props:**

| Prop | Tipo | Padrão |
|---|---|---|
| `label` | `string` | — |
| `value` | `string` | obrigatório |
| `onChange` | `(value: string) => void` | obrigatório |
| `options` | `readonly [string, string][]` (`[valor, rótulo]`) | obrigatório |
| `dark` | `boolean` | `false` |
| `className` | `string` | `""` |
| `compact` | `boolean` (2026-09-10) | `false` |
| `disabled` | `boolean` (2026-09-10) | `false` |

**Comportamento:** modelado na mesma interação já comprovada de `SearchableSelect` — trigger (`button`) + painel customizado (nunca `<select>` nativo), click-outside fecha, teclado completo (`ArrowDown`/`ArrowUp` navega, `Enter`/`Space` seleciona, `Escape` fecha, `Tab` fecha e segue o foco), `aria-haspopup="listbox"`, `aria-expanded`, `role="listbox"`/`role="option"`, item selecionado com check laranja. Variante `dark` (fundo `#050b13`/painel `#0D1B2E`, mesma paleta de `SearchableSelect dark`) e clean (`et-clean-field`/`et-clean-popover`). `compact` (só tema dark): trigger `h-8`/`text-xs`/`rounded-lg` para grades densas de edição inline (ex.: cards de revisão em lote no Raio-X) — sem inflar linhas ao lado de inputs compactos equivalentes já existentes. `disabled`: desabilita o trigger (`disabled:opacity-50`), nunca abre o menu.

**Em uso (2026-09-10):** `/admin/configuracoes/tentativas-cadastro` (Situação/Etapa/Período), `/admin/logs` (Ator/Risco-Status-Gravidade), `/admin/jornadas/[id]` (Status/Progresso do aluno), `/admin/alunos` (itens por página), `/admin/alunos/novo` (Origem), `/admin/professores` (Status), `/admin/eventos` e `/admin/eventos/[id]` (Resultados), `/admin/raio-x-provas/[id]` (Dificuldade/Tipo, `compact`), `/professor/eventos/[id]` (itens por página), `/simulados` (Ordenar por), `/simulados/novo` e `/simulados/[id]/editar` (Status/Pontuação/Modo de feedback/Dificuldade).

**Regra:** para até 5 opções sem necessidade de busca, usar `PremiumSimpleSelect`; para mais de 5 opções (ou quando busca já é útil com poucas opções), usar `SearchableSelect` (19.4). Nenhum dos dois deve ser um `<select>` nativo visível ao usuário.

---

### 19.4.2 Regra permanente — dropdowns e inputs compostos (2026-09-10)

> Dropdowns visíveis devem utilizar os componentes premium oficiais do tema correspondente (`PremiumSimpleSelect` ou `SearchableSelect`). `<select>` nativo não deve ser utilizado como controle visual final em interfaces dark premium ou clean premium, salvo necessidade técnica justificada e não visível ao usuário.
>
> Listas com mais de cinco opções devem preferencialmente utilizar `SearchableSelect` ou componente pesquisável oficial equivalente.
>
> Menus devem respeitar tema, z-index, acessibilidade, fechamento por Escape/click outside e não podem ser cortados por containers com overflow inadequado.
>
> Um `<input>` composto com ícone/adorno nunca deve viver dentro de um wrapper com cor de fundo própria diferente da que o CSS global de `.et-admin-dark-content` força no próprio `<input>` (`background-color: #050b13 !important`, `app/globals.css` ~linha 728) — o `<input>` deve ser a própria caixa visual (altura/borda/radius/padding), com o ícone posicionado por `absolute` por cima. Um wrapper com fundo divergente cria um retângulo visivelmente diferente atrás do texto (causa raiz confirmada em `app/admin/configuracoes/tentativas-cadastro` e `app/admin/logs`, ambos corrigidos nesta data).

**Auditoria global de dropdowns — concluída (2026-09-10):** a auditoria inicial havia identificado 10 arquivos com `<select>` nativo visível (relatado como "12" por imprecisão da primeira varredura — recontagem exata confirmou 10, com 15 elementos `<select>` no total) e 12 arquivos consumindo o `PremiumSelect` antigo (que também renderiza um `<select>` nativo por baixo). Nesta continuação, todos os consumidores fora de arquivos com diff pré-existente protegido foram migrados para `PremiumSimpleSelect` ou `SearchableSelect`, preservando value/onChange/opções/labels/`disabled`/ordenação/placeholder de cada campo. `SearchableSelect` e `PremiumSimpleSelect` ganharam suporte a `disabled` nesta etapa (ver tabelas de props acima) para cobrir os casos que exigiam esse comportamento (ex.: "Simulado base" em `/simulados` quando não há simulados; campos em edição em lote no Raio-X).

Resultado: busca global por `<select>` no projeto (`git grep "<select" -- "app/**/*.tsx"`, excluindo as próprias definições de `PremiumSelect.tsx`/`PremiumSimpleSelect.tsx`) retorna **1 única ocorrência**, em `app/questoes/page-client.tsx` (bloco "Status" de edição em lote) — arquivo com diff local pré-existente de outra frente de trabalho (protegido, não tocado para não misturar diffs de sessões diferentes; ver critério em 53). `PremiumSelect` (o componente antigo, nativo por baixo) permanece consumido apenas nos 3 arquivos dessa mesma frente protegida (`app/questoes/nova/page-client.tsx`, `app/questoes/page-client.tsx`, `app/questoes/revisar/page-client.tsx`) — todos os demais 21+ consumidores anteriores foram migrados ou nunca existiram fora desses 3 arquivos. `SimpleSelectDropdown` (já um dropdown customizado, nunca nativo) permanece duplicado em 4 telas (`app/questoes/page-client.tsx`, `app/questoes/revisar/page-client.tsx` — ambos protegidos —, `app/topicos/page-client.tsx`, `app/simulados/page-client.tsx`) — consolidação não feita por já não violar a regra de "nenhum select nativo visível" (não é `<select>`, é custom) e por prioridade de estabilidade (§21/§34 da tarefa: não é obrigatório refatorar componentes já customizados só para reduzir duplicação). `ActivityPremiumSelect` (`app/admin/alunos/[id]/page-client.tsx`) é outro dropdown local já customizado (não nativo, apesar do nome) — mesma decisão.

Teste automatizado (`tests/dropdown-standardization.spec.ts`) audita isso via `git grep` a cada execução — falha se um novo `<select>` nativo aparecer fora da exceção documentada.

---

### 19.4.3 Padrão global de Campo de Pesquisa — Dark Premium e Clean Premium (2026-09-25)

A especificação completa (estrutura, classes exatas, variante standalone vs. compacta, Dark vs. Clean, regra de reutilização, causa raiz do defeito de "retângulo interno duplicado" e o inventário completo do que foi corrigido/preservado) é canônica em `docs/Sprint-interface-grafica.md`, seção "25/09/2026 - Padrao global de Campo de Pesquisa" — não duplicada aqui.

Resumo operacional: todo campo de pesquisa (standalone ou interno de dropdown) deve ter o `<input>` como a própria caixa visual (borda/radius/fundo/padding), nunca dentro de um `<div>` com fundo próprio divergente; a lupa é posicionada com `absolute` como irmã do `<input>`. Referências corretas a reutilizar: `SearchableSelect` e `SubjectMultiSelect` (compartilhados, Dark+Clean), `PremiumSearch`/`RevisarSearch`/`FilterInput` (standalone dark). Corrigidos nesta data por violarem a regra: `app/components/ui/SearchableSelect.tsx` (dark e claro), `app/admin/eventos/[id]/ProfessorAssignmentPicker.tsx`, e em `app/simulados/[id]/editar/page-client.tsx` o campo "Buscar questão" do modal do Banco de Questões e a busca interna de `DarkMultiDropdown`. Nenhuma lógica de busca/filtro foi alterada, apenas classes visuais.

---

### 19.5 Importar com IA — melhorias (2026-06-01)

**Arquivo:** `app/questoes/importar/page-client.tsx`

**Alterações visuais:**

**Barra de metadados por questão (dark bar):**
- Layout migrado de grid 5 colunas para `flex flex-wrap` com larguras fixas por campo
- ANO: 72px · BANCA: 160px · ASSUNTO: 180px (SearchableSelect) · DIFICULDADE: 120px · TIPO: 110px
- STATUS removido da barra (informação já exibida como badge no header do card)
- DIFICULDADE: `<select>` → botões de estrela clicáveis (mesmo padrão do `QuestionEditor`)
- ASSUNTO: `<select>` → `SearchableSelect` com lista filtrada por `filteredSubjects`
- TIPO: display estático → botão toggle clicável (alterna entre "Múltipla" e "Certo/Errado")

**Alternativas (seção expandida):**
- Layout migrado de vertical (label acima + editor abaixo) para horizontal (letra + editor ao lado)
- Letra exibida como badge circular (A, B, C...) em vez de "Alternativa A"
- Tesourinha: botão `<Scissors>` à esquerda, aparece no hover, risca a alternativa eliminada
- Corujinha: alternativa correta exibe `🦉` no badge
- Estado de eliminação: `eliminatedAltKeys: Set<string>` — chave: `${question.temp_id}-${altIndex}`

**Alterações funcionais:**

**Por-questão subject:**
- Tipo `ImportedQuestion` expandido: `subject_id?: string | null`, `subject_ids?: string[]`
- Estado `subjectSearches: Record<string, string>` removido (não mais necessário com `SearchableSelect`)
- Estado `eliminatedAltKeys: Set<string>` adicionado
- `applySubjectToQuestion(questionId, { id, name })`: aplica assunto individual por questão

**Bug corrigido — questões não saem após "Enviar para revisão":**
- Causa: verificação `!disciplineId || subjectIds.length === 0` bloqueava envio quando usuário definia assunto por questão sem assunto global
- Correção: aceita envio se QUALQUER das condições for verdadeira:
  - `hasGlobalSubject`: disciplina + `subjectIds.length > 0`
  - `allQuestionsHaveSubject`: todas as `allowedQuestions` têm `subject_ids` ou `subject_id`
- Payload do fetch atualizado: cada questão agora leva seu `subject_id`/`subject_ids` individuais, com fallback para o global

**`app/api/admin/questions/import/save/route.ts`:**
- Tipo `ImportedQuestion` local expandido: `subject_id?: string | null`, `subject_ids?: string[] | null`
- Validação: `allQuestionsHaveSubject` → aceita sem assunto global se cada questão tem o seu
- Insert: `subject_id: question.subject_id || subjectId` — por-questão tem prioridade sobre o global

---

### 19.6 StepPct — contador animado por etapa nos modais de processamento

**Onde está definido:**
- `app/admin/raio-x-provas/nova/page-client.tsx` — definido aqui (função local)
- `app/admin/raio-x-provas/[id]/page-client.tsx` — copiado aqui (função local)
- `app/components/questions/QuestionActionModal.tsx` — copiado aqui para modais de ação

**Comportamento:**
- `done=true` → "100%" verde
- `active=true` → anima de 0% até ~88% usando `setInterval` + incrementos aleatórios (1.5–5.5% a cada 90ms), para em 88% enquanto aguarda
- `pending` (nem active nem done) → "0%" cinza

**Regra:** todos os modais de processamento com etapas devem usar `StepPct` por etapa — nunca porcentagem fixa. Etapas usam propriedade `weight` para contribuição no progresso global (soma da barra horizontal), mas o display por etapa é sempre 0→100% individual via `StepPct`.

**`QuestionActionModal.tsx` atualizado:**
- `stepWeights?: number[]` adicionado a `QuestionActionModalState`
- `StepPct` definido acima de `QuestionActionModal`
- `<StepPct active={active} done={done} />` no final de cada linha de etapa

---

### 19.7 HtmlWithImageMarkers — insertListItemBreaks exportado

**Arquivo:** `app/components/ui/HtmlWithImageMarkers.tsx`

**Mudança:** `insertListItemBreaks` agora é exportada (`export function insertListItemBreaks`)

**Usado em:**
- `app/admin/raio-x-provas/[id]/page-client.tsx` — aplicado no valor inicial do `RichTextEditor` ao entrar em modo de edição do enunciado (garante que I –, II –, III – ficam em linhas separadas no editor)

**Regra:** sempre que um `RichTextEditor` exibir um enunciado que estava sendo mostrado por `HtmlWithImageMarkers`, aplicar `insertListItemBreaks()` no valor inicial do editor para garantir paridade visual entre display e edição.

---

### 19.8 Atualizações nas seções existentes do índice

**Seção 3.2 — Revisar Questões — atualizar arquivos principais:**
- `app/components/questions/QuestionEditor.tsx` **adicionado** como dependência central
- `app/questoes/revisar/page-client.tsx` agora usa `QuestionEditor` em vez de `ReviewQuestionCard` local
- `SimpleSelectDropdown` local permanece apenas para os **filtros de topo** (não afeta o editor)

**Seção 3.3 — Criar/Editar Questão — atualizar:**
- `app/questoes/[id]/editar/page-client.tsx` completamente reescrito — agora usa `QuestionEditor`
- `app/questoes/[id]/editar/page.tsx` atualizado — inclui `review_comment` e `exam_boards` no SELECT

**Seção 4.3 — Tesourinha — adicionar:**
- `app/questoes/importar/page-client.tsx` agora tem tesourinha na seção expandida de alternativas

**Seção 5.1 — Filtros — atualizar `SimpleSelectDropdown`:**
- `SimpleSelectDropdown` em `questoes/revisar/page-client.tsx` permanece nos **filtros de topo**
- O editor dentro dos cards (`QuestionEditor`) não usa mais `SimpleSelectDropdown` — usa `SearchableSelect`
- `SimpleSelectDropdown` em `questoes/page-client.tsx` permanece para os filtros inline daquela página

**Seção 13 — Componentes Compartilhados — adicionar:**
```
app/components/ui/SearchableSelect.tsx     — select com busca inline, dark/light, substitui SimpleSelectDropdown
app/components/questions/QuestionEditor.tsx — editor central de questões (fase 2 e 3 concluídas)
```

**Seção 14.1 — Renderização de alternativas duplicada — atualizar status:**
- ✅ **Parcialmente resolvido (2026-06-01):** `revisar/page-client.tsx` e `questoes/[id]/editar/page-client.tsx` agora delegam ao `QuestionEditor`, eliminando duplicação do editor.
- ⚠️ **Pendente:** `questoes/page-client.tsx` (InlineQuestionEditor), `simulados/[id]/preview`, `meus-simulados/[id]`, `questoes/importar` (alternativas do modo expandido) ainda têm renderização própria.

---

### 19.9 Checklist adicional — alterou QuestionEditor

Ao alterar `app/components/questions/QuestionEditor.tsx`:

- [ ] Testar em `/questoes/revisar`
- [ ] Testar em `/questoes/[id]/editar` (qualquer questão)
- [ ] Verificar que `AlternativeEditor`, `TrueFalseEditor`, `ImageUrlEditor` continuam funcionando
- [ ] Verificar que corujinha aparece na alternativa correta
- [ ] Verificar que tesourinha risca alternativa sem selecionar gabarito
- [ ] Verificar que assertivas C/E usam `TrueFalseEditor` (não alternativas A/B/C/D)
- [ ] Verificar que draft é salvo/restaurado corretamente
- [ ] Verificar que `SearchableSelect` (Tipo/Disciplina/Banca) abre e filtra corretamente

---

### 19.10 Checklist adicional — alterou SearchableSelect

Ao alterar `app/components/ui/SearchableSelect.tsx`:

- [ ] Testar tema dark (`dark={true}`) em `QuestionEditor` (Tipo, Disciplina, Banca)
- [ ] Testar tema light em `/questoes/importar` (ASSUNTO)
- [ ] Verificar que click-outside fecha o dropdown
- [ ] Verificar que busca filtra em tempo real
- [ ] Verificar que seleção fecha dropdown e atualiza o valor
- [ ] Verificar navegação por teclado (ver 19.21)

### 19.21 Navegação por teclado nos seletores de busca (combobox) — 2026-08-01

**Problema corrigido:** em todos os seletores do padrão "digite para filtrar + lista de sugestões abaixo", o teclado só servia para digitar no campo de busca — a lista de resultados só podia ser percorrida e selecionada com o mouse (setas do teclado não navegavam pelos itens).

**Padrão de referência (já existia, sem alteração):** `app/components/questions/EvaluatedTopicsInput.tsx` já implementava `ArrowDown`/`ArrowUp` para mover um `highlightedIndex`, `Enter` para confirmar o item destacado e `Escape` para limpar o destaque. Esse padrão foi replicado em todos os seletores abaixo.

**Componentes corrigidos (todos ganharam `highlightedIndex` local, `ArrowDown`/`ArrowUp`/`Enter`/`Escape` no `onKeyDown` do campo de busca, destaque visual + `onMouseEnter` nos itens, e `role="combobox"`/`role="listbox"`/`role="option"`/`aria-controls`/`aria-activedescendant` quando aplicável):**

- `app/components/questions/SubjectMultiSelect.tsx` — seletor de assuntos (multi-select). Usa `useId()` para gerar um `id` de listbox único por instância, pois o componente é renderizado várias vezes na mesma tela (um por questão em `/questoes/importar`).
- `app/components/ui/SearchableSelect.tsx` — variantes dark e light. Também usa `useId()` pela mesma razão (múltiplas instâncias simultâneas em `QuestionEditor`: Tipo, Disciplina, Banca).
- `app/admin/raio-x-provas/nova/page-client.tsx` — `EntitySearch` (Órgão, Cargo) e `BoardSearch` (Banca). `useId()` aplicado pois `EntitySearch` é instanciado duas vezes na mesma tela.
- `app/admin/raio-x-provas/page-client.tsx` — `FilterSelect` (filtros Concurso/Cargo/Banca/Ano da listagem, 4 instâncias simultâneas — `useId()` aplicado).
- `app/questoes/page-client.tsx` — `BoardFilterDropdown`, `OrgaoFilterDropdown`, `SubjectFilterDropdown` (filtros do Banco de Questões).
- `app/questoes/revisar/page-client.tsx` — `BoardFilterDropdown`, `OrgaoFilterDropdown`, `FilterSubjectDropdown` (mesmos filtros, cópia local duplicada nesta tela).
- `app/questoes/importar/page-client.tsx` — busca de Banca por questão (dois blocos JSX que compartilham o mesmo estado: barra de metadados compacta e seção "Detalhes" expandida). Usa um novo estado `boardHighlightIndex: Record<string, number>` (um índice destacado por questão) e a função `handleBoardSearchKeyDown`.

**Fora do escopo desta correção (decisão do usuário):** `SimpleSelectDropdown` (cópias em `questoes/page-client.tsx`, `questoes/revisar/page-client.tsx`, `simulados/page-client.tsx`, `topicos/page-client.tsx`) — é um botão que abre uma lista fixa **sem campo de busca**, um padrão de UI diferente do "digite e filtre". `YearFilterDropdown` (`questoes/page-client.tsx` e `questoes/revisar/page-client.tsx`) — mesma situação, sem campo de busca.

**Achado registrado, não corrigido:** `FieldSearch` em `app/admin/raio-x-provas/nova/page-client.tsx` está definida mas não é usada em nenhum lugar do arquivo (código morto). Não foi alterada nem removida por estar fora do escopo desta tarefa.

**Regra para novos seletores de busca:** todo novo componente no padrão "campo de texto filtra uma lista de sugestões abaixo" deve implementar navegação por teclado (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`) seguindo o padrão de `EvaluatedTopicsInput.tsx`. Se o componente puder ter mais de uma instância montada simultaneamente na mesma tela, os `id`s de listbox/opções devem ser únicos por instância (via `useId()` ou por uma chave de negócio já disponível, como `question.temp_id` no importador).

### 19.22 Sugestões confiáveis de tópicos avaliados no Importador — 2026-08-01

- `app/components/questions/EvaluatedTopicsInput.tsx` mantém em cache, por assunto, o catálogo retornado por `GET /api/admin/topics?subject_id=...&active=true` e compartilha requisições simultâneas entre os cards de questões. Isso evita consultas repetidas e interrupções do carregamento quando existem várias questões no importador.
- Ao focar o campo de tópicos avaliados, o componente exibe imediatamente todos os tópicos ativos ainda não selecionados para o assunto. A digitação filtra essa lista em tempo real; a lista completa possui rolagem e mantém navegação por teclado.
- O campo informa enquanto as sugestões estão carregando e, em caso de falha, exibe o erro sanitizado da API com a ação **Tentar novamente**; o admin ainda pode informar um tópico manualmente.
- A busca continua ignorando acentos e diferenças entre maiúsculas/minúsculas e, quando há texto, ordena primeiro a correspondência exata, depois nomes iniciados pelo termo e por fim ocorrências internas. Sem texto, o catálogo disponível é exibido em ordem alfabética.
- A API administrativa, a autenticação, a associação tópico-assunto, a validação obrigatória e o salvamento das questões permanecem inalterados.
- Tópicos novos confirmados manualmente entram imediatamente em um catálogo temporário compartilhado por assunto no navegador. Todas as questões abertas na mesma tela passam a sugerir o nome sem aguardar o envio para revisão; ao salvar a questão, o trigger existente sincroniza o tópico com o catálogo persistente do banco.
- **Rascunho sincronizado do importador (2026-08-14):** `/questoes/importar` preserva o `localStorage` existente e também sincroniza, com debounce, o lote em `admin_drafts` pela API autenticada `/api/admin/import-draft` (`GET`, `PUT`, `DELETE`). O rascunho remoto é vinculado exclusivamente ao ID do administrador derivado do token; outro computador ou perfil do navegador oferece retomada do rascunho mais recente. A conclusão integral, o botão de limpar e o descarte removem as cópias local e remota. O payload é limitado a 5 MB e falhas remotas não interrompem a proteção local.
- **Gestão e auditoria de uso em `/topicos` (atualizada em 2026-08-14):** a contagem e a proteção de exclusão percorrem todas as páginas da tabela `questions`, sem depender do limite padrão de uma consulta Supabase. Clicar no nome ou na contagem abre um popup amplo com todas as questões vinculadas em sequência, cada uma diretamente no editor dark oficial. Após cada salvamento, `/api/admin/questions/[id]` atualiza localmente vínculos e contagens; se a questão deixar de pertencer ao tópico, seu editor sai imediatamente da lista. Fechar o popup preserva disciplina, assunto e busca selecionados, sem remontar a página. Tópicos sem vínculos exibem exclusão direta com confirmação; a API continua recalculando o uso no momento da exclusão. A edição mantém validação no cliente e no servidor que impede salvar `evaluated_topics` vazio.
- **Interface dark premium de `/topicos` (2026-08-16):** a tela administrativa usa hero institucional, card lateral de criação e painel principal de gestão com filtros, tabela refinada, chips de tópico, badges de status, mini-card de uso, ações compactas e estado vazio responsivo. Criação, busca, filtros, edição, ativação/inativação, exclusão protegida, popup de questões e contratos da API permanecem inalterados.
- **Seletor de Assunto pesquisável por teclado (2026-09-24):** o seletor de Assunto de `/topicos` (usado tanto no card "Novo tópico" quanto em "Filtrar por assunto", ambos ligados ao mesmo estado `subjectId`) usava `SimpleSelectDropdown` — um dropdown local sem campo de busca (mesmo padrão de UI da Disciplina/Status desta tela). Sem campo de busca o usuário não conseguia digitar para localizar um assunto; precisava rolar a lista. Corrigido substituindo as duas ocorrências por `SearchableSelect` (`app/components/ui/SearchableSelect.tsx`, variante `dark`) — o mesmo componente compartilhado já usado por `/assuntos` para o seletor de Disciplina (padrão pesquisável oficial do sistema, com `ArrowUp/ArrowDown/Enter/Escape`, foco automático no campo de busca ao abrir e busca case-insensitive). `SimpleSelectDropdown` (local, sem busca) permanece intacto e é usado apenas pela Disciplina desta mesma tela — não foi tocado, pois o pedido era exclusivamente sobre o Assunto. Nenhuma regra de criação/edição de tópico, normalização de nome ou API foi alterada. **Acabamento visual (2026-09-25):** o campo de busca da variante `dark` de `SearchableSelect` tinha um retângulo interno (`bg-white/[0.06]` com borda e `rounded-xl` próprios) que destoava do painel do dropdown. Removido esse wrapper — o ícone de lupa e o `<input>` agora ficam direto na linha superior do painel, separados da lista apenas por um filete inferior (`border-b`), com destaque sutil em laranja no foco. Corrigido apenas no ramo `dark` do componente compartilhado (afeta também `/assuntos`, `/admin/alunos/[id]`, `/admin/raio-x-provas`, `/simulados`, todos já no mesmo padrão dark premium); o ramo claro (Importador, Criador Manual, Gerador com IA, editor de Simulado) não foi tocado.
- **Padronização dark de Configurações (2026-08-16; Assuntos, Disciplinas e Bancas refinadas em 2026-08-28):** `/bancas/importar` mantém a composição dark já registrada. `/assuntos`, `/disciplinas` e `/bancas` consomem diretamente os tokens globais `et-admin-dark-*`: hero institucional, coluna lateral menor e painel principal maior, filtros e grades responsivas de cards. Foram removidos gradientes, sombras, glows, badges e botões locais concorrentes. Em Bancas, o hero mantém a ação real **Nova banca**, o painel lateral reúne busca/resultado atual e os cards preservam status, quantidade de questões, acesso às questões e exclusão confirmada. APIs e regras funcionais permanecem inalteradas.
- **Persistência ao enviar para revisão (2026-08-14):** `POST /api/admin/questions/import/save` grava a questão com status `pending_review` e confirma explicitamente seus tópicos na tabela `topics`, por assunto e nome normalizado, antes de contabilizar o item como salvo. O upsert é idempotente, reativa tópicos existentes e complementa o trigger de banco já configurado para qualquer status. Se a sincronização falhar, a questão recém-criada é removida e a importação informa falha sanitizada, evitando sucesso parcial.

### 19.23 Bearer token nas chamadas administrativas auditadas — 2026-08-01

- Quatro chamadas cliente destinadas à área administrativa passaram de `fetch` direto para `adminFetch`: carregamento geral dos logs e atividades de uma sessão em `app/admin/logs/page-client.tsx`, upload de imagem em `app/questoes/nova/page-client.tsx` e geração de variações em `app/questoes/[id]/variacoes/page-client.tsx`.
- `adminFetch` obtém a sessão Supabase no navegador, preserva os headers existentes e acrescenta `Authorization: Bearer <access_token>` sem expor o token no código ou nos logs.
- Payloads, respostas, tratamento de erros, regras de negócio e endpoints permanecem inalterados.
- `GET /api/admin/logs/activity`, `POST /api/admin/questions/[id]/variations` e `POST /api/admin/upload-image` validam o Bearer e a autorização administrativa no servidor.

### 19.24 Upload administrativo de imagens de questões — 2026-08-01

- `POST /api/admin/upload-image` recebe o campo multipart `file`, exige administrador ativo via `requireAdmin`, aceita somente JPEG/PNG/WebP entre 1 byte e 5 MB e confere a assinatura binária correspondente ao MIME declarado.
- O arquivo recebe caminho imprevisível `admin_id/ano/uuid.ext` e é gravado exclusivamente no servidor, com service role, no bucket público `question-images`. Clientes não recebem permissão de escrita direta no Storage.
- A resposta de sucesso mantém o contrato `{ ok: true, message, url }` esperado por `ImageUrlEditor` em `/questoes/nova`; erros são sanitizados e não expõem detalhes do Storage.
- `app/questoes/nova/page-client.tsx` preserva a colagem por `Ctrl+V` e a inserção manual de URL, acrescentando somente carregamento e erro visíveis durante o envio.
- O paste de imagens dentro de `RichTextEditor` e o `ImageUrlEditor` compartilhado de `QuestionEditor` continuam usando Data URL local e não foram alterados.
- Bucket definido por `supabase/migrations/20260801150000_create_question_images_bucket.sql`, aplicada no ambiente pelo responsável em 2026-08-01 e confirmada por consulta somente-leitura (público, 5 MB, JPEG/PNG/WebP); a execução não foi realizada pelo Codex.

### 19.20 Importar com IA — preservação do assunto padrão na análise em lote (2026-06-01)

**Arquivo alterado:** `app/questoes/importar/page-client.tsx`

**Problema corrigido:**
- Ao importar questões com um assunto real já selecionado em **Assuntos padrão**, as questões analisadas podiam aparecer com o campo **Redefinir assunto** no card individual.
- Esse comportamento deveria ocorrer apenas quando o usuário escolhesse o pseudo-assunto **Prova completa** ou quando realmente não houvesse assunto real definido.

**Regra atual:**
- Se `subjectIds` contém assuntos reais, cada questão retornada pela análise em lote herda esses assuntos no próprio objeto `ImportedQuestion` (`subject_id` e `subject_ids`).
- Se `subjectIds` contém somente `__prova_completa__`, a questão permanece sem assunto real e o card continua exibindo **Redefinir assunto**.
- Se a IA/endpoints retornarem assunto próprio por questão, esse assunto próprio prevalece sobre o padrão global.

**Funções/trechos impactados:**
- `realSubjectIds(ids)` — continua removendo `__prova_completa__`.
- `questionOwnSubjectIds(question)` — continua identificando assuntos reais já presentes na questão.
- `analyzeTextInBatches()` — agora normaliza cada questão recém-analisada com `defaultSubjectIdsForBatch` antes de inserir no estado `questions`.

**Arquivos relacionados consultados e não alterados:**
- `app/api/admin/questions/import/save/route.ts` — já aceita `subject_id`/`subject_ids` por questão e mantém fallback global.
- `app/components/questions/SubjectMultiSelect.tsx` — não alterado; o problema estava no estado recebido pelo componente, não no seletor.

### 19.11 Importar com IA — gabarito de Assertivas e rótulo de tipo (2026-06-01)

**Arquivos alterados:**
- `app/questoes/importar/page-client.tsx`
- `app/api/admin/questions/import/analyze-batch/route.ts`
- `app/api/admin/questions/import/save/route.ts`
- `app/components/questions/QuestionEditor.tsx`

**Problema corrigido:**
- Questões do tipo Certo/Errado eram detectadas corretamente na tela de importação, mas ao serem enviadas para revisão podiam chegar ao `QuestionEditor` com **Gabarito: Não informado**.
- Causa: algumas importações salvavam as assertivas com `label` igual a `Certo`/`Errado`, enquanto o editor central esperava `C`/`E` para reconstruir o estado de gabarito.

**Regra atual:**
- No banco, assertivas devem ser persistidas com labels normalizadas: `C` para Certo e `E` para Errado.
- O texto exibido continua sendo `Certo` e `Errado`.
- `QuestionEditor.trueFalseAlternatives()` agora aceita dados legados com label/texto `Certo`/`Errado`, além de `C`/`E`, para não perder o gabarito de questões já importadas.
- O parser de importação em lote (`analyze-batch`) também passou a gerar labels `C`/`E` ao detectar linhas de Certo/Errado.

**Rótulo visual no Importar com IA:**
- Na barra superior de cada questão importada, o tipo agora aparece como:
  - `Assertivas` quando `question_type === "true_false"`.
  - `Alternativas` quando `question_type === "multiple_choice"`.
- Na comparação de duplicidade, a seção de opções também usa `Assertivas` para questões Certo/Errado.

**Regra de manutenção:**
- Não voltar a salvar assertivas com label literal `Certo`/`Errado` em `question_alternatives.label`.
- Qualquer nova tela que edite Certo/Errado deve tratar `C`/`E` como labels técnicos e `Certo`/`Errado` como textos exibidos.

### 19.12 Importar com IA — detecção automática de Assertivas por duas opções (2026-06-02)

**Arquivos alterados:**
- `app/questoes/importar/page-client.tsx`
- `app/api/admin/questions/import/analyze-batch/route.ts`
- `app/api/admin/questions/import/analyze/route.ts`

**Regra atualizada:**
- No Importador com IA, sempre que uma questão analisada possuir exatamente **duas opções**, ela deve ser tratada automaticamente como `true_false` / **Assertivas**.
- Questões com três ou mais opções permanecem como `multiple_choice` / **Alternativas**.
- A regra foi aplicada no endpoint principal de análise em lote e também no endpoint legado de análise simples, além de uma normalização defensiva no frontend do importador.

**Regra de manutenção:**
- Não voltar a depender apenas do texto/label `Certo` e `Errado` para classificar uma questão como assertiva.
- O critério operacional do importador passa a ser: `alternatives.length === 2` → `question_type = "true_false"`.

### 19.13 Importar com IA — substituição controlada de duplicada do banco (2026-06-02)

**Arquivo alterado:**
- `app/questoes/importar/page-client.tsx`

**Função alterada:**
- Comparador de duplicidade aberto pelo botão **Ver comparação** no Importador com IA.

**Regra atualizada:**
- Quando a questão importada for duplicada de uma questão já existente no banco, o modal de comparação permite escolher:
  - **Manter questão do banco**: descarta a questão importada da prévia e preserva a questão existente.
  - **Manter importada e arquivar antiga**: chama `PATCH /api/admin/questions/bulk` com `status = "archived"` para a questão existente, remove o bloqueio de duplicidade da importada, mantém a importada no fluxo e já a seleciona para envio/publicação.
- A questão antiga não é apagada fisicamente. Ela é apenas arquivada para preservar histórico e rastreabilidade.
- Para duplicidade dentro do mesmo lote, o modal não arquiva nada no banco e mantém apenas as ações seguras de fechamento/descarte.

**Trechos impactados:**
- `CompareModalState` recebeu `duplicateQuestionId`.
- `openCompareModal()` passa a preservar o ID da questão do banco detectada como duplicada.
- `keepImportedAndArchiveExisting()` arquiva a questão existente via endpoint bulk e libera a importada.
- `CompareModal` recebeu ações separadas para manter existente ou manter importada arquivando a antiga.

**Regra de manutenção:**
- Não excluir fisicamente questões antigas durante substituição por importação.
- Não liberar automaticamente toda duplicada detectada; a decisão deve ser manual no comparador.
- A substituição controlada deve ser usada principalmente para trocar questões antigas sem `orgao` por versões importadas enriquecidas com `orgao`.

### 19.14 Órgão — preservação na revisão e filtro de pesquisa (2026-06-03)

**Arquivos alterados:**
- `app/questoes/revisar/page.tsx`
- `app/questoes/revisar/page-client.tsx`
- `app/questoes/page.tsx`
- `app/questoes/page-client.tsx`

**Problema corrigido:**
- O Importador com IA detectava e exibia o campo **Órgão** corretamente no card de importação, mas a questão chegava em `/questoes/revisar` sem o órgão preenchido visualmente.
- Causa: a página de revisão não selecionava `questions.orgao` no carregamento das questões pendentes/fila.

**Regra atual:**
- `questions.orgao` é carregado em `/questoes/revisar` e enviado ao `QuestionEditor`, preservando o órgão detectado no importador.
- O Banco de Questões (`/questoes`) também carrega `questions.orgao` para permitir busca/filtro por órgão.

**Filtro por Órgão:**
- Criado filtro multisseleção **Órgão** logo após **Banca** em:
  - `/questoes/revisar`
  - `/questoes`
- O filtro possui busca digitável, seleção múltipla, contagem por órgão e parâmetro de URL `?orgao=...`.
- O campo **Tipo de resposta** foi removido dos filtros dessas telas, conforme decisão da sprint.

**Regra de manutenção:**
- Sempre que uma tela listar ou editar questões e depender dos metadados completos, incluir `orgao` no SELECT de `questions`.
- O filtro por órgão deve ser textual com base em `questions.orgao`, sem criar tabela auxiliar de órgãos nesta fase.
- Não reintroduzir o filtro **Tipo de resposta** nas telas `/questoes` e `/questoes/revisar` sem nova decisão explícita.

### 19.17 Órgão — backfill e propagação em todos os fluxos de cópia (2026-06-09)

**Arquivos alterados:**
- `app/questoes/page-client.tsx` (`UseAsTemplateModal.save` — histórico; desde 01/10/2026 o `orgao` é enviado pelo Criador Manual em modo modelo, `app/questoes/nova/page-client.tsx`)
- `app/admin/raio-x-provas/[id]/page-client.tsx` (3 pontos de envio ao banco)
- `app/api/admin/exam-analyses/[id]/clone/finalize/route.ts`
- `app/SQL-BACKFILL-ORGAO-QUESTOES.sql` _(novo)_

**Problema:**
- Ao enviar questões do Raio-X ao banco (individual, lote, variações), o `orgao` não era propagado.
- "Usar como modelo" não propagava `orgao` da questão original.
- Clones de prova (`clone/finalize`) não gravavam `orgao`.
- Questões já no banco (anteriores à correção) estão sem `orgao`.

**Correção aplicada:**
- `UseAsTemplateModal`: POST para `/api/admin/questions` agora inclui `orgao: question.orgao || null`.
- RaioX → envio individual e em lote: payload inclui `orgao: analysis.contest_name || null`.
- RaioX → `VariationReviewPanel`: variações enviadas ao banco incluem `orgao: analysis.contest_name || null`.
- `clone/finalize/route.ts`: insert em `questions` inclui `orgao: analysis.contest_name || null`.
- **Backfill SQL** (`SQL-BACKFILL-ORGAO-QUESTOES.sql`): atualiza questões existentes sem `orgao` cruzando `question_fingerprint` com fingerprint calculado do statement de `exam_analysis_questions`, herdando `contest_name` como `orgao`.

**Como rodar o backfill:**
1. Abra o Supabase → SQL Editor.
2. Cole e execute `app/SQL-BACKFILL-ORGAO-QUESTOES.sql`.
3. O script exibe contadores antes/depois nas mensagens de log.

**Regra de manutenção:**
- Todo fluxo que envia uma questão para o banco a partir de uma análise (Raio-X, clone, variação) deve incluir `orgao: analysis.contest_name || null` no payload.
- "Usar como modelo" preserva o `orgao` da questão original.

---

### 19.16 Órgão — exibição no card do Banco de Questões e edição correta (2026-06-08)

**Arquivos alterados:**
- `app/questoes/[id]/editar/page.tsx`
- `app/questoes/page-client.tsx`

**Problema corrigido:**
- A tela de edição individual (`/questoes/[id]/editar`) não incluía `orgao` no SELECT do Supabase, fazendo o campo aparecer vazio no `QuestionEditor` mesmo quando havia valor no banco.
- O card de questão no Banco de Questões (`/questoes`) não exibia `orgao` como chip/tag — apenas banca, ano e assunto eram mostrados.

**Correção aplicada:**
- `app/questoes/[id]/editar/page.tsx`: adicionado `orgao` ao SELECT da query principal da questão.
- `app/questoes/page-client.tsx`: adicionado chip `darkCard.tags.neutral` com o valor de `orgao` logo após o chip da banca, exibido apenas quando `question.orgao` é não-nulo.

**Regra de manutenção:**
- Toda query que busca uma questão individual para edição deve incluir `orgao` no SELECT.
- No card de questão (Banco de Questões), `orgao` fica entre banca e ano nos chips de metadados.
- A tela `/questoes/revisar` usa `QuestionEditor` que já renderiza o campo `orgao` como input editável — nenhuma mudança necessária lá além do SELECT já existente em `revisar/page.tsx`.

### Ordenação global de opções textuais - 08/09/2026

- Filtros, dropdowns, selects, autocompletes e multiselects textuais exibem opções alfabeticamente em pt-BR, ignorando caixa e diferenças de acento na comparação, com comparação numérica natural. Regra de exibição para todo o sistema, sem alterar dados, schema, APIs ou contratos dos filtros.
- Helper: app/lib/utils/sort.ts, sortByPtBrLabel (copia o array) e sortTextOptions (preserva opções especiais e agrupa por disciplina/grupo antes dos nomes).
- SearchableSelect ordena por padrão; sortOptions=false preserva listas operacionais futuras. PremiumSelect usa sortOptions explicitamente nos consumidores textuais. SubjectMultiSelect e sugestões de tópicos ordenam apenas as opções; seleções e vínculos permanecem intactos.
- Consumidores locais: Banco/Revisão/Importador, Simulados e seleção do banco, Tópicos, Assuntos, Raio-X (FieldSearch/EntitySearch), Jornadas (banco de simulados e seleção de alunos), Eventos (professores/alunos), Alunos (jornadas/eventos), perfil do aluno (interesses), Ajuda (motivo), Logs (ator).
- Estado de fluxo, dificuldade, anos, datas, períodos, progresso, gravidade, rankings, menus, abas e listas manuais não recebem ordenação alfabética. Listagens principais e paginação conservadas. Bancas/Disciplinas/Professores sem seletor textual próprio não tiveram sua listagem alterada.
- Particularidade da main: ProfessorAssignmentPicker ordena resultados por nome antes do limite de 30, preservando selecionados. Hotmart ausente nesta branch; nenhuma importação desse módulo.
- Validação: build e TypeScript; Edge com componentes reais em fixture isolada (ordem, seleção, busca, teclado, status/anos); arrays congelados, empates estáveis e grupos. Aceite manual completo de todas as rotas autenticadas permanece pendente.

### Importador com IA - Arquivar na prévia (08/09/2026)

- Auditoria main em 08/09/2026: archiveQuestions, sendToReview e endpoints de salvamento/duplicidade já alinhados a Sistema; preservados. Usuário homologou parcialmente archived ao arquivar e draft ao desarquivar no Banco.
- O card oferece **Arquivar** e a barra de seleção oferece **Arquivar selecionadas**, com confirmação pelo QuestionActionModal existente.
- Usa o mesmo status da Revisão/Banco: a questão ainda na prévia é inserida por POST /api/admin/questions/import/save com status explicitamente archived e source_origin import_ai. Não segue para revisão, publicação ou vínculo com Simulado.
- Preserva metadados, gabarito, alternativas e assuntos existentes. Dados opcionais ausentes não exigem classificação por IA para arquivar.
- archiveQuestions remove da prévia, seleção e expansão somente saved_temp_ids/ignored_temp_ids confirmados; failed_items permanecem. Cancelamento e erro de comunicação preservam a prévia.
- Duplicidade bloqueante é sucesso operacional: informa que a questão já constava no banco, sem alterar o registro existente. Questões archived continuam participando da detecção futura, sem mudança no critério de similaridade.
- status aceita somente pending_review ou archived; ausente, preserva o fluxo normal e os comportamentos contextuais anteriores. Arquivar ignora contexto de Simulado e status_override.
- Arquivos: app/questoes/importar/page-client.tsx e app/api/admin/questions/import/save/route.ts. Editor central, Revisador, Banco, parsers e dropdowns preservados nesta etapa.

### 19.15 Importar com IA — envio idempotente para revisão (2026-06-03)

**Arquivos alterados:**
- `app/questoes/importar/page-client.tsx`
- `app/api/admin/questions/import/save/route.ts`

**Problema corrigido:**
- Durante a importação em lotes, o usuário podia enviar algumas questões para revisão antes de todos os lotes terminarem.
- Em alguns casos, questões já salvas no banco continuavam visíveis na tela. Ao reenviar, elas travavam o novo envio e impediam que questões novas, processadas depois, fossem enviadas.

**Regra atual:**
- O envio para revisão passou a ser tolerante a repetição.
- Questões que já haviam sido enviadas e ainda ficaram na tela são removidas da prévia sem bloquear as demais.
- O backend retorna listas por `temp_id`:
  - `saved_temp_ids`: questões salvas agora.
  - `ignored_temp_ids`: questões ignoradas por já existirem/duplicidade/sem condição de salvamento.
  - `failed_items`: questões que realmente falharam e devem permanecer na tela.
- O frontend remove da tela `saved_temp_ids + ignored_temp_ids` e mantém apenas falhas reais ou questões sem assunto real.
- Se houver envio parcial, o modal final usa tom de aviso, sem travar o lote inteiro.

**Regra de manutenção:**
- Não tratar duplicidade no backend como erro fatal do lote de importação.
- Não bloquear questões novas por causa de questões antigas já enviadas.
- Em novos ajustes do importador, preservar `temp_id` no payload até o endpoint `questions/import/save` para permitir limpeza precisa da tela.

### 19.21 Importar com IA — preservação de todos os blocos já detectados (2026-06-03)

**Arquivo alterado:**
- `app/api/admin/questions/import/analyze-batch/route.ts`

**Problema corrigido:**
- O frontend detectava corretamente todos os blocos de questões e enviava para análise em lotes de 5.
- O endpoint de análise em lote recebia `body.blocks`, mas aplicava novamente `coalesceContinuationBlocks()` sobre blocos que já tinham sido separados pelo importador.

**Bug corrigido (2026-06-04) — itens numerados "1) texto..." dentro do enunciado não eram mergeados:** A função `looksLikeQuestionContinuation` em `app/lib/utils/question-splitter.ts` não reconhecia itens no formato `1) Texto...` como continuação do bloco anterior. Questões com afirmativas numeradas (ex: "1) A lixeira representa...", "2) Não é possível...") eram divididas em blocos separados, resultando em questões incompletas no importador e no Raio-X. Corrigido adicionando o padrão `/^\s*[1-9]\d?\)\s+\S/` à lista de padrões de continuação. Esta correção afeta todos os pontos de uso: `questoes/importar`, `admin/raio-x-provas/nova`, `admin/raio-x-provas/[id]` (refazer), e `api/admin/exam-analyses/analyze`.

**Bug corrigido (2026-06-04) — afirmativas com algarismos romanos "I.texto..." sumiam do enunciado:**
Questões com afirmativas no formato "I.Navegadores funcionam exclusivamente...", "II.É correto afirmar..." (algarismo romano + ponto + texto longo) tinham as afirmativas omitidas do campo `statement` pela IA.

**Causa raiz dupla:**
1. **Splitter** (`question-splitter.ts`): Se por alguma razão o bloco fosse dividido, `looksLikeQuestionContinuation` não reconhecia "I.texto..." como continuação. Corrigido adicionando `/^\s*[IVXivx]{1,4}[.)]\s*\S{4,}/` — algarismo romano seguido de pelo menos 4 caracteres de texto.
2. **Prompt da IA** (`analyze/route.ts` — `analyzeBlockWithOpenAI`): O prompt dizia apenas "statement: HTML do enunciado sem as alternativas". A IA interpretava I., II., III. como alternativas. Corrigido com instrução explícita: afirmativas com romano + texto longo ficam no `statement`; apenas letras A, B, C, D, E são alternativas.
3. **Prompt do importador** (`analyze-batch/route.ts`): O prompt existente tratava "I.", "II.", "III." sozinhos como alternativas (correto para opções de resposta), mas não distinguia do caso "I.texto longo" (afirmativa no corpo). Adicionada regra: "I.Texto descritivo longo..." (com texto na mesma linha) fica no `statement`.

**Distinção oficial:**
- `I.Texto longo...` → AFIRMATIVA → fica no `statement`
- `I.` ou `I e II.` sozinhos → ALTERNATIVA de resposta → vai para `alternatives`
- Em alguns textos, essa recoalescência juntava blocos distintos e reduzia a quantidade analisada/exibida, por exemplo: 72 detectadas, 15/15 lotes processados, mas apenas 20 questões na tela.

**Regra atual:**
- Quando `analyze-batch` recebe `body.blocks` do frontend, cada item enviado já representa uma questão detectada e deve ser preservado como uma unidade individual.
- O endpoint deve apenas sanitizar cada bloco e remover vazios, sem juntar blocos novamente.
- `coalesceContinuationBlocks()` continua permitido apenas nos fluxos em que o backend precisa dividir texto bruto por conta própria, sem blocos explícitos vindos do frontend.

**Regra de manutenção:**
- Não aplicar merge/recoalescência sobre blocos explícitos enviados pelo frontend.
- Em ajustes futuros do importador em lote, manter a relação operacional: `N blocos enviados ao lote` → `N questões normalizadas retornadas`, salvo bloco vazio/ilegível.

### 19.25 Importar com IA — separador por linha de X e cabeçalho estruturado (2026-09-02)

**Arquivos envolvidos:**
- `app/questoes/importar/page-client.tsx`
- `app/api/admin/questions/import/analyze-batch/route.ts`

**Regra adicional de separação:**
- Se o texto bruto contiver uma linha formada exclusivamente por 6 ou mais letras `x`, ignorando espaços e diferença entre maiúsculas/minúsculas, essa linha separa questões.
- A estratégia é condicional. Sem esse delimitador, o splitter antigo continua sendo executado sem mudança, preservando QConcursos, `Ano:`/`Banca:`/`Órgão:`, numeração comum, alternativas, Certo/Errado e afirmativas I/II/III.
- Nos blocos delimitados por X, somente a numeração inicial isolada (`01)`, `2)`) e as linhas separadoras são removidas.

**Cabeçalho `ANO - BANCA - ÓRGÃO - CARGO`:**
- A divisão dos campos usa apenas hífen cercado por espaços, preservando nomes internos como `DESENVOLVE-SP`.
- O backend usa o cabeçalho como fallback determinístico para ano, banca e órgão.
- Quando aparece abaixo da numeração, o cabeçalho permanece integralmente no início do `statement`; ele é metadado e também conteúdo editorial visível.

**Preservação do lote e regra visual:**
- `body.blocks` em `analyze-batch` continua preservando cada item como uma unidade individual, sem recoalescência.
- Os dropdowns dos padrões de importação devem abrir acima do card de texto bruto. O card dos campos usa `overflow-visible` e camada superior local; o card seguinte permanece em camada inferior.


### Atualização Raio-X Relatório Final — 2026-06-06

- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx` foi ajustado para a landing final do relatório Raio-X:
  - removida a etiqueta superior "Relatório final" da tela;
  - KPI "Questões com imagens" substituído por "Questões anuladas", calculado a partir de `exam_analysis_questions.is_annulled`;
  - seção 01 renomeada para **Assuntos cobrados na prova**;
  - seção repetitiva de conclusão foi removida da landing;
  - criada a dobra **O que foi cobrado dentro de cada assunto**, consolidando tags, tópicos e `knowledge_points` da IA e dos ajustes feitos pelo professor;
  - **Parecer EstudoTOP** passa a usar prioritariamente `analysis.teacher_notes`, preenchido na tela do Raio-X final em "Considerações do professor";
  - lista de questões passou a renderizar enunciado completo, alternativas e marca d'água **ANULADA** quando `is_annulled=true`.
- `app/admin/raio-x-provas/[id]/relatorio/page.tsx` permanece responsável por buscar as questões da análise e consolidar `effectiveModules`, `tags`, `knowledge_points`, assuntos do banco e ordem das questões.

**Regra nova:** não usar textos genéricos de "cobrança prática" no Raio-X de Informática. A prova é objetiva/teórica; quando for necessário qualificar o perfil, usar termos como distribuição, dificuldade, diversidade temática e nível de exigência.

### Atualização Raio-X Relatório Final — 2026-06-06 — parecer obrigatório e ajustes finos

- `app/admin/raio-x-provas/[id]/page-client.tsx` passa a exigir **Parecer EstudoTOP** antes de gerar/regenerar o relatório final. Se `teacher_notes` estiver vazio, o sistema bloqueia a geração e abre aviso para preencher o parecer.
- Questões marcadas como `is_annulled=true` não bloqueiam mais a validação de classificação antes da geração do relatório; elas entram no relatório como anuladas.
- A dobra “Parecer EstudoTOP” da tela admin ganhou campos estruturados: número de questões, assuntos cobrados, nível de dificuldade geral de 1 a 5, alertas e texto livre. O botão “Montar parecer-base” consolida esses dados em `teacher_notes`; o botão “Gerar texto do parecer com IA” usa o fluxo existente de consolidação para corrigir gramática, dar tom profissional e preservar o estilo do professor.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: cards da seção **Assuntos cobrados na prova** ficam centralizados quando houver menos cards que colunas disponíveis.
- A lista de questões no relatório não exibe mais a etiqueta **Sem imagem**; apenas exibe **Com imagem** quando `has_image=true`.
- A dobra “O que foi cobrado dentro de cada assunto” deve somar os dados coletados automaticamente pela IA com os ajustes manuais feitos pelo professor em cada questão, incluindo assunto do banco, tópico de cobrança, `knowledge_points` e tags consolidadas. Não exibir parecer da questão como tag nessa dobra.

**Regra nova:** não permitir avanço para o relatório final sem parecer do professor. O parecer é parte editorial obrigatória do produto entregue ao aluno/cliente.

**Ajuste aplicado em 2026-06-06 — Parecer EstudoTOP natural e editável no relatório:**

- `app/admin/raio-x-provas/[id]/page-client.tsx`: o botão **Montar parecer-base** deixou de concatenar campos em formato de formulário. Agora monta parágrafos naturais contendo concurso/cargo/banca, quantidade de questões, questões anuladas, tópicos cobrados, nível de dificuldade, alertas e análise livre do professor. O comando padrão para a IA foi ajustado para gerar um **Parecer EstudoTOP** em texto corrido, profissional, com parágrafos curtos, preservando o estilo direto do professor e sem inventar dados.
- `app/admin/raio-x-provas/[id]/page-client.tsx`: após **Gerar parecer final com IA**, o texto retornado passa a atualizar também `teacher_notes`, além de `final_summary_text`, para que a tela do relatório final utilize a versão editorial revisada e não o formulário-base.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: a seção **Parecer EstudoTOP** agora renderiza o texto em parágrafos e permite edição direta na própria tela final do relatório. O botão **Editar parecer** abre um textarea inline; ao salvar, o texto é persistido em `teacher_notes`, `final_summary_text` e `summary_text`, garantindo que tela e PDF usem a versão revisada pelo professor.

**Regra permanente do Parecer EstudoTOP:** o relatório final não deve exibir campos estruturados crus como “Número de questões analisadas”, “Assuntos cobrados” e “Parecer livre do professor” em sequência corrida. Esses campos servem apenas como insumo. O texto final deve ser natural, editorial, com parágrafos, e deve poder ser revisado pelo professor na própria tela do relatório.

### Atualização Raio-X Relatório Final — 2026-06-06 — rodapé premium e parecer mais editorial

- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: o rodapé simples do relatório foi substituído por uma dobra final premium, com composição visual escura, destaque motivacional, pilares de orientação e uso de arte de coruja institucional por meio de `public/images/raio-x/owl-footer.png`.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: a renderização do **Parecer EstudoTOP** foi refinada para fonte menor, espaçamento mais harmônico e parágrafos preservados. O texto do parecer não deve ser achatado em parágrafo único quando houver quebras salvas no editor.
- `public/images/raio-x/owl-footer.png`: arte usada exclusivamente na dobra final/fechamento premium do relatório.

**Regra permanente:** o Parecer EstudoTOP deve preservar quebras de parágrafo digitadas ou geradas pela IA, usando fonte editorial confortável e sem transformar o texto em bloco único. O rodapé do relatório deve funcionar como fechamento motivacional/institucional, não como um card simples de data.


### Atualização Raio-X Relatório Final — 2026-06-06 — fechamento com coruja, cards ajustados e link público

- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: os cards da seção **Assuntos cobrados na prova** passaram a exibir quantidade de questões em uma linha e percentual da prova em outra linha, evitando quebras visuais feias como “40% da / prova”.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: a etiqueta **Fechamento estratégico** foi removida da dobra final, preservando apenas o texto motivacional e os pilares do fechamento.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: a dobra final foi ajustada para exibir a coruja institucional à esquerda, ocupando o espaço vazio e reforçando o fechamento visual do relatório.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: a barra superior do relatório removeu os botões **Exportar PDF** e **Regenerar**. O botão **Copiar link** agora copia a URL atual do relatório (`window.location.href`) para que o endereço possa ser compartilhado.
- `public/images/raio-x/owl-footer.png`: imagem oficial da coruja usada no fechamento premium do relatório final.

**Regra permanente:** na página final do relatório, o topo deve ser voltado para compartilhamento e revisão editorial, não para regeneração/exportação. O PDF não deve voltar para a barra superior dessa tela sem decisão explícita. Os cards de assunto devem priorizar legibilidade, com quantidade e percentual separados.

### Atualização Raio-X Admin — 2026-06-06 — fluxo operacional simplificado e geração única

- `app/admin/raio-x-provas/[id]/page-client.tsx`: a tela operacional do Raio-X foi simplificada para reduzir botões redundantes de geração/reprocessamento.
- Removido da barra superior o botão **Reanalisar prova**, evitando exposição constante de reprocessamento técnico no fluxo principal.
- Na aba de revisão, ao chegar à última questão:
  - se ainda não houver relatório/Raio-X inicial (`finalSummary` vazio), aparece **Gerar Raio-X inicial**;
  - se o Raio-X já tiver sido gerado, aparece apenas **Ver Raio-X final**.
- Na aba **Ver Raio-X final**, os botões **Regenerar relatório completo** e **Atualizar mapa de cobrança** foram removidos do cabeçalho do card editorial.
- A tela passou a comunicar que, depois da geração inicial, alterações salvas nas questões, classificações e Parecer EstudoTOP são refletidas automaticamente no Raio-X e no relatório final, sem necessidade de regeneração manual.
- O bloco final **Relatório final do Raio-X** agora segue fluxo único:
  - antes da primeira geração: exibe **Gerar Raio-X inicial**;
  - após a primeira geração: exibe apenas **Abrir relatório final** e status **Gerado uma vez**.

**Regra permanente:** o fluxo normal do Raio-X deve ter geração inicial única. Depois disso, dados objetivos do relatório devem ser derivados das questões/classificações/parecer salvos, e não de botões repetidos de regeneração. Reprocessamento técnico só deve ser reintroduzido em área avançada ou mediante pedido explícito.
### Atualizacao Banco de Questoes - uso em simulados no card - 2026-06-08

- `app/questoes/page.tsx`: o SELECT principal do Banco de Questoes passou a carregar `simulado_questions (id, status, order_number, simulados:simulado_id (id, title, status))` para cada questao listada.
- `app/questoes/page-client.tsx`: o card da questao passou a exibir, na parte inferior antes dos botoes, a secao **Uso em simulados** com contagem e chips clicaveis para `/simulados/[id]`.
- Regra de negocio: o relatorio mostra apenas vinculos atuais existentes em `simulado_questions`. Quando a questao e removida de um simulado, a API `DELETE /api/admin/simulados/[id]/questions` apaga a linha de vinculo e esse simulado deixa de aparecer automaticamente.
- Checklist de manutencao: ao alterar o fluxo de adicionar/remover questoes de simulados, validar que `/questoes` continua refletindo somente os vinculos ativos.

### Atualizacao Edicao de Simulados - enviar questao para outro simulado e indice de acertos - 2026-06-08

- `app/simulados/[id]/editar/page-client.tsx`: cada card de questao vinculada ao simulado ganhou acao lateral **Enviar para outro simulado**. A acao abre modal na propria pagina, lista os outros simulados e usa `POST /api/admin/simulados/[id]/questions` para vincular a questao ao destino sem remove-la do simulado atual.
- `app/simulados/[id]/editar/page.tsx`: a pagina passou a agregar `simulado_answers` por `question_id`, preenchendo `correct_count`, `wrong_count`, `total_answered_count` e `accuracy_rate` nas questoes carregadas.
- `app/simulados/types.ts`: `BankQuestion` passou a aceitar `wrong_count` junto das demais metricas de desempenho.
- Regra de negocio: o indice de acertos/erros pertence a questao do banco e considera respostas registradas em simulados por `question_id`, nao apenas o simulado atualmente aberto.
- Checklist de manutencao: ao mudar o salvamento de respostas em `simulado_answers`, validar se o indice em `/simulados/[id]/editar` e no seletor de questoes continua refletindo acertos e erros reais.

### Atualizacao Raio-X - deteccao preventiva de duplicidade no banco - 2026-06-08

- `app/admin/raio-x-provas/[id]/page.tsx`: a pagina de detalhe do Raio-X passa a carregar bancas ativas (`exam_boards`) e envia-las ao client para resolver o `exam_board_id` usado na checagem de duplicidade.
- `app/admin/raio-x-provas/[id]/page-client.tsx`: ao abrir a revisão, questões originais ainda não enviadas consultam `/api/admin/questions/check-duplicate` com enunciado, alternativas, banca e ano. Duplicatas bloqueantes recebem `is_duplicate=true`, `duplicate_type="database"` e dados de similaridade.
- `app/admin/raio-x-provas/types.ts`: `RaioXQuestion` ganhou metadados opcionais de duplicidade (`is_duplicate`, `duplicate_type`, `duplicate_message`, `duplicate_of`).
- Comportamento visual: questão já existente no banco exibe aviso no card, badge "Já existe no banco" e oculta **Publicar** e **Enviar para revisão**, mantendo apenas ações seguras como **Descartar** e **Variações**.
- Regra de negócio: a duplicidade considera questões já existentes em `questions` com qualquer status, reutilizando a regra do endpoint `check-duplicate` e espelhando o bloqueio do importador de questões.
- Checklist de manutenção: ao alterar `/api/admin/questions/check-duplicate`, `/api/admin/questions/import/save` ou o card do Raio-X, validar que duplicatas continuam bloqueando envio antes do clique e também quando retornadas pela API.

### Atualizacao Raio-X Relatorio Final - topicos em lista e sem parecer nas tags - 2026-06-08

- `app/admin/raio-x-provas/[id]/relatorio/page.tsx`: a consolidacao de tags do relatorio deixou de incluir `teacher_opinion`/Parecer do Professor em `preparedQuestions.tags` e `effectiveModules.tags`.
- `app/admin/raio-x-provas/[id]/relatorio/page-client.tsx`: a secao **O que foi cobrado dentro de cada assunto** usa `TopicTagList`, renderizando tags em lista vertical com setas e separadores.
- Regra de negocio: o Parecer do Professor pode alimentar o texto editorial do Parecer EstudoTOP, mas nao deve aparecer como tag/lista de topicos nos cards do mapa de cobranca.

### Atualizacao Raio-X - status revisado sem regenerar relatorio - 2026-06-08

- `app/admin/raio-x-provas/[id]/page-client.tsx`: quando as questoes ativas estao classificadas/revisadas, o salvamento pode marcar `exam_analyses.status` como `reviewed` sem chamar novamente a geracao do Raio-X.
- O botao **Ver Raio-X final** tambem tenta recuperar o status para **Revisada** se a analise estiver em `review_pending` e cumprir os criterios de revisao.
- Regra de negocio: editar questoes depois da primeira geracao nao deve obrigar regeneracao manual. Para sair de **Aguardando revisao**, basta salvar/abrir o Raio-X final com as questoes ativas tendo assunto do banco e sem status `detected`; questoes anuladas nao bloqueiam.

### Atualização Edição de Simulados — seletor de questões com interface dark premium e filtros do Banco de Questões — 2026-06-09

- `app/simulados/[id]/editar/page-client.tsx`: o modal **Selecionar questões** passou a usar interface dark premium no mesmo padrão visual do Banco de Questões/Jornadas, com fundo preto/azul profundo, grid sutil, card de filtros glassmorphism, cards de questões dark e botão principal em gradiente laranja.
- `app/simulados/[id]/editar/page-client.tsx`: os filtros do seletor de questões foram atualizados para seguir a regra mais recente do Banco de Questões: grid alinhado em colunas iguais, busca textual, disciplina, banca com múltipla seleção, assunto com múltipla seleção, dificuldade com múltipla seleção e ano com múltipla seleção.
- `app/simulados/[id]/editar/page-client.tsx`: criado filtro **Tipo de questão**, com opções `Assertiva / Certo e Errado` e `Alternativa / Múltipla escolha`. A detecção considera `question_type === "true_false"` e também alternativas com labels/textos `Certo` e `Errado`.
- `app/simulados/[id]/editar/page-client.tsx`: os contadores de Banca e Assunto no modal respeitam os demais filtros aplicados, espelhando a lógica em cascata do Banco de Questões.
- `app/simulados/[id]/editar/page.tsx`: a busca de questões publicadas deixou de usar limite artificial de 400 registros e passou a carregar páginas de 1000 até obter todo o banco publicado.
- Regra permanente: qualquer ajuste futuro em filtros do Banco de Questões que altere múltipla seleção, contadores, busca HTML ou tipo de questão deve ser revisado também no seletor de questões de `app/simulados/[id]/editar/page-client.tsx`.
- Checklist de manutenção: ao alterar o modal **Selecionar questões**, validar busca, disciplina, múltiplas bancas, múltiplos assuntos, múltiplos anos, múltiplas dificuldades, filtro de tipo, contadores e vínculo final via `POST /api/admin/simulados/[id]/questions`.

### Atualização Edição de Simulados — seletor de questões compacto, recolhível e com modelo — 2026-06-10

- `app/simulados/[id]/editar/page-client.tsx`: o modal **Selecionar questões** ganhou botão **Mostrar/Ocultar filtros**, permitindo recolher a área de filtros para economizar espaço vertical durante a seleção.
- `app/simulados/[id]/editar/page-client.tsx`: os cards de questões dentro desse modal foram compactados com menor raio, menor padding, fonte menor no enunciado e alternativas mais enxutas. Essa redução é exclusiva do seletor de questões do simulado; não altera o Banco de Questões nem Revisar Questões.
- `app/simulados/[id]/editar/page-client.tsx`: cada questão do seletor ganhou ação **Usar como modelo**, reaproveitando o fluxo já existente de criação manual por modelo. Ao acionar, o sistema fecha o seletor e abre o modal de criação de questão pré-preenchido com a questão escolhida, mantendo a regra de ajustar banca para Estudo TOP e ano atual quando o modelo for editado.
- `app/simulados/page-client.tsx`: a tela **Consultar Simulados** deixou de usar camadas decorativas `fixed` no fundo e passou a usar camadas `absolute`, impedindo que o fundo da página cubra visualmente a sidebar.
- `app/assuntos/page-client.tsx`: a tela **Assuntos** passou a usar uma função local segura de `normalizeDisplayName`, evitando erro de runtime quando o bundle/hot reload não expõe a função importada de `app/lib/utils/text.ts`.
- Regra permanente: no seletor de questões de simulado, alterações de layout compacto devem ser locais ao modal. Não reduzir fonte/espaçamento do Banco de Questões, Revisar Questões, Preview ou Execução do aluno sem pedido explícito.
- Checklist de manutenção: ao alterar o seletor de questões, testar recolher/expandir filtros, selecionar questão, usar questão como modelo, adicionar selecionadas ao simulado e manter a sidebar visível em `/simulados`.

### Atualização Edição de Simulados — "Usar como modelo" cria questão já publicada — 2026-06-11

- `app/simulados/[id]/editar/page-client.tsx` (`ManualQuestionModal.create`): a questão criada via "Usar como modelo" no seletor de questões do simulado agora é salva com `status: "published"` (antes era `"pending_review"`). A vinculação automática ao simulado em edição é mantida.

### Atualização Edição de Simulados — modal "Criar questão manualmente" mais largo e com comentário ao final — 2026-06-11

- `app/simulados/[id]/editar/page-client.tsx` (`ManualQuestionModal`): o modal passou de `max-w-4xl` para `max-w-6xl`.
- `app/simulados/[id]/editar/page-client.tsx` (`ManualQuestionModal`): o campo "Enunciado" ganhou `min-h-56` (maior que o padrão `min-h-32` do `PremiumInput` textarea).
- `app/simulados/[id]/editar/page-client.tsx` (`ManualQuestionModal`): o campo "Comentário do professor" foi movido para depois das alternativas, ficando ao final do formulário (antes ficava entre Enunciado e as alternativas).

### Atualização Edição de Simulados — filtros realmente recolhíveis, rolagem natural e nomes de assuntos — 2026-06-10

- `app/simulados/[id]/editar/page-client.tsx`: o modal **Selecionar questões** foi ajustado para rolagem natural do conteúdo completo. O cabeçalho, a barra de seleção, os filtros e os cards de questões agora rolam juntos; a área de filtros não fica fixa enquanto a lista de questões rola separadamente.
- `app/simulados/[id]/editar/page-client.tsx`: o botão **Mostrar/Ocultar filtros** passa a recolher a barra de filtros com um estado compacto visível, evitando ocupar espaço vertical durante a seleção.
- `app/simulados/[id]/editar/page-client.tsx`: mantida a compactação local da tela de seleção de questões, com espaçamentos e fontes menores apenas nesse modal.
- `app/simulados/[id]/editar/page-client.tsx`: os nomes dos assuntos exibidos em filtros, chips/tags de questão e distribuição por assunto usam normalização local segura, preservando conectivos em minúsculo, por exemplo `Internet e Redes de Computadores`.
- `app/assuntos/page-client.tsx`: a normalização visual local deixou de depender de importação de `normalizeEntityName` para evitar inconsistências de bundle/hot reload e garantir que o card fechado da página `/assuntos` exiba conectivos em minúsculo.
- Regra permanente: no seletor de questões de simulado, não usar lista interna com `overflow-y-auto` separada dos filtros quando o requisito for que filtros rolem junto com os cards. Se for necessário comportamento sticky no futuro, deve ser solicitado explicitamente.

### Atualização Edição de Simulados — dropdowns de filtros com foco automático e camada correta — 2026-06-10

- `app/simulados/[id]/editar/page-client.tsx`: os filtros multi-seleção do modal **Selecionar questões** agora focam automaticamente o campo de busca interno ao abrir o dropdown. O usuário pode clicar no filtro e começar a digitar imediatamente, sem precisar clicar novamente dentro do campo de busca.
- `app/simulados/[id]/editar/page-client.tsx`: os dropdowns de filtros receberam z-index local elevado enquanto abertos, e o card de filtros passou a ter camada própria acima da lista de questões. Isso evita que o dropdown passe por trás dos cards de questões ou dos botões do card.
- Regra permanente: filtros customizados dentro do seletor de questões de simulado devem seguir o padrão do Banco de Questões: abrir, focar a busca automaticamente, permitir digitação imediata e manter o menu acima dos cards.
- Checklist de manutenção: ao alterar `DarkMultiDropdown` ou `DarkDropdownShell`, testar Banca, Assunto, Dificuldade e Ano no modal **Selecionar questões**, verificando foco automático, click-outside, tecla Escape e sobreposição correta sobre os cards.


### Atualização — Banco de Questões / seletor de questões — filtros e busca pós-edição — 2026-06-11

- `app/questoes/page.tsx`: a busca textual (`q`) deixou de restringir a consulta server-side por `code/statement`. A página passa a carregar o conjunto completo do status atual e aplica a busca no client via `questionMatchesFilters`. Isso evita o bug em que, após editar/salvar uma questão filtrada por código, uma nova busca só encontrava a questão depois de atualizar manualmente a página.
- Regra permanente: em `/questoes`, a URL pode preservar `q`, mas a base local de `questions` não deve virar apenas o subconjunto da busca anterior. A busca textual deve operar sobre a lista completa carregada para o status atual.
- `app/simulados/[id]/editar/page-client.tsx`: o card de filtros do modal **Selecionar questões** foi padronizado visualmente com o Banco de Questões: labels, tracking, cores, bordas, hover/focus, menu dos dropdowns e ordem da primeira linha (`Buscar questão`, `Disciplina`, `Assuntos`, `Banca`). A lógica de filtros não foi alterada neste ajuste.
- Checklist de manutenção: ao alterar classes visuais dos filtros de `/questoes`, revisar também o modal **Selecionar questões** em `/simulados/[id]/editar` para evitar desalinhamento de fonte, cor, label e estados de foco/hover.

### Atualizacao Seguranca Admin API - protecao de rotas administrativas - 2026-07-10

- `lib/server/authGuard.ts` permanece como fonte oficial de autenticacao administrativa para APIs via `requireAdmin(request)`. O helper exige token `Bearer`, valida o usuario no Supabase Auth, consulta `profiles` com `role = "admin"` e `is_active = true`, retornando `401` para ausencia/token invalido e `403` para perfil sem permissao.
- `proxy.ts` nao protege rotas `/api/**`; toda rota administrativa em `app/api/admin/**` deve chamar `requireAdmin` diretamente ou por helper intermediario antes de usar `createSupabaseAdminClient`, `supabase.auth.admin` ou qualquer operacao privilegiada.
- `app/api/admin/students/create/route.ts` e `app/api/admin/students/[id]/route.ts` agora exigem `requireAdmin` antes de ler payload, criar/editar aluno ou acionar operacoes `supabase.auth.admin`.
- `app/api/admin/jornadas/[id]/students/route.ts`, `app/api/admin/jornadas/[id]/students/[studentId]/route.ts` e `app/api/admin/jornadas/[id]/simulados/reorder/route.ts` agora exigem `requireAdmin` antes de matricula, cancelamento/pausa/reativacao/extensao e reordenacao administrativa.
- `lib/logging/admin-log-query.ts` agora aplica `requireAdmin` dentro de `listLogs`, protegendo os endpoints segmentados `app/api/admin/logs/activity`, `errors`, `security` e `sessions`.
- `app/api/admin/jornadas/release-job/route.ts` permanece como endpoint tecnico/cron protegido por `CRON_SECRET` via `verifyCronSecret`, com comparacao em tempo constante. Nao misturar esse fluxo com sessao de admin sem decisao explicita.

### Atualizacao Seguranca Student/Auth API - isolamento de aluno e primeiro acesso - 2026-07-10

- `lib/server/supabaseStudentAuth.ts` permanece como fonte oficial de autenticacao das APIs do aluno via `getStudentFromRequest(request)`. O helper exige token `Bearer`, valida o usuario no Supabase Auth e resolve o aluno pela tabela `students`.
- O helper agora rejeita alunos com `status = "pending"` ou `status = "blocked"` nas APIs `app/api/student/**`. `pending` fica restrito aos fluxos de cadastro/primeiro acesso/liberacao; `blocked` nao acessa conteudo protegido.
- `app/api/auth/complete-password-change/route.ts` agora valida que o usuario autenticado e um perfil `student`, possui `must_change_password = true`, existe em `students` e nao esta `blocked` antes de ativar perfil/aluno. A rota nao deve ser usada para reativar conta fora do fluxo de troca obrigatoria.
- `app/api/student/simulados/[id]/attempts/route.ts` agora usa `assertStudentCanStartSimulado` antes de criar ou retomar tentativa, garantindo que simulado vinculado a Jornada respeite matricula ativa, expiracao e status liberado mesmo quando o cliente omite `?jornada=...`.
- `app/api/student/simulados/[id]/attempts/[attemptId]/behavior/route.ts` valida que `simulado_question_id` informado em evento `scissors_used` pertence ao `question_order` da propria tentativa antes de persistir o uso.

## 20. TOPCOINS — EXIBIÇÃO E EXPLICAÇÃO AO ALUNO

**Regra de cálculo:** `app/lib/gamification/topcoins.ts` é a fonte única. O aluno parte de zero e ganha `correct_count × multiplicador`: cada acerto vale 4 TopCoins na primeira tentativa, 2 na segunda e 1 da terceira em diante. O máximo informado antes da prova é `total_questions × multiplicador`; erros e questões em branco não geram moedas e não são usados como desconto.

**Componente informativo compartilhado:** `TopCoinValueInfo`, exportado por `app/components/gamification/TopCoinRewardModal.tsx`, exibe a pilha de moedas, o valor calculado e abre um `PremiumModal` explicando a moeda universal, a regra de ganho e as futuras vantagens na plataforma. O modal é montado por portal diretamente em `document.body`, fora da árvore e dos limites visuais do card de simulado; o clique no informativo não aciona a navegação do card.

**Telas:**

- `/meus-simulados`: todos os cards exibem o valor de TopCoins; quando ainda há tentativa, usa a próxima tentativa, e quando o limite terminou mantém a última tentativa contabilizada como referência.
- `/meus-simulados` considera apenas matrículas de Jornada ativas e ainda válidas; simulados ligados exclusivamente a matrículas canceladas ou expiradas não aparecem nem concedem acesso. Ao concluir uma tentativa válida, o vínculo correspondente em `student_jornada_simulados` é sincronizado para `completed`. O `release-job` também consulta `simulado_attempts` como fonte de verdade para reparar vínculos históricos desatualizados antes de avaliar a liberação seguinte.
- `/minhas-jornadas/[id]`: todos os cards de simulados exibem o mesmo componente e a mesma regra.
- `/meus-simulados/[id]`: o aviso anterior ao início é clicável e abre a explicação compartilhada.
- `/extrato-topcoins`: o hero explica o conceito, os fatores do cálculo e o uso futuro dos TopCoins.

**Segurança:** a informação é calculada a partir dos dados já autorizados das APIs do aluno; clicar no componente não chama API nem altera saldo, tentativa ou resultado.

## 23. REFINAMENTOS DE INTERFACE E HISTÓRICO DE E-MAILS — 2026-07-18

- **Login:** `app/login/page.tsx` possui botão acessível `Eye`/`EyeOff` no campo de senha. A revelação dura no máximo 10 segundos, pode ser encerrada antes por novo clique e o timer é limpo ao desmontar a tela. A autenticação e o valor enviado ao Supabase não foram alterados.
- **Header do aluno:** `app/components/Header.tsx` não exibe mais a seta ao lado do nome e o bloco de identificação deixou de ter semântica de botão enquanto não existir menu associado.
- **Resultado:** o subtítulo de `/meus-simulados/[id]/resultado` usa exatamente `Tentativa concluída`.
- **Ajuda da Coruja:** nos formulários de criação e edição, o campo de limite e a sugestão ficam dentro do mesmo card do toggle, em uma área interna discreta. O `PremiumInput` usa o modo opcional `premiumStepper`, que remove os controles numéricos nativos do navegador e oferece setas próprias integradas, acessíveis e coerentes com o tema escuro. Regra, validação e persistência permanecem as descritas na seção da Ajuda da Coruja.
- **Central de e-mails do aluno:** o modal **Reenvio de E-mails** em `/admin/alunos/[id]` possui as abas **E-mails** e **Histórico**. A linha do tempo é montada no Server Component, após `requireAdminPage`, usando registros reais de `student_activity_log`, `admin_audit_logs` e timestamps persistidos em `students`, `student_jornadas` e `student_jornada_simulados`, em ordem cronológica do primeiro envio ao mais recente. Registros consolidados não são contados como múltiplos e-mails. O histórico indica envio/tentativa registrada pelo sistema, não abertura pelo destinatário; nenhuma consulta direta ao Resend foi adicionada.

## 24. APRESENTAÇÃO INICIAL DOS RECURSOS DA PROVA — 2026-07-18

- **Tela:** `app/meus-simulados/[id]/page-client.tsx`, componente local `SimuladoResourcesIntroModal`.
- Após a criação confirmada de uma nova tentativa, a execução abre um modal bloqueante e responsivo com o título **Antes de começar: conheça seus recursos**. A composição reproduz a tela da prova em HTML/CSS e indica, com hotspots numerados e linhas vetoriais, onde ficam Tesoura, Ajuda da Coruja e Caderno.
- Os textos explicam que a Tesoura elimina alternativas apenas visualmente, que a Ajuda da Coruja aparece quando disponível e que o Caderno registra observações, dúvidas e estratégias. A Ajuda da Coruja permanece apresentada mesmo quando estiver desabilitada naquele simulado, sem prometer disponibilidade.
- O exemplo da Tesoura reproduz os dois estados reais da alternativa: controle circular exibido antes da letra durante hover/foco e alternativa já eliminada com tesoura vermelha e texto riscado. A orientação informa que o aluno deve posicionar o mouse antes da letra e clicar na tesoura que aparecer.
- Os três callouts usam curvas SVG sólidas com gradiente, contorno branco, glow discreto e ponta de seta; cada trajetória termina diretamente na tesoura, na coruja ou no ícone do Caderno. A entrada do modal usa uma sequência de aproximação central com overshoot controlado e clarão laranja, desativada por `prefers-reduced-motion`.
- Em 1366px, os marcadores 2 e 3 permanecem dentro da área segura da ilustração: seus centros ficam alinhados ao início das respectivas curvas, sem offsets negativos que permitam corte nas bordas inferior ou direita.
- O modal não fecha por clique no fundo nem por Escape. O foco inicial vai para **Entendi, iniciar simulado**, e a preferência `prefers-reduced-motion` é respeitada.
- A exibição é controlada por tentativa no `sessionStorage`, com a chave `estudotop:simulado:{simuladoId}:attempt:{attemptId}:resources-intro-seen`. A chave é gravada somente ao confirmar o início. Retomadas na mesma sessão do navegador não reabrem a apresentação; como não há persistência no servidor, uma nova sessão pode apresentar novamente o tutorial de uma tentativa ainda em andamento.
- O cronômetro oficial não é pausado: a tentativa e seu `expires_at` já existem no servidor quando o modal aparece, portanto a contagem local permanece sincronizada com a fonte de verdade. O tempo de resposta da primeira questão e a chamada de 10 segundos da Coruja começam após o fechamento do modal.
- Não foram alterados banco, migrations, APIs, submit, respostas, timer oficial, anti-cheat, TopCoins, resultado, regras funcionais da Tesoura/Coruja/Caderno ou regras de Jornada.

## 25. TICKETS DE AJUDA — RECONCILIAÇÃO 2026-08-17

**Fluxo do aluno:** `app/components/HelpCenterModal.tsx` é aberto pelo item **Ajuda** do `Header`, via estado mantido no `AppShell`. O aluno escolhe um motivo, escreve até 2.000 caracteres e envia sem mudar de rota. `GET/POST /api/student/help-messages` e `POST /api/student/help-messages/mark-seen` usam `getStudentFromRequest`; o `student_id` sempre é derivado no servidor.

**Proteção anti-spam:** o cliente executa reCAPTCHA v3 com a ação `help_ticket_submit`; `lib/server/recaptcha.ts` valida token, ação e pontuação no servidor. Variáveis: `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` e `RECAPTCHA_SECRET_KEY`. Falha ou ausência da validação impede a gravação. Essa action preserva o threshold padrão `0.5`.

**Fluxo administrativo:** `/admin/ajuda` apresenta **Tickets de Ajuda**, abas por status e filtro por motivo. `GET /api/admin/help-messages` e `PATCH /api/admin/help-messages/[id]` exigem `requireAdmin`. A resposta aceita no máximo 5.000 caracteres, usa o admin autenticado como `replied_by` e só altera ticket ainda aberto. O badge de `app/components/Sidebar.tsx` consulta essa API protegida; não lê a tabela diretamente no navegador.

**Banco:** `public.student_help_messages` guarda motivo, mensagem, status, resposta, autor da resposta e reconhecimento pelo aluno. A migration consolidada `supabase/migrations/20260817183516_reconcile_help_tickets.sql` cria ou reconcilia a estrutura de modo idempotente e preserva `contact_reason = null` nos tickets históricos. RLS permanece habilitado e `anon`/`authenticated` não recebem grants diretos; o acesso ocorre pelas APIs autenticadas do servidor.

**Estado operacional:** o banco consultado em 2026-08-17 retornou `PGRST205` porque a tabela não existia no schema cache. A migration foi executada pelo responsável em 2026-08-18, conforme confirmação registrada no fechamento, e as variáveis de reCAPTCHA foram configuradas nos ambientes local e Vercel Production. A homologação online do fluxo completo permanece como etapa pós-push.

### 25.1 Evolução para conversa contínua — 2026-08-18

- `student_help_messages` permanece como cabeçalho do ticket. A migration `20260818071017_evolve_student_help_tickets.sql` acrescenta `ticket_number`, `admin_seen_at`, fechamento, nota interna e contexto técnico, além das tabelas filhas `student_help_ticket_messages` (conversa) e `student_help_ticket_events` (timeline). O número é gerado no PostgreSQL por sequence/trigger para garantir unicidade sob concorrência.
- Aluno: `GET/POST /api/student/help-messages` lista resumos e abre ticket; `GET/POST /api/student/help-messages/[id]` carrega/continua somente ticket próprio; `mark-seen` reconhece um ticket específico. reCAPTCHA permanece exclusivo da abertura.
- Admin: `GET /api/admin/help-messages` entrega somente resumos, busca/filtros, contagens e paginação de 25. `GET/PATCH /api/admin/help-messages/[id]` carrega detalhe, responde, salva nota, encerra ou reabre. `PATCH .../[id]/messages/[messageId]` edita somente resposta administrativa e registra auditoria.
- Interface: `HelpCenterModal` é claro e compacto; `/admin/ajuda` permanece dark premium e abre conversa, dados do aluno, contexto técnico e timeline sob demanda. O badge no `Sidebar` e a bolinha da fila indicam tickets novos para o admin por `admin_seen_at = null`.
- Segurança: `student_id` e autores são derivados no servidor; ownership, status fechado e autoria administrativa são revalidados nas APIs. As tabelas novas usam RLS sem grants para `anon`/`authenticated`.
- A migration desta evolução não foi executada pelo agente durante a Sprint. Em 2026-08-18, a estrutura correspondente já estava disponível no banco operacional; permanece necessária a homologação ponta a ponta.

**Indicadores e filtros (2026-08-18):** `Header.tsx` usa `hasUnseenHelpReply` para marcar o próprio ícone **Ajuda** quando o aluno possui resposta não vista. A API administrativa expõe `counts.new` para tickets `open` com `admin_seen_at = null`; o badge protegido em `Sidebar.tsx` usa essa contagem e é atualizado ao abrir um detalhe. Os filtros Motivo e Período de `/admin/ajuda` usam dropdowns dark premium em vez de `<select>` nativo.

**Atualização automática do alerta (2026-08-18):** o `AppShell` consulta respostas não lidas na entrada, em mudanças de rota, a cada 30 segundos e quando a aba recupera foco ou visibilidade. Assim, uma resposta enviada enquanto o aluno está conectado atualiza o ícone **Ajuda** sem recarregar a página.

## 23. Rastreamento do vídeo de correção

- `lib/correction-video.ts`: fonte única do limiar de 20%, normalização da identidade do vídeo e união/cálculo dos intervalos assistidos.
- `app/meus-simulados/[id]/resultado/CorrectionVideoPlayer.tsx`: telemetria invisível do player HTML5, YouTube e Vimeo; acumula somente reprodução contínua e envia lotes a cada 10 segundos, pausa ou saída.
- `POST /api/student/simulados/[id]/correction-video-progress`: rota autenticada que valida aluno, simulado, tentativa concluída, duração e intervalos antes de persistir a cobertura do vídeo atual.
- `student_correction_video_progress`: progresso cumulativo por `student_id + simulado_id + video_identity`; o marco `completed_threshold_at` é permanente para aquela identidade.
- `/admin/alunos/[id]`: carrega todos os progressos do aluno em uma consulta única e exibe **Assistiu**, **Não assistiu** ou **-** em cada simulado de **Atividades atribuídas**.
- Provedores rastreáveis: HTML5 direto, YouTube e Vimeo. Loom, Google Drive e iframe genérico são exibidos sem gerar evidência de visualização.
- **Estado operacional:** a migration `20260818153000_create_correction_video_progress.sql` foi executada manualmente pelo responsável no Supabase operacional em 2026-08-18. A API limita o crédito inicial, compara novos segundos com o tempo transcorrido entre registros e rejeita frequência incompatível, reduzindo fabricação acelerada de cobertura.

## 24. Meu Perfil do aluno

- **Rota:** `/meu-perfil`, com `page.tsx` Server Component e interação isolada em `page-client.tsx`, integrada ao shell claro da área do aluno.
- **Acesso:** o avatar/nome no header desktop, o ícone de perfil no header compacto e a opção **Meu Perfil** no menu lateral expansível do aluno levam à página. Nenhum desses acessos expõe dados administrativos.
- **Dados:** `GET/PATCH /api/student/profile` deriva o aluno exclusivamente do token, retorna identidade, interesses e resumos simples de trajetória/Jornadas, e permite alterar somente nome, telefone e interesses. O quadro de dados pessoais inicia em leitura e só exibe os campos editáveis após acionamento do lápis; e-mail e CPF permanecem somente leitura.
- **Avatar:** `/meu-perfil` oferece um catálogo local com 128 ilustrações, ordenado com 90 corujas EstudoTOP estilizadas e 38 pessoas diversas; escolher uma ilustração altera apenas a seleção temporária do modal, e a persistência ocorre somente em **Salvar avatar**. `PATCH /api/profile/avatar` aceita somente identificadores da lista controlada pelo servidor, persiste em `students.avatar_url` e sincroniza `profiles.avatar_url` quando a coluna está disponível; o `AuthContext` recupera o avatar do aluno no cenário legado. O `POST` de upload existente permanece disponível para os pontos legados, e `DELETE` remove a referência do próprio perfil e tenta apagar somente objetos cujo caminho pertence ao usuário autenticado.
- **Conta e interesses:** a troca direta de e-mail não existe; a página encerra a sessão antes de encaminhar à recuperação segura de senha. O catálogo padronizado de interesses é formado automaticamente pelos valores distintos de `questions.orgao`; a busca permite selecionar esses valores ou manter um texto personalizado apenas em `students.desired_contests`, sem inseri-lo em tabelas de catálogo. Valores históricos e personalizados são preservados até desseleção explícita.
- **Composição visual:** a página mantém os núcleos funcionais de identidade, dados pessoais, segurança da conta e interesses. Os painéis de trajetória/Simulados, Jornadas, Preferências, Privacidade e suporte foram retirados desta tela; a Central de Ajuda continua acessível pelo header do aluno.

## 25. Evento de Simulado

- **Fonte funcional:** `docs/Sprint-evento-de-simulado.md`. O Evento é contexto coletivo de um único Simulado; não cria outro motor de prova, resultado ou TopCoins.
- **Banco:** migration `20260820120000_create_simulado_events.sql` cria `professors`, `simulado_events`, `simulado_event_professors`, `simulado_event_participants` e `simulado_event_join_intents`; amplia `profiles.role` com `professor`, registra origem no aluno e acrescenta contexto explícito à tentativa.
- **Admin:** `/admin/eventos` e `/admin/eventos/[id]`; APIs `GET/POST /api/admin/events`, `GET/PATCH/DELETE /api/admin/events/[id]`, além de `/admin/professores` e `GET/POST /api/admin/professors`. Criação e edição usam seleção pesquisável dark de Simulado e mantêm início, término e duração sincronizados: alterar o término recalcula a duração, enquanto alterar a duração ou o início recalcula o término. A API confirma novamente a coerência temporal e impede a troca de Simulado quando já existe tentativa real em andamento ou concluída. O gerenciamento copia a URL canônica de cadastro baseada exclusivamente em `NEXT_PUBLIC_APP_URL`; localhost é rejeitado e nunca é usado como origem do link compartilhável.
- **Professores no Evento:** criação e edição permitem selecionar zero, um ou vários professores oficiais. O backend valida todos os UUIDs e aplica inclusões antes de remoções; o acesso do professor continua derivado exclusivamente de `simulado_event_professors`.
- **Atribuição de professores na edição do Evento (2026-09-03):** `app/admin/eventos/[id]/page-client.tsx` substituiu a grade fixa de checkboxes por `ProfessorAssignmentPicker.tsx` — campo de busca por nome/e-mail (case-insensitive) com resultados pesquisáveis e professores selecionados exibidos como chips removíveis. A seleção permanece só local (estado do formulário) até o clique em "Salvar alterações", no mesmo submit dos demais campos do Evento — sem autosave e sem endpoint próprio. Backend, guards e regra de professor inativo (permanece visível apenas se já atribuído; não pode ser atribuído novamente) inalterados. A tela de criação (`/admin/eventos`, listagem) mantém a grade de checkboxes original — fora do escopo desta melhoria.
- **Reabertura:** Evento encerrado pode ser reaberto somente pelo Admin mediante novo término futuro. Participantes, atribuições, tentativas, resultados, liberações e política de resultados são preservados.
- **Professor:** `/professor/eventos`, `/professor/eventos/[id]` e preview isolado; APIs `/api/professor/events` e `/api/professor/events/[id]`. O guard exige role ativa e atribuição ao Evento, bloqueando IDOR por URL.
- **Modo aula do Professor:** o segundo painel da dashboard usa o `QuestionDisplayCard` oficial para apresentar rich text, imagens, múltipla escolha e Certo/Errado. A questão abre virgem; revelar/ocultar dados é estado exclusivamente local. A API entrega agregados calculados no servidor por tentativa representativa do Evento atual, com distribuição por alternativa, acertos, erros, brancos concluídos e tempo médio. Navegar sempre volta ao estado virgem e o polling existente de dez segundos atualiza a mesma estrutura sem criar listeners adicionais.
- **Participantes na dashboard do Professor:** o terceiro painel exibe somente nome, e-mail e dados pedagógicos do Evento autorizado. A API recorta tentativas por `event_id` e exclui preview; usa `representative_attempt_id` para início, conclusão, tempo e resultado oficial, enquanto a quantidade considera todas as tentativas reais daquele aluno no Evento. Resultado calculado é visível ao Professor mesmo bloqueado, com a liberação indicada separadamente por `result_released_at`. Busca, filtro e paginação local configurável evitam uma árvore visual excessiva, reutilizando o polling central de dez segundos.
- **Apresentação dos Participantes:** a tabela localizada no dashboard usa largura mínima de `1180px` com overflow horizontal seguro, avatar por iniciais, destaque do primeiro lugar, badges semânticos, tempo `HH:MM:SS.mmm`, estado vazio e paginação configurável em 10, 25 ou 50 registros. Busca, filtros, ranking e origem dos dados permanecem inalterados.
- **Modal do participante:** implementação localizada no `page-client.tsx`, aberta pelo botão **Ver**, exibe posição, nota, acertos, erros, brancos, tempo, tentativa oficial e situação em grade 4×2. Tem `role="dialog"`, identificação acessível, foco inicial no fechamento e suporte a Escape; não modifica o `PremiumModal` compartilhado.
- **Fechamento operacional:** Eventos sem Simulado permanecem em preparação e não podem iniciar nem abrir tentativas. Tentativas válidas já iniciadas podem ser retomadas após o fechamento, sem permitir novas. Pré-eventos do aluno e professor possuem contagem regressiva e atualização automática.
- **Presença e visão geral:** heartbeat estudantil a cada 30 segundos reutiliza `user_sessions`; uma janela de 90 segundos alimenta inscritos online. Métricas agregadas usam somente a tentativa representativa do Evento.
- **Arquivo histórico:** Eventos arquivados ficam organizados no histórico do professor e em modo somente leitura no Admin e nas APIs; duplicação permanece permitida.
- **Presença autenticada:** `POST /api/student/events/[id]/heartbeat` não aceita identidade no payload; deriva o aluno do Bearer, valida a participação e reutiliza `user_sessions`. Intervalo do cliente: 30 segundos; janela online: 90 segundos.
- **Ingresso sem enumeração:** a solicitação pública exige reCAPTCHA v3 com action `event_join_request` e threshold específico `0.3`, mantendo `success = true`, score presente e action exata como requisitos obrigatórios. A resposta permanece neutra. Um link opaco de confirmação comprova posse do e-mail antes de o sistema decidir entre login/recuperação e cadastro. O contexto permanece em cookie `HttpOnly` até o vínculo definitivo.
- **Controle de intenções:** cooldown de 60 segundos e índice único parcial por Evento/e-mail impedem spam simples e múltiplas intenções pendentes concorrentes. Migration: `20260820170000_limit_event_join_intents.sql`.
- **Reentrada com intenção pendente (2026-08-28):** `POST /api/events/[slug]` responde explicitamente `confirmation_email_sent` quando o Resend confirma um novo envio e `confirmation_pending` quando uma solicitação válida está em cooldown ou vence uma corrida concorrente. Em `/evento/[slug]`, **Continuar** é um submit real; o clique sempre entra na rotina e, se o reCAPTCHA ainda não estiver disponível, apresenta erro explícito em vez de manter um botão silenciosamente desabilitado. O cliente reconhece ambos os estados de sucesso e abre **Confira seu e-mail**, preservando cooldown, anti-enumeração, reenvio e troca de e-mail.
- **reCAPTCHA em desenvolvimento local:** `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` e `RECAPTCHA_SECRET_KEY` continuam obrigatórias. A chave usada no localhost deve autorizar explicitamente o domínio `localhost` no console do Google; recomenda-se uma chave separada para desenvolvimento. Não desabilitar validação de domínio nem criar bypass de captcha no código.
- **Cooldown baseado em envio confirmado (2026-08-22):** em `POST /api/events/[slug]`, a intent é gravada em `simulado_event_join_intents` **antes** do Resend ser chamado (delete da anterior + insert) — grava-la depois do envio abriria uma corrida real entre "e-mail entregue/clicado" e "token persistido no banco", fazendo `/confirm` rejeitar como inválido um link que na verdade tinha sido enviado com sucesso (corrigido no mesmo dia, ver abaixo). Se o Resend falhar depois do insert, a intent é invalidada no mesmo instante via `UPDATE` de `expires_at` para o passado — nunca por `DELETE` sem verificação de erro. Isso garante que uma intent só tem `expires_at` no futuro quando o Resend de fato confirmou o envio para ela, eliminando a janela em que uma falha silenciosa do provedor deixava uma intent "fantasma" fazendo o cooldown de 60s responder sucesso sem reenviar nada. Mensagem do cooldown real informa explicitamente o tempo restante, distinta da mensagem de sucesso. A exclusão de aluno (`app/api/admin/students/[id]/route.ts` e `.../hard-delete/route.ts`) passou a remover as intents **não consumidas** do e-mail excluído (intents consumidas são preservadas como histórico de auditoria, sem risco de bloquear recadastro).
- **Aluno:** link `/evento/[slug]`, intenção persistente via cookie `HttpOnly` e hash server-side, vínculo idempotente por `(event_id, student_id)`, `/meus-eventos` e `/meus-eventos/[id]`.
- **Detalhe do Evento e regra de foco (correção 2026-08-23):** `GET /api/student/events/[id]` nunca selecionou `simulados.focus_violation_limit` corretamente — essa coluna nunca existiu em `simulados`; a query falhava e o erro do Supabase era descartado e tratado como "sem participação" (404 incorreto). Corrigido: a query não referencia mais essa coluna; `error` da consulta é capturado e logado via `logSystemError` (`source: "api.student.events.detail"`), respondendo 500 genérico — 404 ("Evento não encontrado para sua conta.") só ocorre quando a query teve sucesso e não há participação real. A regra oficial e fixa de controle de foco (`simulado_attempts.focus_violation_count >= 3` desclassifica a tentativa) foi extraída para `FOCUS_VIOLATION_LIMIT` em `lib/simulado-focus-violation.ts`, usada pelas rotas `.../attempts/[attemptId]/focus-violation` e `.../attempts/[attemptId]` (que já aplicavam `>= 3` de forma duplicada) e pelo texto exibido em `/meus-eventos/[id]`.
- **Tentativas:** `simulado_attempts.attempt_context`, `event_id`, `event_participant_id` e `is_preview` identificam a origem sem inferir pelo Simulado. O Evento bloqueia apenas novos inícios após o encerramento; tentativas existentes continuam.
- **Identidade contextual das execuções (2026-08-25):** `lib/server/studentAssertions.ts#getContextualSimuladoAttempts` é a fonte única de ativa/usadas/restantes/histórico na abertura e criação. Avulso usa `attempt_context='standalone'`; Jornada usa `student_jornada_simulado_id`; Evento usa `event_id + event_participant_id`. O mesmo Simulado pode aparecer em várias Jornadas/Eventos com vidas independentes. A migration `20260825080000_contextualize_simulado_attempts.sql` substitui o índice global de tentativa ativa por índices contextuais.
- **Resultados e TopCoins:** o resultado sempre é calculado. `result_released_at` é individual e definitivo; APIs de resultado e histórico não entregam dados bloqueados. A sincronização de TopCoins ignora tentativas de Evento ainda não liberadas.
- **Detalhes do resultado de Evento (2026-08-25):** após `result_released_at`, `GET /api/student/simulados/[id]/resultado` entrega o mesmo payload completo usado por Jornada/avulso (`result`, `subjects`, `gabarito`, comportamento e revisão). A tentativa contextual é resolvida pelo participante, com prioridade para a representativa concluída; o conteúdo histórico usa `attempt.simulado_id`, não o Simulado atualmente vinculado ao Evento. A liberação explícita do Evento prevalece sobre `show_answer_key_on_finish` apenas nesse contexto.
- **E-mail de resultado:** toda transição pendente → liberada passa pelo helper idempotente `releasePendingEventResults`, que sincroniza TopCoins, envia o e-mail institucional e registra `result_release_email_sent_at` ou `result_release_email_error` sem desfazer a liberação em caso de falha do Resend.
- **Cadastro de professor:** Auth, perfil e professor são criados sequencialmente com `profiles.is_active = false` até a conclusão. Falhas acionam compensação em ordem de dependência; falha de compensação é registrada como crítica e não deixa perfil ativo utilizável. Cadastros incompletos marcados no metadata do Auth podem ser retomados com segurança.
- **Tempo:** estado efetivo é derivado por `starts_at`, `ends_at`, `started_at` e status persistido, sempre apresentado como horário de Brasília. Não depende de cron para abrir ou encerrar efetivamente.
- **Operação:** a migration foi executada manualmente pelo responsável no banco operacional em 2026-08-20.
- **Duas camadas de rota pública:** além da lista de rotas públicas do `app/components/AppShell.tsx` (cliente), o `proxy.ts` (raiz do projeto, equivalente ao `middleware.ts` desta versão do Next.js) mantém sua própria lista e roda antes de qualquer página. `/evento/` foi adicionada a `proxy.ts` em 2026-08-21 — uma rota só é efetivamente pública quando presente nas duas listas.
- **Cadastro por Evento com dois e-mails:** o aluno novo recebe apenas o e-mail de continuação (`eventContinueRegistrationTemplate`, `lib/email/studentRegistrationTemplates.ts`) e o e-mail de código (`publicRegistrationCodeTemplate`), ambos construídos com o `shell()` oficial exportado de `app/lib/email/jornadaEmailTemplates.ts` — o mesmo usado pela matrícula/liberação de Jornada (fundo claro, cabeçalho navy, eyebrow laranja). Não existe mais um terceiro e-mail de criação de senha para este fluxo.
- **Senha na própria tela:** após o código correto, `POST /api/auth/confirm-registration` cria um token de `student_registration_confirmations` (`purpose: "first_access"`) e devolve o token bruto direto na resposta, sem enviar e-mail. `/cadastro` mostra a etapa "Crie sua senha" e envia esse token para `POST /api/auth/first-access` (endpoint já existente, reaproveitado sem alteração), aplicando a mesma `lib/auth/passwordPolicy.ts` de todo o sistema.
- **Recuperação garantida:** `students.approved_at` é preenchido no momento da criação da conta por Evento, para que `POST /api/auth/forgot-password` funcione mesmo que o aluno feche o navegador antes de criar a senha inicial.
- **Tela pós-e-mail clara:** `/evento/[slug]` alterna para um cartão de fundo claro depois do envio do e-mail de continuação, com e-mail parcialmente mascarado (`m***@dominio.com`), aviso sobre Spam/Promoções e ações de reenviar/trocar e-mail — mantendo o restante da página no visual escuro premium.
- **Menu condicional para aluno exclusivamente de Evento (2026-08-21, revisado 2026-08-22):** `GET /api/student/nav-access` deriva dinamicamente `has_jornadas` (existe `student_jornadas` com `status != 'cancelled'`), `has_event_origin` (`students.origin_event_id is not null`, usado só como proxy da visibilidade do menu "Simulados") e `has_events` (participação real — `count(simulado_event_participants) > 0` para o aluno, não a origem de cadastro) — sem gravar nenhuma flag nova. `AuthContext` busca essa rota uma única vez por sessão de aluno e expõe `studentNavAccess` via `useAuth()`, fonte única consumida por `Header.tsx` (menu superior), `Sidebar.tsx` (menu lateral/hambúrguer) e `AppShell.tsx` — as três funções de decisão vivem em `lib/student-nav.ts` (`isEventOnlyStudent()`, `studentHomePath()`), evitando lógica duplicada/divergente entre os componentes. Item "Jornadas" só aparece com `hasJornadas`; item "Simulados" só aparece sem `hasEventOrigin` (os dois são independentes — Jornada não concede acesso ao módulo geral de Simulados). "Meus Eventos"/"Eventos" (lateral e, desde 2026-08-22, também no menu superior) aparece só com `hasEvents` real — o `Sidebar.tsx` deixou de fazer uma consulta própria a `/api/student/events` só para essa checagem.
- **Home contextual e tutorial das Corujas (2026-08-21, revisado 2026-08-22 e 2026-08-23):** aluno "somente Evento" — `isEventOnlyStudent()`: `hasEvents && !hasJornadas && hasEventOrigin` — tem `/meus-eventos` como home (`studentHomePath()`), usada no redirect pós-login do `AppShell.tsx` (rota pública → home por role), no fallback de rota do aluno fora da lista permitida, no destino de "Meu Painel"/logo no menu superior, e também em `app/login/page.tsx` — que tem sua própria decisão de destino pós-`signInWithPassword` (via `GET /api/student/nav-access`), independente do `AppShell`, corrigida em 2026-08-23 para não usar mais `/aluno` fixo quando não há intenção de ingresso em Evento pendente. O redirect pós-login aguarda `studentNavAccess` resolver (com timeout de segurança de 4s) antes de decidir, para nunca mostrar `/aluno` e depois trocar para `/meus-eventos`. `StudentJourneyExplainerModal` (aberto por `AppShell.tsx`) não abre automaticamente quando `isEventOnlyStudent(studentNavAccess)` é verdadeiro. Supressão apenas contextual: nada é persistido como "já visto"; o contador de `localStorage` (limite de 10 logins) só avança fora desse estado, então o tutorial volta a funcionar normalmente se o aluno receber uma Jornada depois.
- **Card "Meus Eventos" (2026-08-21):** `app/meus-eventos/page-client.tsx` reorganizado com badge de status traduzido (novo helper `lib/ui/eventStatus.ts`, `eventStatusLabel`), bloco "Professor"/"Professores" (omitido quando não houver nenhum), "Data e horário" em formato longo (`"21 de agosto de 2026 · 00h30" + "Horário de Brasília"`) e "Sua situação" isolada do status do Evento (`Não iniciado`/`Em andamento`/`Resultado aguardando liberação`/`Resultado disponível`/`Não realizado`). Nenhum estado técnico cru (`active`, `scheduled`) é exibido. A ação principal (`Ver evento`/`Entrar no evento`/`Continuar simulado`/`Ver meus resultados`) é omitida quando não há ação disponível (resultado bloqueado, evento encerrado sem realização). O card só consome dados já calculados por `/api/student/events`; nenhuma regra de tentativa/encerramento/resultado foi recriada no frontend.
- **Tentativas e "Refazer Simulado" nos cards de Meus Eventos (2026-08-25):** `GET /api/student/events` passou a trazer `simulados.max_attempts`. Cards de `/meus-eventos` e `/meus-eventos/[id]` ganharam bloco "Tentativas" (`X de Y realizadas · Z restantes`, ou `Ilimitadas · realizadas N`), contado só por `counts_toward_limit = true` do aluno naquele Evento (nunca preview/outro contexto do mesmo Simulado). Novo CTA "Refazer simulado" aparece só quando: há tentativa que conta (`attemptsUsed > 0`), nenhuma em andamento, Evento `active` e há tentativas restantes (ou ilimitado) — antes disso continua "Entrar no evento"/"Iniciar Simulado"; com tentativa em andamento continua "Continuar simulado" (ambos inalterados). Clique abre modal de confirmação (`PremiumModal`, `theme="light"`/`tone="warning"`, componente já existente, nenhum modal novo) explicando que a primeira tentativa continua oficial; só ao confirmar chama `POST /api/student/simulados/[id]/attempts?event=[id]` — a mesma rota oficial de início/retomada de tentativa, sem API nova — e redireciona para a execução, que entra direto na prova por já encontrar a tentativa `in_progress`. `representative_attempt_id` (texto corrigido em 2026-09-06 — a descrição original relatava um bug real como "trava de preservação"; ver seção 25.1 para a regra corrigida), resultado oficial (`?attemptId=representative_attempt_id`), dashboard do Professor (seção 25) e TopCoins (`resyncTopCoinEarnings`, recalcula do zero por tentativa que conta, com multiplicador decrescente por `attemptNumber` — comportamento já existente para qualquer Simulado multi-tentativa) foram auditados e confirmados corretos por leitura direta de código, sem necessidade de alteração. Ver `docs/Sprint-evento-de-simulado.md`, seção 85, para a pendência documentada sobre o escopo (global, não por Evento) da validação de `max_attempts` na rota reaproveitada.
- **Imagem configurável do Evento e card do aluno análogo ao card de Jornada (histórico de 2026-08-25, substituído em 2026-08-27):** esta entrega introduziu `simulado_events.cover_key` e o catálogo fixo `EVENT_COVERS`. A apresentação do card do aluno criada nessa etapa permanece, mas a fonte de imagem foi posteriormente consolidada em `card_image_id`; consultar **Unificação dos cards de Evento (2026-08-27)** abaixo para o estado vigente.
- **Detalhe do Evento (`/meus-eventos/[id]`) — status real de foco + redesign clean premium (2026-08-25):** `GET /api/student/events/[id]` passou a trazer `simulados.anti_tab_switch_enabled`/`anti_window_blur_enabled` (mesmos campos da seção 84 de `docs/Sprint-simulados.md`). O card "Controle de foco" deixou de mostrar `"Monitorado · limite de 3 violações"` fixo e passou a calcular `isFocusMonitored = anti_tab_switch_enabled !== false || anti_window_blur_enabled !== false` (mesma convenção do motor de execução) — "Não monitorado" quando os dois estão desligados, "Monitorado" + limite (`FOCUS_VIOLATION_LIMIT`, reaproveitado de `lib/simulado-focus-violation.ts`) quando pelo menos um está ligado. Tela redesenhada no mesmo padrão `student-journey-card`/`student-status-badge`/`student-metric-card`/`student-button-primary`/`secondary` das entradas acima — mesma lógica de tentativas/CTA/modal "Refazer simulado", apenas re-skinada. Card de `/meus-eventos` (lista) não foi tocado novamente nesta entrega.
- **Inscrição direta e confirmação padrão (2027-01-01, sem migration):** `lib/server/eventEnrollment.ts` concentra a criação do vínculo (`enrollStudentInEvent`), o envio (`sendEnrollmentConfirmation`), a confirmação adiada do cadastro e o reenvio limitado (`resendEnrollmentInstructions`), que nunca invalida links de primeiro acesso existentes. Conta ativa é vinculada em `POST /api/events/[slug]`, sem token nem login. O endpoint sempre responde `confirmation_pending` e envia o e-mail depois da resposta: o estado `confirmation_email_sent` descrito acima foi descontinuado. Modelo: `eventEnrollmentTemplate` em `lib/email/studentRegistrationTemplates.ts`. Ver `docs/Sprint-evento-de-simulado.md`, 01/01/2027.
- **Encerramento das inscrições (2026-12-31, local):** Hotmart (`grantEvent`), cadastro (`/api/auth/register`, `/api/auth/confirm-registration`), ingresso (`/api/events/join`, `/api/events/[slug]`) e página `/evento/[slug]` respeitam `effectiveEventStatus()` e respondem `EVENT_REGISTRATION_CLOSED`. "Já sou participante" usa `PUT /api/events/[slug]?participante=1`, que só confere vínculo ativo e nunca inscreve. Ver `docs/Sprint-evento-de-simulado.md`, 31/12/2026.
- **Gerenciamento administrativo de participantes (2026-08-21):** `GET/POST /api/admin/events/[id]/participants` e `DELETE /api/admin/events/[id]/participants/[studentId]` operam sobre a relação oficial `simulado_event_participants` (nenhuma tabela/coluna nova). Elegibilidade do Evento reaproveita `effectiveEventStatus()` (aceita `scheduled`/`active`, rejeita `closed`/`archived`); elegibilidade do aluno exige `status = 'active'` (sem aprovação automática de pendentes, diferente da Jornada). Idempotente (checagem prévia + fallback no código `23505`). Remoção verifica `simulado_attempts.event_participant_id` (`ON DELETE RESTRICT` já existente): sem tentativa → remove fisicamente; com tentativa → bloqueia preservando o histórico (limitação conhecida: hoje não há um estado de "cancelado com histórico preservado" — exigiria coluna nova, não criada sem autorização). Duas portas para a mesma API: `/admin/eventos/[id]` (seção Participantes: busca, lista, adicionar, remover) e o modal "Gerenciar Atividades" de `/admin/alunos/[id]` (agora com abas Jornadas/Eventos). A aba "Atividades atribuídas" do painel "Acompanhamento do aluno" (`AlunoActivityPanel`, distinta do modal de gerenciamento) ganhou uma segunda seção "Eventos" (`AssignedEvents`) — antes só listava Jornadas e mostrava "Nenhuma atividade atribuída" para aluno só de Evento. Sem e-mail novo nesta ação administrativa.
- **Encerramento administrativo de tentativa ativa para liberar troca do Simulado do Evento (2026-08-24):** `PATCH /api/admin/events/[id]` — ao detectar tentativa `in_progress` real (`is_preview=false`) bloqueando a troca de `simulado_id` (proteção pré-existente, preservada), a resposta 409 passou a incluir `blocked_reason: "active_attempts"` e a lista das tentativas (`attempt_id`, `student_name`, `started_at`), lidos por consulta simples em `simulado_attempts` seguida de busca separada em `students` (sem `embed` do PostgREST — `simulado_attempts.student_id` é FK para `auth.users`, não para `public.students`, então um `embed` direto não é resolvível). `app/admin/eventos/[id]/page-client.tsx` abre um modal com essa lista e três ações (Cancelar / Aguardar conclusão / **Encerrar tentativas e prosseguir**, com confirmação forte adicional). Nova ação `PATCH /api/admin/events/[id]` `{ action: "terminate_active_attempts" }` — escopada só por `event_id + is_preview=false + status='in_progress'` (nunca toca Jornada/avulso/outro Evento) — reaproveita o mesmo mecanismo de desclassificação por foco (`status='disqualified'`, `disqualified_at`, `counts_toward_limit=true`), com `disqualification_reason` novo (`'admin_terminated'`, distinto de `'focus_violation'`, sem migration pois `disqualification_reason` já é `text` livre e `'disqualified'` já é status válido). O frontend só reenvia a troca de Simulado depois que o encerramento confirma sucesso — nunca troca antes. Aluno detecta o encerramento pelo heartbeat de presença já existente (`POST /api/student/events/[id]/heartbeat`, agora aceita `attempt_id` opcional e retorna `attempt_status`/`disqualification_reason`, sempre revalidado por `student_id+event_id`) — ao detectar `admin_terminated`, `app/meus-simulados/[id]/page-client.tsx` sai do fluxo de prova e mostra "Simulado encerrado" (tom neutro, não acusatório) com CTA para `/meus-eventos/[id]`. `representative_attempt_id` e `counts_toward_limit` seguem exatamente a mesma regra já aplicada a qualquer desclassificação (sem política nova). Nenhum resultado/TopCoin é gerado (mesmo caminho de código da desclassificação por foco, que nunca chama `/submit` nem a lógica de TopCoins). `GET /api/professor/events/[id]` diferencia esse status como "Encerrada pelo administrador" (badge neutra), nunca "Desclassificado". Correção correlata: `GET /api/student/events` e `GET /api/student/events/[id]` passaram a escopar as tentativas exibidas pelo `simulado_id` atualmente vinculado ao Evento, para que uma troca de Simulado nunca misture tentativas do Simulado anterior na contagem/CTA do novo. Ver `docs/Sprint-evento-de-simulado.md`, seção 88.
- **Cronograma individual do Evento na aba "Atividades atribuídas" (2026-08-24):** `AssignedEvents` (`app/admin/alunos/[id]/page-client.tsx`) passou a espelhar o padrão visual/operacional já usado por `AssignedActivities` (Jornadas) — botões **Cronograma**, **Ver Evento** e **Expandir/Recolher** no topo de cada card, recolhido por padrão, com 5 mini-cards de resumo (Situação, Tentativas, Resultado, Período, Simulado) e bloco expandido com o detalhe do simulado vinculado. `app/admin/alunos/[id]/page.tsx` enriqueceu `StudentEventParticipation` (tipo exportado, consumido pelo client) com `attempts_total/attempts_counting/attempts_in_progress` e os campos `latest_attempt_*`/`latest_result_*`, calculados a partir de tentativas filtradas estritamente por `event_participant_id` (nunca por `simulado_id` isolado, para não misturar tentativas do mesmo Simulado em Jornada/uso avulso) — mesma regra de "resultado real" (primeira tentativa concluída que conta para o limite) já usada no cronograma de Jornada. A query de `simulado_event_participants` passou a trazer `simulado_events.result_policy` e `simulado_events.simulados(id, title, max_attempts, time_limit_minutes)`.
- **Modal "Cronograma do Evento" (2026-08-24; sincronização revisada em 2026-08-28):** novo modal em `app/admin/alunos/[id]/page-client.tsx`, visualmente equivalente ao modal "Cronograma individual" da Jornada mas com estado próprio e isolado (`scheduleModalEvent`, `eventScheduleProcessingId`, `eventAttemptDrafts`, `resetEventAttemptsTarget` — nenhum estado de Jornada foi reaproveitado ou alterado). Mostra o simulado vinculado ao Evento, situação, tentativas válidas/total, resultado (liberado/aguardando) e permite ajustar o número de tentativas do aluno naquele Evento. Todo valor salvo atualiza imediatamente o contador do card e do modal com `attempts_counting/attempts_total`; o limite exibido permanece `simulados.max_attempts`. Digitar `0` abre confirmação destrutiva própria (texto explícito de que tentativas de Jornada/avulsas do mesmo simulado não são afetadas) antes de zerar.
- **`PATCH /api/admin/events/[id]/participants/[studentId]` (2026-08-24; revisado em 2026-08-28):** ação `set_attempts` (`{ action: "set_attempts", attempts: number }`). Reaproveita o padrão de `PATCH /api/admin/student-jornadas/.../simulados/[id]` (criação de tentativas placeholder `status: "abandoned"` quando `attempts` aumenta, toggle de `counts_toward_limit` nas mais antigas) mas com **duas funções novas e isoladas** (`setEventParticipantAttemptsCount`, `resetEventParticipantHistory`) que filtram sempre por `event_participant_id` + `event_id` + `student_id` — nunca reaproveitou as funções de Jornada, que operam por `student_id + simulado_id` em todos os contextos (o que apagaria/recontaria tentativas de Jornada e avulsas do mesmo Simulado). A resposta de sucesso devolve `event_participation` com os contadores persistidos para sincronização imediata da interface. Zerar (`attempts: 0`) apaga apenas as tentativas escopadas ao Evento/participante (cascata de FK cuida de `simulado_answers`/`simulado_results`/`topcoin_earnings`), limpa `representative_attempt_id`, **preserva `result_released_at`** (liberação definitiva, 2026-10-08) e remove a notificação interna de resultado anterior; a resposta devolve o estado persistido do participante. **Ajuste não zero (2026-10-08):** o resultado oficial vigente (`representative_attempt_id` válido ou, na falta dele, a primeira `completed` + `counts_toward_limit` por `submitted_at`) sempre ocupa uma das vagas contabilizadas; conclusões anteriores a ele que estejam fora da contagem permanecem fora e, se necessário, mais placeholders são criados para que `attempts_counting` seja exatamente o valor pedido. **Decisão documentada:** TopCoins não são recalculados nesta rota — a função de Jornada equivalente (`resyncTopCoinEarnings`) opera por `student_id + simulado_id` em todos os contextos e renumeraria tentativas de Jornada/avulso ao ser chamada aqui; tentativas apagadas já perdem seus ganhos por `ON DELETE CASCADE`, e tentativas placeholder nascem `abandoned` (nunca geram TopCoins), então não há inconsistência introduzida por essa omissão deliberada.
### 25.1 Tentativa representativa do Evento — regra e responsáveis reais (correção estrutural, 2026-09-06)

Regra: a tentativa representativa/oficial de um participante é a **primeira tentativa `status = "completed"` AND `counts_toward_limit = true`**. Tentativas `in_progress`/`disqualified`/`expired`/`abandoned` consomem o limite normalmente, mas nunca consolidam resultado oficial.

Responsáveis reais (nenhum arquivo novo criado além do de testes):

| Responsabilidade | Arquivo/função |
|---|---|
| Criação de tentativa (não grava `representative_attempt_id`) | `app/api/student/simulados/[id]/attempts/route.ts` (`POST`) |
| Retomada de tentativa `in_progress` (não grava `representative_attempt_id`) | mesmo arquivo, ramo `if (existing)` |
| Submit / conclusão da tentativa | `app/api/student/simulados/[id]/attempts/[attemptId]/submit/route.ts` (`POST`) — persiste `status: "completed", counts_toward_limit: true` e só então chama a consolidação |
| **Único ponto de escrita não-nula de `representative_attempt_id`** | `consolidateEventRepresentativeAttempt()` em `lib/server/simuladoEvents.ts` |
| Leitura para dashboard do Professor/Admin (com fallback de exibição, sem escrita) | `app/api/professor/events/[id]/route.ts` (`GET`) |
| Reset administrativo (única outra escrita do campo, sempre para `null`) | `app/api/admin/events/[id]/participants/[studentId]/route.ts` (`PATCH`, ação `set_attempts` com `attempts: 0`) |

Testes: `tests/event-representative-attempt/event-representative-attempt.spec.ts`.

### Dashboard premium de resultados do Professor por Evento

- **Página:** `app/professor/eventos/[id]/page.tsx` + `page-client.tsx`
- **API:** `GET/PATCH app/api/professor/events/[id]/route.ts`
- **Responsabilidade:** visão geral consolidada, ranking oficial por pontuação/coruja/advertências/tempo, detalhes individuais, revisão pedagógica com revelação controlada, atualização silenciosa a cada dez segundos e (2026-09-09) análise pedagógica coletiva de dificuldade por tópico na aba "Insights" — ver seção "Guia 'Insights' do Professor" abaixo.
- **Classificação dos participantes (2026-08-26; regra de desempate atualizada em 2026-09-09 — ver seção "Regra oficial de classificação do Ranking" abaixo):** a aba oferece os modos locais `Por nota` (padrão, baseado no ranking oficial existente) e `Ordem alfabética` (`localeCompare` em `pt-BR`). A tabela resumida mostra posição, aluno, tempo, advertências, ajudas da coruja, pontos, situação e ação `Ver`; no modo por nota, os três primeiros recebem troféus Lucide com tons de ouro, prata e bronze. O nome exibido usa `formatRankingName()` (normalizado/abreviado). O modal individual ganhou "Ajudas da coruja" e "Advertências por troca de tela", preservando todo o conteúdo anterior.
- **Interface:** painel claro de apresentação com hero de Evento, abas premium, cinco métricas, distribuição em dez segmentos e situação ao vivo; responsivo em uma coluna nas larguras menores e limitado a `1760px` em telas amplas.
- **Segurança:** `requireEventManager` valida papel e atribuição ao Evento antes de qualquer leitura ou ação.
- **Métrica "Realizando" (Visão geral) — corrigida em 2026-09-10:** conta participantes com tentativa `status === "in_progress"` **e** `simulado_attempts.last_activity_at` dentro dos últimos 10 minutos (`ACTIVE_ATTEMPT_WINDOW_MS`), deduplicado por aluno — nunca `representativeAttemptIds` filtrado por `in_progress` (base antiga, que só deveria conter `completed` por invariante arquitetural; um `in_progress` ali é sempre dado histórico/legado inconsistente, causa real do bug relatado: "Realizando: 3" com "Online agora: 0"). `last_activity_at` é atualizado em toda interação real da tentativa (resposta salva, violação de foco, evento de inatividade ≥60s) — nunca pelo heartbeat de presença de 30s (`user_sessions`, mecanismo separado que alimenta "Online agora", métrica distinta e preservada sem alteração). Zero consulta nova (`last_activity_at` entrou no `.select()` já existente de `simulado_attempts`); nenhum status é escrito no banco por esta métrica. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 108.
- **Modo aula premium (2026-08-26):** a aba `Questões / revisão` mantém o polling de dez segundos, a navegação e a revelação controlada existentes, mas usa o `presentationMode` opt-in de `QuestionDisplayCard` para apresentar enunciado e alternativas em layout claro. O professor pode eliminar/reexibir alternativas visualmente com `PremiumScissorsIcon` e ajustar enunciado/alternativas em quatro níveis tipográficos, tudo em estado local sem persistência. Com dados revelados, a alternativa correta recebe o `OWL_MARK` oficial dentro da bolinha, além de cor pedagógica, percentual/quantidade real e minigráfico local de dez barras calculado de `alternative_counts`; o resumo continua usando exclusivamente as métricas consolidadas da API. **Achado registrado, não corrigido (fora do escopo da correção de 2026-09-10):** `questionStats` computa `correct`/`wrong`/`answered` a partir de todas as respostas de `representativeAttemptIds`, sem filtrar por status da tentativa — uma tentativa `in_progress`/`disqualified` corrompida com respostas salvas contribui para o numerador dessas contagens, mesmo não entrando no denominador de branco. Mesma classe de inconsistência já corrigida para os Insights (seção 107); pendente de decisão futura para esta aba.

### PDF neutro da prova — geração pelo Professor/Admin (2026-09-08)

- **Botão:** "Gerar prova em PDF" no cabeçalho de `/professor/eventos/[id]` (`app/professor/eventos/[id]/page-client.tsx`), ao lado de "Ver como aluno", sempre visível quando o Evento tem Simulado vinculado (nas duas variações do cabeçalho — com e sem banner do professor). Admin acessa a mesma tela/botão via `requireEventManagerPage` (sem dashboard duplicada, já documentado nesta seção).
- **API:** `GET /api/professor/events/[id]/exam-pdf` (novo), protegida por `requireEventManager(request, id)` — mesmo guard das demais rotas do painel operacional; Admin ou professor associado ao Evento. Resolve o `simulado_id` a partir do próprio `simulado_events` carregado do banco (nunca de parâmetro do cliente); sem Simulado vinculado, retorna 400 com a mensagem "Este evento não possui um simulado disponível para geração do PDF." Não lê nenhuma tabela de aluno/tentativa/participante — só `simulado_events` e `simulado_questions` (com `question_alternatives` e `subjects`). `is_correct` não é selecionado do banco nem devolvido na resposta. Resposta: `{ ok, message, simulado: { title }, questions: [...] }`, sem nenhum campo pessoal.
- **Renderer único, reaproveitado do aluno:** `downloadNeutralSimuladoPdf`, nova função em `app/lib/pdf/simulado-result-pdf.ts`, usa o mesmo componente `SimuladoQuestionsPdf` de `downloadSimuladoResultPdf` (PDF do aluno) — mesma capa (`/images/pdf/capa-simulado-pdf.png`), mesma tipografia (Inter), mesmas questões/alternativas, mesmo cabeçalho/rodapé paginado ("EstudoTOP Simulados" · título · página). Nenhum template paralelo foi criado.
- **Caderno sem gabarito:** chamada com `showAnswerKey: false` — nenhuma alternativa recebe destaque verde, borda, coruja ou qualquer indicação de resposta certa, mesmo a correta no banco (ver `showAnswerKey` na seção 7.5). `downloadSimuladoResultPdf` (aluno) chama com `showAnswerKey: true`, comportamento idêntico ao anterior.
- **Modo neutro:** chamada sem `student` — `SimuladoQuestionsPdf` não recebe a marca d'água pessoal nesse caso (ver seção 7.5). Nome do arquivo e metadata do PDF (`title`, `author: "EstudoTOP Simulados"`) já eram apenas institucionais no fluxo do aluno e permanecem exatamente assim — nenhuma alteração necessária para atender à exigência de neutralidade.
- **Sem dependência de aluno/tentativa/resultado:** o PDF é gerado direto do vínculo Evento → Simulado; nenhuma tentativa, participante, resposta de aluno ou resultado é lida, criada ou referenciada.
- **Fluxo do aluno preservado integralmente:** `downloadSimuladoResultPdf` não foi alterado em comportamento — continua recebendo e exibindo a marca d'água pessoal e o gabarito do aluno normalmente.
- **Testes:** `tests/professor-exam-pdf/professor-exam-pdf.spec.ts` (13 casos) — guard de autorização, resolução do simulado só a partir do Evento, mensagem de erro sem Simulado, ausência de qualquer campo pessoal e de `is_correct` na rota/resposta, modo neutro sem marca d'água nem gabarito, reaproveitamento do mesmo `SimuladoQuestionsPdf`, fluxo do aluno intacto (`showAnswerKey: true`), botão sempre visível nas duas variações do cabeçalho, token de sessão do professor.
- **Achado registrado, não corrigido (fora do escopo desta entrega):** o renderer atual (`simulado-result-pdf.ts`, usado por aluno e Professor) não trata visualmente `simulado_questions.status = "annulled"` (sem selo/aviso de questão anulada) nem renderiza imagens de enunciado/alternativa — a versão em tela (`/meus-simulados/[id]/resultado`) já trata anulação (selo "Questão anulada"); o PDF, não. Como o PDF do Professor reaproveita o mesmo renderer do aluno, o comportamento é idêntico entre os dois (nenhuma divergência introduzida), mas o gap em si é pré-existente e não foi corrigido aqui — alterá-lo mudaria também o PDF do aluno, fora do pedido desta Sprint.

### Ranking do Evento em PDF — geração pelo Professor/Admin (2026-09-08)

- **Botão:** "Exportar ranking em PDF" no topo da aba "Participantes" de `/professor/eventos/[id]` (a aba com a tabela "Ranking oficial"), ao lado do contador "X de Y participantes" — deliberadamente separado do botão "Gerar prova em PDF" (cabeçalho geral do Evento, seção anterior). Ícone `FileText`/spinner `Loader2`, mesma linguagem visual do botão de prova; estado `rankingPdfBusy` com guarda de duplo clique e restauração garantida em `finally`; mensagem de erro não técnica ("Não foi possível gerar o ranking em PDF. Tente novamente.").
- **Sem API nova, zero N+1:** ao contrário do PDF da prova, gerado 100% client-side a partir do mesmo array `participants` já calculado em tela (`const participants = useMemo(() => rankedParticipants(data?.participants || []), ...)`, o mesmo consumido pela tabela "Ranking oficial") — nenhuma requisição de rede adicional. A autorização já está coberta pelo carregamento da própria dashboard (`GET /api/professor/events/[id]`, guardado por `requireEventManager`): um professor não associado nunca chega a ter `participants` para exportar.
- **Nenhuma regra de ranking nova:** reaproveita `rankedParticipants()` de `lib/eventRanking.ts` (a mesma função já usada pela tabela em tela, seção 3800) — ordenação, posição e desempate (competitivo, 1º/2º/2º/4º) são exatamente os já existentes. O renderer só filtra quem tem `rank !== null` (participantes com resultado consolidado, os mesmos numerados na tela) e formata; nenhum `.sort()` próprio.
- **Renderer dedicado:** `app/lib/pdf/event-ranking-pdf.ts` (documento separado do caderno de questões, autorizado explicitamente pela solicitação — estruturas visuais diferentes). Exporta `downloadEventRankingPdf({ eventName, simuladoTitle, participants })` e duas funções puras testáveis isoladamente: `formatCompactTime(ms)` (`"38min 42s"`, `"59min 03s"`, `"1h 05min"`, `"1h 42min"` — sem milissegundos) e `buildRankingRows(participants)`.
- **Conteúdo (atualizado 2026-09-09):** seis colunas — Posição, Nome, Tempo, Advert., Coruja, Pontos (sem Status — só faz sentido no painel operacional da tela); nenhum CPF/e-mail/telefone/ID interno. "Acertos" foi substituído por "Pontos" (score oficial `display_score`, nunca `correct_count` puro se divergir). Nome usa `formatRankingName()`, o mesmo helper da tela. Página 1 = capa institucional isolada (nada sobreposto); páginas seguintes = cabeçalho fixo (RANKING + **nome do Evento, uma única vez** — sem segunda linha com o nome do Simulado, corrigido em 2026-09-09 para não duplicar quando os dois nomes coincidem) + cabeçalho de tabela fixo (repete a cada página gerada por overflow) + linhas `wrap: false` (nunca divididas entre páginas) + rodapé fixo ("EstudoTOP Simulados - simulados.estudotop.com.br" + **nome do Evento**, uma única vez, + paginação, sem dado pessoal). `simuladoTitle` continua aceito no tipo `RankingPdfMeta`/parâmetro de `downloadEventRankingPdf` (o chamador ainda pode enviá-lo), só deixou de ser exibido. Top 3 recebem tom dourado/prateado/bronze discreto na bolinha de posição, sem aumentar a altura da linha; empate mostra selo "EMPATE" pequeno, usando o mesmo `rank_tied` da tela. Nome de arquivo neutro: `ranking-estudotop-<slug-do-evento>.pdf`.
- **Capa oficial — mesmo mecanismo visual da capa do Simulado, carregamento robusto (atualizado 2026-09-08):** `RANKING_COVER_SRC = "/images/pdf/capa-ranking-simulado.png"` (arquivo 1055×1491px). A `Page` da capa usa a mesma técnica de `s.coverPage`/`s.coverImage` de `simulado-result-pdf.ts` (A4, `Image` absolute full-bleed, `objectFit: "cover"`, sem distorção). O `<Image>` recebe o conteúdo já resolvido por `loadRankingCoverDataUri()` — que busca a capa via `fetch(RANKING_COVER_SRC, { cache: "reload" })` e converte para `data:` URI por conta própria, em vez de deixar o `<Image>` resolver a URL sozinho — isso evita um cache interno do `@react-pdf/renderer` (`IMAGE_CACHE`, em `@react-pdf/image`) que retém, pela vida da aba, uma resolução que falhou (ex.: 404 de antes do arquivo existir), causa mais provável da capa não aparecer em testes anteriores no localhost mesmo depois do arquivo já existir. Falha ao carregar (rede ou resposta não-2xx) lança `"Não foi possível carregar a capa do ranking."` antes de montar o documento — nunca gera PDF com capa em branco silenciosamente.
- **Sem marca d'água nesta versão:** removida por decisão do usuário após homologação visual (2026-09-08) — ficou visualmente ruim. O asset `public/images/pdf/marca-dagua-oficial.png` foi preservado em disco (não apagado), só deixou de ser referenciado pelo renderer.
- **Testes:** `tests/event-ranking-pdf/event-ranking-pdf.spec.ts` (82 casos) — execução real de `formatCompactTime`/`buildRankingRows` junto com `rankedParticipants` de `lib/eventRanking.ts` (tempos, posições incluindo empate competitivo e centenas, paridade tela×PDF, estresse com 137 participantes sem duplicata/perda), execução real de `loadRankingCoverDataUri()` com `fetch` mockado (sucesso gera `data:` URI válida com `cache: "reload"`, 404 e falha de rede lançam o erro controlado, carregamento da capa confirmado antes da montagem do PDF), execução real da nova regra de classificação e de `formatRankingName`, mais auditoria estrutural (privacidade, ausência de `.sort()` próprio, mecanismo de capa idêntico ao do Simulado, capa isolada sem tabela sobreposta, existência física do asset de capa, ausência total de referências à marca d'água, cabeçalho de tabela fixo, `wrap:false` por linha, rodapé com o domínio oficial, botão no lugar certo sem fetch de rede, guarda de duplo clique, mensagem de erro).

### Regra oficial de classificação do Ranking (`lib/eventRanking.ts`, atualizada 2026-09-09)

- **Critério hierárquico**, para no primeiro que diferenciar os participantes: 1) maior pontuação oficial (`display_score` — cai para `correct_count` só quando `display_score` não vem, compatibilidade com chamadores antigos); 2) menor `owl_help_used_count` (Ajuda da Coruja, `simulado_attempts`); 3) menor `focus_violation_count` (advertências por troca/saída de tela — não `tab_switch_count`, que é um contador bruto; `focus_violation_count` é a fonte de verdade documentada em `lib/simulado-focus-violation.ts`, a mesma usada pela regra anti-cheat real); 4) menor `time_spent_ms`. Pontuação continua soberana. Ausência dos três campos novos é normalizada para 0 (ambos `not null default 0`/tratados como tal em produção — nunca "desconhecido").
- **Fonte única:** tela (`page-client.tsx`), modal "Ver" e PDF (`event-ranking-pdf.ts`) consomem exclusivamente `rankedParticipants()` — nenhum `sort()` paralelo em nenhum lugar.
- **Desempate técnico final** (só quando os quatro critérios pedagógicos empatam exatamente, para estabilidade determinística — não é critério pedagógico exibido): nome normalizado (pt-BR), depois `id`.
- **Zero N+1:** `owl_help_used_count`/`focus_violation_count` foram adicionados ao `.select()` já existente de `simulado_attempts` em `GET /api/professor/events/[id]` — nenhuma chamada Supabase nova.
- **Normalização e abreviação de nomes:** novo helper compartilhado `lib/formatRankingName.ts` (`formatRankingName(fullName)`), usado por tela e PDF — dois primeiros componentes completos + inicial do terceiro (partículas comuns — `da/de/do/das/dos/e` — nunca viram a própria abreviação). Só apresentação; nenhum dado persistido é alterado.
- **Rótulo da coluna (atualizado 2026-09-09):** a coluna antes chamada "Coruja" foi renomeada para "Ajudas utilizadas" na tela (cabeçalho com quebra em duas linhas) e para "Ajudas" no PDF (mesma contagem de caracteres de "Coruja", sem impacto de layout) — só rótulo, o campo (`owl_help_used_count`) e a regra não mudaram.
- **Pendência identificada — fora do escopo:** `simulado_attempts.owl_help_used_count`/`owl_help_data` não têm migration correspondente em `supabase/migrations/` (só `simulados.owl_help_limit` tem, em `20260718120000_add_simulados_owl_help_limit.sql`) — as colunas já existem e funcionam em produção, só o registro de versionamento está incompleto. Nenhuma migration foi criada agora.

### "Tópicos de maior dificuldade" no modal "Ver" do Ranking (`lib/topicDifficulty.ts`, 2026-09-09)

- **Reaproveita a mesma análise da tela de resultados do aluno:** `normalizeTextKey`/`canonicalizeTopicLabel`/`addTopicRollup` — antes definidas localmente em `app/meus-simulados/[id]/resultado/page-client.tsx` para montar "Tópicos para revisar" — foram extraídas verbatim para o módulo compartilhado `lib/topicDifficulty.ts`; a tela de resultados do aluno agora importa dessas funções em vez de duplicá-las (comportamento do aluno inalterado). Novo export `buildDifficultyTopics(entries)`: versão achatada (sem agrupar por assunto) da mesma regra de "tópicos para revisar" — incidência de erro (`wrong>0 || blank>0`), ordenada por incidência decrescente e depois por rótulo.
- **Regra preservada:** questão anulada nunca conta como erro; status por questão (correta/errada/em branco) calculado do mesmo jeito da tela de resultados; tópico ausente cai no mesmo fallback `"Tópico não informado"`; canonicalização/deduplicação de variações do mesmo tópico é a mesma função.
- **Origem dos dados, zero N+1:** `GET /api/professor/events/[id]` ganhou `evaluated_topics` no `.select()` já existente de `simulado_questions` (nenhuma consulta nova) e monta `result.difficulty_topics: string[]` por participante reaproveitando o mesmo array de respostas (`answers`, da tentativa oficial/representativa) já buscado para os cálculos existentes — nenhuma consulta por tópico/questão/participante.
- **Layout do card:** último item da grade de métricas do modal "Ver" (`app/professor/eventos/[id]/page-client.tsx`, componente `ParticipantTopicsCard`), ocupando duas colunas no desktop (`sm:col-span-2`); chips vermelhos discretos (mesmo padrão visual de `TopicChip` da tela de resultados), `flex-wrap` com altura máxima e scroll interno (nunca esconde dados, só rola); estado vazio elegante ("Nenhum tópico de maior dificuldade identificado.") quando o participante não tem erros/tópicos.

### Guia "Insights" do Professor — análise pedagógica coletiva por tópico (`lib/eventInsights.ts`, 2026-09-09; UX refinada e coleta de dados corrigida em 2026-09-10)

- **Aba nova:** 4ª aba da dashboard do Evento (`app/professor/eventos/[id]/page-client.tsx`, ordem: Visão geral, Participantes, Questões/revisão, Insights) — análise coletiva (todos os participantes ao mesmo tempo), distinta do card individual por aluno da seção anterior. Grade de navegação passou de 3 para 4 colunas (`sm:grid-cols-2 lg:grid-cols-4`); as 3 abas existentes não foram redesenhadas.
- **Fórmulas, em `lib/eventInsights.ts` (funções puras, sem acesso a banco, escala interna sempre fração 0..1) — inalteradas pelo refinamento de UX:** `D_q = wrong/(correct+wrong)` por questão (branco fora do denominador; questão anulada — `simulado_questions.status`, status contextual, nunca `questions.status` — excluída de toda a análise); `D_t = média(D_q)` do tópico, peso igual por questão (nunca ponderado por volume de resposta); `D_global = média(D_q)` de todas as questões válidas do Simulado, mesmo princípio; `D_adjusted = (n·D_t + k·D_global)/(n+k)`, `k=2` (suavização estatística oficial desta Sprint) — métrica usada para ordenar o ranking de tópicos.
- **Múltiplos tópicos por questão:** a questão contribui com o `D_q` integral (nunca dividido) para cada tópico associado.
- **Confiança e dificuldade observada (bruta) — calculadas, mas não exibidas ao professor desde 2026-09-10:** `TopicInsight.observedDifficulty` e `TopicInsight.confidence` continuam preenchidos internamente (`classifyTopicConfidence`: `n=1` → "initial"; `n=2–3` → "moderate"; `n≥4` → "high" — usados só por `buildTeachingReviewSummary()`), mas a lista de tópicos deixou de mostrar a dificuldade "observada" ao lado da ajustada e o selo de confiança — decisão de clareza para não exigir interpretação estatística do professor. Só a dificuldade ajustada é exibida.
- **Faixas (sobre `D_adjusted`) — nomenclatura e limiares redefinidos em 2026-09-10, centralizados em `classifyTopicDifficultyBand()`:** `≥75%` Extrema (vermelho); `50–74%` Alta (laranja); `25–49%` Média (âmbar); `<25%` Baixa (verde). Substituiu a nomenclatura original (Bom domínio/Atenção/Dificuldade relevante/Dificuldade crítica, limiares 30/45/60%) por decisão de usabilidade — 4 faixas continuam, só com limiares mais redondos e nomes mais diretos. `TopicDifficultyBand` mudou de `"mastery"|"attention"|"relevant"|"critical"` para `"low"|"medium"|"high"|"extreme"`.
- **Desempate** (definido na Sprint original, não especificado no pedido): maior `n` → maior `D_t` bruto → nome em ordem alfabética (pt-BR) — inalterado.
- **Reaproveita, não duplica:** importa `canonicalizeTopicLabel` de `lib/topicDifficulty.ts` (mesmo módulo do card por participante) para normalizar/deduplicar rótulos de tópico; importa `richTextToPlainText` de `lib/utils/rich-text.ts` (2026-09-10, para o título curto de questão em "Questões mais difíceis") em vez de reimplementar remoção de HTML.
- **Origem dos dados, zero N+1 (revisado em 2026-09-10 — ver "Correção da coleta de dados" abaixo):** `GET /api/professor/events/[id]/route.ts` monta uma base **própria e separada** de `questionStats` — `completedQuestionStats`, derivada de `completedAnswers` (respostas filtradas por `completedRepresentativeAttemptIds`, estritamente tentativas `completed`) — nenhuma consulta Supabase nova além da paginação completa (contagem de `.from(` na rota confirmada inalterada em 9). Acesso do Professor não depende de `result_released_at`; funciona para Evento encerrado/arquivado, sempre sobre a tentativa oficial/representativa **revalidada**.
- **Correção da coleta de dados (2026-09-10):** auditoria comprovou duas causas reais de instabilidade nos números exibidos, ambas na camada de coleta (nunca na matemática): (1) `simulado_answers`/`simulado_results` eram buscados sem paginação, truncando silenciosamente em 1000 linhas (auditoria real: 1587 respostas existentes, 1000 retornadas, 37% perdidas) — corrigido com `fetchAllPages()` (`.order("id")` + `count: "exact"` + conferência de completude), extraída de `lib/server/simuladoQuestionReprocessing.ts` para o módulo compartilhado `lib/server/supabasePagination.ts`; (2) a rota confiava cegamente em `representative_attempt_id` sem revalidar o status da tentativa — corrigido com `completedRepresentativeAttemptIds` (defesa em profundidade, filtra estritamente `status === "completed"` direto de `attemptsById`, mesmo que o campo aponte para uma tentativa `in_progress`/`disqualified` por dado histórico inconsistente — 12 casos reais encontrados no ambiente auditado). A aba Questões/revisão (Modo Aula) **preserva integralmente** sua base operacional original (`completedRepresentativeIds`, `completed`+`disqualified`+`expired`, ao vivo) — as duas bases nunca se misturam. O card individual "Tópicos de maior dificuldade" (seção 104) também passou a exigir `status === "completed"` da tentativa representativa. Nenhum dado histórico foi corrigido nesta etapa (fora de escopo, decisão explícita). Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seção 107.
- **UI, 4 blocos na ordem exibida (Mapa de domínio removido em 2026-09-10 — ver abaixo):** 1) Panorama pedagógico (métricas via `CompactMetric` já existente); 2) Tópicos de maior dificuldade (lista ordenada por `D_adjusted`, subtítulo "N questão(ões) relacionada(s)" + "N resposta(s) válida(s) considerada(s)", selo de nível Extrema/Alta/Média/Baixa, só "X% de dificuldade ajustada" — sem "observada", sem confiança/evidência; tooltip explicando o índice em linguagem simples, fórmula nunca exposta na tela principal); 3) Questões mais difíceis (`D_q` decrescente, excluindo anuladas, até 10 na tela; só código + título curto do enunciado + "X% de erro" — sem taxa de branco; clicável — código/título e botão "Ver questão" — abre `QuestionPreviewModal`); 4) "O que merece revisão em aula" — resumo textual **determinístico** (`buildTeachingReviewSummary()`), **sem nenhuma chamada de IA/OpenAI/API externa**. Toda porcentagem usa o helper já existente `formatPercent()` — nenhuma casa decimal falsa.
- **"Mapa de domínio" removido (2026-09-10):** o bloco de 4 colunas agrupando tópicos por faixa (com contadores e chips) foi removido integralmente por decisão do usuário — pouco claro, sem valor adicional sobre a lista de tópicos. `TOPIC_BAND_META` foi preservado (ainda alimenta o selo de nível na lista de tópicos), só o agrupamento em painéis por faixa foi eliminado.
- **`QuestionPreviewModal` (novo, 2026-09-10):** modal de consulta somente-leitura aberto a partir de "Questões mais difíceis", reaproveitando **o mesmo componente já usado na aba Questões/revisão desta tela**, `QuestionDisplayCard` (`app/components/questions/QuestionDisplayCard.tsx`) — nenhum novo renderer de questão foi criado. Chamado com `showCorrect` mas sem `onSelect`/`onToggleEliminate` — sem nenhuma interação de resposta ou edição possível. Reaproveita `data.questions` (mesmo array já carregado pela aba Questões/revisão, com `statement`/`question_alternatives`/gabarito) via um índice em memória (`classroomQuestionsById`, `useMemo`) — **zero fetch novo, zero rota nova, zero mudança de permissão**: o Professor já recebia esse mesmo conteúdo no payload existente.
- **Estados vazios:** "Este simulado não possui tópicos suficientes para esta análise." (sem questões) / "Ainda não há respostas suficientes para gerar Insights." (com questões, sem resposta graduada) — textos usados literalmente conforme sugerido. Inalterado pelo refinamento.
- **Limitação documentada:** para questões multi-tópico, `D_q` alto indica que a questão foi difícil, mas não isola qual tópico associado foi o responsável — é associação estatística, não causalidade comprovada.
- **Não implementado (relatado, autorizado explicitamente pelo próprio pedido original):** alerta automático de taxa de branco alta — sem base de dados real para justificar um limiar. `blankRate` já é calculado e fica disponível em `TopicInsight`/`QuestionInsight` para uso futuro.
- **Testes:** `tests/event-insights/event-insights.spec.ts` — **74 casos** (54 da entrega original + 20 do refinamento de UX de 2026-09-10, mais os ajustes de nomenclatura/limiares nos casos pré-existentes de faixa, mais 2 estruturais atualizados para `completedQuestionStats` na correção de coleta). Cobre: dificuldade por questão, separação de branco, exclusão de anuladas, multi-tópico, tópico de 1 questão vs. várias, exemplo de suavização k=2 da especificação, dificuldade global, confiança (calculada, não exibida), ordenação/desempate, reaproveitamento da normalização de tópicos, estados vazios, fixture de 4 questões/3 tópicos com valores conferidos à mão, cenário de 137 participantes, os 3 cenários obrigatórios, e — do refinamento — ausência de "observada"/confiança/evidência na tela, nova nomenclatura e limiares centralizados, singular/plural do subtítulo, ausência de branco em "Questões mais difíceis", reaproveitamento de `richTextToPlainText`, clicabilidade e integração do `QuestionPreviewModal` com `QuestionDisplayCard`, ausência de edição no modal, zero fetch novo, remoção total do "Mapa de domínio", e regressão de matemática/ranking/scoring. `tests/event-insights/data-collection-fix.spec.ts` — **28 casos novos** (2026-09-10): paginação real (1587→1587, sem truncar), estrutural de `.order("id")`/`count: "exact"`/ausência de `.limit()` mágico, cenário real da auditoria (127 completed + 3 in_progress + 9 disqualified → só 127 entram), `questionStats` (Modo Aula) preservado sem regressão, modal individual restrito a `completed`, polling protegido (AbortController, resposta obsoleta descartada, abort silencioso, abort no unmount), estabilidade (100 execuções idênticas), proteção de matemática/UI/ranking/scoring/PDF, reaproveitamento único de `fetchAllPages`. Nenhuma migration — Insights não introduz tabela/coluna nova, é 100% derivado em memória. Detalhes completos: `docs/Sprint-evento-de-simulado.md`, seções 105, 106 e 107.

### Biblioteca administrável de Imagens do Sistema (2026-08-26)

- **Rota:** `/admin/configuracoes/imagens-do-sistema`, no item `Configurações > Imagens do Sistema`.
- **Interface:** `app/admin/configuracoes/imagens-do-sistema/page.tsx`, `page-client.tsx` e `ImageLibraryPicker.tsx`; bibliotecas independentes `journey_card`, `event_card` e `professor_event_banner`.
- **API:** `GET/POST/DELETE app/api/admin/system-images/route.ts`, protegida por `requireAdmin`; JPEG/PNG/WebP até 5 MB, MIME e assinatura binária validados, com cleanup do objeto se a persistência falhar. A exclusão individual recebe apenas o ID, bloqueia imagens referenciadas por Jornada/Evento/banner, remove Storage antes do registro e tenta restaurar o arquivo se a persistência falhar; não há exclusão forçada, em massa ou lixeira.
- **Banco/Storage:** tabela `system_images`, bucket público de leitura `system-images`, FKs `jornadas.card_image_id`, `simulado_events.card_image_id` e `simulado_events.professor_banner_image_id`; migration `20260826090000_create_system_image_library.sql`.
- **Enquadramento do banner do professor:** `BannerPositionModal.tsx` usa Pointer Events e a máscara compartilhada `ProfessorEventBannerFrame.tsx`; percentuais X/Y ficam no uso (`simulado_events`) pela migration `20260827100000_add_professor_banner_position.sql`, com fallback `50% 50%`.
- **Persistência e restauração do enquadramento (2026-08-27):** o PATCH administrativo confirma na resposta o `professor_banner_image_id` e os percentuais realmente persistidos; o editor valida o mesmo ID antes de anunciar sucesso. Os GETs do Evento na edição administrativa e na dashboard do professor são explicitamente `no-store`, garantindo que a reabertura do modal use X/Y atuais do banco e que a dashboard priorize imediatamente o banner selecionado.
- **Controle do simulado na dashboard do professor (2026-08-27):** `/professor/eventos/[id]` possui menu clean ancorado às ações superiores para consultar o status, alternar `result_policy` entre `blocked` (**Liberação manual**) e `released` (**Liberação imediata**), encerrar Evento ativo e reabrir Evento encerrado com novo término futuro. Toda ação exige modal explicativo e resposta real do backend. `PATCH /api/professor/events/[id]` permanece protegido por `requireEventManager`; as operações de fechar/reabrir foram centralizadas em `lib/server/simuladoEvents.ts` e são compartilhadas com a API administrativa. Ao ativar `released`, `releasePendingEventResults()` libera também conclusões pendentes; liberações definitivas nunca são revertidas ao voltar para `blocked`.
- **Transição dos cards de Evento (2026-08-27):** criação e edição apresentam somente a biblioteca `event_card` e exigem `card_image_id` nos novos salvamentos. A migration de expansão `20260827110000_unify_event_card_images.sql` migra escolhas legadas somente quando o registro equivalente já está disponível, preservando `cover_key`, nulabilidade e fallback durante a transição. A listagem do aluno prioriza `card_image_id` e recorre ao catálogo legado apenas para registros ainda não migrados. A futura consolidação (`NOT NULL` e remoção do legado) depende de validação operacional.
- **Bootstrap:** `scripts/bootstrap-system-images.mjs`, explícito e idempotente, envia os quatro WebP legados, cria apenas registros ausentes e conclui FKs nulas de Jornada e Evento sem sobrescrever escolhas administrativas. A migration pode ser aplicada antes dele sem falhar; o bootstrap continua necessário para garantir os objetos físicos no Storage.
- **Resolução:** `lib/system-images.ts`; APIs de aluno/professor entregam somente a URL associada, sem expor a biblioteca.
- **Documento:** `docs/Sprint-imagens-do-sistema.md`.

## 31. Auditoria final da interface dark administrativa — 2026-08-27

- A fonte visual permanece `/admin/jornadas/[id]`; o escopo único é aplicado pelo ramo administrativo do `AppShell` com `et-admin-dark-content` e pela família `et-admin-dark-*` de `app/globals.css`.
- A hierarquia textual, cards de estatística/lista, filtros, badges, tabelas, botões semânticos, campos, glows de ícones, charts e progressos têm tokens globais. `PageBackground`, `PageHeader`, `PremiumCard`, `MetricCard`, `PremiumButton`, `PremiumInput`, `PremiumSelect`, `PremiumTable` e o tema dark de `PremiumModal` consomem essa base.
- O ornamento radial do hero pertence ao token global `et-admin-dark-hero`; páginas comuns não precisam declarar canvas ou gradiente próprio. Estados semânticos, conteúdo especializado e rotas de foco continuam podendo compor variações sem criar outro tema.
- A auditoria não alterou APIs, regras funcionais, autenticação, banco, migrations, assets nem as interfaces clean de aluno e professor.

### 31.1 Estados destrutivos e gabarito Errado no editor de questões

- `/questoes/revisar` e `/questoes/[id]/editar` compartilham o `QuestionEditor`. Os estados vermelhos de **Errado**, **Gabarito: Errado**, remoção de imagem, descarte e confirmação destrutiva usam vermelho Ferrari `#FF2800`, borda luminosa `#FF6047`, texto branco e glow vermelho controlado.
- O reforço é exclusivamente visual e semântico: seleção de gabarito, persistência, descarte, arquivamento, validação e permissões não foram modificados. Estados positivos continuam verdes e ações principais continuam laranja.

## 32. Notificação interna de resultado liberado em Evento — 2026-08-28

- **Banco:** `student_notifications`, criada pela migration `20260828100000_create_student_notifications.sql`; privada, sem acesso direto de `anon`/`authenticated`, sem backfill e idempotente por aluno/tipo/participação.
- **Criação:** `releasePendingEventResults()` em `lib/server/simuladoEvents.ts`, somente na transição real de resultados antes pendentes; preserva e-mail e TopCoins mesmo se a notificação falhar. Se o histórico tiver sido zerado, a notificação anterior é removida e uma liberação futura reativa idempotentemente a mesma referência, sem duplicatas.
- **APIs:** `GET /api/student/notifications` retorna uma pendência por vez; `PATCH /api/student/notifications/[id]` registra `read_at` ou `dismissed_at`, sempre derivando e validando o aluno pelo token.
- **Interface:** `AppShell` faz polling de 10 segundos apenas para aluno e em rota segura. Usa `PremiumModal theme="light"`, não interrompe prova/preview/resultado e coordena resultado, Central de Ajuda e tutorial sem overlays simultâneos. A ação abre o resultado oficial contextual via `?event=` e sinaliza `releasedNotification=1`; a página reaproveita a contagem regressiva e o `TopCoinRewardModal`, consultando o ganho já persistido para a tentativa oficial sem recalcular ou conceder moedas.
- **Ajuste administrativo de tentativas:** ao salvar o número de tentativas no cadastro do aluno, a API retorna `attempts_counting` e `attempts_total` atualizados, e o cronograma do Evento reflete imediatamente o mesmo contador usado pela área do aluno. O denominador permanece o `max_attempts` configurado no Simulado.
- **Evento em Meus Simulados:** participações em Eventos ativos também aparecem como cards contextuais em `/meus-simulados`. O card do Evento substitui o avulso equivalente, evitando duplicidade; os CTAs carregam `?event=`, usando o saldo do Evento sem misturá-lo com tentativas avulsas ou de Jornada. Resultado só é oferecido depois da liberação individual.
- **Menu compacto do aluno:** o drawer mobile usa painel claro de altura útil, overlay suave, fechamento integrado e estados ativo/hover institucionais, preservando a mesma matriz de permissões e destinos do menu existente.
- `app/simulados/[id]/editar/page-client.tsx`: **Adicionar questões** centraliza as origens manual, Banco e importação com IA; o editor manual contextual suporta várias questões e vínculo direto.
- `app/questoes/importar/page-client.tsx` + `app/api/admin/questions/import/save/route.ts`: o parâmetro `simulado` ativa publicação e vínculo direto; sem ele, permanece `pending_review`.
- `app/simulados/[id]/editar/page-client.tsx` (`QuestionRelationCard`): renderiza todas as questões vinculadas com o tema Dark Premium da página; origem no Banco, criação manual ou importação por IA não altera a aparência do card.
- `app/simulados/novo/page-client.tsx` e `app/simulados/[id]/editar/page-client.tsx` (`Toggle`): switches locais da Dark Premium usam contraste reforçado no trilho desligado e no marcador, sem alteração funcional ou impacto na Clean Premium.

### 32.1 Estabilização do cadastro por Evento (2026-09-04)

- `app/evento/[slug]/page-client.tsx`: sessão local divergente é encerrada automaticamente somente após a intent ser validada server-side; o destino continua vindo da resposta segura.
- `app/api/auth/confirm-registration/route.ts`: reivindica o código contra concorrência, verifica cada write crítico, cria first-access antes de consumir a intent e entrega o token apenas em cookie HttpOnly escopado.
- `GET/POST app/api/auth/first-access/route.ts`: recupera o contexto inline após refresh, aceita o cookie ou o token legado da URL, preserva retomada em falha posterior à senha e apaga o cookie no sucesso completo.
- `app/cadastro/page.tsx`: restaura a etapa de senha pelo contexto server-side e trata explicitamente falha de login automático.
- O reenvio do Evento continua hash-only e substitui o link anterior, agora com mensagem explícita e logs internos sanitizados. Sem migration; cadastro comum, recovery, reCAPTCHA, Hotmart, Admin, Professor e Jornadas permanecem inalterados.

### 32.2 Automação, operação, acesso, lembretes e participantes dos Eventos (2026-09-04)

- **Status efetivo / auto início-encerramento:** `lib/server/simuladoEvents.ts` (`effectiveEventStatus`, pré-existente, fonte de verdade em tempo real). `app/api/admin/events/status-job/route.ts` (cron diário: persiste `status`/`started_at`/`closed_at` de forma idempotente, sem sobrescrever ação manual — **só reconciliação de status, não envia e-mail**). `vercel.json` (2º cron job, `0 8 * * *`).
- **Dashboard operacional Admin/professor (mesma tela, sem impersonation):** `lib/server/authGuard.ts` (`requireEventManagerPage`, novo — Admin acompanha qualquer Evento sem estar em `simulado_event_professors`, permanecendo `role=admin`; professor só o atribuído). `app/professor/eventos/[id]/page.tsx` e `.../preview/page.tsx` (guard trocado, mesma dashboard/preview reutilizada). `app/admin/eventos/[id]/page-client.tsx` (botão "Acompanhar Evento", abre `/professor/eventos/[id]?popup=1` em nova guia). `app/components/AppShell.tsx` (`isPopupRoute`, mecanismo pré-existente reutilizado — nenhum layout novo). `app/components/ui/PremiumButton.tsx` (props opcionais `target`/`rel`, novo).
- **Destino do aluno:** `app/api/student/nav-access/route.ts` (`event_destination`, novo campo). `lib/student-nav.ts` (`studentHomePath`, prioridade de Evento único). `app/contexts/AuthContext.tsx` e `app/login/page.tsx` (consumo do novo campo).
- **Priorização dos cards / glow:** `app/meus-eventos/page-client.tsx` (`sortEventRows`, `priorityEventId`). `app/globals.css` (`.student-journey-card--priority`).
- **Lembrete (exclusivamente manual — decisão de produto de 2026-09-04, sem nenhum agendamento automático):** `app/api/admin/events/[id]/route.ts` (`action: "send_reminder"`, Admin-only; GET expõe `reminder.state` via `getReminderStatusInfo`). `app/admin/eventos/[id]/ReminderButton.tsx` (3 estados — available/cooldown/sending — + cronômetro + modal de confirmação; desde 31/12/2026 abre antes a escolha do canal, ver 32.7). `app/admin/eventos/[id]/page-client.tsx` (polling de 4s enquanto `sending`). `lib/server/eventReminders.ts` (`sendEventReminderBatch`, `getReminderStatusInfo`, `eventAcceptsReminder`, `reconcileStaleSending`).
- **Cooldown de 6h:** `lib/server/eventReminders.ts` (`REMINDER_COOLDOWN_HOURS`, `getReminderStatusInfo` — considera só lotes `status='sent'`, sempre manuais).
- **Lease de `sending` (2026-09-04, correção):** `lib/server/eventReminders.ts` (`STALE_SENDING_MINUTES = 5`, `reconcileStaleSending` — reconciliação sob demanda, sem cron; distingue `23505` real de qualquer outro erro de INSERT antes de reportar "envio em andamento").
- **Registro de lembrete:** `supabase/migrations/20260904140000_create_simulado_event_reminders.sql` (tabelas `simulado_event_reminders` e `simulado_event_reminder_recipients` — **aplicada em produção em 2026-09-04**; sem coluna `source` e sem status `suppressed`, que existiam só para o automático já removido).
- **Template do e-mail de lembrete:** `lib/email/studentRegistrationTemplates.ts` (`eventReminderTemplate`, `eventReminderPlainText`).
- **Busca/A→Z de participantes (Admin):** desde 30/12/2026 em `app/components/events/EventParticipantContacts.tsx` (ver 32.4).
- **Contador de participantes no card (Admin, 2026-09-04):** `app/api/admin/events/route.ts` (embed `simulado_event_participants(count)`, uma query só, sem N+1). `app/admin/eventos/EventsCentral.tsx` (`event.participant_count`, desde 30/12/2026; ver 32.5).
- Nenhuma alteração em Hotmart, Jornada, Simulados, Resultados, TopCoins, recovery, reCAPTCHA ou nos fluxos de autenticação da Sprint anterior (`register`, `confirm-registration`, `first-access`).

### 32.3 Edição e exclusão de professor (2026-09-04)

- **Edição:** `PATCH /api/admin/professors/[id]/route.ts` (novo) — nome, WhatsApp, status ativo/inativo e e-mail. `profiles.role` nunca é tocado (permanece `professor`). Alteração de e-mail segue o mesmo padrão já usado para aluno (`updateStudentAccountEmail`, `lib/server/studentAccountService.ts`): `auth.users` primeiro, com rollback se a atualização em `professors` falhar depois — nunca um UPDATE isolado em uma única tabela. E-mail duplicado (outro professor ou aluno) é bloqueado antes de qualquer escrita.
- **Exclusão:** `DELETE /api/admin/professors/[id]/route.ts` (novo). A política não foi escolhida por conveniência — o próprio schema já define: `professors.id references auth.users(id) on delete restrict` e `simulado_event_professors.professor_id references professors(id) on delete restrict` (`supabase/migrations/20260820120000_create_simulado_events.sql`). Ou seja: **exclusão física só é possível quando o professor não está vinculado a nenhum Evento**; havendo vínculo, a rota bloqueia com `409 PROFESSOR_HAS_EVENTS` (a contagem é verificada antes de tentar, para nunca deixar a FK estourar em erro cru) e a UI oferece "Desativar professor" (`status='inactive'` + `profiles.is_active=false`, reaproveitando o campo `status` já existente e usado por `ProfessorAssignmentPicker`) como alternativa segura. Quando a exclusão é permitida, a ordem é `professors` → `profiles` → `auth.users` (invertida em relação ao aluno, porque a FK aqui é `RESTRICT`, não `CASCADE`), com reverificação final das três camadas antes de responder sucesso — mesmo padrão de `app/api/admin/students/[id]/hard-delete/route.ts`.
- **UI:** `app/admin/professores/page-client.tsx` — modal de edição (nome/e-mail/WhatsApp/status) e modal de confirmação de exclusão mostrando o nome do professor e a contagem de Eventos vinculados (reaproveitada do próprio `GET /api/admin/professors`, sem chamada extra). Admin-only (`requireAdmin`); professor não ganha nenhuma permissão de edição/exclusão sobre outros professores.

### 32.4 Contato individual com participantes por WhatsApp e e-mail (30/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Regras puras (cliente e servidor):** `lib/eventParticipantContacts.ts` (`buildEventContacts`, `countEventContacts`, `selectEventContacts`, `contactBlockReason`, `normalizeWhatsAppPhone`, `buildWhatsAppLink`, `validateContactEmail`).
- **Serviço:** `lib/server/eventParticipantContacts.ts` (`loadEventContacts`, `loadContactTarget`, `sendContactEmail`, `contactEmailTemplate`, `logContact`).
- **APIs (`requireEventManager`):** `GET /api/professor/events/[id]/contacts` (lista e contadores) e `POST /api/professor/events/[id]/contacts/[participantId]` (`channel: "email" | "whatsapp"`; WhatsApp só registra a abertura).
- **Interface compartilhada:** `app/components/events/EventParticipantContacts.tsx` (abas, busca, ordenação, `WhatsAppModal`, `EmailModal`), usada em `app/admin/eventos/[id]/page-client.tsx` e `app/professor/eventos/[id]/page-client.tsx`. Com a prop `tab`, a página controla a aba (Admin, ver 32.6).
- **Testes:** `tests/event-participant-contacts.spec.ts` e `tests/event-participant-contacts-ui.spec.ts` (este exige `npm run build` antes).
- **Regras e limites:** `docs/Sprint-evento-de-simulado.md`, 30/12/2026. Sem migration.

### 32.5 Central administrativa de Eventos (30/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Interface:** `app/admin/eventos/EventsCentral.tsx` (indicadores, pesquisa, filtros, próximo evento, cards e lista). `app/admin/eventos/page-client.tsx` mantém o carregamento, o formulário de criação e `copyRegistrationLink`.
- **Regras puras:** `app/admin/eventos/listing.ts` (`countEventsByStatus`, `selectEvents`, `EVENT_SORT_OPTIONS`).
- **Estilos:** `app/globals.css`, bloco final, escopo exclusivo `.et-events-hub` com tokens `--et-events-*`.
- **Testes:** `tests/events-central-ui.spec.ts` (exige `npm run build` antes).
- **Regras e limites:** `docs/Sprint-evento-de-simulado.md`, 30/12/2026. Sem migration; API inalterada.

### 32.6 Gerenciamento individual do Evento (31/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Interface:** `app/admin/eventos/[id]/page-client.tsx` (cabeçalho, ações, indicadores, inclusão) e `EventParticipantContacts.tsx` (lista).
- **Estilos:** `app/globals.css`, bloco final, escopo `.et-event-detail` com tokens `--et-event-*`.
- **Testes:** `tests/event-detail-ui.spec.ts` (exige `npm run build` antes). Sem migration; APIs inalteradas.

### 32.7 Lembretes do Evento por WhatsApp ou e-mail (31/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Regras e fila:** `lib/eventWhatsAppReminder.ts` (`planWhatsAppReminder`, `personalizeReminder`, `parseWhatsAppMessage`, `createWhatsAppReminderQueue`, `REMINDER_INTERVALS`; avanço manual quando `interval` é `null`).
- **Preparação:** `GET /api/admin/events/[id]/whatsapp-reminder` (Admin, somente leitura) e `loadWhatsAppReminder` em `lib/server/eventReminders.ts`.
- **Texto:** `eventReminderWhatsAppText` em `lib/email/studentRegistrationTemplates.ts`.
- **Interface:** `app/admin/eventos/[id]/ReminderDialog.tsx`, aberta por `ReminderButton.tsx`.
- **Testes:** `tests/event-whatsapp-reminder.spec.ts` e `tests/event-detail-ui.spec.ts`.
- **Regras e limites:** `docs/Sprint-evento-de-simulado.md`, 31/12/2026. Sem migration.

### 32.8 Histórico individual de lembretes (31/12/2026; publicação autorizada em 31/12/2026; homologação do proprietário pendente)

- **Regras:** `lib/eventReminderHistory.ts` (`isReminderDone`, `lastReminders`, `isRecentlyReminded`, `unconfirmedOpenings`).
- **Servidor:** `lib/server/eventReminderHistory.ts` (`loadReminderHistory`, `loadLastEmailReminders`, `recordWhatsAppReminder`).
- **Rotas (Admin):** `GET /api/admin/events/[id]/reminder-history`; `POST /api/admin/events/[id]/whatsapp-reminder`; `recent_window` em `action: "send_reminder"`.
- **Interface:** `app/admin/eventos/[id]/ReminderHistory.tsx`, usada por `ReminderDialog.tsx`, `ReminderButton.tsx` e `page-client.tsx`; prop `renderNote` em `EventParticipantContacts.tsx`.
- **Regras e limites:** `docs/Sprint-evento-de-simulado.md`, 31/12/2026. Sem migration.

## 33. Anulação/desanulação de questão no Simulado e propagação de gabarito (2026-09-06)

Regra: `simulado_questions.status` (`active|annulled`) é a fonte de verdade **operacional** de uma questão dentro de um Simulado — controla pontuação, resposta habilitada e reprocessamento. `questions.status` (Banco de Questões) é puramente **editorial** e nunca propaga para nenhum Simulado, em nenhuma direção. Alteração de gabarito (`questions.correct_alternative_label`) é a única exceção que propaga globalmente, para todos os Simulados que usam a questão. Matriz completa e garantia contra dupla bonificação: `docs/Sprint-resultados.md`.

| Responsabilidade | Arquivo/função |
|---|---|
| Motor de correção puro (fonte única de verdade, usado pelo submit e pelo reprocessamento) | `lib/simuladoScoring.ts` — `gradeSimuladoQuestion()`, `computeSimuladoAttemptResult()` |
| Orquestração do reprocessamento (server-side) | `lib/server/simuladoQuestionReprocessing.ts` — `reprocessSimulado()`, `setSimuladoQuestionAnnulment()`, `reprocessAfterAnswerKeyChange()` |
| Anular/desanular — Admin (qualquer Simulado) | `app/api/admin/simulados/[id]/questions/[relationId]/annul/route.ts` (`PATCH`) |
| Anular/desanular — Professor (só no Simulado do seu Evento) | `app/api/professor/events/[id]/questions/[relationId]/annul/route.ts` (`PATCH`, guard `requireEventManager`) |
| Alteração rápida de gabarito (dispara propagação) | `app/api/admin/questions/[id]/answer/route.ts` (`PATCH`) |
| Edição completa da questão (dispara propagação quando o gabarito muda) | `app/api/admin/questions/[id]/route.ts` (`PATCH`) |
| Bloqueio server-side de resposta a questão anulada | `app/api/student/simulados/[id]/attempts/[attemptId]/answers/route.ts` (`POST`) |
| Botão Anular/Desanular — Admin | `app/simulados/[id]/editar/page-client.tsx` (`QuestionRelationCard`) |
| Botão Anular/Desanular — Professor | `app/professor/eventos/[id]/page-client.tsx` (Modo Aula) |
| Exibição "QUESTÃO ANULADA" no resultado do aluno | `app/meus-simulados/[id]/resultado/page-client.tsx` (`ResultQuestions`) |
| Notificação ao aluno (3 tipos novos, mesmo mecanismo de `event_result_released`) | `app/components/AppShell.tsx` (`RESULT_NOTIFICATION_TYPES`) |
| Ranking do Professor (função pura, extraída para ser testável) | `lib/eventRanking.ts` — `rankedParticipants()` |
| Alerta agregado no Banco de Questões (sem N+1, deriva do select já existente) | `app/questoes/page-client.tsx` (contagem sobre `simuladoLinks`) |

Removido nesta entrega: `app/lib/utils/recalculate-question-results.ts` (função antiga de reprocessamento por gabarito — não atualizava `simulado_answers.is_correct` e usava o `result_snapshot` cacheado como fonte em vez do estado vigente; substituída integralmente por `lib/server/simuladoQuestionReprocessing.ts`).

**Fechamento (2026-09-06):** atomicidade via serialização real (compare-and-swap, sem duplicar a fórmula de correção em SQL — decisão registrada em `docs/Sprint-resultados.md`), bug real corrigido no próprio compare-and-swap (`setSimuladoQuestionAnnulment` não verificava se o `UPDATE` afetou uma linha), teste real de concorrência (`tests/simulado-question-annulment/concurrency.spec.ts`), teste real de ranking (`tests/simulado-question-annulment/ranking.spec.ts`).

**Fechamento cirúrgico (2026-09-07):** `student_notifications.revision_id` (+ `simulado_questions.status_revision_id`, `questions.answer_key_revision_id`, migration `20260907140000_notification_revision_identity.sql`) — retry da mesma revisão não duplica a notificação, mas uma revisão futura distinta (mesmo tipo) agora gera um aviso novo, em vez de sobrescrever silenciosamente o anterior. `PUT /api/admin/simulados/[id]/questions` deixou de escrever `simulado_questions.status` fora do serviço central — agora chama `setSimuladoQuestionAnnulment()`, fechando o único bypass real de todo o repositório (confirmado por varredura). Testes: `tests/simulado-question-annulment/notification-revision.spec.ts`, `tests/simulado-question-annulment/legacy-route-bypass.spec.ts`.

Testes: `tests/simulado-scoring/simulado-scoring.spec.ts` (execução real do motor puro) e `tests/simulado-question-annulment/simulado-question-annulment.spec.ts` (auditoria estrutural do código real).

**Recuperação de falha parcial (2026-09-07):** `simulado_questions.pending_reconciliation_at` (migration `20260907130000_simulado_question_annulment_reconciliation.sql`) marca, no mesmo `UPDATE` do compare-and-swap de status, que a reconciliação daquela transição (`status_revision_id`) ainda não terminou — só limpo após `reprocessSimulado()` concluir com sucesso. `processPendingReconciliationForSimulado()`/`getPendingReconciliationSummary()` (`lib/server/simuladoQuestionReprocessing.ts`) e `GET`/`POST /api/admin/simulados/[id]/reconciliation` (Admin-only) detectam e retomam pendências; `setSimuladoQuestionAnnulment()` tenta concluir automaticamente antes de aceitar uma nova transição contraditória. Testado por execução real (100 tentativas, falha determinística na 37ª) em `tests/simulado-question-annulment/reconciliation-recovery.spec.ts`, que também corrigiu um bug real (TopCoins podiam ficar permanentemente desatualizados após uma falha parcial — `resyncTopCoinEarnings()` movido para dentro do loop por tentativa). Detalhes: `docs/Sprint-resultados.md`.

**Incidente de truncamento silencioso (2026-09-07):** anulação real de `ET3582` em produção expôs que `reprocessSimulado()` buscava `simulado_answers`/`simulado_attempts`/`simulado_results` sem paginação — 135 tentativas × 12 questões (~1620 linhas) excederam o limite padrão de resposta do PostgREST (1000), cortado silenciosamente; respostas reais viraram "em branco" para 113 de 135 resultados. Corrigido com `fetchAllPages()` (`.range()` + `.order("id")` + conferência do `count` exato — nunca um `.limit()` maior). `reconcileCurrentRevision()` (nova) reprocessa a mesma revisão já concluída para corrigir o incidente, sem gerar revisão nova nem mudar status — exposta pelo endpoint de reconciliação já existente. Testado na escala real (1620 respostas) em `tests/simulado-question-annulment/large-answer-set.spec.ts`. Dados de produção ainda não corrigidos.

### 25.8 População operacional de Questões/revisão — correção final (2026-09-09)

Substitui a pendência de `questionStats` descrita acima. `lib/eventQuestionStats.ts`: `isActiveEventAttempt` compartilha a janela de dez minutos com Realizando; `selectEventQuestionAttempts` escolhe uma tentativa por aluno com vínculo participante/aluno validado. Prioridade: conclusão oficial válida, fallback primeira conclusão válida, ou tentativa ativa quando ainda não existe conclusão válida. Extras, stale, desclassificados, expirados e abandonados ficam fora da distribuição. Respostas usam a mesma paginação existente, com união dos IDs necessários; Insights continua separado e estritamente representativo/completed. Não modifica representante persistido, ranking, resultado ou liberação. Regra completa, decisões e testes: `docs/Sprint-evento-de-simulado.md`, seção 109.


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

## 34. Integração Hotmart — estado da branch técnica (2026-09-17)

Implementado em `reconcile/main-hotmart`, ainda sem merge na main ou deploy. Regras comerciais, política de attempts, catálogo e limites: [Sprint Integração Hotmart](Sprint-integracao-hotmart.md).

| Responsabilidade | Caminho |
| --- | --- |
| Webhook e core: idempotência, claim/lease, concessão, bloqueio, first access, refund e histórico | `app/api/webhooks/hotmart/route.ts`; `app/lib/server/hotmart/{auth,config,email,history,normalize,processor,refund,types}.ts` |
| Mapping, ações administrativas e reenvio | `app/api/admin/hotmart/` |
| Catálogo Sandbox e lookup | `app/lib/server/hotmart/products.ts`; `app/api/admin/hotmart/products/{route.ts,lookup/route.ts}` |
| Catálogo Produção read-only e lookup, com credenciais separadas | `app/lib/server/hotmart/productionCatalog.ts`; `app/api/admin/hotmart/products/production/{route.ts,lookup/route.ts}` |
| Lista compacta, modal, filtros, `adminFetch`, `HotmartDropdown` e popover de data via portal | `app/admin/configuracoes/hotmart/page-client.tsx` |
| Guard comercial interativo; conclusão automática e anti-cheat preservados | `lib/server/studentAssertions.ts` |
| Token próprio Hotmart e regressão de first access | `lib/security/registrationTokens.ts`; `tests/password-recovery/password-recovery.spec.ts` |
| Testes locais do core e datas comerciais | `scripts/test-hotmart-unit.cjs` |

Datas comerciais são validadas antes da compra duplicada; UCODE hexadecimal 8-4-4-4-12 é normalizado com trim/lowercase e mapping case-insensitive. Consulta de catálogo não cria mapping. As três variáveis `HOTMART_PRODUCTION_*` em `.env.example` são exclusivas do catálogo read-only; não mudam o ambiente do webhook/processor/refund.

**Vincular produto e catálogo em modal (15/10/2026):**

- `createMapping` envia `product_source`. O `POST /api/admin/hotmart` revalida o produto no catálogo da mesma origem: Produção com `lookupHotmartProductionProductByUcode`, somente leitura, e Sandbox com `lookupHotmartProductByUcode`.
- "Salvar vínculo" tem loading, bloqueio de POST concorrente e feedback de sucesso ou erro ao lado do botão. A lista de vínculos é recarregada com `load(true)`.
- `HotmartCatalogModal`, local a `page-client.tsx`, exibe o catálogo Sandbox ou Produção com busca local por nome/UCODE. Fecha por X, "Fechar", Escape ou backdrop. "Usar este produto" preenche o formulário sem salvar.
- Credenciais:
  - Sandbox: `HOTMART_CLIENT_ID`, `HOTMART_CLIENT_SECRET` e `HOTMART_BASIC_TOKEN`.
  - Catálogo real de Produção: conjunto separado `HOTMART_PRODUCTION_CLIENT_ID`, `HOTMART_PRODUCTION_CLIENT_SECRET` e `HOTMART_PRODUCTION_BASIC_TOKEN`. É usado só por `productionCatalog.ts` e deve estar configurado no ambiente Production da Vercel; não é requisito de `.env.local` para a aplicação online.
  - `HOTMART_ENVIRONMENT=production` no deployment oficial define o ambiente da integração comercial, mas não substitui `HOTMART_PRODUCTION_*`.
  - `HOTMART_HOTTOK` só autentica o webhook. A separação não altera webhook, refund ou processor.
- Sem migration. Webhook, refund e processor não foram alterados.
- Implementação e testes automatizados concluídos; validação visual/funcional final em Production será realizada após o deploy deste commit.
- Detalhes: [Sprint Integração Hotmart](Sprint-integracao-hotmart.md), entrada de 15/10/2026.

**Reconciliação de compradores históricos (15/10/2026):**

| Responsabilidade | Caminho |
| --- | --- |
| Resolução UCODE → `product_id` e histórico de vendas paginado (`/payments/api/v1/sales/history`, somente GET, `HOTMART_PRODUCTION_*`) | `app/lib/server/hotmart/productionCatalog.ts` (`findHotmartProductionProduct`, `listHotmartProductionSales`) |
| Contexto do banco, classificação, resumo e importação idempotente via processor | `app/lib/server/hotmart/buyerReconciliation.ts` |
| Prévia somente leitura | `GET /api/admin/hotmart/mappings/[id]/buyers` |
| Inserção dos códigos selecionados, revalidados na Hotmart | `POST /api/admin/hotmart/mappings/[id]/buyers/import` |
| Botão permanente, resumo pós-vínculo e modal "Compradores Hotmart" | `app/admin/configuracoes/hotmart/page-client.tsx` (`HotmartBuyersModal`) |

- **Elegíveis:** `APPROVED` e `COMPLETE`.
- **Acesso:** calculado a partir da data original da compra. Expirados não são selecionáveis.
- **Já inseridos:** nunca são alterados.
- **Sem migration:** a rastreabilidade fica em `hotmart_history`.
- Validação com compradores reais pendente do teste controlado em Production.
- **Diagnóstico da consulta (15/10/2026):** cada falha de `listHotmartProductionSales` carrega etapa, status HTTP remoto e página (`HotmartProductionCatalogError.details`).
  - `logHotmartSalesDiagnostic` (`buyerReconciliation.ts`) registra `[HOTMART_SALES_DIAGNOSTIC]` sem segredo nem dado de comprador.
  - 429/5xx têm uma nova tentativa; corpo vazio vale como zero vendas.
  - O Admin vê o status remoto na mensagem.

### 34.1. Detector contextual de referências de imagem e separação de Tópicos

- `lib/questions/image-pending.ts`: detecção contextual que reduz falsos positivos e enumera ocorrências individuais.
- `app/components/questions/QuestionEditor.tsx` e `RichTextEditor.tsx`: ação **“Não é uma imagem”** por ocorrência e restauração. A rejeição é mantida no HTML com `data-image-ref="rejected"`; o contador ignora ocorrências rejeitadas.
- `scripts/test-image-detector-unit.cjs`: detector e round-trip HTML local, incluindo rejeitar, serializar, reabrir e restaurar. Usa DOM local e persistência simulada; **não usa banco real**.
- `app/components/questions/EvaluatedTopicsInput.tsx`: portal de sugestões de Tópicos, separado dos dropdowns Hotmart; preservada a evolução da main. `onAutoPrepareForQueue` e os fluxos recentes do Banco/Revisão também foram preservados.

O fechamento técnico do delta não libera merge: permanecem as 20 falhas 401 pendentes de auditoria e o débito de lint preexistente, sem diagnóstico novo introduzido pelo detector. G5 alternativo permanece em quarentena.

**Fechamento posterior (21/09/2026):** o merge para `main` já ocorreu — todo o código listado na tabela acima está commitado em `main` — e a integração foi homologada em produção (concessão, idempotência e reversão validadas via webhook real). G5 continua fora da linha oficial, confirmado ao vivo no schema operacional. Detalhes completos: `docs/Sprint-integracao-hotmart.md`, entrada "21/09/2026 — Fechamento definitivo: produção homologada", e `docs/status-atual.md`.

## Configuracoes contextuais - Fase B local (02/10/2026)

- lib/server/contextualSimuladoSettings.ts: parseContextualSettings (validacao administrativa), resolveContextualSettings (vinculo autenticado + precedencia), isAttemptResultReleased e releasedAttemptIds (autorizacao de leitura), reconcileJornadaResultReleases (2026-10-08: reconciliacao pos-commit de `result_released_at`, chamada por completeSimuladoAttempt e pelo PATCH de Jornada ao salvar `released`; o trigger decide pela politica confirmada).
- app/simulados/components/ContextSettingsFields.tsx: controles administrativos compartilhados de contexto, explicacoes hover/foco, fechamento obrigatorio em feedback imediato. Navegacao com opcoes "Herdar do Simulado" (`null`), "Navegacao aberta" e "Navegacao fechada"; com feedback imediato o campo fica bloqueado e explica o motivo. Tooltip abre so pelo gatilho e nao captura cliques. No modo Jornada, grade `md:2/lg:3` com `attemptsControl` (Tentativas permitidas) e Ajudas por tentativa usando o mesmo rotulo dos selects; Eventos mantem a grade de 2 colunas (08/10/2026). Exporta tambem `JornadaSettingsPanel` (painel premium com icone, titulo e rodape, contraste local dos controles) e `jornadaPanelGrid` (1 coluna no celular, 2 de 768 a 1359 px, 3 a partir de 1360 px), usados apenas nas telas de criacao/edicao de Jornada para "Configuracoes dos Simulados" e "Planejamento da Jornada".
- app/admin/jornadas/[id]/editar/page-client.tsx (aba Simulados): card de cada vinculo com "Ajuda da Coruja neste Simulado": "Usar configuracao da Jornada (N ajudas | desabilitada)" (override null, usa o padrao salvo da Jornada), "Personalizar neste Simulado" (override true + "Quantidade de ajudas por tentativa", inicia com o padrao da Jornada) e "Desabilitar neste Simulado" (override false). Grava somente `jornada_simulados.owl_help_enabled_override`/`owl_help_limit_override` via `PATCH /api/admin/jornadas/[id]/simulados` (saveOwlOverride); resolucao em `resolveContextualSettings` e limite aplicado por `consume_student_owl_help`. Sem coluna ou migration nova (08/10/2026).
- PATCH /api/admin/jornadas/[id]/simulados: Coruja por vinculo, heranca/excecao e validacao de propriedade.
- lib/server/simuladoAttemptCompletion.ts: mesma engine de correcao, com disponibilizacao contextual do resultado/TopCoins.
- app/lib/server/topcoinsSync.ts: reconciliacao por attempt_id, liberacao e preservacao de creditos sem duplicidade.
- Migration 20261008120000_restrict_close_stale_user_sessions.sql (08/10/2026): executada manualmente pelo proprietario no Supabase operacional em 08/10/2026 (fora do ledger); ACL verificado por leitura `{postgres=X/postgres,service_role=X/postgres}`; revoga EXECUTE de PUBLIC, anon e authenticated em close_stale_user_sessions(integer) (SECURITY DEFINER sem uso pela aplicacao) e mantem service_role. Independente do codigo.
- Migration 20261002120000_contextual_simulado_settings.sql: executada manualmente pelo proprietario no Supabase operacional em 08/10/2026 (fora do ledger; o comentario "PREPARADA, NAO EXECUTADA" do arquivo e historico e o arquivo nao foi alterado); 12 colunas, 2 triggers, constraints e funcoes verificados por leitura com hash identico ao arquivo; consume_student_owl_help atomico, sequencia fechada independente de feedback, autorizacao definitiva de Jornada.
- Testes novos: tests/contextual-simulado-settings.spec.ts. Contratos antigos atualizados em context-attempt-limits, student-journey-access e jornada-admin-create.
- Descricao completa, inventario, compatibilidade, riscos e implantacao: docs/Sprint-simulados.md, Fase B de 02/10/2026. Sem commit/push/deploy ou alteracao remota.

## 35. Modo Apresentação de Questões — popup Normal / Vertical 9:16 (2026-10-20)

**Função:** apresentar uma questão do Banco em janela independente e limpa para videoaulas, compartilhamento de tela e Reels/Stories/Shorts. Somente leitura.

**Arquivos:**

- `app/questoes/[id]/preview/page.tsx`: Server Component. `requireAdminPage()` antes da leitura, somente SELECT e `metadata.title` da janela.
- `app/questoes/[id]/preview/page-client.tsx`: barra de ferramentas (`role="toolbar"`, seletor `role="radiogroup"` com setas/Home/End) e composições `data-presentation-composition="normal|vertical"`. Exporta `VERTICAL_CANVAS`, `VERTICAL_SAFE_AREA` e `computeVerticalScale`.
- `lib/questions/question-presentation-window.ts`: `openQuestionPresentationWindow(id)` abre o popup (`popup=yes,resizable=yes,scrollbars=yes`, nome por questão, opener desfeito) e retorna `false` quando o navegador bloqueia. Também expõe `QUESTION_PRESENTATION_BLOCKED_MESSAGE` e `getQuestionPresentationPath`.
- Pontos de entrada: `app/questoes/page-client.tsx` (botão "Visualizar" do card) e `app/components/questions/QuestionEditor.tsx` (`openPreview`, após confirmação).
- `app/components/AppShell.tsx`: `/^\/questoes\/[^/]+\/preview$/` em `isFocusRoute`, renderizado sem sidebar, header e `.et-admin-dark-content`.

**Regras:**

- Normal é o modo padrão. A alternância não recarrega a página nem perde o estado (gabarito, comentário).
- Vertical: área lógica fixa 1080 × 1920; a moldura recebe `1080·s × 1920·s` com `s = min(1, largura/1080, altura/1920)` via ResizeObserver. A zona de leitura (`VERTICAL_SAFE_AREA`: topo 230, base 96, laterais 96; vigente desde a seção 35.3) contém metadados, enunciado e alternativas; a logomarca (`VERTICAL_LOGO`: 56–206 px) ocupa a faixa superior. O guia "Área segura" é opcional e fica desligado por padrão.
- Conteúdo extenso rola dentro da zona segura (`data-presentation-scroll="vertical"`); a página em si não rola no Vertical.
- HTML rico: o normalizador local decodifica entidades e normaliza `<mark>`; cor, fonte, tamanho e altura de linha inline são neutralizados (contraste); destaques, listas, tabelas e imagens são preservados e limitados à largura. O normalizador anterior trocava **todo** `</span>` por `</mark>`, o que podia deixar spans abertos; esse trecho foi removido.
- Gabarito e comentário iniciam ocultos. Certo/Errado segue a convenção existente (Errado correto em vermelho, coruja no marcador).
- A barra de ferramentas e o guia de área segura ficam fora da composição capturável.
- Botões da barra são nativos: `PremiumButton` não aceita `role`/`aria-checked`/`aria-pressed`/`onKeyDown` nem tamanho compacto (mesmo critério do preview anterior e do `PrintToolbar`).
- `PrintSlideFrame` (16:9, módulo de impressão de Simulados) não foi alterado nem reutilizado; o Vertical aplica o mesmo princípio de "maior retângulo que cabe".

**Testes:** `tests/question-presentation-mode.spec.ts` (19 casos). O Client Component real é montado no Chromium com o CSS do `npm run build`, servido por `context.route`, sem servidor nem banco. Requer build atualizado.

**Não implementado nesta Sprint:** exportação de imagem/vídeo; alteração do "Visualizar questão" de `/questoes/nova`. (A cópia da questão como imagem PNG foi adicionada depois, na seção 35.5; exportação de vídeo continua inexistente.)

### 35.1 Adendo — Mostrar fonte (2026-10-20)

- Controle **Mostrar fonte / Ocultar fonte** na barra (`aria-pressed`, mouse e teclado), desativado a cada nova abertura e preservado ao alternar Normal/Vertical. Independente de gabarito e comentário.
- Linha `data-presentation-source` ("FONTE" em laranja + `Banca • Concurso • Ano`), primeiro elemento do corpo da questão: imediatamente antes do enunciado (imagem do enunciado, quando houver, e texto), menor que o enunciado. No Vertical fica dentro da zona segura e rola com o conteúdo.
- Fontes dos dados: `exam_boards.name` (Banca), `questions.orgao` (Concurso — único campo de concurso nas questões; não há cargo) e `questions.year` (Ano). `buildPresentationData` → `sourceParts`. Campos vazios ou só com espaços são omitidos; sem nenhum → "Fonte não informada". Não há formatador de origem preexistente; a banca é exibida como gravada.
- `page.tsx` lê `year, orgao` no SELECT existente. Sem API, migration ou escrita.
- Testes 13–15 em `tests/question-presentation-mode.spec.ts` (total 22).

### 35.2 Refinamento — ajuste tipográfico inteligente do Vertical (2026-10-20)

- `VerticalFitScroll` (em `page-client.tsx`) envolve a área rolável do Vertical (`data-presentation-scroll="vertical"`). Aplica propriedades `--vt-*` (fontes de enunciado, alternativas, fonte, gabarito e comentário; espaçamentos entre blocos, entre alternativas, padding dos cartões e margens de fonte/gabarito/comentário) e expõe `data-fit-level` e `data-fit-overflow`.
- `VERTICAL_FIT_LEVELS` (12 níveis) e `VERTICAL_FONT_LIMITS` (enunciado 38→30, alternativas 34→28, fonte 26→24) são exportados. Os níveis 0–3 mantêm as fontes e reduzem os espaçamentos (100/85/70/55%); os níveis 4–11 reduzem o enunciado 1 px por vez, com alternativas, fonte, gabarito (32 px de base) e comentário (30 px de base) proporcionais.
- Medição: o primeiro nível em que `scrollHeight <= clientHeight`. São medidas de layout na composição nativa, independentes do `transform: scale` da moldura. Sem nível que caiba, usa o último e mantém a rolagem.
- Gatilhos: montagem do Vertical, mudança de fonte/gabarito/comentário (`fitKey`), eventos `load`/`error` de imagens em captura e `document.fonts.ready`. Não há ResizeObserver no conteúdo: redimensionar a janela não muda o nível, porque a composição é fixa em 1080 × 1920.
- Inalterados: logomarca, zona segura, chips de metadados, tamanho máximo das imagens, badges, o 9:16 e todo o Modo Normal (`VARIANT_STYLES.normal`).
- Testes F1–F9 em `tests/question-presentation-mode.spec.ts`. A referência do Normal fica em `tests/question-presentation-normal-golden.json` (estilos computados capturados antes do ajuste, em 1600 e 700 px de largura).

### 35.3 Correção — aproveitamento máximo da altura do Vertical (2026-10-20)

- Causa medida: `VERTICAL_SAFE_AREA.bottom = 380` (reserva presumida para os controles do Instagram), além de 44 px ociosos sob a logomarca na zona de topo de 250 px. A área de leitura ficava com 1150 de 1920 px.
- Vigente: `VERTICAL_LOGO = { top: 56, height: 150 }` (logomarca posicionada explicitamente, mesma posição e tamanho) e `VERTICAL_SAFE_AREA = { top: 230, bottom: 96, left: 96, right: 96 }`. A base é igual às laterais, formando uma moldura simétrica. A área rolável vai de 370 a 1824 px (1454 px de altura).
- O ajuste tipográfico (35.2) não mudou: os mesmos 12 níveis agora medem contra a nova altura. `verticalFitVariables(level)` foi exportada (mapeamento puro nível → `--vt-*`) para os testes provarem que o nível escolhido é o mínimo necessário.
- Testes G1–G4: geometria (logomarca, topo, base de 96 px, altura ≥ 1450 px e > 75% da composição), redução mínima (o nível anterior ao escolhido transborda), antes x depois (40 palavras: nível 2 → 0; 60 palavras: 35 → 38 px; cinco alternativas extensas sem rolagem) e questão muito longa com fonte, gabarito e comentário rolando até o último bloco.

### 35.4 Encerramento (2026-10-20)

- Total de `tests/question-presentation-mode.spec.ts` ao encerrar esta Sprint: 35 casos (19 iniciais + 3 da fonte + 9 do ajuste tipográfico + 4 da altura útil). Total vigente: ver 35.5.
- Verificações finais: suíte local completa 949/949, spec 35/35, TypeScript, build, ESLint sem diagnóstico novo e `git diff --check`. Sem migration. Homologação visual autenticada pendente (ver `docs/status-atual.md`).

### 35.5 Copiar questão como imagem — padrão Raio-X, tema Clean (2026-11-11)

- **Acesso:** Banco de Questões → "Visualizar" (card da listagem ou editor `QuestionEditor`) → popup do Modo Apresentação (`/questoes/[id]/preview`).
- **Botão:** "Copiar questão como imagem" na barra de ferramentas do Modo Apresentação (`data-presentation-copy-image="idle|copying|copied|error"`), depois de "Mostrar fonte"/"Área segura". Fica fora da composição e funciona nos modos Normal e Vertical. Estados: copiando (spinner, desabilitado, `copyingRef` impede capturas simultâneas), copiado e erro. Toast `role="status"` (`data-presentation-copy-toast`) por 3,2 s.
- **Arquivos:** `app/questoes/[id]/preview/question-image-capture.tsx` (novo: `QuestionCaptureCard`, `renderQuestionCapture`, `copyQuestionCaptureToClipboard`, `CAPTURE_STYLES`) e `page-client.tsx` (`buildCaptureData`, `DIFFICULTY_LABELS`, estado/handler `copyAsImage`, botão e toast).
- **Reutilização do Raio-X:** `relatorio/page-client.tsx` **não foi alterado**. Sua captura está acoplada às classes `.rx-*` e não tem teste automatizado; extrair um utilitário compartilhado exigiria mexer na captura aprovada. As técnicas validadas foram reproduzidas no módulo novo: correção da sonda de métricas do `html2canvas` (`H2C_METRICS_PROBE`), `decode()` de todas as imagens, `backgroundColor: null`, `useCORS`, cor explícita de SVG no `onclone`, `ClipboardItem` com Promise e as mesmas mensagens de erro.
- **Cartão de captura:** representação própria montada com `createRoot` num host `position:fixed; left:-100000px`, só durante a captura. É removida no `finally`, inclusive em erro. A tela original não muda (DOM, rolagem, modo, gabarito e composição Vertical). Valores do `.rx-question-card` com os overrides do tema **Clean** do Raio-X: fundo branco, linhas `#e2e8f0`, alternativas `#f8fafc`, letras em círculo branco com `border`, chip do código em gradiente laranja. Largura fixa de 960 px e escala 3 (PNG de 2880 px de largura). A escala é reduzida apenas se um lado passar de 16384 px; abaixo de 1×, a cópia é recusada com erro. A altura acompanha o conteúdo, sem redução de fonte.
- **Recorte e transparência:** o PNG contém exatamente o cartão (`border-radius: 18px`, sem sombra externa); `backgroundColor: null` deixa transparentes os cantos fora do arredondamento. Barra de ferramentas, botão, toast e fundo da página nunca entram na imagem.
- **Metadados:** cabeçalho com o código; título = Assunto (ou Disciplina); tags = Disciplina (quando o título é o Assunto) e Banca; com "Mostrar fonte" ativo, Banca, Concurso (`orgao`) e Ano. Dificuldade `n / 5` com os rótulos do Banco (1 Muito fácil … 5 Muito difícil) e a paleta do Raio-X. Campos ausentes são omitidos, sem textos substitutos.
- **Gabarito:** neutro por construção: `QuestionCaptureData` não recebe `is_correct`, gabarito nem comentário. As alternativas saem idênticas mesmo com "Mostrar gabarito" ativo na tela. Certo/Errado: duas opções `C`/`E` com os textos Certo/Errado.
- **HTML rico:** mesmo `toPresentationHtml` da apresentação; `.qcap-rich` neutraliza cor, fonte, tamanho e altura de linha inline e mantém `white-space: pre-wrap` (como `.richtext-editor`), para que quebras gravadas como `\n` dentro de `<p>` sejam preservadas. Listas, tabelas, `mark` e imagens também são preservados.
- **Imagens:** `crossorigin="anonymous"` em todas as imagens (inclusive no HTML rico, via `withCors`) já na primeira requisição. Origem sem CORS, 404 ou largura zero interrompem a cópia com "Não foi possível carregar todas as imagens da questão (a origem de alguma imagem não permite a cópia). Nada foi copiado.", em vez de copiar sem a imagem.
- **Testes:** `tests/question-presentation-mode.spec.ts`, blocos "Copiar questão como imagem" (C1–C14, C9b) e "área de transferência real" (C15), mais 1 contrato de código (Raio-X intacto; cartão sem dados de gabarito). Total do spec: 54 casos. O PNG gerado pelo `html2canvas` no Chromium é analisado por pixel (dimensões, cantos, fundo Clean, alternativas idênticas, letras/tags/código centralizados ≤ 2 px). C9b reproduz a questão ET3661 (quebras com `\n`). `CAPTURE_PNG_OUT=<arquivo.png>` grava o PNG do C9b para inspeção visual. A recusa de CORS é simulada com `Access-Control-Allow-Origin` de outra origem, porque o `route.fulfill` do Playwright preenche o cabeçalho quando ausente.
- **Limitações de validação (não homologado):** área de transferência validada somente no Chromium (Playwright); colagem no PowerPoint não validada; imagens reais do Storage com sessão autenticada não verificadas integralmente; Safari e Firefox não homologados.
