import { netflix } from "./netflix";
import type { SiteAdapter } from "./types";
import { youtube } from "./youtube";

const domains: [string, SiteAdapter][] = [
  ["youtube.com", youtube],
  ["netflix.com", netflix],
];

/** Sites with captioned PiP. Everything else uses native video PiP. */
export function getSite(hostname: string): SiteAdapter | undefined {
  return domains.find(([domain]) => hostname === domain || hostname.endsWith(`.${domain}`))?.[1];
}
