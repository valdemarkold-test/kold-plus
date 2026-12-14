"use client";
import { useEffect, useRef, useState } from "react";

type Pt = { day: string; label: string; fitness: number; fatigue: number; form: number };
const SERIES = [
  { key: "fitness", label: "Fitness", cls: "l-fit" },
  { key: "fatigue", label: "Træthed", cls: "l-fat" },
] as const;
const r0 = (v: number) => Math.round(v).toLocaleString("da-DK");

function niceMax(v: number) {
  if (v <= 0) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Linjediagram: fitness (42 dage) og træthed (7 dage) over tid, med krydshår og tooltip. */
export function FormChart({ points }: { points: Pt[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pts = width < 520 ? points.slice(-42) : points;
  const W = width, H = width < 520 ? 200 : 240, padL = 36, padR = 64, padT = 12, padB = 24;
  const max = niceMax(Math.max(...pts.flatMap((p) => [p.fitness, p.fatigue])));
  const x = (i: number) => padL + ((W - padL - padR) * i) / Math.max(1, pts.length - 1);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max);
  const path = (k: "fitness" | "fatigue") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  // Etiketter på x-aksen: hver mandag med passende afstand
  const step = Math.ceil(pts.length / (width < 520 ? 4 : 7));
  const ticks = pts.map((p, i) => ({ p, i })).filter(({ i }) => (pts.length - 1 - i) % step === 0);

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - padL) / (W - padL - padR)) * (pts.length - 1));
    setHover(Math.min(pts.length - 1, Math.max(0, i)));
  }

  // Undgå at slutetiketterne overlapper
  let yFit = y(last.fitness), yFat = y(last.fatigue);
  if (Math.abs(yFit - yFat) < 14) {
    const mid = (yFit + yFat) / 2;
    const up = last.fitness >= last.fatigue;
    yFit = mid + (up ? -7 : 7);
    yFat = mid + (up ? 7 : -7);
  }

  return (
    <div className="chart">
      <ul className="legend">
        {SERIES.map((s) => <li key={s.key}><i className={`sw ${s.cls}`} />{s.label}</li>)}
      </ul>
      <div className="chart-wrap" ref={wrap}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" role="img" aria-label="Fitness og træthed over tid" onPointerMove={move} onPointerDown={move} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y(t * max)} y2={y(t * max)} className="grid-line" />
              <text x={padL - 6} y={y(t * max) + 4} textAnchor="end" className="axis">{r0(t * max)}</text>
            </g>
          ))}
          {ticks.map(({ p, i }) => <text key={p.day} x={x(i)} y={H - 6} textAnchor="middle" className="axis">{p.label}</text>)}
          <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} className="base-line" />
          <path d={path("fatigue")} className="line l-fat" />
          <path d={path("fitness")} className="line l-fit" />
          <text x={W - padR + 6} y={yFit + 4} className="axis end-label">Fitness</text>
          <text x={W - padR + 6} y={yFat + 4} className="axis end-label">Træthed</text>
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} className="crosshair" />
              <circle cx={x(hover)} cy={y(pts[hover].fatigue)} r={4} className="dot-ring l-fat-fill" />
              <circle cx={x(hover)} cy={y(pts[hover].fitness)} r={4} className="dot-ring l-fit-fill" />
            </g>
          )}
        </svg>
        {hover !== null && (
          <div className="tooltip" style={{ left: `${Math.min(85, Math.max(15, (x(hover) / W) * 100))}%` }}>
            <b>{pts[hover].label}</b>
            <div><i className="sw l-fit" />Fitness<span>{r0(pts[hover].fitness)}</span></div>
            <div><i className="sw l-fat" />Træthed<span>{r0(pts[hover].fatigue)}</span></div>
            <div>Form<span>{pts[hover].form > 0 ? "+" : ""}{r0(pts[hover].form)}</span></div>
          </div>
        )}
      </div>
      <details className="table-view">
        <summary>Vis som tabel</summary>
        <table className="table">
          <thead><tr><th>Dag</th><th className="num">Fitness</th><th className="num">Træthed</th><th className="num">Form</th></tr></thead>
          <tbody>
            {pts.filter((_, i) => (pts.length - 1 - i) % 7 === 0).map((p) => (
              <tr key={p.day}><td>{p.label}</td><td className="num">{r0(p.fitness)}</td><td className="num">{r0(p.fatigue)}</td><td className="num">{r0(p.form)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
