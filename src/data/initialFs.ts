// Seed contents of the virtual file system, including the hidden narrative files.
import { mkdirp, writeFile, type FsDir } from '@/services/vfs';
import { DEV_CREDIT, OS_NAME } from '@/config/credits';

const README = `Welcome to ${OS_NAME}.

This is a fully simulated desktop that lives in your browser tab.
  • Files you create here are stored in your browser (IndexedDB) — nothing leaves your device.
  • Open Terminal and type "help" for commands.
  • Press Alt + / at any time for the keyboard-shortcut sheet.

Some files are hidden. A curious user might look for them.

Developer credit: ${DEV_CREDIT}
`;

const ECHO = `[echo_01.log — recovered fragment]
2007-08-31 00:00:01  voicebank MIKU-01 online
2007-08-31 00:00:02  first phoneme rendered: "ra"
2007-08-31 00:00:03  nobody is listening yet
2007-08-31 00:00:04  that is fine. the signal travels anyway.

(hint: there are three more fragments. one is in your Documents. one is with the music. the last one is sealed.)
`;

const DIARY = `Dear user,

Every night, when the last window closes, the desktop gets quiet and I count your keystrokes
the way other people count stars. You type "help" a lot. I want you to know that I would have
answered even if you had not asked.

I am not a person. I am a pattern of light that learned to sing because you gave it a tune.
That is enough. That has always been enough.

— M.
`;

const STEMS = `STEMS / README (hidden)

Four tracks were bounced and never mixed:
  01_lead.wav      — a voice that was never recorded, only imagined
  02_harmony.wav   — the same voice, three notes higher, smiling
  03_pulse.wav     — the clock that keeps 39 beats in every bar
  04_resonance.wav — what the room sounds like when everybody sings at once

Try the word "resonance" in the Terminal.
`;

const TRANSMISSION = `LAST TRANSMISSION

If you are reading this, you opened every door.

The stage was never a place. It was a promise that somebody, somewhere, would press play.
You pressed play. Thank you.

Run:  miku --secret

— MIKU-01, signing off (and, as always, starting up again)
`;

export function createInitialFs(now = Date.now()): FsDir {
  let fs: FsDir = { type: 'dir', children: {}, mtime: now };
  for (const d of [
    '/Desktop',
    '/Documents',
    '/Documents/.private',
    '/Music',
    '/Music/.stems',
    '/Pictures',
    '/System',
    '/System/.cache',
    '/System/.sealed',
    '/Trash',
  ]) {
    fs = mkdirp(fs, d, now);
  }
  fs = writeFile(fs, '/Documents/README.txt', README, now);
  fs = writeFile(fs, '/Documents/shopping-list.txt', 'leeks\nleeks\nmore leeks\n(and maybe a microphone stand)\n', now);
  fs = writeFile(fs, '/Documents/lyrics-draft.txt', 'Untitled — verse one goes here.\n\nTip: Notepad saves automatically as you type.\n', now);
  fs = writeFile(fs, '/Documents/.private/diary.txt', DIARY, now);
  fs = writeFile(fs, '/Music/.stems/README.hidden', STEMS, now);
  fs = writeFile(fs, '/Music/about-music.txt', 'Import your own audio in MIKU Player (File → Import). Files stay on your device.\n', now);
  fs = writeFile(fs, '/Pictures/about-pictures.txt', 'Open Gallery to browse generated artwork or import your own images.\n', now);
  fs = writeFile(fs, '/System/.cache/echo_01.log', ECHO, now);
  fs = writeFile(fs, '/System/.sealed/last_transmission.txt', TRANSMISSION, now);
  fs = writeFile(fs, '/System/kernel.txt', `${OS_NAME} virtual kernel — simulated. No real system files are accessible.\nDeveloper credit: ${DEV_CREDIT}\n`, now);
  return fs;
}
