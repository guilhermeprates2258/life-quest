/* Tiny pixel-art icons drawn from character grids ("#" = filled), rendered as crisp SVG rectangles. */
const ICONS: Record<string, string[]> = {
  hoje: ["....#....", ".#..#..#.", "..#####..", ".#######.", "########.", ".#######.", "..#####..", ".#..#..#.", "....#...."],
  semana: ["#########", "#.......#", "#########", "#.#.#.#.#", "#########", "#.#.#.#.#", "#########", "#.#.#.#.#", "#########"],
  metas: ["##.......", "######...", "#########", "######...", "##.......", "##.......", "##.......", "##.......", "#####...."],
  mundo: ["#.#...#.#", "#########", ".#######.", ".##...##.", ".##.#.##.", ".##.#.##.", ".#######.", ".#######.", "#########"],
  eu: ["...###...", "..#####..", "..#####..", "...###...", ".........", ".#######.", "#########", "#########", "#########"],
};

export function PixelIcon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  const rows = ICONS[name] ?? [];
  const n = rows[0]?.length ?? 9;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" /> : null)))}
    </svg>
  );
}
