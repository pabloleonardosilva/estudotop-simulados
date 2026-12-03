-- Modalidade de liberação dos Simulados por Jornada (jornadas.release_mode).
-- PREPARADA, NÃO EXECUTADA. Aplicar ANTES do deploy do código que lê a coluna.
--
--   schedule_only                       → Por cronograma: a data programada basta.
--   schedule_and_previous               → Progressiva: data programada E conclusão do anterior
--                                         (regra vigente até esta migration).
--   schedule_and_previous_full_release  → Progressiva com acesso integral: progressiva até a
--                                         data programada do último Simulado da matrícula; nessa
--                                         data, todos os ainda bloqueados são liberados.
--
-- Compatibilidade: o default do banco é 'schedule_and_previous', então todas as Jornadas
-- existentes (e qualquer inserção feita pelo código anterior, que não envia o campo) mantêm
-- exatamente o comportamento atual. A opção inicial de novas Jornadas
-- ('schedule_and_previous_full_release') é aplicada pela API/interface, não pelo banco.
-- Não altera student_jornada_simulados, tentativas, resultados nem cronogramas individuais.
-- Rollback: alter table public.jornadas drop constraint jornadas_release_mode_check,
--           drop column release_mode;
begin;

alter table public.jornadas
  add column if not exists release_mode text not null default 'schedule_and_previous';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.jornadas'::regclass
      and conname = 'jornadas_release_mode_check'
  ) then
    alter table public.jornadas
      add constraint jornadas_release_mode_check
      check (release_mode in ('schedule_only', 'schedule_and_previous', 'schedule_and_previous_full_release'));
  end if;
end $$;

comment on column public.jornadas.release_mode is
  'Modalidade de liberação dos Simulados: schedule_only | schedule_and_previous | schedule_and_previous_full_release.';

commit;
