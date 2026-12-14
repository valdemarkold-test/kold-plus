"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { movePlanSession } from "@/app/actions";

export type BoardItem = {
  key: string;
  id?: number;
  extra?: boolean;
  day: string;
  sport: string;
  sportLabel: string;
  title: string;
  meta: string;
  notes: string | null;
  status: "done" | "moved" | "missed" | "upcoming";
  statusTxt: string;
};
type Day = { iso: string; label: string; today: boolean };

const ICON = { done: "✓", moved: "✓", missed: "✕", upcoming: "" } as const;

/** Ugens dage med pas. Pas kan flyttes ved at trække i grebet (mus og touch). */
export function WeekBoard({ days, items: initial }: { days: Day[]; items: BoardItem[] }) {
  const [items, setItems] = useState(initial);
  const [drag, setDrag] = useState<{ key: string; x: number; y: number; title: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const overRef = useRef<string | null>(null);
  useEffect(() => setItems(initial), [initial]);

  function dayAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]");
    return el?.dataset.day ?? null;
  }

  function onDown(e: React.PointerEvent, it: BoardItem) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ key: it.key, x: e.clientX, y: e.clientY, title: it.title });
  }
  function onMove(e: React.PointerEvent) {
    if (!drag) return;
    setDrag({ ...drag, x: e.clientX, y: e.clientY });
    const d = dayAt(e.clientX, e.clientY);
    overRef.current = d;
    setOver(d);
    // Rul siden, når man trækker mod kanten (vigtigt på mobil).
    if (e.clientY < 90) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - 110) window.scrollBy(0, 14);
  }
  function onUp(it: BoardItem) {
    const target = overRef.current;
    setDrag(null);
    setOver(null);
    overRef.current = null;
    if (!target || target === it.day || !it.id) return;
    setItems((xs) => xs.map((x) => (x.key === it.key ? { ...x, day: target, status: "upcoming", statusTxt: "" } : x)));
    setErr(null);
    start(async () => {
      const r = await movePlanSession(it.id!, target);
      if (r.error) setErr(r.error);
      router.refresh();
    });
  }

  return (
    <>
      {err && <p className="error" role="alert">{err}</p>}
      <p className="sub drag-hint">Træk i <span aria-hidden>⠿</span> for at flytte et pas til en anden dag.</p>
      <ol className="days">
        {days.map((d) => {
          const list = items.filter((x) => x.day === d.iso);
          return (
            <li key={d.iso} data-day={d.iso} className={`day card${d.today ? " today" : ""}${over === d.iso && drag ? " drop" : ""}`}>
              <div className="day-head">
                <b>{d.label}</b>
                {d.today && <span className="pill">I dag</span>}
              </div>
              {list.length === 0 && <p className="sub rest">{drag ? "Slip her" : "Hvile"}</p>}
              {list.map((it) => (
                <div key={it.key} className={`sess sport-${it.sport} ${it.extra ? "extra" : it.status}${drag?.key === it.key ? " lifted" : ""}`}>
                  <i className="bar" />
                  <div className="sess-main">
                    <b>{it.title}</b>
                    <small>{it.meta}</small>
                    {it.notes && <p className="note-txt">{it.notes}</p>}
                  </div>
                  <div className="sess-side">
                    {it.extra ? (
                      <span className="st upcoming">+ <small>Ekstra</small></span>
                    ) : it.status !== "upcoming" ? (
                      <span className={`st ${it.status}`}>{ICON[it.status]} <small>{it.statusTxt}</small></span>
                    ) : null}
                    {!it.extra && it.status !== "done" && it.status !== "moved" && (
                      <button
                        type="button"
                        className="grip"
                        aria-label={`Flyt ${it.title}`}
                        onPointerDown={(e) => onDown(e, it)}
                        onPointerMove={onMove}
                        onPointerUp={() => onUp(it)}
                        onPointerCancel={() => { setDrag(null); setOver(null); }}
                      >
                        ⠿
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </li>
          );
        })}
      </ol>
      {drag && <div className="ghost" style={{ left: drag.x, top: drag.y }}>{drag.title}</div>}
    </>
  );
}
