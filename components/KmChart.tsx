"use client";
import { useEffect, useRef, useState } from "react";

type Vals = { run: number; bike: number; swim: number; strength: number; other: number };
type Row = { label: string; km: Vals; hours: Vals };
type Unit = "km" | "hours";
const ALL = [
  { key: "run", label: "Løb", color: "var(--s-run)" },
  { key: "bike", label: "Cykel", color: "var(--s-bike)" },
  { key: "swim", label: "Svøm", color: "var(--s-swim)" },
  { key: "strength", label: "Styrke", color: "var(--s-strength)" },
  { key: "other", label: "Øvrige", color: "var(--s-other)" },
] as const;
const UNIT_TXT: Record<Unit, string> = { km: "km", hours: "timer" };

const fmt = (v: number) => v.toLocaleString("da-DK", { maximumFractionDigits: 1 });

/** Pænt trin (1, 2, 2,5, 5 × 10^n), så der bliver ca. 4 linjer med runde tal. */
function niceScale(v: number) {
  const raw = (v > 0 ? v : 10) / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p;
  const max = Math.max(step, Math.ceil((v > 0 ? v : 10) / step) * step);
  return { max, ticks: Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step) };
}

/** Søjlediagram pr. uge: kilometer grupperet (løb/cykel/svøm), timer stablet i én søjle pr. uge (alle discipliner). */
export function KmChart({ rows: allRows }: { rows: Row[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [unit, setUnitState] = useState<Unit>("km");
  useEffect(() => {
    try {
      if (localStorage.getItem("chartUnit") === "hours") setUnitState("hours");
    } catch {}
  }, []);
  const setUnit = (u: Unit) => {
    setUnitState(u);
    try { localStorage.setItem("chartUnit", u); } catch {}
  };
  const SERIES = unit === "km" ? ALL.filter((s) => s.key !== "other" && s.key !== "strength") : ALL;
  const val = (r: Row, k: keyof Vals) => r[unit][k];
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // På smalle skærme vises de seneste 8 uger, så søjlerne ikke bliver for tynde.
  const rows = width < 520 ? allRows.slice(-8) : allRows;
  const W = width, H = width < 520 ? 220 : 260, padL = 36, padR = 4, padT = 12, padB = 26;
  const stacked = unit === "hours";
  const total = (r: Row) => SERIES.reduce((s, x) => s + val(r, x.key), 0);
  const { max, ticks } = niceScale(Math.max(...(stacked ? rows.map(total) : rows.flatMap((r) => SERIES.map((x) => val(r, x.key))))));
  const n = SERIES.length;
  const slot = (W - padL - padR) / rows.length;
  const barW = stacked ? Math.max(6, Math.min(34, slot * 0.62)) : Math.max(3, Math.min(16, (slot - 8) / n - 2));
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max);
  const base = y(0);
  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.floor((px - padL) / slot);
    setHover(i >= 0 && i < rows.length ? i : null);
  }

  return (
    <div className="chart">
      <div className="chart-top">
        <ul className="legend">
          {SERIES.map((s) => (
            <li key={s.key}><i style={{ background: s.color }} />{s.label}</li>
          ))}
        </ul>
        <div className="seg" role="group" aria-label="Enhed">
          {(["km", "hours"] as Unit[]).map((u) => (
            <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>{u === "km" ? "Kilometer" : "Timer"}</button>
          ))}
        </div>
      </div>
      <div className="chart-wrap" ref={wrap}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="chart-svg" role="img" aria-label={unit === "km" ? "Kilometer pr. uge for løb, cykel og svøm" : "Timer pr. uge pr. disciplin"} onPointerDown={pick} onPointerMove={pick} onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} className="grid-line" />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" className="axis">{fmt(t)}</text>
            </g>
          ))}
          {stacked && rows.map((r, i) => {
            const x = padL + i * slot + (slot - barW) / 2;
            const segs = SERIES.map((s) => ({ s, v: val(r, s.key) })).filter((g) => g.v > 0);
            let acc = 0;
            return (
              <g key={r.label}>
                {hover === i && <rect x={padL + i * slot + 1} y={padT} width={slot - 2} height={base - padT} className="hover-band" />}
                {segs.map(({ s, v }, j) => {
                  const bottom = y(acc);
                  acc += v;
                  const top = y(acc);
                  const h = Math.max(bottom - top, 1.5);
                  const last = j === segs.length - 1;
                  const rad = last ? Math.min(4, barW / 2, h) : 0;
                  // 1 px luft mellem lagene, så farverne kan skelnes.
                  const b = j === 0 ? bottom : bottom - 1;
                  return <path key={s.key} d={`M${x},${b} V${top + rad} Q${x},${top} ${x + rad},${top} H${x + barW - rad} Q${x + barW},${top} ${x + barW},${top + rad} V${b} Z`} fill={s.color} />;
                })}
                <text x={padL + i * slot + slot / 2} y={H - 8} textAnchor="middle" className="axis">{r.label}</text>
              </g>
            );
          })}
          {!stacked && rows.map((r, i) => {
            const x0 = padL + i * slot + (slot - (barW * n + 2 * (n - 1))) / 2;
            return (
              <g key={r.label}>
                {hover === i && <rect x={padL + i * slot + 1} y={padT} width={slot - 2} height={base - padT} className="hover-band" />}
                {SERIES.map((s, j) => {
                  const v = val(r, s.key);
                  if (v <= 0) return null;
                  const top = y(v);
                  const h = Math.max(base - top, 2);
                  const x = x0 + j * (barW + 2);
                  const rad = Math.min(4, barW / 2, h);
                  return <path key={s.key} d={`M${x},${base} V${base - h + rad} Q${x},${base - h} ${x + rad},${base - h} H${x + barW - rad} Q${x + barW},${base - h} ${x + barW},${base - h + rad} V${base} Z`} fill={s.color} />;
                })}
                <text x={padL + i * slot + slot / 2} y={H - 8} textAnchor="middle" className="axis">{r.label}</text>
                
              </g>
            );
          })}
          <line x1={padL} x2={W - padR} y1={base} y2={base} className="base-line" />
        </svg>
        {hover !== null && (
          <div className="tooltip" style={{ left: `${Math.min(85, Math.max(15, ((padL + hover * slot + slot / 2) / W) * 100))}%` }}>
            <b>{rows[hover].label}</b>
            {SERIES.map((s) => (
              <div key={s.key}><i style={{ background: s.color }} />{s.label}<span>{fmt(val(rows[hover], s.key))} {UNIT_TXT[unit]}</span></div>
            ))}
            {stacked && <div className="tt-total">I alt<span>{fmt(total(rows[hover]))} {UNIT_TXT[unit]}</span></div>}
          </div>
        )}
      </div>
      <details className="table-view">
        <summary>Vis som tabel</summary>
        <table className="table">
          <thead><tr><th>Uge</th>{SERIES.map((s) => <th key={s.key} className="num">{s.label} {UNIT_TXT[unit]}</th>)}{stacked && <th className="num">I alt</th>}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}><td>{r.label}</td>{SERIES.map((s) => <td key={s.key} className="num">{fmt(val(r, s.key))}</td>)}{stacked && <td className="num">{fmt(total(r))}</td>}</tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
