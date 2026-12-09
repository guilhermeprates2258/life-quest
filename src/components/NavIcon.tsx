/* Line icons for the bottom navigation, the same drawings as the navigable artifact (owner, 2026-12-08, part 9: the
   thin-stroke icons read better than the pixel ones). They take the tab's colour through currentColor. */
const PATHS: Record<string, React.ReactNode> = {
  hoje: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>,
  semana: <><rect x="3" y="5" width="18" height="16" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  metas: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>,
  mundo: <><path d="M3 20l6-12 4 7 3-4 5 9z" /><circle cx="17" cy="6" r="2" /></>,
  eu: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
};

export function NavIcon({ name }: { name: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
