// Original placeholder companion: an abstract holographic "diva" sprite built from SVG shapes.
// (No Live2D model is bundled — see ASSETS.md. The component API is swap-ready for a licensed model.)
import type { Expression } from '@/data/dialogue';

interface Props {
  mood: Expression;
  /** Pupil offset, each in -1..1. */
  look: { x: number; y: number };
  talking?: boolean;
  /** Cosmetic accessory id (see services/affinityLogic OUTFITS). */
  outfit?: string;
}

/** Accessories drawn over the 120×150 sprite: head hexagon spans x 24–96, y 10–104; shoulders start at y 112. */
function Outfit({ id }: { id: string }) {
  switch (id) {
    case 'headphones':
      return (
        <g data-outfit="headphones" fill="none" stroke="var(--accent2)" strokeWidth="4" strokeLinecap="round">
          <path d="M22 60 C20 6 100 6 98 60" />
          <rect x="13" y="50" width="13" height="26" rx="5" fill="var(--bg)" />
          <rect x="94" y="50" width="13" height="26" rx="5" fill="var(--bg)" />
        </g>
      );
    case 'scarf':
      return (
        <g data-outfit="scarf" fill="var(--accent2)" stroke="var(--bg)" strokeWidth="1.5">
          <path d="M30 104 Q60 120 90 104 L92 118 Q60 134 28 118 Z" />
          <path d="M78 116 L92 142 L80 144 L70 124 Z" />
        </g>
      );
    case 'idol':
      return (
        <g data-outfit="idol" fill="none" stroke="var(--accent2)" strokeWidth="3" strokeLinecap="round">
          <path d="M26 44 Q60 4 94 44" />
          <path d="M26 70 Q22 96 52 98" />
          <circle cx="54" cy="98" r="4" fill="var(--accent2)" />
          <path d="M92 18 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1z" fill="var(--accent)" stroke="none" />
        </g>
      );
    case 'crown':
      return (
        <g data-outfit="crown" fill="var(--accent2)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round">
          <path d="M34 22 L40 -2 L52 14 L60 -6 L68 14 L80 -2 L86 22 Z" />
          <circle cx="60" cy="-6" r="3" fill="var(--accent)" />
        </g>
      );
    case 'santa':
      return (
        <g data-outfit="santa" stroke="#fff" strokeWidth="1.5">
          <path d="M26 26 Q50 -22 94 0 Q92 14 94 26 Q60 16 26 26 Z" fill="var(--danger)" />
          <rect x="22" y="22" width="76" height="9" rx="4.5" fill="#fff" />
          <circle cx="96" cy="2" r="6" fill="#fff" />
        </g>
      );
    case 'sakura':
      return (
        <g data-outfit="sakura" fill="var(--accent2)" stroke="#fff" strokeWidth="1">
          {[[34, 20], [46, 10], [60, 6], [74, 10], [86, 20]].map(([x, y]) => (
            <g key={x}>
              {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 4} rx="3" ry="5" transform={`rotate(${a} ${x} ${y})`} />)}
              <circle cx={x} cy={y} r="1.8" fill="#fff" stroke="none" />
            </g>
          ))}
        </g>
      );
    case 'party':
      return (
        <g data-outfit="party" stroke="var(--bg)" strokeWidth="1.5">
          <path d="M60 -14 L82 24 L38 24 Z" fill="var(--accent)" />
          <path d="M52 8 L68 8 M47 16 L73 16" stroke="var(--accent2)" strokeWidth="3" fill="none" />
          <circle cx="60" cy="-14" r="5" fill="var(--accent2)" />
        </g>
      );
    default:
      return null;
  }
}

export function Sprite({ mood, look, talking, outfit }: Props) {
  const ex = look.x * 4;
  const ey = look.y * 3;
  const eyes = (() => {
    switch (mood) {
      case 'happy':
        return (
          <g stroke="var(--accent)" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d={`M${38 + ex} ${60 + ey} q6 -9 12 0`} />
            <path d={`M${70 + ex} ${60 + ey} q6 -9 12 0`} />
          </g>
        );
      case 'surprised':
        return (
          <g fill="none" stroke="var(--accent)" strokeWidth="2.5">
            <circle cx={44 + ex} cy={60 + ey} r="7" />
            <circle cx={76 + ex} cy={60 + ey} r="7" />
            <circle cx={44 + ex * 1.4} cy={60 + ey * 1.4} r="2.5" fill="var(--accent)" />
            <circle cx={76 + ex * 1.4} cy={60 + ey * 1.4} r="2.5" fill="var(--accent)" />
          </g>
        );
      case 'sleepy':
        return (
          <g stroke="var(--accent)" strokeWidth="3" strokeLinecap="round">
            <path d={`M${38 + ex} ${62 + ey} h12`} />
            <path d={`M${70 + ex} ${62 + ey} h12`} />
            <text x="92" y="44" fontSize="12" fill="var(--accent2)" stroke="none">z</text>
          </g>
        );
      case 'wink':
        return (
          <g stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d={`M${38 + ex} ${60 + ey} q6 -9 12 0`} />
            <rect className="blink" x={70 + ex} y={52 + ey} width="12" height="15" rx="6" fill="var(--accent)" stroke="none" />
          </g>
        );
      case 'glitch':
        return (
          <g stroke="var(--accent2)" strokeWidth="3" strokeLinecap="square">
            <path d={`M${38 + ex} ${54 + ey} l12 12 M${50 + ex} ${54 + ey} l-12 12`} />
            <path d={`M${70 + ex} ${54 + ey} l12 12 M${82 + ex} ${54 + ey} l-12 12`} />
          </g>
        );
      default:
        return (
          <g fill="var(--accent)">
            <rect className="blink" x={38 + ex} y={52 + ey} width="12" height="16" rx="6" />
            <rect className="blink" x={70 + ex} y={52 + ey} width="12" height="16" rx="6" />
          </g>
        );
    }
  })();

  const mouth =
    mood === 'surprised' ? (
      <ellipse cx="60" cy="82" rx="5" ry={talking ? 6 : 4} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
    ) : mood === 'happy' || mood === 'wink' ? (
      <path d={talking ? 'M50 78 q10 14 20 0 z' : 'M50 79 q10 10 20 0'} fill={talking ? 'var(--accent2)' : 'none'} stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    ) : mood === 'sleepy' ? (
      <path d="M54 82 q6 3 12 0" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    ) : mood === 'glitch' ? (
      <path d="M48 82 l6 -4 6 6 6 -6 6 4" fill="none" stroke="var(--accent2)" strokeWidth="2.5" />
    ) : (
      <path d={talking ? 'M53 80 q7 7 14 0' : 'M52 81 h16'} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    );

  return (
    <svg className="sprite" viewBox="0 0 120 150" overflow="visible" role="img" aria-label={`Companion, feeling ${mood}`}>
      {/* ribbons of light */}
      <path className="ribbon l" d="M24 38 C-4 60 -4 100 12 142 C16 108 24 80 34 56" fill="rgba(var(--accent-rgb),0.28)" stroke="var(--accent)" strokeWidth="1.5" />
      <path className="ribbon r" d="M96 38 C124 60 124 100 108 142 C104 108 96 80 86 56" fill="rgba(var(--accent-rgb),0.28)" stroke="var(--accent)" strokeWidth="1.5" />
      {/* shoulders */}
      <path d="M26 148 L34 112 Q60 100 86 112 L94 148 Z" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.8" />
      <path d="M48 112 L60 128 L72 112" fill="none" stroke="var(--accent2)" strokeWidth="1.8" />
      {/* head: hexagonal holo-shell */}
      <path d="M60 10 L96 30 L96 78 L60 104 L24 78 L24 30 Z" fill="var(--bg)" stroke="var(--accent)" strokeWidth="2" />
      <path d="M60 18 L88 34 L88 74 L60 95 L32 74 L32 34 Z" fill="rgba(var(--accent-rgb),0.1)" stroke="rgba(var(--accent-rgb),0.45)" strokeWidth="1" />
      <path d="M32 40 H88" stroke="rgba(var(--accent-rgb),0.35)" strokeDasharray="3 4" />
      <circle cx="60" cy="24" r="2.5" fill="var(--accent2)" />
      {eyes}
      {mouth}
      <text x="60" y="140" textAnchor="middle" fontSize="9" fill="var(--accent)" fontFamily="monospace">01</text>
      {outfit && outfit !== 'none' && <Outfit id={outfit} />}
    </svg>
  );
}
