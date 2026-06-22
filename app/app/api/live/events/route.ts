import { getSession } from "@/lib/auth";
import { addLiveClient } from "@/lib/live";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events stream. Each shop computer holds one open connection here; when any computer
// makes a change, the server pushes a small frame and that browser refreshes its data. Gated by the
// same login cookie as everything else (returns 401 if not signed in), so RBAC still applies.
export async function GET() {
  if (!(await getSession())) return new Response("unauthorized", { status: 401 });

  const encoder = new TextEncoder();
  let unsub: (() => void) | null = null;
  let ping: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enqueue = (s: string) => { try { controller.enqueue(encoder.encode(s)); } catch { /* closed */ } };
      enqueue(": connected\n\n");                                   // initial comment to open the stream
      unsub = addLiveClient((data) => enqueue(`data: ${data}\n\n`)); // future change notifications
      // Heartbeat keeps the socket alive. The stream only carries "something changed" pings (never
      // data); access is gated at connect time above, and the client closes it on logout/navigation.
      // Auto-close after 6h so a forgotten tab can't hold a connection forever.
      ping = setInterval(() => enqueue(": ping\n\n"), 25000);
      setTimeout(() => { try { controller.close(); } catch { /* already closed */ } }, 6 * 60 * 60 * 1000);
    },
    cancel() {
      if (ping) clearInterval(ping);
      if (unsub) unsub();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
