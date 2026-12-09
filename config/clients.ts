// One entry per client dashboard. A "group" is one row on the overview page:
// a Meta campaign or a single ad set, depending on how the client is set up.

export type GroupLevel = "campaign" | "adset";

export interface LeadSheet {
  spreadsheetId: string;
  /** A1 range covering the header row and all data, e.g. "Tabellenblatt1!A:M" */
  range: string;
  /** Local fallback used when no Google service account is configured. */
  fixture?: string;
}

export interface GroupConfig {
  slug: string;
  label: string;
  level: GroupLevel;
  metaId: string;
  leadSheet?: LeadSheet;
}

/**
 * Funnel steps read from Google Analytics 4 instead of a lead sheet.
 * Only totals per ad are read; no personal data.
 */
export interface AnalyticsConfig {
  /** GA4 property ID (a number, Analytics → Admin → Property details). Empty = test data. */
  propertyId: string;
  /** Path of the landing page, e.g. "/hochbegabung/". Views and bookings are counted for it. */
  landingPath: string;
  /** Event names as set up in Google Tag Manager. */
  events: { bookingClick: string; booking: string };
  /**
   * Path of the thank-you page the booking event fires on. If set, bookings are
   * counted there; otherwise bookings in visits that started on the landing page.
   */
  bookingPath?: string;
  /** Test data in data/mock, used until propertyId is set. */
  mockFile: string;
}

export interface ClientConfig {
  slug: string;
  name: string;
  adAccountId: string;
  /** Mock file in data/mock, used when DATA_SOURCE=mock or `mock` is true. */
  mockFile: string;
  /** Always use the mock file for Meta, e.g. before the first campaign exists. */
  mock?: boolean;
  /** Don't cache API responses (they are otherwise kept for 5 minutes). */
  noCache?: boolean;
  /** Meta action type counted as a lead. Falls back to common lead types. */
  leadActionType?: string;
  /** Read views, booking clicks and bookings from Google Analytics. */
  analytics?: AnalyticsConfig;
  groups: GroupConfig[];
}

// Passwords are not stored here: see lib/auth.ts (ADMIN_PASSWORD and
// PASSWORD_<SLUG> environment variables in Vercel).

export const clients: ClientConfig[] = [
  {
    slug: "mister-marketing",
    name: "Mister Marketing",
    adAccountId: "act_641018019021913", // "P8 Power" ad account
    mockFile: "mister-marketing.json",
    leadActionType: "onsite_conversion.lead_grouped", // Instant Form leads, = "Results" in Ads Manager
    groups: [
      {
        slug: "kampagne-1",
        label: "Kampagne 1",
        level: "adset",
        metaId: "120253887576570169", // ad set "Neue Videos - Copy"
        leadSheet: {
          spreadsheetId: "1EkIGcwdqHn_klxyxV_gcSqw0mpMZL6zMkFLvn77FQss",
          range: "Tabellenblatt1!A:M",
          fixture: "mister-marketing-leads.json",
        },
      },
    ],
  },
  {
    slug: "talentegarten",
    name: "Talentegarten",
    adAccountId: "act_1791764195234586", // Talentegarten ad account
    mockFile: "talentegarten.json", // only for local tests with DATA_SOURCE=mock
    noCache: true, // client wants nothing stored, not even cached totals
    analytics: {
      propertyId: "388704973", // www.talentegarten.at - GA4 (G-MTNLWR7TDP)
      landingPath: "/mathe-plus-knobelstunde/", // https://talentegarten.at/mathe-plus-knobelstunde/
      events: { bookingClick: "termin_klick", booking: "termin_gebucht" }, // GTM-5WDDDPM
      bookingPath: "/danke-mathe-plus-knobelstunde/", // eTermin redirects here after a booking
      mockFile: "talentegarten-analytics.json",
    },
    groups: [
      {
        slug: "schnupper-webinar",
        label: "Schnupper-Webinar – Test 1",
        level: "campaign",
        metaId: "120254250124030316", // Schnupper_Webinar_Dezember26-Jan27 (Sales, purchase goal; paused 09.12.2026)
      },
      {
        slug: "schnupper-webinar-reels",
        label: "Schnupper-Webinar – Reels Landingpage",
        level: "campaign",
        metaId: "120254334869130316", // Traffic, landing page views, FB + IG Reels only (from 09.12.2026)
      },
      {
        slug: "schnupper-webinar-reels-buchung",
        label: "Schnupper-Webinar – Reels direkt zur Buchung",
        level: "campaign",
        metaId: "120254336349720316", // copy of the Reels campaign, ads link straight to the booking section (from 09.12.2026)
      },
    ],
  },
];

export function getClient(slug: string) {
  return clients.find((c) => c.slug === slug);
}

export function sheetUrl(sheet: LeadSheet) {
  return `https://docs.google.com/spreadsheets/d/${sheet.spreadsheetId}/edit`;
}

export function getGroup(client: ClientConfig, slug: string) {
  return client.groups.find((g) => g.slug === slug);
}
