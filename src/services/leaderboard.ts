// Local leaderboard for the Arcade: top scores per track + difficulty, stored in localStorage.
import { loadJSON, saveJSON } from './storage';

export interface BoardEntry {
  name: string;
  score: number;
  grade: string;
  accuracy: number;
  combo: number;
  at: number;
  /** Puzzle runs only. */
  moves?: number;
  secs?: number;
}

export type Board = Record<string, BoardEntry[]>;
export const BOARD_KEY = 'miku-os:arcade-board:v1';
export const BOARD_SIZE = 10;

/** Pure: returns a new board with `entry` inserted (sorted by score, ties by earlier run) and the 1-based rank (0 = did not place). */
export function insertEntry(board: Board, key: string, entry: BoardEntry): { board: Board; rank: number } {
  const list = [...(board[key] ?? []), entry].sort((a, b) => b.score - a.score || a.at - b.at);
  const trimmed = list.slice(0, BOARD_SIZE);
  const idx = trimmed.indexOf(entry);
  return { board: { ...board, [key]: trimmed }, rank: idx + 1 };
}

export const loadBoard = (): Board => loadJSON<Board>(BOARD_KEY, {});

export function submitScore(key: string, entry: BoardEntry): number {
  const { board, rank } = insertEntry(loadBoard(), key, entry);
  saveJSON(BOARD_KEY, board);
  return rank;
}
