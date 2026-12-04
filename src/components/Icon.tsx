// Original SVG icon set (24×24, stroke-based) — no third-party icon library.
import type { ReactNode } from 'react';

const P: Record<string, ReactNode> = {
  folder: <path d="M3 6h6l2 2h10v11H3z" />,
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="4" width="18" height="16" />
      <path d="M7 9l3 3-3 3M12 16h5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" />
      <circle cx="9" cy="10" r="2" />
      <path d="M3 18l6-5 4 3 3-3 5 4" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  note: (
    <>
      <path d="M5 3h11l3 3v15H5z" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </>
  ),
  assistant: (
    <>
      <path d="M12 3l7 4v6l-7 4-7-4V7z" />
      <path d="M9 10v2M15 10v2M10 14.5q2 1.5 4 0" />
      <path d="M5 8C2 10 2 15 4 19M19 8c3 2 3 7 1 11" />
    </>
  ),
  archive: (
    <>
      <path d="M4 4h12a3 3 0 013 3v13H7a3 3 0 01-3-3z" />
      <path d="M8 8h8M8 12h8" />
    </>
  ),
  arcade: (
    <>
      <rect x="3" y="8" width="18" height="10" rx="2" />
      <path d="M8 10.5v5M5.5 13h5M16 12h.01M18.5 14h.01" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" />
      <path d="M8 20h8M12 16v4M6 12l3-3 3 2 4-4 2 2" />
    </>
  ),
  power: <path d="M12 3v9M6.5 6.5a8 8 0 1011 0" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </>
  ),
  restart: <path d="M4 12a8 8 0 108-8M4 4v5h5" />,
  bell: <path d="M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4" />,
  play: <path d="M7 4l13 8-13 8z" fill="currentColor" />,
  pause: <path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor" />,
  next: <path d="M5 4l10 8-10 8zM17 4h2v16h-2z" fill="currentColor" />,
  prev: <path d="M19 4L9 12l10 8zM5 4h2v16H5z" fill="currentColor" />,
  shuffle: <path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" />,
  repeat: <path d="M4 11V9a3 3 0 013-3h13l-3-3M20 13v2a3 3 0 01-3 3H4l3 3" />,
  volume: <path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" />,
  plus: <path d="M12 4v16M4 12h16" />,
  trash: <path d="M5 7h14M9 7V4h6v3M7 7l1 14h8l1-14" />,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  minimize: <path d="M5 18h14" />,
  maximize: <rect x="5" y="5" width="14" height="14" />,
  restore: <path d="M8 8V5h11v11h-3M5 8h11v11H5z" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  puzzle: <path d="M5 8h4V6a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4H5v-4h2a2 2 0 100-4H5z" />,
  brush: <path d="M4 20c3 0 4-1 4-3a3 3 0 013-3l8-9-3-3-9 8a3 3 0 00-3 3c0 2-1 5 0 7zM14 6l4 4" />,
  star: <path d="M12 3l2.8 6 6.2.7-4.6 4.2 1.3 6.1L12 17l-5.7 3 1.3-6.1L3 9.7 9.2 9z" />,
  check: <path d="M4 12l5 5L20 6" />,
  download: <path d="M12 4v12M6 11l6 6 6-6M4 20h16" />,
  upload: <path d="M12 16V4M6 9l6-6 6 6M4 20h16" />,
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  timer: <path d="M12 7v5l3 2M9 2h6M12 4a8 8 0 100 16 8 8 0 000-16z" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />,
  card: <path d="M5 3h14v18H5zM8 6h8v8H8zM8 17h8" />,
  leek: <path d="M12 3c-3 3-4 7-3 12h6c1-5 0-9-3-12zM9 15l-1 5h8l-1-5M12 6v9" />,
  wave: <path d="M2 12h3l2-7 4 14 3-10 2 5 2-2h4" />,
  home: <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />,
  recents: <rect x="6" y="6" width="12" height="12" rx="1" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  list: <path d="M4 6h16M4 12h16M4 18h16" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l5 5" />
    </>
  ),
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 20, className }: { name: IconName | string; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {P[name] ?? P.file}
    </svg>
  );
}
