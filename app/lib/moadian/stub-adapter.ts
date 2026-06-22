// Offline stub. Use until the shop is enrolled in Moadian and a relay key exists.
// It validates the invoice shape (so bugs surface early) and returns a believable
// fake tax id, letting the whole app run end-to-end with no network and no account.

import type { MoadianAdapter, MoadianInvoice, MoadianResult } from "./types";
import { validateInvoice } from "./validate";

export class StubAdapter implements MoadianAdapter {
  async submitInvoice(invoice: MoadianInvoice): Promise<MoadianResult> {
    const problems = validateInvoice(invoice);
    if (problems.length > 0) {
      return {
        taxid: null,
        referenceNumber: null,
        status: "rejected",
        rejectCode: "STUB-VALIDATION",
        message: problems.join("; "),
      };
    }
    // Deterministic fake 22-char tax id derived from the client ref, clearly marked as a stub.
    const fake = ("STUB" + invoice.clientRef.replace(/[^A-Za-z0-9]/g, "")).padEnd(22, "0").slice(0, 22);
    return {
      taxid: fake,
      referenceNumber: `stub-${invoice.clientRef}`,
      status: "accepted",
      message: "STUB MODE: not a real fiscal invoice. Wire a relay before going live.",
    };
  }
}
