"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Mounted on the screens that should update by themselves when another computer changes something.
// It listens to the server's event stream; when a change arrives for one of the topics this screen
// cares about, it re-fetches the page data (router.refresh re-runs the force-dynamic server pages).
// A short debounce lets the database transaction settle; EventSource auto-reconnects after any blip.
export function LiveRefresh({ topics }: { topics?: string[] }) {
  const router = useRouter();
  useEffect(() => {
    const es = new EventSource("/api/live/events");
    let timer: ReturnType<typeof setTimeout> | null = null;
    es.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as { topics?: string[] };
        if (topics?.length && msg.topics?.length && !msg.topics.some((t) => topics.includes(t))) return;
      } catch { /* ignore malformed frame */ }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250);
    };
    // onerror: EventSource reconnects on its own; nothing to do.
    return () => { es.close(); if (timer) clearTimeout(timer); };
  }, [router, topics]);
  return null;
}
