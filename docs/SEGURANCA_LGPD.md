# Mapeamento técnico-operacional LGPD

Este documento apoia a operação e não substitui parecer jurídico.

## Dados tratados

- Cadastrais: nome, e-mail, telefone, CPF, avatar, identificadores Supabase/Auth, status e concursos/interesses quando informados.
- Pedagógicos: Jornadas, liberações, simulados, tentativas, respostas, notas, resultados, desempenho, feedbacks e anotações.
- Técnicos e segurança: horários, último login, atividade, mudanças de resposta, violações de foco, eventos antifraude, IP e user-agent nos logs de auditoria.
- Auditoria: as tabelas da Sprint Segurança E armazenam IP, user-agent, rota, ator, entidade e metadata sanitizada para investigação e segurança, com acesso restrito a admin e retenção limitada conforme `SEGURANCA_LOGS_AUDITORIA.md`.
- Comunicação: e-mails transacionais, horário/status de envio e erros quando armazenados.

## Finalidades operacionais

- autenticação e gestão da conta;
- entrega, correção e histórico do serviço educacional;
- suporte e comunicações transacionais;
- segurança, prevenção de fraude e continuidade;
- melhoria pedagógica e estatísticas, preferencialmente agregadas/anonymizadas.

## Bases a validar juridicamente

Execução do serviço educacional e legítimo interesse para segurança são hipóteses operacionais prováveis. Obrigações legais, consentimento e retenções específicas devem ser validados pelo responsável jurídico; não são afirmados definitivamente aqui.

## Princípios técnicos

- coletar apenas o necessário;
- limitar acesso por função e propriedade;
- não exportar segredos, hashes, dados de terceiros ou gabaritos protegidos;
- bloquear a conta antes de qualquer exclusão irreversível;
- preservar histórico somente quando houver finalidade e prazo definidos;
- anonymizar estatísticas sempre que possível.

## Direitos e solicitações

Solicitações de acesso, correção, exportação, oposição ou exclusão exigem validação de identidade, registro interno, revisão do escopo e entrega segura. Prazo legal e exceções devem ser confirmados por orientação jurídica aplicável.

## Exclusão definitiva de aluno (2026-08-21)

A exclusão comum detecta histórico (409) e encaminha para a exclusão total com confirmação reforçada, a exceção controlada — `POST /api/admin/students/[id]/hard-delete` — que remove definitivamente o aluno e seu patrimônio pedagógico mesmo com histórico, mediante reautenticação da senha do Admin e confirmação textual explícita. Logs de segurança/sistema (IP, user-agent, ator) não são apagados nessa operação, por não pertencerem à conta do titular e por estarem sob a política de retenção de `SEGURANCA_LOGS_AUDITORIA.md`. Ver `docs/INDICE_FUNCOES_SISTEMA.md`, seção de gestão de Alunos, para o detalhamento técnico completo.

Revisão de 23/12/2026:
- Registros comerciais Hotmart (transações, vínculos de acesso e histórico) são preservados e, enquanto existirem, impedem a exclusão (409, nada é apagado). A exclusão ou anonimização desses registros depende de validação jurídica e não está implementada.
- Quando a mesma identidade também é professor, a exclusão remove apenas os dados de aluno; a conta e o papel profissional permanecem.
- No aluno puro, os resíduos cadastrais do e-mail (confirmações, tentativa de cadastro, intents não consumidas) também são removidos. Isso permite usar a exclusão como reset total de um aluno puro de teste, com novo cadastro posterior do mesmo e-mail. Para preservar conta e histórico, a ação correta continua sendo desativar.
