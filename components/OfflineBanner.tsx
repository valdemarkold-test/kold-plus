"use client";
import { useEffect, useState } from "react";

const fmt = (d: Date) => new Intl.DateTimeFormat("da-DK", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Copenhagen" }).format(d);

/**
 * Vises, når enheden er uden net, eller når service workeren har leveret en gemt udgave af siden
 * (den indsætter <meta name="kold-offline" content="tidspunkt">).
 */
export function OfflineBanner() {
  const [state, setState] = useState<{ offline: boolean; saved?: string }>({ offline: false });
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="kold-offline"]');
    const savedAt = meta?.content ? new Date(meta.content) : null;
    const saved = savedAt && !Number.isNaN(savedAt.getTime()) ? fmt(savedAt) : undefined;
    const update = () => setState({ offline: !!meta || !navigator.onLine, saved });
    // Tilbage online: en gemt side genindlæses, så man ser friske data.
    const back = () => (meta ? window.location.reload() : setState({ offline: false }));
    update();
    window.addEventListener("offline", update);
    window.addEventListener("online", back);
    return () => { window.removeEventListener("offline", update); window.removeEventListener("online", back); };
  }, []);
  if (!state.offline) return null;
  return (
    <div className="offline-bar" role="status">
      <b>Du er offline.</b> Du ser siden, som den så ud{state.saved ? ` ${state.saved}` : " sidst du var online"}. Rapport, import og flytning af pas virker først, når du er online igen.
    </div>
  );
}
