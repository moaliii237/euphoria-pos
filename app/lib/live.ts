import "server-only";

// Tiny in-process pub/sub for live updates across the shop's computers. The whole app is ONE Node
// process on the main PC, so a plain in-memory set of connected clients reaches every browser on
// the LAN, no message broker needed. A server action mutates the DB, then calls broadcast([...]);
// each connected client (see app/api/live/events) gets a frame and re-queries via router.refresh().
// globalThis keeps a single set across hot-reloads in dev and across module instances.

type Client = { send: (data: string) => void };
const g = globalThis as unknown as { _liveClients?: Set<Client> };
g._liveClients ??= new Set<Client>();

/** Register a connected SSE client. Returns an unsubscribe function. */
export function addLiveClient(send: (data: string) => void): () => void {
  const client: Client = { send };
  g._liveClients!.add(client);
  return () => { g._liveClients!.delete(client); };
}

/** Notify every connected computer that the given topics changed (e.g. "invoices", "stock"). */
export function broadcast(topics: string[]): void {
  const payload = JSON.stringify({ topics, at: Date.now() });
  for (const c of [...g._liveClients!]) {
    try { c.send(payload); } catch { g._liveClients!.delete(c); }
  }
}
