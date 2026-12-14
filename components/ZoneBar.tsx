const ZONE_COLORS = ["var(--z1)", "var(--z2)", "var(--z3)", "var(--z4)", "var(--z5)"];

/** Vandret stablet bjælke med minutter i hver pulszone + tal under. */
export function ZoneBar({ zones, compact = false }: { zones: number[]; compact?: boolean }) {
  const mins = zones.map((s) => Math.round(s / 60));
  const total = mins.reduce((a, b) => a + b, 0);
  return (
    <div className={compact ? "zones compact" : "zones"}>
      <div className="zone-bar" role="img" aria-label={mins.map((m, i) => `Zone ${i + 1}: ${m} minutter`).join(", ")}>
        {total === 0 ? <span className="zone-empty" /> : mins.map((m, i) => m > 0 && <span key={i} style={{ flexGrow: m, background: ZONE_COLORS[i] }} title={`Zone ${i + 1}: ${m} min`} />)}
      </div>
      {!compact && (
        <ul className="zone-legend">
          {mins.map((m, i) => (
            <li key={i}>
              <i style={{ background: ZONE_COLORS[i] }} />
              <span>Z{i + 1}</span>
              <b>{m}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
