import "server-only";
import type { ClientConfig, GroupConfig } from "@/config/clients";
import { analyticsLive } from "../analytics";
import type { DateRange } from "../types";
import * as meta from "./meta";
import * as mock from "./mock";

export type SourceMode = "mock" | "meta";

export function sourceMode(client: ClientConfig): SourceMode {
  return process.env.DATA_SOURCE === "meta" && !client.mock ? "meta" : "mock";
}

/**
 * In mock mode the data covers one fixed export period. Exception: if the client's
 * Google Analytics is live, the date picker stays free so the real numbers can be
 * checked (the Meta test numbers simply don't change with the range).
 */
export function fixedRange(client: ClientConfig): DateRange | null {
  if (sourceMode(client) !== "mock") return null;
  if (client.analytics && analyticsLive(client.analytics)) return null;
  return mock.mockRange(client);
}

export function getGroup(client: ClientConfig, group: GroupConfig, range: DateRange) {
  return sourceMode(client) === "meta" ? meta.getGroup(client, group, range) : mock.getGroup(client, group);
}

export function getAds(client: ClientConfig, group: GroupConfig, range: DateRange) {
  return sourceMode(client) === "meta" ? meta.getAds(client, group, range) : mock.getAds(client, group);
}
