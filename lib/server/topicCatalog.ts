import "server-only";

import { fetchAllPages } from "@/lib/server/supabasePagination";

// Leitura integral do catálogo de tópicos (tabela `topics`), global ou dentro de
// um escopo filtrado (ver filtros abaixo). Uma consulta única é cortada silenciosamente pelo
// limite de linhas do PostgREST (1.000): com 1.081 tópicos, os últimos em
// ordem alfabética sumiam do Gerenciamento de Tópicos, dos filtros do Banco e
// da Revisão e do modal do Banco no editor de Simulados (auditoria de
// 21/11/2026, docs/INDICE_FUNCOES_SISTEMA.md).
//
// Reaproveita fetchAllPages (lotes de 1.000 via .range(), continua enquanto o
// lote vier cheio e confere o total com o `count` exato). Aqui se acrescenta:
// - ordem determinística `name, id`: preserva a ordem por nome que as telas já
//   recebiam e desempata homônimos pela chave primária, sem pular nem repetir
//   linhas entre lotes;
// - `count` obrigatório: sem ele não há como provar que a lista está completa;
// - trava contra laço infinito: um lote pedido além do total informado lança
//   erro em vez de continuar.
// Tudo ou nada: em qualquer falha lança erro; nunca devolve lista parcial.
//
// Filtros opcionais (mesma semântica da consulta original de GET /api/admin/topics),
// sempre aplicados no banco antes da paginação, então cada lote já sai do escopo
// pedido: subjectId → subject_id = X; disciplineId → discipline_id = X;
// directOnly → subject_id IS NULL; activeOnly → is_active = true.

const TOPIC_CATALOG_INCOMPLETE_MESSAGE = "Catálogo de tópicos incompleto: o total carregado divergiu do total informado pelo banco.";

type TopicPageResult<T> = { data: T[] | null; error: { message: string } | null; count?: number | null };

type TopicCatalogQuery<T> = PromiseLike<TopicPageResult<T>> & {
  order: (column: string, options: { ascending: boolean }) => TopicCatalogQuery<T>;
  eq: (column: string, value: unknown) => TopicCatalogQuery<T>;
  is: (column: string, value: null) => TopicCatalogQuery<T>;
  range: (from: number, to: number) => PromiseLike<TopicPageResult<T>>;
};

type TopicCatalogClient = {
  from: (table: "topics") => { select: (columns: string, options: { count: "exact" }) => unknown };
};

export type TopicCatalogFilters = {
  subjectId?: string | null;
  disciplineId?: string | null;
  directOnly?: boolean;
  activeOnly?: boolean;
};

export async function fetchAllTopics<T>(
  supabase: TopicCatalogClient,
  columns: string,
  options: TopicCatalogFilters = {},
): Promise<T[]> {
  let expectedTotal: number | null = null;

  return fetchAllPages<T>(async (from, to) => {
    if (expectedTotal !== null && from > expectedTotal) {
      throw new Error(`${TOPIC_CATALOG_INCOMPLETE_MESSAGE} (lote a partir da linha ${from} pedido com total de ${expectedTotal}.)`);
    }

    let query = (supabase.from("topics").select(columns, { count: "exact" }) as TopicCatalogQuery<T>)
      .order("name", { ascending: true })
      .order("id", { ascending: true });
    if (options.subjectId) query = query.eq("subject_id", options.subjectId);
    if (options.disciplineId) query = query.eq("discipline_id", options.disciplineId);
    if (options.directOnly) query = query.is("subject_id", null);
    if (options.activeOnly) query = query.eq("is_active", true);

    const page = await query.range(from, to);
    if (!page.error) {
      if (typeof page.count !== "number") {
        throw new Error(`${TOPIC_CATALOG_INCOMPLETE_MESSAGE} (o banco não informou o total.)`);
      }
      if (expectedTotal === null) expectedTotal = page.count;
    }
    return page;
  }, TOPIC_CATALOG_INCOMPLETE_MESSAGE);
}
