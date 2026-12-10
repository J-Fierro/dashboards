// Page sections for clients whose funnel continues in Google Analytics
// (Meta: impressions → link clicks; Analytics: views → booking clicks → bookings).
import Link from "next/link";
import type { ClientConfig } from "@/config/clients";
import { fmtDec, fmtEur, fmtInt, fmtPct } from "@/lib/format";
import type { AdRow, FunnelCounts, GroupRow, Metrics } from "@/lib/types";
import { AdTable } from "./AdTable";
import { Funnel, type FunnelStep } from "./ConversionPath";
import { SourceBadges } from "./SourceBadges";
import { type ColGroup, GroupHeader, Info, KpiCard, Panel, SOURCE_INFO, Status, Th } from "./ui";

type GaSource = "ga4" | "mock" | null;

const per = (spend: number, n: number | null | undefined) => (n ? spend / n : null);
const cost = (v: number | null, unit: string) => (v == null ? undefined : `${fmtEur(v)} ${unit}`);

function steps(m: Metrics, ga: FunnelCounts | null): FunnelStep[] {
  return [
    { label: "Impressionen", value: m.impressions, cost: cost(m.impressions ? (m.spend / m.impressions) * 1000 : null, "pro 1.000"), source: "Meta" },
    { label: "Link-Klicks", value: m.linkClicks, cost: cost(per(m.spend, m.linkClicks), "pro Klick"), source: "Meta" },
    { label: "Aufrufe", value: ga?.views ?? null, cost: cost(per(m.spend, ga?.views), "pro Aufruf"), source: "Analytics" },
    { label: "Termin-Klicks", value: ga?.bookingClicks ?? null, cost: cost(per(m.spend, ga?.bookingClicks), "pro Klick"), source: "Analytics" },
    { label: "Buchungen", value: ga?.bookings ?? null, cost: cost(per(m.spend, ga?.bookings), "pro Buchung"), source: "Analytics" },
  ];
}
const RATE_LABELS = ["Klickrate", "Klick → Aufruf", "Aufruf → Termin-Klick", "Termin-Klick → Buchung"];

function FunnelPanel({ m, ga }: { m: Metrics; ga: FunnelCounts | null }) {
  return (
    <Panel title="Conversion-Pfad" subtitle="Von der Impression bis zur Buchung, mit Kosten pro Schritt">
      <Funnel steps={steps(m, ga)} rateLabels={RATE_LABELS} />
      <p className="border-t border-line px-5 py-3 text-xs text-muted">
        Aufrufe der Landingpage, Termin-Klicks und Buchungen kommen aus Google Analytics und zählen nur Besucher mit Cookie-Zustimmung.
        Sie liegen deshalb unter den Link-Klicks. Analytics meldet mit einigen Stunden Verzögerung.
      </p>
    </Panel>
  );
}

function Kpis({ m, ga, dailyBudget, fourth }: { m: Metrics; ga: FunnelCounts | null; dailyBudget: number | null; fourth: "cpc" | "reach" }) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Ausgegeben" value={fmtEur(m.spend)} sub={dailyBudget != null ? `Tagesbudget ${fmtEur(dailyBudget)}` : undefined} accent="emerald" />
      <KpiCard label="Kosten pro Buchung" value={fmtEur(per(m.spend, ga?.bookings))} sub={`${fmtInt(ga?.bookings ?? null)} Buchungen`} accent="violet" />
      <KpiCard
        label="Kosten pro Termin-Klick"
        value={fmtEur(per(m.spend, ga?.bookingClicks))}
        sub={`${fmtInt(ga?.bookingClicks ?? null)} Termin-Klicks`}
        accent="fuchsia"
      />
      {fourth === "cpc" ? (
        <KpiCard label="Kosten pro Link-Klick" value={fmtEur(per(m.spend, m.linkClicks))} sub={`CTR ${fmtPct(m.linkCtr)}`} accent="amber" />
      ) : (
        <KpiCard label="Reichweite" value={fmtInt(m.reach)} sub={`Frequenz ${fmtDec(m.frequency)}`} accent="amber" />
      )}
    </section>
  );
}

const UNASSIGNED_INFO =
  "Besuche aus Google Analytics, die keiner Anzeige zugeordnet werden konnten, weil der Link keine Anzeigen-Kennung (utm_content) enthielt: z. B. eigene Tests oder Besucher, die nicht über eine Anzeige kamen. Sie zählen im Gesamt mit, aber zu keiner Kampagne.";

// Kampagne | Meta: Ausgegeben, Impressionen, Link-Klicks, CTR, Budget | Analytics: Aufrufe, Termin-Klicks, Buchungen | Kosten / Buchung
const OVERVIEW_GROUPS: ColGroup[] = [
  { span: 1 },
  { span: 5, label: "Meta Ads" },
  { span: 3, label: "Google Analytics", info: SOURCE_INFO.ga },
  { span: 1, label: "Kombiniert", info: SOURCE_INFO.mixed, infoAlign: "right" },
];

function hasCounts(c: FunnelCounts | null): c is FunnelCounts {
  return !!c && (c.views !== 0 || c.bookingClicks !== 0 || c.bookings !== 0);
}

function UnassignedRow({ counts }: { counts: FunnelCounts }) {
  const none = <span className="text-muted">—</span>;
  return (
    <tr className="border-b border-line bg-page/40 text-muted last:border-0">
      <td className="px-3 py-3.5">
        <div className="flex items-center gap-1.5 font-semibold text-ink/70">
          Nicht zugeordnet
          <Info text={UNASSIGNED_INFO} side="top" align="left" />
        </div>
        <div className="mt-0.5 text-xs">nur Google Analytics, keiner Kampagne zuzuordnen</div>
      </td>
      {[0, 1, 2, 3, 4].map((i) => (
        <td key={i} className="px-3 py-3.5 text-right">{none}</td>
      ))}
      <td className="px-3 py-3.5 text-right text-ink">{fmtInt(counts.views)}</td>
      <td className="px-3 py-3.5 text-right text-ink">{fmtInt(counts.bookingClicks)}</td>
      <td className="px-3 py-3.5 text-right text-ink">{fmtInt(counts.bookings)}</td>
      <td className="px-3 py-3.5 text-right">{none}</td>
    </tr>
  );
}

export function AnalyticsOverview({
  client,
  rows,
  totals,
  unassigned,
  mock,
  gaSource,
  qs,
}: {
  client: ClientConfig;
  rows: GroupRow[];
  totals: Metrics & { dailyBudget: number | null; ga: FunnelCounts | null };
  unassigned: FunnelCounts | null;
  mock: boolean;
  gaSource: GaSource;
  qs: string;
}) {
  const n = rows.length;
  return (
    <>
      <Kpis m={totals} ga={totals.ga} dailyBudget={totals.dailyBudget} fourth="cpc" />
      <FunnelPanel m={totals} ga={totals.ga} />
      <Panel
        title="Kampagnen-Übersicht"
        subtitle={
          <>
            {n} {n === 1 ? "Kampagne" : "Kampagnen"} · Meta Ads + Google Analytics · <span className="text-violet">Kampagne anklicken für Details</span>
          </>
        }
        badges={<SourceBadges mock={mock} analytics={gaSource} />}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-line bg-page/60">
              <GroupHeader groups={OVERVIEW_GROUPS} />
              <tr>
                <Th label="Kampagne" align="left" />
                <Th label="Ausgegeben" sub="€ im Zeitraum" />
                <Th label="Impressionen" />
                <Th label="Link-Klicks" />
                <Th label="CTR (Link)" sub="Link-Klick-Rate" />
                <Th label="Budget" sub="€ täglich" />
                <Th label="Aufrufe" sub="Landingpage" />
                <Th label="Termin-Klicks" sub="Buchungsbutton" />
                <Th label="Buchungen" sub="abgeschlossen" />
                <Th label="Kosten / Buchung" sub="€ pro Buchung" />
              </tr>
            </thead>
            <tbody className="tabular">
              {rows.map((r) => (
                <tr key={r.slug} className="border-b border-line last:border-0 hover:bg-page/50">
                  <td className="px-3 py-3.5">
                    <Link href={`/${client.slug}/${r.slug}${qs ? `?${qs}` : ""}`} className="font-semibold hover:text-violet">
                      {r.label}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                      <span>{r.metaName}</span>
                      <Status status={r.status} />
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right">{fmtEur(r.metrics.spend)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtInt(r.metrics.impressions)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtInt(r.metrics.linkClicks)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtPct(r.metrics.linkCtr)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtEur(r.dailyBudget)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtInt(r.ga?.views ?? null)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtInt(r.ga?.bookingClicks ?? null)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtInt(r.ga?.bookings ?? null)}</td>
                  <td className="px-3 py-3.5 text-right">{fmtEur(per(r.metrics.spend, r.ga?.bookings))}</td>
                </tr>
              ))}
              {hasCounts(unassigned) && <UnassignedRow counts={unassigned} />}
            </tbody>
            <tfoot className="tabular bg-ink text-white">
              <tr className="font-semibold">
                <td className="px-3 py-4">GESAMT</td>
                <td className="px-3 py-4 text-right">{fmtEur(totals.spend)}</td>
                <td className="px-3 py-4 text-right">{fmtInt(totals.impressions)}</td>
                <td className="px-3 py-4 text-right">{fmtInt(totals.linkClicks)}</td>
                <td className="px-3 py-4 text-right">{fmtPct(totals.linkCtr)}</td>
                <td className="px-3 py-4 text-right">{fmtEur(totals.dailyBudget)}</td>
                <td className="px-3 py-4 text-right">{fmtInt(totals.ga?.views ?? null)}</td>
                <td className="px-3 py-4 text-right">{fmtInt(totals.ga?.bookingClicks ?? null)}</td>
                <td className="px-3 py-4 text-right">{fmtInt(totals.ga?.bookings ?? null)}</td>
                <td className="px-3 py-4 text-right">{fmtEur(per(totals.spend, totals.ga?.bookings))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Panel>
    </>
  );
}

export function AnalyticsGroup({ row, ads, mock, gaSource }: { row: GroupRow; ads: AdRow[]; mock: boolean; gaSource: GaSource }) {
  const m = row.metrics;
  return (
    <>
      <Kpis m={m} ga={row.ga} dailyBudget={row.dailyBudget} fourth="reach" />
      <FunnelPanel m={m} ga={row.ga} />
      <Panel
        title={`${row.label} · Anzeigen`}
        subtitle={
          <>
            {ads.length} Anzeigen · {row.metaName} · <span className="text-violet">Zum Sortieren auf einen Spaltentitel klicken</span>
          </>
        }
        badges={<SourceBadges mock={mock} analytics={gaSource} />}
      >
        <AdTable ads={ads} total={m} totalTermine={null} totalGa={row.ga} variant="analytics" />
      </Panel>
    </>
  );
}

export function analyticsSourceLabel(mock: boolean, gaSource: GaSource) {
  return `${mock ? "Meta Ads (Testdaten)" : "Meta Ads"} + ${gaSource === "ga4" ? "Google Analytics" : "Google Analytics (Testdaten)"}`;
}
