import type { SimuladoEventStatus } from "@/lib/ui/eventStatus";

export type EventRow = {
  id: string;
  name: string;
  public_slug: string;
  registration_url: string | null;
  effective_status: string;
  starts_at: string;
  ends_at: string;
  created_at: string;
  duration_minutes: number;
  result_policy: string;
  participant_count: number;
  simulados?: { title?: string } | null;
};

export const EVENT_STATUSES: readonly SimuladoEventStatus[] = ["scheduled", "active", "closed", "archived"];

export type EventStatusFilter = "all" | SimuladoEventStatus;

export const EVENT_SORT_OPTIONS = [
  ["newest", "Mais recentes"],
  ["oldest", "Mais antigos"],
  ["upcoming", "Próximas aplicações"],
  ["most_participants", "Maior número de participantes"],
  ["fewest_participants", "Menor número de participantes"],
  ["name_asc", "Nome: A–Z"],
  ["name_desc", "Nome: Z–A"],
] as const;

export type EventSort = (typeof EVENT_SORT_OPTIONS)[number][0];

export type EventListingQuery = { search: string; status: EventStatusFilter; sort: EventSort };

const time = (value: string) => new Date(value).getTime() || 0;

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function compareNames(a: EventRow, b: EventRow) {
  return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base", numeric: true });
}

function isUpcoming(event: EventRow, now: number) {
  return event.effective_status === "scheduled" && time(event.starts_at) > now;
}

export function countEventsByStatus(events: EventRow[]): Record<SimuladoEventStatus, number> {
  const counts = { scheduled: 0, active: 0, closed: 0, archived: 0 };
  for (const event of events) {
    if (event.effective_status in counts) counts[event.effective_status as SimuladoEventStatus] += 1;
  }
  return counts;
}

function compareEvents(sort: EventSort, now: number) {
  return (a: EventRow, b: EventRow) => {
    switch (sort) {
      case "oldest": return time(a.created_at) - time(b.created_at);
      case "upcoming": {
        // Futuros do mais próximo ao mais distante; depois os em andamento; por fim os demais, do mais recente ao mais antigo.
        const rank = (event: EventRow) => (isUpcoming(event, now) ? 0 : event.effective_status === "active" ? 1 : 2);
        const difference = rank(a) - rank(b);
        if (difference) return difference;
        return rank(a) === 0 ? time(a.starts_at) - time(b.starts_at) : time(b.starts_at) - time(a.starts_at);
      }
      case "most_participants": return b.participant_count - a.participant_count;
      case "fewest_participants": return a.participant_count - b.participant_count;
      case "name_asc": return compareNames(a, b);
      case "name_desc": return compareNames(b, a);
      default: return time(b.created_at) - time(a.created_at);
    }
  };
}

export function selectEvents(events: EventRow[], { search, status, sort }: EventListingQuery, now: number) {
  const term = normalizeSearch(search);
  const compare = compareEvents(sort, now);
  const filtered = events
    .filter((event) => status === "all" || event.effective_status === status)
    .filter((event) => !term || normalizeSearch(event.name).includes(term) || normalizeSearch(event.simulados?.title || "").includes(term))
    .sort((a, b) => compare(a, b) || time(b.created_at) - time(a.created_at) || a.id.localeCompare(b.id));
  const next = filtered
    .filter((event) => isUpcoming(event, now))
    .sort((a, b) => time(a.starts_at) - time(b.starts_at) || a.id.localeCompare(b.id))[0] || null;
  return { filtered, next, others: next ? filtered.filter((event) => event.id !== next.id) : filtered };
}
