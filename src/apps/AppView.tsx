import type { ComponentType } from 'react';
import { Notepad } from './notepad/Notepad';
import { Explorer } from './explorer/Explorer';
import { Terminal } from './terminal/Terminal';
import { Settings } from './settings/Settings';
import { Player } from './player/Player';
import { Assistant } from './assistant/Assistant';
import { Gallery } from './gallery/Gallery';
import { Archive } from './archive/Archive';
import { Arcade } from './arcade/Arcade';
import { Monitor } from './monitor/Monitor';
import { Achievements } from './achievements/Achievements';
import { Puzzle } from './puzzle/Puzzle';
import { LeekCatch } from './leekcatch/LeekCatch';
import { Focus } from './focus/Focus';
import { Calendar } from './calendar/Calendar';
import { CardMaker } from './cards/CardMaker';
import { SynthStudio } from './synth/SynthStudio';
import { PhotoStudio } from './photos/PhotoStudio';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export interface AppProps {
  windowId: string;
  props: Record<string, unknown>;
}

const REGISTRY: Record<string, ComponentType<AppProps>> = {
  notepad: Notepad,
  explorer: Explorer,
  terminal: Terminal,
  settings: Settings,
  player: Player,
  assistant: Assistant,
  gallery: Gallery,
  archive: Archive,
  arcade: Arcade,
  monitor: Monitor,
  achievements: Achievements,
  puzzle: Puzzle,
  photos: PhotoStudio,
  synth: SynthStudio,
  focus: Focus,
  leekcatch: LeekCatch,
  calendar: Calendar,
  cards: CardMaker,
};

export function AppView({ appId, windowId, props }: { appId: string; windowId: string; props: Record<string, unknown> }) {
  const C = REGISTRY[appId];
  if (!C) return <div style={{ padding: 16 }}>Unknown app “{appId}”.</div>;
  return (
    <ErrorBoundary label={appId}>
      <C windowId={windowId} props={props} />
    </ErrorBoundary>
  );
}
