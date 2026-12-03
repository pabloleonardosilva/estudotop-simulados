"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Camera, Check, ChevronLeft, ChevronRight, Files, Loader2, Printer, TriangleAlert } from "lucide-react";
import { CAPTURE_GENERIC_ERROR } from "@/app/questoes/[id]/preview/question-image-capture";
import { copySlideQuestionToClipboard } from "./PrintSlideCopy";

type CopyStatus = "idle" | "copying" | "copied" | "error";
const COPY_SUCCESS_MESSAGE = "Questão copiada! Ctrl + V no PowerPoint.";
// "Captura para slide": mesmo tamanho dos demais botões; destaque só pela cor laranja suave e pelo ícone.
// Texto #B04E0B (contraste AA ~4,8:1 sobre #FFF1E4; a referência #BC550C ficaria em ~4,3:1).
const CAPTURE_BUTTON_CLASS =
  "inline-flex h-10 items-center gap-2 rounded-xl border border-[#EA914B] bg-[#FFF1E4] px-4 text-sm font-bold text-[#B04E0B] transition-colors duration-200 hover:border-[#E07D32] hover:bg-[#FFE6CF] active:translate-y-px active:bg-[#FFDDBE] disabled:cursor-progress";

function buildHref(simuladoId: string, mode: "slide" | "continuous", question?: number) {
  const params = new URLSearchParams({ popup: "1", mode });
  if (mode === "slide" && question) params.set("question", String(question));
  return `/simulados/${simuladoId}/print?${params.toString()}`;
}

export default function PrintToolbar({
  simuladoId,
  mode,
  currentQuestion,
  totalQuestions,
}: {
  simuladoId: string;
  mode: "slide" | "continuous";
  currentQuestion: number;
  totalQuestions: number;
}) {
  const previousQuestion = Math.max(1, currentQuestion - 1);
  const nextQuestion = Math.min(totalQuestions, currentQuestion + 1);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("idle");
  const [copyToast, setCopyToast] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const copyingRef = useRef(false);

  async function copyQuestion() {
    if (copyingRef.current) return;
    copyingRef.current = true;
    setCopyStatus("copying");
    setCopyToast(null);
    let result: { status: "copied" | "error"; text: string };
    try {
      // Só resolve depois que o navegador confirma a escrita do PNG na área de transferência.
      await copySlideQuestionToClipboard();
      result = { status: "copied", text: COPY_SUCCESS_MESSAGE };
    } catch (error) {
      console.error("[Modo Print] Falha ao copiar a questão como imagem", {
        question: currentQuestion,
        name: error instanceof Error ? error.name : typeof error,
        message: error instanceof Error ? error.message : String(error),
      });
      result = { status: "error", text: error instanceof Error && error.message ? error.message : CAPTURE_GENERIC_ERROR };
    }
    copyingRef.current = false;
    if (result.status === "copied") setFlashKey((current) => current + 1);
    const toast = { tone: result.status === "copied" ? ("success" as const) : ("error" as const), text: result.text };
    setCopyStatus(result.status);
    setCopyToast(toast);
    window.setTimeout(() => {
      setCopyStatus((current) => (current === result.status && !copyingRef.current ? "idle" : current));
      setCopyToast((current) => (current === toast ? null : current));
    }, result.status === "copied" ? 3200 : 6000);
  }

  function leavePrintMode() {
    const fallbackUrl = `/simulados/${simuladoId}`;

    window.close();
    window.setTimeout(() => {
      if (!window.closed) window.location.assign(fallbackUrl);
    }, 150);
  }

  return (
    <>
    <div className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1640px] flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={leavePrintMode}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft size={17} />
          Sair do modo printar
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {mode === "slide" ? (
            // No modo slide: captura a questão exibida e copia o PNG (não recarrega a página).
            <button
              type="button"
              onClick={copyQuestion}
              disabled={copyStatus === "copying"}
              aria-busy={copyStatus === "copying"}
              data-print-copy-question={copyStatus}
              title="Captura a questão exibida e copia a imagem para colar no PowerPoint (Ctrl + V)"
              className={CAPTURE_BUTTON_CLASS}
            >
              {copyStatus === "copying" ? (
                <Loader2 size={17} className="animate-spin" />
              ) : copyStatus === "copied" ? (
                <Check size={17} />
              ) : copyStatus === "error" ? (
                <TriangleAlert size={17} />
              ) : (
                <Camera size={17} />
              )}
              Captura para slide
            </button>
          ) : (
            // Na Lista contínua: só volta ao modo slide, sem copiar nada.
            <a href={buildHref(simuladoId, "slide", currentQuestion)} data-print-slide-mode-link className={CAPTURE_BUTTON_CLASS}>
              <Camera size={17} />
              Captura para slide
            </a>
          )}
          <a
            href={buildHref(simuladoId, "continuous")}
            className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${
              mode === "continuous"
                ? "border-orange-500 bg-orange-50 text-orange-700"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Files size={17} />
            Lista contínua
          </a>
        </div>

        <div className="flex items-center gap-2">
          {mode === "slide" ? (
            <>
              <a
                aria-disabled={currentQuestion <= 1}
                href={buildHref(simuladoId, "slide", previousQuestion)}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                  currentQuestion <= 1
                    ? "pointer-events-none border-slate-200 bg-slate-100 text-slate-300"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                title="Questão anterior"
              >
                <ChevronLeft size={18} />
              </a>
              <span className="min-w-[84px] text-center text-sm font-bold text-slate-600">
                {currentQuestion} / {totalQuestions}
              </span>
              <a
                aria-disabled={currentQuestion >= totalQuestions}
                href={buildHref(simuladoId, "slide", nextQuestion)}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                  currentQuestion >= totalQuestions
                    ? "pointer-events-none border-slate-200 bg-slate-100 text-slate-300"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                title="Próxima questão"
              >
                <ChevronRight size={18} />
              </a>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-bold text-white transition hover:bg-slate-800"
          >
            <Printer size={17} />
            Imprimir
          </button>
        </div>
      </div>
    </div>

      {flashKey > 0 ? (
        <div key={flashKey} aria-hidden="true" data-print-copy-flash className="print-copy-flash no-print pointer-events-none fixed inset-0 z-40 bg-white" />
      ) : null}

      <div
        role="status"
        aria-live="polite"
        data-print-copy-toast
        className="no-print pointer-events-none fixed bottom-6 left-1/2 z-50 w-max max-w-[calc(100vw-32px)] -translate-x-1/2"
      >
        {copyToast ? (
          <div
            className={`flex items-center gap-2 rounded-xl border bg-slate-950/95 px-4 py-2.5 text-sm font-bold shadow-2xl ${
              copyToast.tone === "success" ? "border-orange-400/40 text-orange-100" : "border-red-400/50 text-red-200"
            }`}
          >
            {copyToast.tone === "success" ? <Check size={15} /> : <TriangleAlert size={15} />}
            {copyToast.text}
          </div>
        ) : null}
      </div>

      <style>{`
        @keyframes print-copy-flash { 0% { opacity: 0; } 18% { opacity: .82; } 100% { opacity: 0; } }
        .print-copy-flash { opacity: 0; animation: print-copy-flash 420ms ease-out forwards; }
        @media (prefers-reduced-motion: reduce) { .print-copy-flash { display: none; } }
      `}</style>
    </>
  );
}
