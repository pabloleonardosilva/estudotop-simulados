"use client";

// Controles de filtro de questões compartilhados pelo Banco (/questoes),
// Questões a Revisar (/questoes/revisar) e seleção de questões do Simulado
// (/simulados/[id]/editar). Só interface: cada tela mantém o próprio estado e
// recebe os valores por onChange.

import { sortByPtBrLabel, sortTextOptions } from "@/app/lib/utils/sort";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Check, ChevronDown, Search, Star, X } from "lucide-react";

export function QuestionSearchField({
  value,
  onChange,
  onClear,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <div>
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        Buscar questão
      </label>

      <div className="group relative">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30 transition duration-200 group-focus-within:text-orange-400"
        />

        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Digite o código, nome ou enunciado..."
          className="h-12 w-full rounded-2xl border border-white/[0.08] bg-[#0D1926] pl-11 pr-12 text-sm font-semibold text-white/80 outline-none transition placeholder:text-white/25 hover:border-white/[0.15] focus:border-orange-400/40 focus:ring-2 focus:ring-orange-400/[0.08]"
        />

        {value && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Limpar busca"
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-white/30 transition duration-200 hover:bg-white/10 hover:text-white/70 active:scale-95"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function SimpleSelectDropdown({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  options = label === "Status" ? options : sortTextOptions(options);
  const [open, setOpen] = useState(false);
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

  const currentLabel = options.find((o) => o.value === value)?.label ?? options[0]?.label ?? label;
  const isFiltered = value !== "";

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15]"
      >
        <span className={`truncate ${isFiltered ? "text-white/90" : ""}`}>{currentLabel}</span>
        <span className="flex items-center gap-2">
          {isFiltered && <span className="h-2 w-2 rounded-full bg-orange-500" />}
          <ChevronDown
            size={16}
            className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${open ? "rotate-180 text-orange-400" : ""}`}
          />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-2 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <div className="max-h-72 space-y-0.5 overflow-y-auto">
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { onChange(opt.value); setOpen(false); }}
                  className={
                    selected
                      ? "flex w-full items-center justify-between rounded-xl border border-orange-500/30 bg-orange-500/[0.12] px-4 py-2.5 text-left text-sm font-semibold text-orange-100"
                      : "flex w-full items-center rounded-xl border border-transparent px-4 py-2.5 text-left text-sm font-semibold text-white/60 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/80"
                  }
                >
                  <span className="flex-1 text-left">{opt.label}</span>
                  {selected && <Check size={14} className="shrink-0 text-orange-400" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function BoardFilterDropdown({
  label = "Banca",
  boards,
  selectedIds,
  onChange,
  counts = {},
  instantApply = false,
}: {
  label?: string;
  boards: { id: string; name: string }[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  counts?: Record<string, number>;
  instantApply?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draftIds, setDraftIds] = useState<string[]>(selectedIds);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const listboxId = `board-filter-listbox-${useId()}`;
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

  function getLabel() {
    if (selectedIds.length === 0) return label === "Banca" ? "Todas as bancas" : "Todas as inspirações";
    if (selectedIds.length === 1) {
      const b = boards.find((x) => x.id === selectedIds[0]);
      return b?.name ?? "1 banca";
    }
    return `${selectedIds.length} bancas selecionadas`;
  }

  function toggleBoard(id: string) {
    setDraftIds((current) => {
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      if (instantApply) onChange(next);
      return next;
    });
  }

  const visibleBoards = sortByPtBrLabel(search.trim()
    ? boards.filter((b) => b.name.toLowerCase().includes(search.trim().toLowerCase()))
    : boards, (item) => item.name);

  function handleSearchKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (visibleBoards.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const direction = e.key === "ArrowDown" ? 1 : -1;
      setHighlightedIndex((current) => {
        const next = current + direction;
        if (next < 0) return visibleBoards.length - 1;
        if (next >= visibleBoards.length) return 0;
        return next;
      });
      return;
    }

    if (e.key === "Enter" && highlightedIndex >= 0 && highlightedIndex < visibleBoards.length) {
      e.preventDefault();
      toggleBoard(visibleBoards[highlightedIndex].id);
      return;
    }

    if (e.key === "Escape" && highlightedIndex >= 0) {
      setHighlightedIndex(-1);
      return;
    }

    e.stopPropagation();
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        {label}
      </label>
      <button
        type="button"
        onClick={() => { setDraftIds(selectedIds); setSearch(""); setHighlightedIndex(-1); setOpen((o) => !o); }}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15]"
      >
        <span className="truncate">{getLabel()}</span>
        <span className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {selectedIds.length}
            </span>
          )}
          <ChevronDown size={16} className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${open ? "rotate-180 text-orange-400" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full min-w-0 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:min-w-72">
          <div className="mb-2.5">
            <input
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              value={search}
              onChange={(e) => { setSearch(e.target.value); setHighlightedIndex(-1); }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar banca..."
              className="h-9 w-full rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 text-sm text-white/70 outline-none placeholder:text-white/25 focus:border-orange-500/30 focus:ring-2 focus:ring-orange-500/[0.07]"
              role="combobox"
              aria-expanded={visibleBoards.length > 0}
              aria-controls={listboxId}
            />
          </div>
          <div id={listboxId} role="listbox" className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {visibleBoards.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum resultado para &ldquo;{search}&rdquo;.
              </p>
            ) : (
              visibleBoards.map((board, index) => {
                const selected = draftIds.includes(board.id);
                const highlighted = index === highlightedIndex;
                return (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => toggleBoard(board.id)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={selected
                      ? "flex w-full items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.12] px-4 py-3 text-left text-sm font-semibold text-orange-100"
                      : highlighted
                        ? "flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.06] px-4 py-3 text-left text-sm font-semibold text-white/85"
                        : "flex w-full items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-left text-sm font-semibold text-white/60 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/80"}
                  >
                    <span className={selected ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-orange-500 text-white" : "h-5 w-5 shrink-0 rounded-md border border-white/[0.15] bg-white/[0.04]"}>
                      {selected && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{board.name}</span>
                    <span className={selected ? "rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-black text-white" : "rounded-full border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-black text-white/40"}>
                      {counts[board.id] || 0}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <div className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3">
            <button type="button" onClick={() => { setDraftIds([]); onChange([]); setOpen(false); }} className="flex-1 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/50 hover:bg-white/[0.08] hover:text-white/70">
              Limpar
            </button>
            <button type="button" onClick={() => { onChange(draftIds); setOpen(false); }} className="flex-1 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-orange-900/30">
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function OrgaoFilterDropdown({
  orgaos,
  selectedOrgaos,
  onChange,
  counts = {},
}: {
  orgaos: string[];
  selectedOrgaos: string[];
  onChange: (orgaos: string[]) => void;
  counts?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [draftOrgaos, setDraftOrgaos] = useState<string[]>(selectedOrgaos);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const listboxId = `orgao-filter-listbox-${useId()}`;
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

  function getLabel() {
    if (selectedOrgaos.length === 0) return "Todos os órgãos";
    if (selectedOrgaos.length === 1) return selectedOrgaos[0];
    return `${selectedOrgaos.length} órgãos selecionados`;
  }

  function toggleOrgao(orgao: string) {
    setDraftOrgaos((current) =>
      current.includes(orgao) ? current.filter((x) => x !== orgao) : [...current, orgao],
    );
  }

  const visibleOrgaos = sortByPtBrLabel(search.trim()
    ? orgaos.filter((orgao) => orgao.toLowerCase().includes(search.trim().toLowerCase()))
    : orgaos, (item) => item);

  function handleSearchKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (visibleOrgaos.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const direction = e.key === "ArrowDown" ? 1 : -1;
      setHighlightedIndex((current) => {
        const next = current + direction;
        if (next < 0) return visibleOrgaos.length - 1;
        if (next >= visibleOrgaos.length) return 0;
        return next;
      });
      return;
    }

    if (e.key === "Enter" && highlightedIndex >= 0 && highlightedIndex < visibleOrgaos.length) {
      e.preventDefault();
      toggleOrgao(visibleOrgaos[highlightedIndex]);
      return;
    }

    if (e.key === "Escape" && highlightedIndex >= 0) {
      setHighlightedIndex(-1);
      return;
    }

    e.stopPropagation();
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        Órgão
      </label>
      <button
        type="button"
        onClick={() => { setDraftOrgaos(selectedOrgaos); setSearch(""); setHighlightedIndex(-1); setOpen((o) => !o); }}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15]"
      >
        <span className="truncate">{getLabel()}</span>
        <span className="flex items-center gap-2">
          {selectedOrgaos.length > 0 && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {selectedOrgaos.length}
            </span>
          )}
          <ChevronDown size={16} className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${open ? "rotate-180 text-orange-400" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full min-w-0 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:min-w-72">
          <div className="mb-2.5">
            <input
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              value={search}
              onChange={(e) => { setSearch(e.target.value); setHighlightedIndex(-1); }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar órgão..."
              className="h-9 w-full rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 text-sm text-white/70 outline-none placeholder:text-white/25 focus:border-orange-500/30 focus:ring-2 focus:ring-orange-500/[0.07]"
              role="combobox"
              aria-expanded={visibleOrgaos.length > 0}
              aria-controls={listboxId}
            />
          </div>
          <div id={listboxId} role="listbox" className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {visibleOrgaos.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum resultado para &ldquo;{search}&rdquo;.
              </p>
            ) : (
              visibleOrgaos.map((orgao, index) => {
                const selected = draftOrgaos.includes(orgao);
                const highlighted = index === highlightedIndex;
                return (
                  <button
                    key={orgao}
                    type="button"
                    onClick={() => toggleOrgao(orgao)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={selected
                      ? "flex w-full items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.12] px-4 py-3 text-left text-sm font-semibold text-orange-100"
                      : highlighted
                        ? "flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.06] px-4 py-3 text-left text-sm font-semibold text-white/85"
                        : "flex w-full items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-left text-sm font-semibold text-white/60 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/80"}
                  >
                    <span className={selected ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-orange-500 text-white" : "h-5 w-5 shrink-0 rounded-md border border-white/[0.15] bg-white/[0.04]"}>
                      {selected && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{orgao}</span>
                    <span className={selected ? "rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-black text-white" : "rounded-full border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-black text-white/40"}>
                      {counts[orgao] || 0}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <div className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3">
            <button type="button" onClick={() => { setDraftOrgaos([]); onChange([]); setOpen(false); }} className="flex-1 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/50 hover:bg-white/[0.08] hover:text-white/70">
              Limpar
            </button>
            <button type="button" onClick={() => { onChange(draftOrgaos); setOpen(false); }} className="flex-1 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-orange-900/30">
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function YearFilterDropdown({
  years,
  selectedYears,
  onChange,
  counts = {},
}: {
  years: string[];
  selectedYears: string[];
  onChange: (years: string[]) => void;
  counts?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [draftYears, setDraftYears] = useState<string[]>(selectedYears);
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

  function getLabel() {
    if (selectedYears.length === 0) return "Todos os anos";
    if (selectedYears.length === 1) return selectedYears[0];
    return `${selectedYears.length} anos selecionados`;
  }

  function toggleYear(year: string) {
    setDraftYears((current) =>
      current.includes(year) ? current.filter((y) => y !== year) : [...current, year],
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        Ano
      </label>
      <button
        type="button"
        onClick={() => { setDraftYears(selectedYears); setOpen((o) => !o); }}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15]"
      >
        <span className="truncate">{getLabel()}</span>
        <span className="flex items-center gap-2">
          {selectedYears.length > 0 && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {selectedYears.length}
            </span>
          )}
          <ChevronDown size={16} className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${open ? "rotate-180 text-orange-400" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full min-w-48 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {years.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum ano disponível.
              </p>
            ) : years.map((year) => {
              const selected = draftYears.includes(year);
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => toggleYear(year)}
                  className={selected
                    ? "flex w-full items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.12] px-4 py-3 text-left text-sm font-semibold text-orange-100"
                    : "flex w-full items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-left text-sm font-semibold text-white/60 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/80"}
                >
                  <span className={selected ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-orange-500 text-white" : "h-5 w-5 shrink-0 rounded-md border border-white/[0.15] bg-white/[0.04]"}>
                    {selected && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="flex-1">{year}</span>
                  <span className={selected ? "rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-black text-white" : "rounded-full border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-black text-white/40"}>
                    {counts[year] || 0}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3">
            <button type="button" onClick={() => { setDraftYears([]); onChange([]); setOpen(false); }} className="flex-1 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/50 hover:bg-white/[0.08] hover:text-white/70">
              Limpar
            </button>
            <button type="button" onClick={() => { onChange(draftYears); setOpen(false); }} className="flex-1 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-orange-900/30">
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SubjectFilterDropdown({
  label,
  subjects,
  selectedIds,
  onChange,
  subjectCounts = {},
}: {
  label: string;
  subjects: { id: string; name: string }[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  subjectCounts?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [draftIds, setDraftIds] = useState<string[]>(selectedIds);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const listboxId = `subject-filter-listbox-${useId()}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedSubjects = subjects.filter((subject) => selectedIds.includes(subject.id));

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

  function getLabel() {
    if (selectedSubjects.length === 0) return "Todos os assuntos";
    if (selectedSubjects.length === 1) return selectedSubjects[0].name;
    return `${selectedSubjects.length} assuntos selecionados`;
  }

  function toggleSubject(subjectId: string) {
    setDraftIds((current) =>
      current.includes(subjectId)
        ? current.filter((id) => id !== subjectId)
        : [...current, subjectId],
    );
  }

  const visibleSubjects = sortByPtBrLabel(search.trim()
    ? subjects.filter((s) => s.name.toLowerCase().includes(search.trim().toLowerCase()))
    : subjects, (item) => item.name);

  function handleSearchKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (visibleSubjects.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const direction = e.key === "ArrowDown" ? 1 : -1;
      setHighlightedIndex((current) => {
        const next = current + direction;
        if (next < 0) return visibleSubjects.length - 1;
        if (next >= visibleSubjects.length) return 0;
        return next;
      });
      return;
    }

    if (e.key === "Enter" && highlightedIndex >= 0 && highlightedIndex < visibleSubjects.length) {
      e.preventDefault();
      toggleSubject(visibleSubjects[highlightedIndex].id);
      return;
    }

    if (e.key === "Escape" && highlightedIndex >= 0) {
      setHighlightedIndex(-1);
      return;
    }

    e.stopPropagation();
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        {label}
      </label>

      <button
        type="button"
        onClick={() => {
          setDraftIds(selectedIds);
          setSearch("");
          setHighlightedIndex(-1);
          setOpen((current) => !current);
        }}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15]"
      >
        <span className="truncate">{getLabel()}</span>
        <span className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {selectedIds.length}
            </span>
          )}
          <ChevronDown
            size={16}
            className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${
              open ? "rotate-180 text-orange-400" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full min-w-0 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:min-w-80">
          <div className="mb-2.5">
            <input
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              value={search}
              onChange={(e) => { setSearch(e.target.value); setHighlightedIndex(-1); }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar assunto..."
              className="h-9 w-full rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 text-sm text-white/70 outline-none placeholder:text-white/25 focus:border-orange-500/30 focus:ring-2 focus:ring-orange-500/[0.07]"
              role="combobox"
              aria-expanded={visibleSubjects.length > 0}
              aria-controls={listboxId}
            />
          </div>
          <div id={listboxId} role="listbox" className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {subjects.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum assunto disponível.
              </p>
            ) : visibleSubjects.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum resultado para &ldquo;{search}&rdquo;.
              </p>
            ) : (
              visibleSubjects.map((subject, index) => {
                const selected = draftIds.includes(subject.id);
                const highlighted = index === highlightedIndex;

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => toggleSubject(subject.id)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={
                      selected
                        ? "flex w-full items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.12] px-4 py-3 text-left text-sm font-semibold text-orange-100"
                        : highlighted
                          ? "flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.06] px-4 py-3 text-left text-sm font-semibold text-white/85"
                          : "flex w-full items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-left text-sm font-semibold text-white/60 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/80"
                    }
                  >
                    <span
                      className={
                        selected
                          ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-orange-500 text-white"
                          : "h-5 w-5 shrink-0 rounded-md border border-white/[0.15] bg-white/[0.04]"
                      }
                    >
                      {selected && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{subject.name}</span>
                    <span className={selected ? "rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-black text-white" : "rounded-full border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-black text-white/40"}>
                      {subjectCounts[subject.id] || 0}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={() => {
                setDraftIds([]);
                onChange([]);
                setOpen(false);
              }}
              className="flex-1 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/50 hover:bg-white/[0.08] hover:text-white/70"
            >
              Limpar
            </button>

            <button
              type="button"
              onClick={() => {
                onChange(draftIds);
                setOpen(false);
              }}
              className="flex-1 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-orange-900/30"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TopicFilterDropdown({
  topics,
  selectedIds,
  onChange,
  counts = {},
  disabled: disabledByScope = false,
  loadError = false,
  onRetry,
}: {
  topics: { id: string; name: string }[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  counts?: Record<string, number>;
  disabled?: boolean;
  // Catálogo não carregou: o filtro fica indisponível e avisa, em vez de parecer vazio.
  loadError?: boolean;
  onRetry?: () => void;
}) {
  const disabled = disabledByScope || loadError;
  const [open, setOpen] = useState(false);
  const [draftIds, setDraftIds] = useState<string[]>(selectedIds);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const listboxId = `topic-filter-listbox-${useId()}`;
  const loadErrorId = `topic-filter-error-${useId()}`;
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

  function getLabel() {
    if (loadError) return "Tópicos indisponíveis";
    if (disabled) return "Selecione disciplina ou assunto";
    if (selectedIds.length === 0) return "Todos os tópicos";
    if (selectedIds.length === 1) {
      const t = topics.find((x) => x.id === selectedIds[0]);
      return t?.name ?? "1 tópico";
    }
    return `${selectedIds.length} tópicos selecionados`;
  }

  function toggleTopic(id: string) {
    setDraftIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  const visibleTopics = sortByPtBrLabel(search.trim()
    ? topics.filter((t) => t.name.toLowerCase().includes(search.trim().toLowerCase()))
    : topics, (item) => item.name);

  function handleSearchKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (visibleTopics.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const direction = e.key === "ArrowDown" ? 1 : -1;
      setHighlightedIndex((current) => {
        const next = current + direction;
        if (next < 0) return visibleTopics.length - 1;
        if (next >= visibleTopics.length) return 0;
        return next;
      });
      return;
    }

    if (e.key === "Enter" && highlightedIndex >= 0 && highlightedIndex < visibleTopics.length) {
      e.preventDefault();
      toggleTopic(visibleTopics[highlightedIndex].id);
      return;
    }

    if (e.key === "Escape" && highlightedIndex >= 0) {
      setHighlightedIndex(-1);
      return;
    }

    e.stopPropagation();
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        Tópico
      </label>

      <button
        type="button"
        disabled={disabled}
        aria-describedby={loadError ? loadErrorId : undefined}
        onClick={() => {
          setDraftIds(selectedIds);
          setSearch("");
          setHighlightedIndex(-1);
          setOpen((current) => !current);
        }}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/[0.08]"
      >
        <span className="truncate">{getLabel()}</span>
        <span className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {selectedIds.length}
            </span>
          )}
          <ChevronDown
            size={16}
            className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${
              open ? "rotate-180 text-orange-400" : ""
            }`}
          />
        </span>
      </button>

      {loadError && (
        <div id={loadErrorId} role="alert" className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-xs font-semibold text-amber-300">
            Não foi possível carregar os tópicos. O filtro por tópico não está sendo aplicado.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="text-xs font-black text-orange-300 underline underline-offset-2"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}

      {open && !disabled && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full min-w-0 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:min-w-80">
          <div className="mb-2.5">
            <input
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              value={search}
              onChange={(e) => { setSearch(e.target.value); setHighlightedIndex(-1); }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar tópico..."
              className="h-9 w-full rounded-xl border border-white/[0.09] bg-white/[0.05] px-3 text-sm text-white/70 outline-none placeholder:text-white/25 focus:border-orange-500/30 focus:ring-2 focus:ring-orange-500/[0.07]"
              role="combobox"
              aria-expanded={visibleTopics.length > 0}
              aria-controls={listboxId}
            />
          </div>
          <div id={listboxId} role="listbox" className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {topics.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum tópico disponível para os assuntos selecionados.
              </p>
            ) : visibleTopics.length === 0 ? (
              <p className="rounded-xl border border-white/[0.05] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/40">
                Nenhum resultado para &ldquo;{search}&rdquo;.
              </p>
            ) : (
              visibleTopics.map((topic, index) => {
                const selected = draftIds.includes(topic.id);
                const highlighted = index === highlightedIndex;

                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => toggleTopic(topic.id)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={
                      selected
                        ? "flex w-full items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.12] px-4 py-3 text-left text-sm font-semibold text-orange-100"
                        : highlighted
                          ? "flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.06] px-4 py-3 text-left text-sm font-semibold text-white/85"
                          : "flex w-full items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-left text-sm font-semibold text-white/60 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/80"
                    }
                  >
                    <span
                      className={
                        selected
                          ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-orange-500 text-white"
                          : "h-5 w-5 shrink-0 rounded-md border border-white/[0.15] bg-white/[0.04]"
                      }
                    >
                      {selected && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{topic.name}</span>
                    <span className={selected ? "rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-black text-white" : "rounded-full border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-black text-white/40"}>
                      {counts[topic.id] || 0}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={() => {
                setDraftIds([]);
                onChange([]);
                setOpen(false);
              }}
              className="flex-1 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/50 hover:bg-white/[0.08] hover:text-white/70"
            >
              Limpar
            </button>

            <button
              type="button"
              onClick={() => {
                onChange(draftIds);
                setOpen(false);
              }}
              className="flex-1 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-orange-900/30"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const DIFFICULTY_FILTER_LABELS: Record<string, string> = {
  "1": "Muito fácil",
  "2": "Fácil",
  "3": "Média",
  "4": "Difícil",
  "5": "Muito difícil",
};

export function DifficultyFilterDropdown({
  levels = ["1", "2", "3", "4", "5"],
  selectedLevels,
  onChange,
  counts,
}: {
  levels?: string[];
  selectedLevels: string[];
  onChange: (levels: string[]) => void;
  counts?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function getLabel() {
    if (selectedLevels.length === 0) return "Todas as dificuldades";
    if (selectedLevels.length === 1) return `Dificuldade (${selectedLevels.length})`;
    return `Dificuldades (${selectedLevels.length})`;
  }

  function toggleLevel(level: string) {
    onChange(selectedLevels.includes(level) ? selectedLevels.filter((item) => item !== level) : [...selectedLevels, level]);
  }

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
        Dificuldade
      </label>

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="group flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0D1926] px-4 text-left text-sm font-semibold text-white/80 outline-none transition hover:border-white/[0.15]"
      >
        <span className="truncate">{getLabel()}</span>
        <span className="flex items-center gap-2">
          {selectedLevels.length > 0 && (
            <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
              {selectedLevels.length}
            </span>
          )}
          <ChevronDown size={16} className={`text-white/30 transition duration-200 group-hover:text-orange-400 ${open ? "rotate-180 text-orange-400" : ""}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-[9999] mt-2 w-full min-w-0 rounded-2xl border border-white/[0.09] bg-[#0D1B2E] p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:min-w-72">
          <div className="space-y-1">
            {levels.map((level) => {
              const selected = selectedLevels.includes(level);
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => toggleLevel(level)}
                  className={
                    selected
                      ? "flex w-full items-center justify-between rounded-xl border border-orange-400/30 bg-orange-400/10 px-4 py-3 text-left text-sm font-semibold text-white/90 transition duration-200"
                      : "flex w-full items-center justify-between rounded-xl border border-transparent px-4 py-3 text-left text-sm font-semibold text-white/55 transition duration-200 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white/85"
                  }
                >
                  <span className="flex items-center gap-2">
                    <span className="flex items-center gap-0.5">
                      {Array.from({ length: Number(level) }).map((_, index) => (
                        <Star key={index} size={14} className="fill-current text-amber-400" />
                      ))}
                    </span>
                    <span>{DIFFICULTY_FILTER_LABELS[level]}</span>
                    {counts && (
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-black text-white/40">
                        {counts[level] || 0}
                      </span>
                    )}
                  </span>

                  <span
                    className={
                      selected
                        ? "flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white"
                        : "h-6 w-6 rounded-full border border-white/[0.15] bg-white/[0.05]"
                    }
                  >
                    {selected && <Check size={14} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={() => onChange([])}
              className="flex-1 rounded-2xl bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/45 hover:bg-white/[0.08] hover:text-white/75"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MissingTopicsFilter({ active, onChange }: { active: boolean; onChange: (active: boolean) => void }) {
  return (
    <div className="flex flex-col">
      <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">Tópicos avaliados</label>
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onChange(!active)}
        className={active
          ? "flex h-12 w-full items-center justify-between rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 text-left text-sm font-semibold text-amber-200 transition"
          : "flex h-12 w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 text-left text-sm font-semibold text-white/60 transition hover:border-white/[0.15]"}
      >
        <span className="truncate">Sem tópicos avaliados</span>
        <span className={active ? "flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-white" : "h-6 w-6 rounded-full border border-white/[0.15] bg-white/[0.05]"}>
          {active && <Check size={14} strokeWidth={3} />}
        </span>
      </button>
    </div>
  );
}

// Faixa com os itens selecionados num filtro multisseleção, cada um com remoção
// individual. emptyLabel ausente: a faixa só aparece quando há seleção.
export function SelectedFilterTags({
  label,
  emptyLabel,
  items,
  onRemove,
}: {
  label: string;
  emptyLabel?: string;
  items: { id: string; name: string }[];
  onRemove: (id: string) => void;
}) {
  if (items.length === 0 && !emptyLabel) return null;

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">{label}:</span>
        {items.length === 0 ? (
          <span className="text-sm font-semibold text-white/35">{emptyLabel}</span>
        ) : (
          <div className="flex flex-wrap gap-2">
            {items.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1 rounded-full border border-orange-400/30 bg-orange-400/10 px-3 py-1 text-xs font-bold text-orange-400"
              >
                {item.name}
                <button
                  type="button"
                  aria-label={`Remover ${item.name}`}
                  onClick={() => onRemove(item.id)}
                  className="ml-0.5 rounded-full p-0.5 text-orange-400/60 transition hover:bg-orange-400/20 hover:text-orange-300"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
