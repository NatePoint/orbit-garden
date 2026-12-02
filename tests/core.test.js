import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, normalizeState, createTimer, formatTime, remainingSeconds, startTimer, pauseTimer, resetTimer, finishIfDue, addTask, toggleTask, removeTask, summarizeSessions, dayKey } from '../src/core.js';
import { STRINGS, translate } from '../src/i18n.js';

test('initial state is private, empty, and translated', () => {
  const state = createInitialState('ru');
  assert.equal(state.settings.language, 'ru');
  assert.equal(state.timer.totalSeconds, 1500);
  assert.deepEqual(state.tasks, []);
  assert.deepEqual(state.sessions, []);
});

test('timer settings are bounded', () => {
  assert.equal(createTimer('focus', 0).totalSeconds, 60);
  assert.equal(createTimer('break', 999).totalSeconds, 7200);
  assert.equal(createTimer('anything', NaN).mode, 'focus');
});

test('time display pads seconds and supports long sessions', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(61), '01:01');
  assert.equal(formatTime(3600), '60:00');
  assert.equal(formatTime(7200), '120:00');
  assert.equal(formatTime(-2), '00:00');
});

test('deadline keeps accurate time when the tab is inactive', () => {
  const running = startTimer(createTimer('focus', 1), 1000, 's1');
  assert.equal(remainingSeconds(running, 1000), 60);
  assert.equal(remainingSeconds(running, 60_500), 1);
  assert.equal(remainingSeconds(running, 61_000), 0);
  assert.equal(remainingSeconds(running, 100_000), 0);
});

test('pause freezes and resume retains a session ID', () => {
  const running = startTimer(createTimer('focus', 1), 0, 'one');
  const paused = pauseTimer(running, 23_000);
  assert.equal(paused.remainingSeconds, 37);
  assert.equal(remainingSeconds(paused, 900_000), 37);
  const resumed = startTimer(paused, 900_000, 'different');
  assert.equal(resumed.sessionId, 'one');
  assert.equal(resumed.endAt, 937_000);
});

test('reset cancels a session and returns to the original duration', () => {
  const running = startTimer(createTimer('focus', 25), 0, 'one');
  const reset = resetTimer(pauseTimer(running, 15000));
  assert.equal(reset.status, 'idle');
  assert.equal(reset.remainingSeconds, 1500);
  assert.equal(reset.sessionId, null);
});

test('one focus session is recorded exactly once at its deadline', () => {
  const state = createInitialState();
  state.timer = startTimer(createTimer('focus', 1), 1000, 'one');
  assert.equal(finishIfDue(state, 60_999).completed, false);
  const done = finishIfDue(state, 70_000);
  assert.equal(done.completed, true);
  assert.equal(done.state.timer.status, 'complete');
  assert.deepEqual(done.state.sessions, [{ id: 'one', completedAt: 61_000, durationSeconds: 60 }]);
  assert.equal(finishIfDue(done.state, 80_000).completed, false);
});

test('a previously recorded session is not duplicated', () => {
  const state = createInitialState();
  state.timer = startTimer(createTimer('focus', 1), 0, 'same');
  state.sessions.push({ id: 'same', completedAt: 60_000, durationSeconds: 60 });
  assert.equal(finishIfDue(state, 70_000).state.sessions.length, 1);
});

test('breaks do not count as focused work', () => {
  const state = createInitialState();
  state.timer = startTimer(createTimer('break', 1), 0, 'break');
  const done = finishIfDue(state, 60_000);
  assert.equal(done.completed, true);
  assert.equal(done.mode, 'break');
  assert.equal(done.state.sessions.length, 0);
});

test('completed timer can start a fresh session', () => {
  const timer = { ...createTimer('focus', 1), status: 'complete', remainingSeconds: 0, sessionId: 'old' };
  const running = startTimer(timer, 1000, 'new');
  assert.equal(running.sessionId, 'new');
  assert.equal(running.endAt, 61_000);
});

test('add, complete and delete intentions without mutating previous state', () => {
  const first = addTask([], '  Write a test  ', 'a');
  const second = toggleTask(first, 'a');
  assert.equal(first[0].text, 'Write a test');
  assert.equal(first[0].done, false);
  assert.equal(second[0].done, true);
  assert.deepEqual(removeTask(second, 'a'), []);
});

test('blank tasks are ignored and input is limited', () => {
  assert.deepEqual(addTask([], '  ', 'a'), []);
  assert.equal(addTask([], 'x'.repeat(200), 'a')[0].text.length, 120);
});

test('normalization rejects malformed state and bounds values', () => {
  const state = normalizeState({ settings: { language: 'xx', focusMinutes: 1000 }, tasks: [null, { id: 'a', text: '  hello  ', done: true }, { id: 'a', text: 'duplicate' }], sessions: [{ id: 'z', completedAt: 123, durationSeconds: -1 }], timer: { status: 'running', endAt: null } });
  assert.equal(state.settings.language, 'en');
  assert.equal(state.settings.focusMinutes, 120);
  assert.deepEqual(state.tasks, [{ id: 'a', text: 'hello', done: true }]);
  assert.equal(state.sessions.length, 0);
  assert.equal(state.timer.status, 'idle');
});

test('normalization retains an unfinished running deadline', () => {
  const state = createInitialState('ru');
  state.timer = startTimer(createTimer('focus', 25), 1000, 'session');
  assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(state))), state);
});

test('summary uses local days and counts a streak including today', () => {
  const now = new Date(2026, 11, 2, 12);
  const date = (n) => new Date(2026, 11, n, 12).getTime();
  const sessions = [1, 2, 2].map((n, i) => ({ id: String(i), completedAt: date(n), durationSeconds: 1500 }));
  const summary = summarizeSessions(sessions, now);
  assert.equal(summary.todayMinutes, 50);
  assert.equal(summary.totalSessions, 3);
  assert.equal(summary.streak, 2);
  assert.equal(summary.days.length, 7);
  assert.equal(summary.days[6].count, 2);
  assert.equal(summary.days[6].key, dayKey(now));
});

test('yesterday keeps a streak alive; an older gap breaks it', () => {
  const now = new Date(2026, 11, 4, 12);
  const session = (id, day) => ({ id, completedAt: new Date(2026, 11, day, 12).getTime(), durationSeconds: 60 });
  assert.equal(summarizeSessions([session('a', 3), session('b', 2)], now).streak, 2);
  assert.equal(summarizeSessions([session('a', 2)], now).streak, 0);
  assert.equal(summarizeSessions([], now).streak, 0);
});

test('both languages have the same keys and interpolation variables', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.ru).sort());
  for (const key of Object.keys(STRINGS.en)) {
    const variables = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort();
    assert.deepEqual(variables(STRINGS.en[key]), variables(STRINGS.ru[key]), key);
  }
  assert.equal(translate('en', 'completed', { done: 2, total: 3 }), '2 OF 3 COMPLETE');
  assert.match(translate('ru', 'starsCount', { count: 4 }), /4/);
});
