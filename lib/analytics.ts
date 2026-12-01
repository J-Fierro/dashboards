// Google Analytics 4 source: landing page views, booking clicks and bookings,
// per Meta ad. Reads totals only (no personal data) and stores nothing.
//
// Each Meta ad's URL carries utm_content={{ad.id}}, so Analytics knows which
// ad a visit came from ("Session manual ad content"). Visits without it are
// counted in the totals but can't be assigned to an ad.
import "server-only";
import { cache } from "react";
import type { AnalyticsConfig } from "@/config/clients";
import talentegarten from "@/data/mock/talentegarten-analytics.json";
import { googleAuth } from "./google";
import type { DateRange, FunnelCounts } from "./types";

// Static imports so Vercel bundles the files. Add new mock files here.
const MOCKS: Record<string, MockFile> = {
  "talentegarten-analytics.json": talentegarten,
};

interface MockFile {
  total: FunnelCounts;
  byAd: Record<string, FunnelCounts>;
}

export interface AnalyticsResult {
  total: FunnelCounts;
  byAd: Map<string, FunnelCounts>; // Meta ad ID -> counts
  source: "ga4" | "mock";
}

export const emptyCounts = (): FunnelCounts => ({ views: 0, bookingClicks: 0, bookings: 0 });

export function addCounts(a: FunnelCounts, b: FunnelCounts): FunnelCounts {
  return { views: a.views + b.views, bookingClicks: a.bookingClicks + b.bookingClicks, bookings: a.bookings + b.bookings };
}

const STEPS = ["views", "bookingClicks", "bookings"] as const;
const AD_DIMENSION = "sessionManualAdContent"; // utm_content of the session

type Filter = { fieldName: string; stringFilter: { matchType: "EXACT" | "BEGINS_WITH"; value: string } };
const exact = (fieldName: string, value: string): Filter => ({ fieldName, stringFilter: { matchType: "EXACT", value } });
const beginsWith = (fieldName: string, value: string): Filter => ({ fieldName, stringFilter: { matchType: "BEGINS_WITH", value } });

/** One report per funnel step, each split by ad. */
export function buildRequests(cfg: AnalyticsConfig, range: DateRange) {
  const filters: Record<(typeof STEPS)[number], Filter[]> = {
    // Page views of the landing page itself.
    views: [exact("eventName", "page_view"), beginsWith("pagePath", cfg.landingPath)],
    // The booking button only exists on the landing page.
    bookingClicks: [exact("eventName", cfg.events.bookingClick), beginsWith("pagePath", cfg.landingPath)],
    // Bookings on the thank-you page if there is one (robust even if the visit restarts
    // on the way back from the booking tool); otherwise bookings in visits that
    // started on the landing page.
    bookings: [
      exact("eventName", cfg.events.booking),
      cfg.bookingPath ? beginsWith("pagePath", cfg.bookingPath) : beginsWith("landingPage", cfg.landingPath),
    ],
  };
  return STEPS.map((step) => ({
    dateRanges: [{ startDate: range.since, endDate: range.until }],
    dimensions: [{ name: AD_DIMENSION }],
    metrics: [{ name: "eventCount" }],
    dimensionFilter: { andGroup: { expressions: filters[step].map((filter) => ({ filter })) } },
    limit: "10000",
  }));
}

interface Report {
  rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[];
}

/** Turns the three reports into totals and per-ad counts. */
export function parseReports(reports: Report[]): Omit<AnalyticsResult, "source"> {
  const total = emptyCounts();
  const byAd = new Map<string, FunnelCounts>();
  STEPS.forEach((step, i) => {
    for (const row of reports[i]?.rows ?? []) {
      const n = Number(row.metricValues[0]?.value ?? 0);
      total[step] += n;
      const adId = (row.dimensionValues[0]?.value ?? "").replace(/\D/g, "");
      if (!adId) continue; // "(not set)": visit without utm_content
      const counts = byAd.get(adId) ?? emptyCounts();
      counts[step] += n;
      byAd.set(adId, counts);
    }
  });
  return { total, byAd };
}

function fromMock(cfg: AnalyticsConfig): AnalyticsResult {
  const file = MOCKS[cfg.mockFile];
  if (!file) throw new Error(`Mock file ${cfg.mockFile} is not registered in lib/analytics.ts`);
  return { total: file.total, byAd: new Map(Object.entries(file.byAd)), source: "mock" };
}

/** Live once a property ID and the service account are set, test data until then. */
export function analyticsLive(cfg: AnalyticsConfig) {
  return !!cfg.propertyId && !!googleAuth();
}

// cache(): one Analytics call per page load, even if several parts of the page ask.
export const getAnalytics = cache(async (cfg: AnalyticsConfig, since: string, until: string): Promise<AnalyticsResult> => {
  const auth = googleAuth();
  if (!cfg.propertyId || !auth) return fromMock(cfg);

  const { token } = await auth.getAccessToken();
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${cfg.propertyId}:batchRunReports`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ requests: buildRequests(cfg, { since, until }) }),
    cache: "no-store",
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(
      `Google Analytics property ${cfg.propertyId}: ${body.error?.message ?? res.status}. ` +
        `Does ${process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL} have Viewer access, and is the Google Analytics Data API enabled?`,
    );
  }
  return { ...parseReports(body.reports ?? []), source: "ga4" };
});
