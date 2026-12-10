import type { ReactNode } from "react";

const ACCENTS = {
  violet: "bg-violet",
  emerald: "bg-emerald",
  fuchsia: "bg-fuchsia",
  amber: "bg-amber",
} as const;

export function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent: keyof typeof ACCENTS }) {
  return (
    <div className="rounded-xl bg-white px-4 py-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="tabular mt-2 text-[26px] font-bold leading-none">{value}</p>
      {sub && <p className="mt-2.5 text-[13px] text-muted">{sub}</p>}
      <div className={`mt-3 h-[3px] w-8 rounded-full ${ACCENTS[accent]}`} />
    </div>
  );
}

export function Panel({ title, subtitle, badges, children }: { title: string; subtitle?: ReactNode; badges?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
        </div>
        {badges && <div className="flex gap-2">{badges}</div>}
      </div>
      {children}
    </section>
  );
}

export function Badge({ children, tone = "violet" }: { children: ReactNode; tone?: "violet" | "amber" }) {
  const cls = tone === "violet" ? "bg-violet/8 text-violet" : "bg-amber/12 text-amber-700";
  const dot = tone === "violet" ? "bg-violet" : "bg-amber";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${cls}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

/** Column header with a small explanatory second line, as in the reference dashboard. */
export function Th({ label, sub, align = "right", children }: { label: string; sub?: string; align?: "left" | "right"; children?: ReactNode }) {
  return (
    <th className={`px-3 py-3 align-middle font-normal ${align === "right" ? "text-right" : "text-left"}`}>
      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink/80">{children ?? label}</div>
      {sub && <div className="mt-1 whitespace-nowrap text-[11px] text-muted">{sub}</div>}
    </th>
  );
}

/** Small ⓘ that explains a number on hover, or on tap/focus on touch screens. */
export function Info({ text, side = "bottom", align = "center" }: { text: string; side?: "top" | "bottom"; align?: "left" | "center" | "right" }) {
  const pos = side === "bottom" ? "top-full mt-2" : "bottom-full mb-2";
  const x = align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span tabIndex={0} aria-label={text} className="group relative inline-flex cursor-help align-middle outline-none">
      <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 text-muted transition-colors group-hover:text-violet group-focus:text-violet">
        <circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 7.2v4.3M8 4.7v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-20 hidden w-64 whitespace-normal rounded-lg bg-ink px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-white shadow-lg group-hover:block group-focus:block ${pos} ${x}`}
      >
        {text}
      </span>
    </span>
  );
}

/** Header row above the column titles that says which source each block of columns comes from. */
export type ColGroup = { span: number; label?: string; info?: string; infoAlign?: "left" | "center" | "right" };

export function GroupHeader({ groups }: { groups: ColGroup[] }) {
  return (
    <tr>
      {groups.map((g, i) => (
        <th key={i} colSpan={g.span} className="px-3 pt-3 font-normal">
          {g.label && (
            <div className="flex items-center justify-center gap-1.5 border-b border-line pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-violet">
              {g.label}
              {g.info && <Info text={g.info} align={g.infoAlign} />}
            </div>
          )}
        </th>
      ))}
    </tr>
  );
}

export const SOURCE_INFO = {
  ga: "Aus Google Analytics. Gezählt werden nur Besucher, die Cookies akzeptiert haben, deshalb liegen diese Zahlen unter den Link-Klicks aus Meta. Analytics meldet mit einigen Stunden Verzögerung.",
  mixed: "Meta-Ausgaben geteilt durch die Buchungen aus Google Analytics.",
};

export function Footer({ subtitle, source }: { subtitle: string; source: string }) {
  return (
    <footer className="py-8 text-center text-xs text-muted">
      Performance Dashboard P8 · {subtitle} · Datenquelle: {source}
    </footer>
  );
}

const STATUS: Record<string, { text: string; dot: string }> = {
  ACTIVE: { text: "Aktiv", dot: "bg-emerald" },
  PAUSED: { text: "Pausiert", dot: "bg-amber" },
  CAMPAIGN_PAUSED: { text: "Kampagne pausiert", dot: "bg-amber" },
  ADSET_PAUSED: { text: "Anzeigengruppe pausiert", dot: "bg-amber" },
  INACTIVE: { text: "Inaktiv", dot: "bg-muted" },
  NOT_DELIVERING: { text: "Keine Auslieferung", dot: "bg-muted" },
};

export function Status({ status }: { status: string }) {
  const s = STATUS[status] ?? { text: status.toLowerCase().replace(/_/g, " "), dot: "bg-muted" };
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.text}
    </span>
  );
}
