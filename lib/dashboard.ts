import "server-only";
import type { ClientConfig, GroupConfig } from "@/config/clients";
import { addCounts, emptyCounts, getAnalytics } from "./analytics";
import { toMetrics } from "./metrics";
import { readLeadSheet } from "./sheets";
import { getAds, getGroup } from "./sources";
import { countTermine } from "./termine";
import type { AdRow, DateRange, FunnelCounts, GroupRow, TermineResult } from "./types";

async function termineFor(group: GroupConfig, range: DateRange, ads: { id: string; name: string }[]): Promise<TermineResult | null> {
  if (!group.leadSheet) return null;
  const { values, source } = await readLeadSheet(group.leadSheet);
  return countTermine(values, range, ads, source);
}

export async function getGroupDetail(client: ClientConfig, group: GroupConfig, range: DateRange) {
  const [data, ads, analytics] = await Promise.all([
    getGroup(client, group, range),
    getAds(client, group, range),
    client.analytics ? getAnalytics(client.analytics, range.since, range.until) : null,
  ]);
  const termine = await termineFor(group, range, ads);
  const gaFor = (adId: string) => (analytics ? (analytics.byAd.get(adId) ?? emptyCounts()) : null);

  const row: GroupRow = {
    slug: group.slug,
    label: group.label,
    metaName: data.name,
    status: data.status,
    dailyBudget: data.dailyBudget,
    metrics: toMetrics(data.insights, client.leadActionType),
    termine: termine?.total ?? null,
    purchases: termine?.purchases ?? null,
    // A group's Analytics numbers are the sum of its ads (matched via utm_content).
    ga: analytics ? ads.map((a) => gaFor(a.id)!).reduce(addCounts, emptyCounts()) : null,
  };

  const adRows: AdRow[] = ads.map((ad) => ({
    id: ad.id,
    name: ad.name,
    status: ad.status,
    thumbnailUrl: ad.thumbnailUrl,
    metrics: toMetrics(ad.insights, client.leadActionType),
    termine: termine?.byAd.get(ad.id) ?? 0,
    ga: gaFor(ad.id),
  }));

  return { row, ads: adRows, termine, analytics };
}

export async function getOverview(client: ClientConfig, range: DateRange) {
  const details = await Promise.all(client.groups.map((g) => getGroupDetail(client, g, range)));
  const rows = details.map((d) => d.row);

  const sum = (f: (r: GroupRow) => number) => rows.reduce((acc, r) => acc + f(r), 0);
  const spend = sum((r) => r.metrics.spend);
  const leads = sum((r) => r.metrics.leads);
  const impressions = sum((r) => r.metrics.impressions);
  const linkClicks = sum((r) => r.metrics.linkClicks);
  const hasTermine = rows.some((r) => r.termine != null);
  const termine = sum((r) => r.termine ?? 0);
  const hasPurchases = rows.some((r) => r.purchases != null);

  // Reach and frequency are deduplicated per group, so they aren't summed.
  // Only running groups count toward today's budget; a paused campaign keeps its old budget value.
  const running = rows.filter((r) => r.status === "ACTIVE" && r.dailyBudget != null);
  const totals = {
    spend,
    leads,
    costPerLead: leads > 0 ? spend / leads : null,
    impressions,
    linkClicks,
    linkCtr: impressions > 0 ? (linkClicks / impressions) * 100 : 0,
    cpm: impressions > 0 ? (spend / impressions) * 1000 : 0,
    dailyBudget: running.length ? running.reduce((acc, r) => acc + (r.dailyBudget ?? 0), 0) : null,
    termine: hasTermine ? termine : null,
    costPerTermin: hasTermine && termine > 0 ? spend / termine : null,
    terminRate: hasTermine && leads > 0 ? (termine / leads) * 100 : null,
    purchases: hasPurchases ? sum((r) => r.purchases ?? 0) : null,
  };

  // Analytics totals include visits without utm_content, which no group can claim.
  const analytics = details[0]?.analytics ?? null;
  const ga: FunnelCounts | null = analytics?.total ?? null;
  const assigned = rows.reduce((acc, r) => (r.ga ? addCounts(acc, r.ga) : acc), emptyCounts());
  const gaUnassigned: FunnelCounts | null = ga
    ? { views: ga.views - assigned.views, bookingClicks: ga.bookingClicks - assigned.bookingClicks, bookings: ga.bookings - assigned.bookings }
    : null;

  const termineSource = details.find((d) => d.termine)?.termine?.source ?? "none";
  return { rows, totals: { ...totals, ga }, gaUnassigned, termineSource, analyticsSource: analytics?.source ?? null };
}
