// Direct adapter: talks to the Moadian/GICA endpoints itself (no relay), dropping the
// per-invoice fee to zero. DEFERRED. Do NOT build this until all three gates are green
// (see BUILD-SPEC.md section 1): direct route active in the shop's کارپوشه, GICA
// certificate + key registered, and an accepted invoice in the gov sandbox.
//
// It also means porting the PHP crypto (JWS signing, AES/RSA, Verhoeff tax-id) to TS:
// budget 3-6 weeks. Kept here only so the interface is complete and the swap is config-only.

import type { MoadianAdapter, MoadianInvoice, MoadianResult } from "./types";

export class DirectAdapter implements MoadianAdapter {
  async submitInvoice(_invoice: MoadianInvoice): Promise<MoadianResult> {
    throw new Error(
      "DirectAdapter is not enabled. Use MOADIAN_MODE=relay (or stub). " +
        "Enable direct only after the 3 gates in BUILD-SPEC.md section 1 are confirmed."
    );
  }
}
