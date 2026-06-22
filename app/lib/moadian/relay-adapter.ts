// Relay adapter: POSTs the invoice to a certified relay provider (Malitor / Limotx),
// which does the JWS signing + encryption + government handshake and returns the tax id.
// The shop's dad stays the legal issuer of record; we never touch the crypto.
//
// This is the PRIMARY production path (see BUILD-SPEC.md section 1). The exact request
// body differs per provider; fill in mapToProviderPayload() against their API docs once
// you have a sandbox account. Until then, MOADIAN_MODE=stub keeps the app fully working.

import type { MoadianAdapter, MoadianInvoice, MoadianResult } from "./types";
import { validateInvoice } from "./validate";

export interface RelayConfig {
  baseUrl: string;
  apiKey: string;
}

export class RelayAdapter implements MoadianAdapter {
  constructor(private cfg: RelayConfig) {}

  async submitInvoice(invoice: MoadianInvoice): Promise<MoadianResult> {
    const problems = validateInvoice(invoice);
    if (problems.length > 0) {
      return { taxid: null, referenceNumber: null, status: "rejected", rejectCode: "LOCAL-VALIDATION", message: problems.join("; ") };
    }

    try {
      const res = await fetch(`${this.cfg.baseUrl.replace(/\/$/, "")}/invoices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Idempotency-Key prevents a network retry from creating a second fiscal invoice.
          "Idempotency-Key": invoice.clientRef,
          Authorization: `Bearer ${this.cfg.apiKey}`,
        },
        body: JSON.stringify(mapToProviderPayload(invoice)),
      });

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

      if (!res.ok) {
        return {
          taxid: null,
          referenceNumber: null,
          status: res.status >= 500 ? "failed" : "rejected",
          rejectCode: String(data.errorCode ?? res.status),
          message: String(data.message ?? res.statusText),
        };
      }

      // TODO: map these keys to the chosen provider's actual response field names.
      return {
        taxid: (data.taxid as string) ?? null,
        referenceNumber: (data.referenceNumber as string) ?? null,
        status: (data.status as MoadianResult["status"]) ?? "queued",
        message: data.message as string | undefined,
      };
    } catch (err) {
      // Network down: the caller enqueues for background retry within the 12-day window.
      return { taxid: null, referenceNumber: null, status: "failed", message: (err as Error).message };
    }
  }
}

/** Map our neutral invoice to the provider's request body. Adjust to the provider's docs. */
function mapToProviderPayload(inv: MoadianInvoice): Record<string, unknown> {
  return {
    clientRef: inv.clientRef,
    inty: inv.inty,
    inp: inv.inp,
    ins: inv.ins,
    indatim: inv.indatim,
    seller: { economicCode: inv.sellerEconomicCode },
    buyer: inv.buyer ?? null,
    // Invoice-level sums Moadian reconciles against the lines.
    tprdis: inv.tprdis,
    tdis: inv.tdis,
    tadis: inv.tadis,
    tvam: inv.tvam,
    tbill: inv.tbill,
    body: inv.lines.map((l) => ({
      sstid: l.sstid,
      sstt: l.description,
      am: l.am,
      mu: l.mu,
      fee: l.fee,
      prdis: l.prdis,
      dis: l.dis,
      adis: l.adis,
      vra: l.vra,
      vam: l.vam,
      tsstam: l.tsstam,
    })),
  };
}
