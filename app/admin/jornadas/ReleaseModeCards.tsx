"use client";

import { useId, type ReactNode } from "react";
import { CalendarDays, Check, ListChecks, LockOpen } from "lucide-react";
import { RELEASE_MODES, RELEASE_MODE_LABELS, type JornadaReleaseMode } from "./utils";

const OPTIONS: Record<JornadaReleaseMode, { icon: ReactNode; description: string }> = {
  schedule_only: {
    icon: <CalendarDays size={21} strokeWidth={1.8} />,
    description: "Cada Simulado é liberado na data programada, independentemente da conclusão dos anteriores.",
  },
  schedule_and_previous: {
    icon: <ListChecks size={21} strokeWidth={1.8} />,
    description: "Respeita o cronograma e exige a conclusão do Simulado anterior para avançar.",
  },
  schedule_and_previous_full_release: {
    icon: <LockOpen size={21} strokeWidth={1.8} />,
    description: "Respeita a progressão até a data do último Simulado, quando todos os restantes são liberados.",
  },
};

// Seleção exclusiva com rádios nativos (teclado e leitores de tela) e o card inteiro clicável.
// Três colunas quando o próprio painel tem largura suficiente (container query); empilhado abaixo disso.
export default function ReleaseModeCards({ value, onChange }: { value: JornadaReleaseMode; onChange: (mode: JornadaReleaseMode) => void }) {
  const name = useId();
  return (
    <fieldset className="@container mt-5 min-w-0" data-release-mode-cards>
      <legend className="mb-3 text-sm font-medium text-slate-300">Modalidade de liberação dos Simulados</legend>
      <div className="grid gap-3 @2xl:grid-cols-3">
        {RELEASE_MODES.map((mode) => {
          const active = value === mode;
          return (
            <label
              key={mode}
              data-release-mode={mode}
              className={`relative flex min-w-0 cursor-pointer items-start gap-4 rounded-2xl border p-4 transition @2xl:flex-col @2xl:gap-3 @2xl:p-5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-400/60 ${
                active
                  ? "border-orange-400/70 bg-orange-500/[0.08] shadow-[0_0_26px_rgba(249,115,22,0.14)]"
                  : "border-white/[0.10] bg-white/[0.03] hover:border-white/[0.2] hover:bg-white/[0.05]"
              }`}
            >
              <input type="radio" name={name} value={mode} checked={active} onChange={() => onChange(mode)} className="sr-only" />
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  active ? "border-orange-400/40 bg-orange-500/15 text-orange-300" : "border-white/[0.10] bg-white/[0.04] text-slate-300"
                }`}
              >
                {OPTIONS[mode].icon}
              </span>
              <span className="min-w-0 pr-7 @2xl:pr-0">
                <span className="block text-sm font-bold text-white">{RELEASE_MODE_LABELS[mode]}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-300">{OPTIONS[mode].description}</span>
              </span>
              <span
                aria-hidden="true"
                className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border ${
                  active ? "border-orange-400 bg-orange-500 text-slate-950" : "border-white/25"
                }`}
              >
                {active ? <Check size={12} strokeWidth={3} /> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
