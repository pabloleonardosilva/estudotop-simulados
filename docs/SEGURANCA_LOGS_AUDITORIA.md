# Segurança de logs, auditoria e monitoramento

## Estruturas

- `admin_audit_logs`: ações administrativas sensíveis.
- `security_event_logs`: autenticação negada, forbidden, IDOR, aluno bloqueado e segredo de cron inválido.
- `system_error_logs`: falhas técnicas relevantes com mensagem/stack sanitizados.
- `student_activity_log`: estrutura existente ampliada para ações relevantes, entidade, IP e user-agent.

As migrations são `supabase/migrations/20260702120000_security_audit_logs.sql` e `supabase/migrations/20260702130000_protect_security_audit_logs.sql`. A segunda habilita RLS e revoga todos os privilégios de `anon` e `authenticated`; inserção e consulta usam service role exclusivamente no servidor, e a API de leitura exige admin.

## Helper central

`app/lib/server/auditLogger.ts` exporta:

- `getRequestContext`
- `sanitizeLogMetadata`
- `logAdminAction`
- `logSecurityEvent`
- `logSystemError`
- `logStudentActivity`

O helper não registra Authorization, cookies ou segredos. Chaves sensíveis são substituídas por `[redacted]`, strings/arrays são limitados e falha de insert é reportada no log técnico do servidor e absorvida para não afetar a operação principal.

## Eventos instrumentados

Administrativos: criação/alteração/status/reset de senha/reenvio de boas-vindas de aluno, criação/edição/publicação/arquivamento/exclusão de simulado, criação/edição/arquivamento/exclusão de Jornada, matrícula e alteração de matrícula, criação/edição/exclusão/importação/operação em lote de questão e execução do cron.

Segurança: token ausente/inválido, admin sem permissão, aluno bloqueado, matrícula/liberação inválida, tentativa pertencente a outro aluno, simulado divergente e segredo de cron inválido.

Aluno: abertura de Jornada/simulado, início/retomada/submissão de tentativa, visualização de resultado, atualização de notas e envio de feedback. Respostas individuais não são logadas para evitar volume e conteúdo sensível.

Sistema: falhas críticas nas rotas instrumentadas, cron, envio de e-mail do cron/matrícula, tentativa, submissão, notas e feedback.

## Severidades

- `info`: operação normal relevante.
- `warning`: acesso negado, tentativa suspeita ou operação parcialmente falha.
- `error`: falha técnica relevante.
- `critical`: reservado para vazamento, invasão, corrupção ou operação destrutiva indevida confirmada.

## Consulta

- API: `GET /api/admin/logs`, protegida por `requireAdmin`.
- Página: `/admin/logs`, protegida por `requireAdminPage`.
- Tipos: `admin`, `security`, `system`, `student`.
- Filtros na API e no painel: severidade, ação/evento, ator/aluno, entidade, período e paginação; máximo 100, padrão 50.
- O painel é somente leitura e não expõe funções de edição/exclusão.

## Investigação

- IDOR: filtrar `type=security` e eventos `student.idor_attempt`/`student.invalid_attempt_access`, correlacionando ator, recurso, rota, IP e horário.
- Cron: filtrar eventos `cron.invalid_secret`, ações `admin.cron.release_job.*` e erros com source `api.admin.jornadas.release_job`.
- Aluno bloqueado: filtrar `student.blocked_access` por actor ID/IP e comparar com status do aluno.
- Erro operacional: usar `type=system`, source e período; nunca copiar stack para canais públicos sem revisão.

## Retenção e LGPD

IP, user-agent, identificadores e rotas são dados técnicos vinculáveis a pessoas. Recomenda-se retenção inicial de 180 dias para segurança/admin/sistema e alinhamento da atividade pedagógica à política do histórico do aluno. A retenção definitiva exige validação jurídica e operacional. Acesso deve permanecer restrito a administradores; exportações devem ser minimizadas e protegidas.

## Exclusão definitiva de aluno (2026-08-21)

`POST /api/admin/students/[id]/hard-delete` registra `student_hard_deleted` em `system_activity_logs` (sucesso; desde 23/12/2026, com `mode` `full_identity`/`student_condition_only` e inventário `had_history[{type,count}]`, nunca a senha) e `admin.hard_delete_wrong_password` em `security_event_logs` (senha do Admin incorreta, HTTP 403). Falhas parciais vão para `system_error_logs` (source `student_hard_delete_api`) com a etapa/tabela. Os próprios logs de segurança/sistema/sessão do aluno excluído (`security_event_logs`, `system_activity_logs`, `system_error_logs`, `user_sessions`) **não são removidos** por essa operação — não possuem FK para `students`/`profiles` e permanecem sob a retenção de 180 dias já recomendada acima, referenciando um `actor_id` de conta já removida.

## Contato individual com participantes de Evento (2026-12-30)

`security_event_logs` recebe `event_contact_email_accepted`, `event_contact_email_failed` e `event_contact_whatsapp_opened`, com operador, papel, participante, Evento e canal. Assunto e mensagem **não** são gravados: o e-mail guarda apenas um hash para detectar repetição. `accepted` significa aceito pelo provedor, não entregue; `whatsapp_opened` significa que o link foi aberto, não que houve envio.

A tabela foi escolhida porque `system_activity_logs.actor_type` não aceita professor. Os limites de envio leem esses registros: apagá-los reinicia a contagem de 24 h/1 h.

## Lembretes de Evento por WhatsApp (2026-12-31)

`security_event_logs` recebe `event_contact_whatsapp_opened` (conversa aberta), `event_reminder_whatsapp_confirmed` (envio confirmado pelo operador), `event_reminder_whatsapp_skipped` e `event_reminder_whatsapp_open_failed`. Em `metadata`: `event_id`, `student_id`, `operation_id`, `channel`, `outcome` e `source = "event_reminder"`, que separa o lembrete do contato individual. Telefone e mensagem **não** são gravados; nenhum registro indica entrega ou leitura.

**Retenção:** esses registros são a fonte do histórico de lembretes por WhatsApp. Se forem apagados (por exemplo, ao aplicar os 180 dias recomendados), o participante volta a constar como não lembrado por esse canal.

**Avaliação (31/12/2026):** o uso é compatível com a política atual: acesso só de Admin, sem telefone nem mensagem, e nenhuma rotina do projeto apaga esses registros. As janelas de 6, 24 e 48 horas cabem com folga em 180 dias. Limites:

- "Desde o primeiro lembrete deste Evento" e a consulta do histórico só alcançam o período retido.
- Cada registro inclui IP e user-agent do operador, dados que o histórico em si não precisa.
- Os registros sobrevivem à exclusão definitiva do aluno, com o `student_id`, como os demais logs.
- Antes de criar uma rotina de expurgo, decidir se esses eventos ficam de fora ou migram para tabela própria.

## Eventos deliberadamente não instrumentados

- Cada resposta, clique, filtro ou navegação de interface.
- Payloads completos, enunciados, respostas textuais, tokens, cookies, senhas, secrets ou headers completos.
- Todas as rotas admin/IA em detalhe; a cobertura desta sprint prioriza entidades e fluxos críticos e deve ser expandida gradualmente.
