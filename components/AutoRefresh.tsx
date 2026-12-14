"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { refreshIfStale } from "@/app/actions";

const STALE_MS = 3 * 60 * 60 * 1000;

/** Henter nye Garmin-data i baggrunden, når siden åbnes, hvis de er ældre end 3 timer. */
export function AutoRefresh({ lastSync }: { lastSync: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    if (lastSync && Date.now() - Date.parse(lastSync) < STALE_MS) return;
    if (!navigator.onLine) return;
    started.current = true;
    setBusy(true);
    refreshIfStale()
      .then((r) => { if (r.synced) router.refresh(); })
      .catch(() => {})
      .finally(() => setBusy(false));
  }, [lastSync, router]);
  return busy ? <span className="autosync" role="status"><i aria-hidden /> Henter nye data fra Garmin…</span> : null;
}
