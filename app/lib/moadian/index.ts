// Factory: picks the adapter from env. The whole app imports getMoadian() and never
// knows or cares which path is active. Default is the offline stub.

import type { MoadianAdapter } from "./types";
import { StubAdapter } from "./stub-adapter";
import { RelayAdapter } from "./relay-adapter";
import { DirectAdapter } from "./direct-adapter";

export * from "./types";

export function getMoadian(): MoadianAdapter {
  const mode = process.env.MOADIAN_MODE ?? "stub";
  switch (mode) {
    case "relay": {
      const baseUrl = process.env.MOADIAN_RELAY_BASE_URL;
      const apiKey = process.env.MOADIAN_RELAY_API_KEY;
      if (!baseUrl || !apiKey) {
        throw new Error("MOADIAN_MODE=relay needs MOADIAN_RELAY_BASE_URL and MOADIAN_RELAY_API_KEY");
      }
      return new RelayAdapter({ baseUrl, apiKey });
    }
    case "direct":
      return new DirectAdapter();
    case "stub":
    default:
      return new StubAdapter();
  }
}
