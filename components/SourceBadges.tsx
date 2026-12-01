import { Badge } from "./ui";

/** analytics: null for clients without Analytics, otherwise whether it's live ("ga4") or test data ("mock"). */
export function SourceBadges({ mock, analytics = null }: { mock: boolean; analytics?: "ga4" | "mock" | null }) {
  return (
    <>
      {(mock || analytics === "mock") && <Badge tone="amber">Testdaten</Badge>}
      <Badge>Meta Ads</Badge>
      {analytics && <Badge>Google Analytics</Badge>}
    </>
  );
}

export function sourceLabel(mock: boolean, termineSource: string, analytics: "ga4" | "mock" | null = null) {
  const meta = mock ? "Ads-Manager-Export (Testdaten)" : "Meta Ads";
  const sheets = termineSource === "sheet" ? " + Google Sheets" : termineSource === "fixture" ? " + lokale Lead-Liste" : "";
  const ga = analytics === "ga4" ? " + Google Analytics" : analytics === "mock" ? " + Google Analytics (Testdaten)" : "";
  return meta + sheets + ga;
}
