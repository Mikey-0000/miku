import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIntent, pickByMood } from '../../src/services/intent';
import { runIntent, tryCommand } from '../../src/services/intentRun';
import { useSystem } from '../../src/store/systemStore';
import { useWindows } from '../../src/store/windowStore';
import { useWidgets } from '../../src/store/widgetStore';
import { usePlayer } from '../../src/store/playerStore';
import { useAch } from '../../src/store/achStore';

const tracks = [
  { id: 'a', title: 'Teal Circuit', bpm: 128 },
  { id: 'b', title: 'Sakura Static', bpm: 96 },
  { id: 'c', title: 'Resonance 39', bpm: 139 },
];

test('music intents', () => {
  assert.deepEqual(parseIntent('play something upbeat', tracks), { kind: 'play', mood: 'upbeat' });
  assert.deepEqual(parseIntent('Play something calm!', tracks), { kind: 'play', mood: 'calm' });
  assert.deepEqual(parseIntent('put on some chill music', tracks), { kind: 'play', mood: 'calm' });
  assert.deepEqual(parseIntent('play sakura static', tracks), { kind: 'play', mood: 'title', title: 'Sakura Static' });
  assert.deepEqual(parseIntent('play some music', tracks), { kind: 'play', mood: 'any' });
  assert.deepEqual(parseIntent('pause the music', tracks), { kind: 'pause' });
  assert.deepEqual(parseIntent('stop', tracks), { kind: 'pause' });
  assert.deepEqual(parseIntent('next song', tracks), { kind: 'next' });
  assert.deepEqual(parseIntent('skip', tracks), { kind: 'next' });
  assert.deepEqual(parseIntent('previous track', tracks), { kind: 'prev' });
  assert.deepEqual(parseIntent('turn the volume down', tracks), { kind: 'volume', dir: 'down' });
  assert.deepEqual(parseIntent('mute', tracks), { kind: 'volume', dir: 'mute' });
});

test('app, theme and wallpaper intents', () => {
  assert.deepEqual(parseIntent('open the gallery', tracks), { kind: 'open', app: 'gallery' });
  assert.deepEqual(parseIntent('launch my files', tracks), { kind: 'open', app: 'explorer' });
  assert.deepEqual(parseIntent('show me the arcade', tracks), { kind: 'open', app: 'arcade' });
  assert.deepEqual(parseIntent('open achievements', tracks), { kind: 'open', app: 'achievements' });
  assert.deepEqual(parseIntent('switch to snow theme', tracks), { kind: 'theme', id: 'snow' });
  assert.deepEqual(parseIntent('make it sakura', tracks), { kind: 'theme', id: 'sakura' });
  assert.deepEqual(parseIntent('start the slideshow', tracks), { kind: 'slideshow' });
});

test('window, desktop and widget intents', () => {
  assert.deepEqual(parseIntent('snap left', tracks), { kind: 'snap', side: 'left' });
  assert.deepEqual(parseIntent('snap this window to the right', tracks), { kind: 'snap', side: 'right' });
  assert.deepEqual(parseIntent('go to desktop 3', tracks), { kind: 'desk', n: 3 });
  assert.deepEqual(parseIntent('switch to the second desktop', tracks), { kind: 'desk', n: 2 });
  assert.deepEqual(parseIntent('add a sticky note', tracks), { kind: 'widget', widget: 'notes' });
  assert.deepEqual(parseIntent('show the mood widget', tracks), { kind: 'widget', widget: 'mood' });
  assert.deepEqual(parseIntent('task view', tracks), { kind: 'taskview' });
  assert.deepEqual(parseIntent('concert mode', tracks), { kind: 'stage' });
  assert.deepEqual(parseIntent('lock the screen', tracks), { kind: 'lock' });
  assert.deepEqual(parseIntent('what time is it?', tracks), { kind: 'time' });
});

test('normal chat is not mistaken for a command', () => {
  for (const t of ['hello', 'who made this', 'tell me about secrets', 'I am bored', 'what is a leek', '', 'thanks!']) assert.equal(parseIntent(t, tracks), null, t);
});

test('pickByMood chooses by tempo and avoids repeating the current track', () => {
  assert.equal(pickByMood(tracks, 'upbeat')!.id, 'c');
  assert.equal(pickByMood(tracks, 'upbeat', 'c')!.id, 'a');
  assert.equal(pickByMood(tracks, 'calm')!.id, 'b');
  assert.equal(pickByMood([], 'calm'), null);
  assert.equal(pickByMood([tracks[0]], 'any', 'a')!.id, 'a');
});

test('running intents changes the OS state and counts toward Chatterbox', () => {
  assert.match(runIntent({ kind: 'theme', id: 'snow' }).text, /Snow/);
  assert.equal(useSystem.getState().settings.theme, 'snow');
  runIntent({ kind: 'desk', n: 3 });
  assert.equal(useWindows.getState().desk, 2);
  runIntent({ kind: 'desk', n: 1 });
  runIntent({ kind: 'widget', widget: 'mood' });
  assert.ok(useWidgets.getState().has('mood'));
  runIntent({ kind: 'stage' });
  assert.equal(useSystem.getState().stage, true);
  useSystem.getState().setStage(false);
  const before = useAch.getState().stats.commands;
  assert.ok(tryCommand('what time is it'));
  assert.equal(useAch.getState().stats.commands, before + 1);
  assert.equal(tryCommand('how are you today'), null);
  assert.equal(usePlayer.getState().tracks.length >= 3, true);
});

test('day/night wallpaper phrases', () => {
  for (const phrase of ['use the day night wallpaper', 'set a sunrise background', 'day/night wallpaper please', 'snowy night wallpaper']) {
    assert.deepEqual(parseIntent(phrase, []), { kind: 'daynight' }, phrase);
  }
  assert.notDeepEqual(parseIntent('play something calm', []), { kind: 'daynight' });
});
