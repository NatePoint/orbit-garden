import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createInitialState, createTimer, startTimer } from '../src/core.js';
import { BACKUP_FORMAT, MAX_BACKUP_SIZE, createBackup, parseBackup } from '../src/backup.js';
import { AmbientSound } from '../src/ambient.js';

test('backup round-trips intentions and sessions but never resumes an old timer', () => {
  const state = createInitialState('ru');
  state.settings.focusMinutes = 45;
  state.tasks = [{ id: 'a', text: 'Write something', done: true }];
  state.sessions = [{ id: 's', completedAt: 123456, durationSeconds: 2700 }];
  state.timer = startTimer(createTimer('focus', 45), 123456, 'active');
  const backup = createBackup(state, 0);
  assert.equal(backup.format, BACKUP_FORMAT);
  assert.equal(backup.exportedAt, '1970-01-01T00:00:00.000Z');
  assert.equal('timer' in backup.data, false);
  const restored = parseBackup(JSON.stringify(backup));
  assert.deepEqual(restored.tasks, state.tasks);
  assert.deepEqual(restored.sessions, state.sessions);
  assert.deepEqual(restored.settings, state.settings);
  assert.equal(restored.timer.status, 'idle');
  assert.equal(restored.timer.totalSeconds, 2700);
});

test('backup import rejects malformed, unknown and oversized envelopes', () => {
  for (const value of ['nope', '{}', 'null', JSON.stringify({format:BACKUP_FORMAT,version:2,data:{}}), 'x'.repeat(MAX_BACKUP_SIZE + 1)]) {
    assert.throws(() => parseBackup(value), /Invalid backup/);
  }
});

test('backup import sanitizes untrusted fields and keeps text as text', () => {
  const payload = { format: BACKUP_FORMAT, version: 1, data: { settings: { language: 'ru', focusMinutes: 999 }, tasks: [{ id:'a', text:'<img src=x onerror=alert(1)>', done:false }], sessions: [{ id:'bad', durationSeconds:-5, completedAt:0 }], unexpected: 'ignored' } };
  const restored = parseBackup(JSON.stringify(payload));
  assert.equal(restored.settings.focusMinutes, 120);
  assert.equal(restored.tasks[0].text, '<img src=x onerror=alert(1)>');
  assert.deepEqual(restored.sessions, []);
  assert.equal('unexpected' in restored, false);
});

test('ambient sound never starts without an explicit request', async () => {
  let contexts = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  class Context {
    constructor() { contexts++; this.currentTime = 0; this.destination = {}; }
    createGain() { return { gain: param(), connect() {} }; }
    createBiquadFilter() { return { frequency: param(), connect() {} }; }
    createOscillator() { return { frequency: param(), connect() {}, start() {}, stop() {} }; }
    async resume() {}
    async close() {}
  }
  const ambient = new AmbientSound(Context);
  assert.equal(contexts, 0);
  await ambient.start();
  assert.equal(contexts, 1);
  assert.equal(ambient.nodes.length, 4);
  await ambient.start();
  assert.equal(contexts, 1);
  ambient.stop();
  assert.equal(ambient.context, null);
});

test('manifest and offline shell reference files present in the repository', async () => {
  const manifest = JSON.parse(await readFile(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) await access(new URL(`../${icon.src}`, import.meta.url));
  const worker = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const paths = [...worker.matchAll(/'\.\/([^']+)'/g)].map((match) => match[1]);
  for (const path of paths) await access(new URL(`../${path}`, import.meta.url));
});
