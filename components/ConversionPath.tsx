import { Fragment } from "react";
import { fmtInt, fmtPct } from "@/lib/format";

export interface PathInput {
  impressions: number;
  linkClicks: number;
  leads: number;
  termine: number | null;
  /** null when the lead sheet has no "gekauft" column; the step is then hidden. */
  purchases?: number | null;
}

export interface FunnelStep {
  label: string;
  value: number | null;
  /** Formatted cost of this step, e.g. "1,05 € pro Klick". */
  cost?: string;
  /** Where the number comes from, shown as a small tag. */
  source?: string;
}

const pct = (a: number | null, b: number | null) => (a != null && b != null && b > 0 ? (a / b) * 100 : null);

// Static class names so Tailwind picks them up: boxes alternate with rate arrows.
const GRID: Record<number, string> = {
  4: "md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]",
  5: "md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr]",
};

/** Lead funnel (Meta leads + lead sheet): impression to purchase. */
export function ConversionPath({ data }: { data: PathInput }) {
  const steps: FunnelStep[] = [
    { label: "Impressionen", value: data.impressions },
    { label: "Link-Klicks", value: data.linkClicks },
    { label: "Leads", value: data.leads },
    { label: "Termine", value: data.termine },
  ];
  const rateLabels = ["Klickrate", "Klick → Lead", "Lead → Termin"];
  if (data.purchases != null) {
    steps.push({ label: "Gekauft", value: data.purchases });
    rateLabels.push("Termin → Kauf");
  }
  return <Funnel steps={steps} rateLabels={rateLabels} />;
}

/** Any funnel: the count at each step, the rate between steps and, optionally, the cost per step. */
export function Funnel({ steps, rateLabels }: { steps: FunnelStep[]; rateLabels: string[] }) {
  return (
    <div className={`grid grid-cols-1 gap-3 px-5 pb-5 ${GRID[steps.length]} md:items-center md:gap-0`}>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <Fragment key={s.label}>
            <div className={`rounded-lg border px-4 py-3.5 ${last ? "border-violet/25 bg-violet/[0.04]" : "border-line"}`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{s.label}</p>
              <p className={`tabular mt-1 text-2xl font-bold ${last ? "text-violet" : ""}`}>{fmtInt(s.value)}</p>
              {s.cost && <p className="tabular mt-1 text-xs whitespace-nowrap text-muted">{s.cost}</p>}
              {s.source && <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted/70">{s.source}</p>}
            </div>
            {i < steps.length - 1 && (
              <div className="flex items-center justify-center gap-2 md:flex-col md:gap-0.5 md:px-3">
                <span className="tabular rounded-full bg-page px-2.5 py-1 text-xs font-semibold">{fmtPct(pct(steps[i + 1].value, s.value))}</span>
                <span className="text-[11px] whitespace-nowrap text-muted">{rateLabels[i]}</span>
                <svg viewBox="0 0 24 8" className="hidden h-2 w-8 text-muted/60 md:block" aria-hidden>
                  <path d="M0 4h21m-4-3 4 3-4 3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
