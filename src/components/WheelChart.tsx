"use client";
/* Balance Wheel: 24 wedges in the official clockwise order, coloured by axis, length = score (owner, 2026-12-08,
   parts 7 and 12). The names of the four big areas run around the circle, curved; passing the mouse or the finger over
   a slice shows that area's name and score on top of the slice itself. Touching outside the wheel hides it. */
import { useEffect, useId, useRef, useState } from "react";
import { AXES, AXIS_KEYS, MICROS } from "@/domain/taxonomy";

export function WheelChart({ scores, size = 440, focus = [], guard = [] }: { scores: (number | null)[]; size?: number; focus?: string[]; guard?: string[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const V = 400, C = V / 2, R0 = 18, R = 150, RL = R + 20, n = MICROS.length, step = (Math.PI * 2) / n;
  const pt = (a: number, r: number) => [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number, rr: number) => pt(a, rr).map((v) => v.toFixed(1)).join(" ");
    return `M ${p(a0, R0)} L ${p(a0, r)} A ${r} ${r} 0 0 1 ${p(a1, r)} L ${p(a1, R0)} A ${R0} ${R0} 0 0 0 ${p(a0, R0)} Z`;
  };
  useEffect(() => {
    const hide = (e: PointerEvent) => { if (!(e.target instanceof Element && e.target.closest(".wheel-slice") && box.current?.contains(e.target))) setSel(null); };
    document.addEventListener("pointerdown", hide);
    return () => document.removeEventListener("pointerdown", hide);
  }, []);
  const label = MICROS.map((m) => `${m.display}: ${scores[m.index] ?? "sem nota"}`).join("; ");
  const pick = sel === null ? null : MICROS[sel]!;
  /* the label sits in the middle of the slice, where the finger or the mouse is */
  const tipAt = sel === null ? null : pt((sel + 0.5) * step, R0 + (R - R0) * 0.62);
  /* the four area names: curved outside the circle; on the lower half the curve runs the other way so the text is never
     upside down */
  const axes = AXIS_KEYS.map((ax) => {
    /* an area's slices are contiguous but may wrap past the top of the circle (Saúde does), so the run starts at the
       slice whose previous one belongs to another area */
    const first = MICROS.findIndex((m, i) => m.axis === ax && MICROS[(i + n - 1) % n]!.axis !== ax);
    const len = MICROS.filter((m) => m.axis === ax).length;
    const s = first * step + 0.05, e = (first + len) * step - 0.05, mid = (s + e) / 2;
    const bottom = -Math.cos(mid) > 0.2;
    const rr = bottom ? RL + 9 : RL;
    const [x0, y0] = pt(bottom ? e : s, rr), [x1, y1] = pt(bottom ? s : e, rr);
    return { ax, d: `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rr} ${rr} 0 0 ${bottom ? 0 : 1} ${x1.toFixed(1)} ${y1.toFixed(1)}` };
  });
  return (
    <div className="wheel-box">
      <div className="wheel-stage" ref={box} style={{ width: `min(${size}px, 100%)` }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setSel(null); }}>
        <svg viewBox={`0 0 ${V} ${V}`} role="group" aria-label={`Sua roda da vida. ${label}`} className="wheel-chart">
          <defs>{axes.map((a) => <path key={a.ax} id={`${uid}-${a.ax}`} d={a.d} />)}</defs>
          {[0.5, 1].map((f) => <circle key={f} cx={C} cy={C} r={R0 + (R - R0) * f} fill="none" stroke="rgba(143,155,196,.25)" strokeDasharray={f === 1 ? undefined : "3 3"} />)}
          {MICROS.map((m, i) => {
            const v = scores[m.index];
            const a0 = i * step + 0.012, a1 = (i + 1) * step - 0.012;
            const on = sel === i;
            const name = `${m.display}: ${v ?? "sem nota"}`;
            const color = AXES[m.axis].color;
            return (
              <g key={m.key} role="button" tabIndex={0} aria-label={name} aria-pressed={on} className="wheel-slice" data-on={on || undefined}
                onPointerEnter={() => setSel(i)} onClick={() => setSel(i)} onFocus={() => setSel(i)} onBlur={() => setSel((s) => (s === i ? null : s))}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel((s) => (s === i ? null : i)); } else if (e.key === "Escape") setSel(null); }}>
                <path d={arc(a0, a1, R)} fill={color} fillOpacity={on ? 0.25 : 0.08} stroke="#070a16" strokeWidth={1} />
                {v != null && <path d={arc(a0, a1, R0 + ((R - R0) * Math.max(0.3, v)) / 10)} fill={color} fillOpacity={0.85} stroke="#070a16" strokeWidth={1} />}
                {focus.includes(m.key) && <path d={arc(a0, a1, R)} fill="none" stroke="#63e6ff" strokeWidth={2.5} />}
                {guard.includes(m.key) && <path d={arc(a0, a1, R)} fill="none" stroke="#f2b24a" strokeWidth={2.5} />}
                {on && <path d={arc(a0, a1, R)} fill="none" stroke="#fff" strokeWidth={2.5} />}
              </g>
            );
          })}
          {axes.map((a) => (
            <text key={a.ax} className="wheel-axis" fill={AXES[a.ax].color} aria-hidden="true">
              <textPath href={`#${uid}-${a.ax}`} startOffset="50%" textAnchor="middle">{AXES[a.ax].label}</textPath>
            </text>
          ))}
          <circle cx={C} cy={C} r={R0 - 2} fill="#070a16" />
        </svg>
        <div className="wheel-tip" role="status" aria-live="polite" hidden={!pick}
          style={pick && tipAt ? { left: `${(tipAt[0] / V) * 100}%`, top: `${(tipAt[1] / V) * 100}%`, ["--c" as string]: AXES[pick.axis].color } : undefined}>
          {pick && <><b>{pick.display}</b><span>{scores[pick.index] == null ? "sem nota" : `nota ${scores[pick.index]}`}</span></>}
        </div>
      </div>
      <p className="small wheel-pick">Passe o mouse ou o dedo numa fatia para ver o nome da área.</p>
    </div>
  );
}
