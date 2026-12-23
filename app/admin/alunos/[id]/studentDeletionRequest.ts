import { adminFetch } from "@/lib/supabase/adminFetch";

export type StudentDeletionResponse = {
  ok?: boolean;
  message?: string;
  code?: string;
  mode?: "full_identity" | "student_condition_only";
  dependencies?: Array<{ type: string; count: number }>;
};

export class StudentDeletionTimeoutError extends Error {}

export const STUDENT_DELETION_TIMEOUT_MS = 60_000;

/**
 * Uma única chamada administrativa de exclusão, sempre com fim garantido:
 * o tempo limite cobre a obtenção da sessão (adminFetch), o envio e a leitura
 * do corpo. Resposta sem JSON válido (ex.: página de erro da plataforma)
 * vira `data: null` em vez de exceção silenciosa.
 */
export async function requestStudentDeletion(
  input: string,
  init: RequestInit,
  options: { fetcher?: typeof adminFetch; timeoutMs?: number } = {},
): Promise<{ status: number; data: StudentDeletionResponse | null }> {
  const fetcher = options.fetcher ?? adminFetch;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new StudentDeletionTimeoutError());
    }, options.timeoutMs ?? STUDENT_DELETION_TIMEOUT_MS);
  });

  try {
    const response = await Promise.race([fetcher(input, { ...init, signal: controller.signal }), timeout]);
    const data = await Promise.race([
      response.json().then((value: unknown) => (value && typeof value === "object" ? value as StudentDeletionResponse : null), () => null),
      timeout,
    ]);
    return { status: response.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export function studentDeletionErrorMessage(status: number): string {
  if (status === 401) return "Sua sessão expirou. Entre novamente para concluir a exclusão.";
  if (status === 403) return "Ação não autorizada. Nenhum dado foi excluído.";
  if (status === 404) return "Aluno não encontrado. Ele pode já ter sido excluído.";
  if (status === 409) return "A exclusão foi bloqueada por vínculos do aluno. Nenhum dado foi excluído.";
  if (status === 400 || status === 422) return "Dados de confirmação inválidos. Nenhum dado foi excluído.";
  return "Não foi possível concluir a exclusão. Tente novamente — repetir a operação é seguro.";
}

export const STUDENT_DELETION_TIMEOUT_MESSAGE =
  "A exclusão não respondeu a tempo. Atualize a página para conferir o estado do aluno; repetir a operação é seguro.";
