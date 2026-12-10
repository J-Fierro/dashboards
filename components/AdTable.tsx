"use client";

import { useMemo, useState } from "react";
import { fmtDec, fmtEur, fmtInt, fmtPct } from "@/lib/format";
import type { AdRow, FunnelCounts, Metrics } from "@/lib/types";
import { type ColGroup, GroupHeader, SOURCE_INFO, Status, Th } from "./ui";

type Key =
  | "name" | "leads" | "costPerLead" | "termine" | "terminRate" | "spend" | "reach" | "frequency" | "linkCtr" | "linkClicks"
  | "impressions" | "views" | "bookingClicks" | "bookings" | "bookingRate" | "costPerBooking";

/** What a column reads from: an ad row or the total row. */
type RowData = { metrics: Metrics; termine: number | null; ga: FunnelCounts | null };
type Col = { key: Key; label: string; sub: string; get: (r: RowData) => number | null; fmt: (v: number | null) => string };

const rate = (t: number | null, l: number) => (t != null && l > 0 ? (t / l) * 100 : null);
const per = (spend: number, n: number | null | undefined) => (n ? spend / n : null);

// Lead funnel: Meta leads + Termine from the lead sheet.
const LEAD_COLS: Col[] = [
  { key: "leads", label: "Leads", sub: "", get: (r) => r.metrics.leads, fmt: fmtInt },
  { key: "costPerLead", label: "Kosten / Ergebnis", sub: "€ pro Lead", get: (r) => r.metrics.costPerLead, fmt: fmtEur },
  { key: "termine", label: "Termine", sub: "Terminbuchungen", get: (r) => r.termine, fmt: fmtInt },
  { key: "terminRate", label: "Terminquote", sub: "Termine / Leads", get: (r) => rate(r.termine, r.metrics.leads), fmt: fmtPct },
  { key: "spend", label: "Ausgegeben", sub: "€ im Zeitraum", get: (r) => r.metrics.spend, fmt: fmtEur },
  { key: "reach", label: "Reichweite", sub: "Personen", get: (r) => r.metrics.reach, fmt: fmtInt },
  { key: "frequency", label: "Frequenz", sub: "Ø pro Person", get: (r) => r.metrics.frequency, fmt: fmtDec },
  { key: "linkCtr", label: "CTR (Link)", sub: "Link-Klick-Rate", get: (r) => r.metrics.linkCtr, fmt: fmtPct },
  { key: "linkClicks", label: "Link-Klicks", sub: "", get: (r) => r.metrics.linkClicks, fmt: fmtInt },
];

// Analytics funnel: Meta up to the click, Google Analytics from the landing page on.
const ANALYTICS_COLS: Col[] = [
  { key: "spend", label: "Ausgegeben", sub: "€ im Zeitraum", get: (r) => r.metrics.spend, fmt: fmtEur },
  { key: "impressions", label: "Impressionen", sub: "", get: (r) => r.metrics.impressions, fmt: fmtInt },
  { key: "linkClicks", label: "Link-Klicks", sub: "", get: (r) => r.metrics.linkClicks, fmt: fmtInt },
  { key: "linkCtr", label: "CTR (Link)", sub: "Link-Klick-Rate", get: (r) => r.metrics.linkCtr, fmt: fmtPct },
  { key: "views", label: "Aufrufe", sub: "Landingpage", get: (r) => r.ga?.views ?? null, fmt: fmtInt },
  { key: "bookingClicks", label: "Termin-Klicks", sub: "Buchungsbutton", get: (r) => r.ga?.bookingClicks ?? null, fmt: fmtInt },
  { key: "bookings", label: "Buchungen", sub: "abgeschlossen", get: (r) => r.ga?.bookings ?? null, fmt: fmtInt },
  { key: "bookingRate", label: "Buchungsquote", sub: "Buchungen / Aufrufe", get: (r) => rate(r.ga?.bookings ?? null, r.ga?.views ?? 0), fmt: fmtPct },
  { key: "costPerBooking", label: "Kosten / Buchung", sub: "€ pro Buchung", get: (r) => per(r.metrics.spend, r.ga?.bookings), fmt: fmtEur },
];

// Anzeige | Meta: 4 columns | Analytics: 4 columns | Kosten / Buchung
const ANALYTICS_GROUPS: ColGroup[] = [
  { span: 1 },
  { span: 4, label: "Meta Ads" },
  { span: 4, label: "Google Analytics", info: SOURCE_INFO.ga },
  { span: 1, label: "Kombiniert", info: SOURCE_INFO.mixed, infoAlign: "right" },
];

function Thumb({ name, url }: { name: string; url: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-11 w-11 shrink-0 rounded-md object-cover" />;
  }
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-thumb-from to-thumb-to text-[11px] font-semibold text-white">
      {name.replace(/[^a-z0-9]/gi, "").slice(-2).toUpperCase() || "AD"}
    </div>
  );
}

export function AdTable({
  ads,
  total,
  totalTermine,
  totalGa = null,
  variant = "leads",
}: {
  ads: AdRow[];
  total: Metrics;
  totalTermine: number | null;
  totalGa?: FunnelCounts | null;
  variant?: "leads" | "analytics";
}) {
  const COLS = variant === "analytics" ? ANALYTICS_COLS : LEAD_COLS;
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: variant === "analytics" ? "bookings" : "leads", dir: -1 });

  const sorted = useMemo(() => {
    const col = COLS.find((c) => c.key === sort.key);
    const val = (r: AdRow) => (sort.key === "name" ? r.name : col ? col.get(r) : null);
    return [...ads].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (x == null) return 1;
      if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [ads, sort, COLS]);

  const click = (key: Key) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === "name" ? 1 : -1 }));
  // Active column shows its direction; the others a faint ↕ so they read as clickable.
  const arrow = (key: Key) =>
    sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : <span className="opacity-30" aria-hidden> ↕</span>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-y border-line bg-page/60">
          {variant === "analytics" && <GroupHeader groups={ANALYTICS_GROUPS} />}
          <tr>
            <Th label="Anzeige" align="left">
              <button onClick={() => click("name")} className="cursor-pointer uppercase hover:text-violet">Anzeige{arrow("name")}</button>
            </Th>
            {COLS.map((c) => (
              <Th key={c.key} label={c.label} sub={c.sub || undefined}>
                <button onClick={() => click(c.key)} className="cursor-pointer whitespace-nowrap uppercase hover:text-violet">{c.label}{arrow(c.key)}</button>
              </Th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular">
          {sorted.map((ad) => (
            <tr key={ad.id} className="border-b border-line last:border-0 hover:bg-page/50">
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <Thumb name={ad.name} url={ad.thumbnailUrl} />
                  <div>
                    <p className="whitespace-nowrap font-medium">{ad.name}</p>
                    <Status status={ad.status} />
                  </div>
                </div>
              </td>
              {COLS.map((c) => (
                <td key={c.key} className="whitespace-nowrap px-3 py-3 text-right">{c.fmt(c.get(ad))}</td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot className="tabular bg-ink text-white">
          <tr>
            <td className="px-3 py-4 font-semibold">GESAMT</td>
            {COLS.map((c) => (
              <td key={c.key} className="whitespace-nowrap px-3 py-4 text-right font-semibold">{c.fmt(c.get({ metrics: total, termine: totalTermine, ga: totalGa }))}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
