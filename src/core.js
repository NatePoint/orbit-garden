/** Pure state and time helpers. Browser APIs stay in app.js. */
export const STORAGE_KEY = 'orbit-garden.state.v1';
export const MAX_TASK_LENGTH = 120;

const validLanguage = (value) => value === 'ru' ? 'ru' : 'en';
const clampInteger = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

export function createTimer(mode = 'focus', minutes = 25) {
  const safeMode = mode === 'break' ? 'break' : 'focus';
  const seconds = clampInteger(minutes, 1, 120, safeMode === 'focus' ? 25 : 5) * 60;
  return { mode: safeMode, status: 'idle', totalSeconds: seconds, remainingSeconds: seconds, endAt: null, sessionId: null };
}

export function createInitialState(language = 'en') {
  return {
    version: 1,
    settings: { language: validLanguage(language), focusMinutes: 25, breakMinutes: 5 },
    timer: createTimer(),
    tasks: [],
    sessions: [],
  };
}

/** Restore only known, bounded values. Malformed local storage cannot inject markup. */
export function normalizeState(input, fallbackLanguage = 'en') {
  const initial = createInitialState(fallbackLanguage);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return initial;
  const rawSettings = input.settings && typeof input.settings === 'object' ? input.settings : {};
  const settings = {
    language: validLanguage(rawSettings.language ?? fallbackLanguage),
    focusMinutes: clampInteger(rawSettings.focusMinutes, 1, 120, 25),
    breakMinutes: clampInteger(rawSettings.breakMinutes, 1, 120, 5),
  };
  const seenTasks = new Set();
  const tasks = (Array.isArray(input.tasks) ? input.tasks : []).slice(0, 500).flatMap((task) => {
    if (!task || typeof task.id !== 'string' || !task.id || seenTasks.has(task.id) || typeof task.text !== 'string') return [];
    const text = task.text.trim().slice(0, MAX_TASK_LENGTH);
    if (!text) return [];
    const id = task.id.slice(0, 100);
    if (seenTasks.has(id)) return [];
    seenTasks.add(id);
    return [{ id, text, done: task.done === true }];
  });
  const seenSessions = new Set();
  const sessions = (Array.isArray(input.sessions) ? input.sessions : []).slice(-10000).flatMap((session) => {
    if (!session || typeof session.id !== 'string' || !session.id || seenSessions.has(session.id)) return [];
    const id = session.id.slice(0, 100);
    const completedAt = Number(session.completedAt);
    const durationSeconds = Number(session.durationSeconds);
    if (seenSessions.has(id) || !Number.isFinite(completedAt) || completedAt < 0 || !Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > 7200) return [];
    seenSessions.add(id);
    return [{ id, completedAt, durationSeconds: Math.round(durationSeconds) }];
  });
  const rawTimer = input.timer && typeof input.timer === 'object' ? input.timer : {};
  const mode = rawTimer.mode === 'break' ? 'break' : 'focus';
  const timer = createTimer(mode, mode === 'focus' ? settings.focusMinutes : settings.breakMinutes);
  const status = ['idle', 'running', 'paused', 'complete'].includes(rawTimer.status) ? rawTimer.status : 'idle';
  timer.totalSeconds = clampInteger(rawTimer.totalSeconds, 60, 7200, timer.totalSeconds);
  timer.remainingSeconds = clampInteger(rawTimer.remainingSeconds, 0, timer.totalSeconds, timer.totalSeconds);
  timer.status = status;
  timer.sessionId = typeof rawTimer.sessionId === 'string' && rawTimer.sessionId ? rawTimer.sessionId.slice(0, 100) : null;
  timer.endAt = status === 'running' && Number.isFinite(Number(rawTimer.endAt)) && Number(rawTimer.endAt) > 0 ? Number(rawTimer.endAt) : null;
  if (status === 'running' && timer.endAt === null) return { version: 1, settings, timer: createTimer(mode, mode === 'focus' ? settings.focusMinutes : settings.breakMinutes), tasks, sessions };
  return { version: 1, settings, timer, tasks, sessions };
}

export function formatTime(seconds) {
  const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

/** Deadline based, rather than interval-count based, so inactive tabs don't lose time. */
export function remainingSeconds(timer, now = Date.now()) {
  if (timer.status === 'running' && Number.isFinite(timer.endAt)) return Math.max(0, Math.ceil((timer.endAt - now) / 1000));
  return Math.max(0, Math.ceil(Number(timer.remainingSeconds) || 0));
}

export function startTimer(timer, now, sessionId) {
  if (timer.status === 'running') return timer;
  const remaining = timer.status === 'complete' ? timer.totalSeconds : remainingSeconds(timer, now);
  return {
    ...timer,
    status: 'running',
    remainingSeconds: remaining || timer.totalSeconds,
    endAt: now + (remaining || timer.totalSeconds) * 1000,
    sessionId: timer.status === 'paused' && timer.sessionId ? timer.sessionId : sessionId,
  };
}

export function pauseTimer(timer, now) {
  if (timer.status !== 'running') return timer;
  return { ...timer, status: 'paused', remainingSeconds: remainingSeconds(timer, now), endAt: null };
}

export function resetTimer(timer) {
  return { ...timer, status: 'idle', remainingSeconds: timer.totalSeconds, endAt: null, sessionId: null };
}

/** Returns a completed session once, at the actual deadline; breaks aren't counted. */
export function finishIfDue(state, now = Date.now()) {
  const timer = state.timer;
  if (timer.status !== 'running' || remainingSeconds(timer, now) > 0) return { state, completed: false };
  const id = timer.sessionId || `session-${timer.endAt}`;
  const session = { id, completedAt: timer.endAt || now, durationSeconds: timer.totalSeconds };
  const sessions = timer.mode === 'focus' && !state.sessions.some((item) => item.id === id)
    ? [...state.sessions, session]
    : state.sessions;
  return {
    state: { ...state, sessions, timer: { ...timer, status: 'complete', remainingSeconds: 0, endAt: null } },
    completed: true,
    mode: timer.mode,
  };
}

export function addTask(tasks, text, id) {
  const trimmed = String(text ?? '').trim().slice(0, MAX_TASK_LENGTH);
  if (!trimmed || !id || tasks.length >= 500) return tasks;
  return [...tasks, { id: String(id), text: trimmed, done: false }];
}
export function toggleTask(tasks, id) {
  return tasks.map((task) => task.id === id ? { ...task, done: !task.done } : task);
}
export function removeTask(tasks, id) {
  return tasks.filter((task) => task.id !== id);
}

export function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Uses local calendar days, including DST transitions. */
export function summarizeSessions(sessions, now = new Date()) {
  const byDay = new Map();
  for (const session of sessions) {
    const date = new Date(session.completedAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = dayKey(date);
    const current = byDay.get(key) || { count: 0, seconds: 0 };
    byDay.set(key, { count: current.count + 1, seconds: current.seconds + session.durationSeconds });
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (6 - index));
    const info = byDay.get(dayKey(date)) || { count: 0, seconds: 0 };
    return { date, key: dayKey(date), ...info };
  });
  let cursor = new Date(today);
  if (!byDay.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (byDay.has(dayKey(cursor)) && streak < 10000) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { todayMinutes: Math.round((byDay.get(dayKey(today))?.seconds || 0) / 60), totalSessions: sessions.length, streak, days };
}
