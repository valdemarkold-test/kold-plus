"use client";
import { useEffect, useRef, useState } from "react";

type Pt = { day: string; label: string; v: number };
export type Metric = {
  key: string;
  title: string;
  value: string;
  hint: string;
  unit: string;
  points: Pt[];
  zero?: boolean;
  explain: string[];
};

const fmt = (v: number) => v.toLocaleString("da-DK", { maximumFractionDigits: 1 });

/** Klikbare nøgletal. Et tryk åbner en dialog med udviklingen og en kort forklaring. */
export function MetricTiles({ metrics }: { metrics: Metric[] }) {
  const [open, setOpen] = useState<Metric | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    // Lås baggrunden, så fingeren ikke ruller siden bag pop-up'en.
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <div className="form-grid">
        {metrics.map((m) => (
          <button key={m.key} type="button" className="card stat stat-btn" onClick={() => setOpen(m)} aria-haspopup="dialog">
            <small>{m.title}</small>
            <b>{m.value}</b>
            <span className="hint">{m.hint}</span>
            <span className="more" aria-hidden>Se udvikling ›</span>
          </button>
        ))}
      </div>
      <dialog ref={ref} className="sheet" onClose={() => setOpen(null)} onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
        {open && (
          <div className="sheet-body">
            <div className="sheet-head">
              <div>
                <small className="sub">{open.title}</small>
                <h2>{open.value} <span className="sub">{open.hint}</span></h2>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setOpen(null)} aria-label="Luk">✕</button>
            </div>
            {open.points.length > 1 ? <MiniLine points={open.points} unit={open.unit} zero={open.zero} /> : <p className="sub">Ikke nok data til en graf endnu.</p>}
            <div className="explain">{open.explain.map((t, i) => <p key={i}>{t}</p>)}</div>
          </div>
        )}
      </dialog>
    </>
  );
}

function MiniLine({ points, unit, zero }: { points: Pt[]; unit: string; zero?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 200, padL = 36, padR = 10, padT = 10, padB = 24;
  const vals = points.map((p) => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  const span = hi - lo || Math.abs(hi) || 1;
  lo -= span * 0.1; hi += span * 0.1;
  const x = (i: number) => padL + ((W - padL - padR) * i) / Math.max(1, points.length - 1);
  const y = (v: number) => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const ticks = zero ? [lo + (hi - lo) * 0.1, 0, hi - (hi - lo) * 0.1].filter((t, i) => i === 1 || Math.abs(y(t) - y(0)) > 18) : [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  const step = Math.ceil(points.length / (W < 420 ? 3 : 5));
  const last = points.length - 1;

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.min(last, Math.max(0, Math.round(((px - padL) / (W - padL - padR)) * last))));
  }

  return (
    <div className="chart-wrap" ref={wrap}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" role="img" aria-label="Udvikling over tid" onPointerMove={move} onPointerDown={move} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} className="grid-line" />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" className="axis">{Math.round(t)}</text>
          </g>
        ))}
        {zero && <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} className="base-line" />}
        {points.map((p, i) => ((last - i) % step === 0 ? <text key={p.day} x={x(i)} y={H - 6} textAnchor="middle" className="axis">{p.label}</text> : null))}
        <path d={d} className="line l-fit" />
        <circle cx={x(last)} cy={y(points[last].v)} r={4} className="dot-ring l-fit-fill" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} className="crosshair" />
            <circle cx={x(hover)} cy={y(points[hover].v)} r={4} className="dot-ring l-fit-fill" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: `${Math.min(85, Math.max(15, (x(hover) / W) * 100))}%` }}>
          <b>{points[hover].label}</b>
          <div>{fmt(points[hover].v)} {unit}</div>
        </div>
      )}
    </div>
  );
}
