/* Read-only Balance Wheel: 24 wedges in the official clockwise order, coloured by axis, length = score. */
import { AXES, MICROS } from "@/domain/taxonomy";

export function WheelChart({ scores, size = 300, focus = [], guard = [] }: { scores: (number | null)[]; size?: number; focus?: string[]; guard?: string[] }) {
  const C = 170, R0 = 22, R = 150, n = MICROS.length, step = (Math.PI * 2) / n;
  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number, rr: number) => `${(C + rr * Math.sin(a)).toFixed(1)} ${(C - rr * Math.cos(a)).toFixed(1)}`;
    return `M ${p(a0, R0)} L ${p(a0, r)} A ${r} ${r} 0 0 1 ${p(a1, r)} L ${p(a1, R0)} A ${R0} ${R0} 0 0 0 ${p(a0, R0)} Z`;
  };
  const label = MICROS.map((m) => `${m.display}: ${scores[m.index] ?? "sem nota"}`).join("; ");
  return (
    <svg viewBox="0 0 340 340" width={size} height={size} role="img" aria-label={`Sua roda da vida. ${label}`} style={{ display: "block", margin: "0 auto", maxWidth: "100%" }}>
      {[2, 4, 6, 8, 10].map((l) => <circle key={l} cx={C} cy={C} r={R0 + ((R - R0) * l) / 10} fill="none" stroke="#2c3966" strokeWidth={l === 10 ? 2 : 1} />)}
      {MICROS.map((m, i) => {
        const v = scores[m.index] ?? 0;
        const r = R0 + ((R - R0) * v) / 10;
        const a0 = i * step + 0.02, a1 = (i + 1) * step - 0.02;
        const mark = focus.includes(m.key) ? "#fff" : guard.includes(m.key) ? "#f2b24a" : "none";
        return <path key={m.key} d={arc(a0, a1, Math.max(r, R0 + 1))} fill={AXES[m.axis].color} fillOpacity={0.85} stroke={mark} strokeWidth={mark === "none" ? 0 : 2} />;
      })}
      <circle cx={C} cy={C} r={R0 - 2} fill="#070a16" />
    </svg>
  );
}
