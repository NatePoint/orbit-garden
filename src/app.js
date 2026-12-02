import { STORAGE_KEY, createInitialState, normalizeState, createTimer, formatTime, remainingSeconds, startTimer, pauseTimer, resetTimer, finishIfDue, addTask, toggleTask, removeTask, summarizeSessions, dayKey } from './core.js';
import { translate } from './i18n.js';
import { createBackup, parseBackup, MAX_BACKUP_SIZE } from './backup.js';
import { AmbientSound } from './ambient.js';

const $ = (selector) => document.querySelector(selector);
const preferredLanguage = navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
let state = createInitialState(preferredLanguage);
let canStore = true;
let soundEnabled = false;
let soundBusy = false;
const sound = new AmbientSound();
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) state = normalizeState(JSON.parse(stored), preferredLanguage);
} catch { canStore = false; }

const t = (key, values) => translate(state.settings.language, key, values);
const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const announce = (message) => { $('#announcement').textContent = message; };

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    canStore = true;
  } catch {
    canStore = false;
  }
  $('#storage-warning').hidden = canStore;
}

function applyLanguage() {
  document.documentElement.lang = state.settings.language;
  document.querySelectorAll('[data-i18n]').forEach((element) => { element.textContent = t(element.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => { element.placeholder = t(element.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-aria]').forEach((element) => { element.setAttribute('aria-label', t(element.dataset.i18nAria)); });
  const langButton = $('#language-button');
  langButton.textContent = state.settings.language === 'en' ? 'RU' : 'EN';
  langButton.setAttribute('aria-label', t('switchLanguage'));
  langButton.title = t('switchLanguage');
  $('#reset-button').setAttribute('aria-label', t('reset'));
  $('#reset-button').title = t('reset');
  $('#current-date').textContent = new Intl.DateTimeFormat(state.settings.language === 'ru' ? 'ru-RU' : 'en-US', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());
  $('#storage-warning').hidden = canStore;
  renderSound();
}

function renderSound() {
  $('#sound-label').textContent = t(soundEnabled ? 'soundOn' : 'soundOff');
  $('#sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
  $('#sound-toggle').setAttribute('aria-label', t(soundEnabled ? 'soundDisable' : 'soundEnable'));
  $('#sound-toggle').title = t(soundEnabled ? 'soundDisable' : 'soundEnable');
}

function renderPresets() {
  const presets = state.timer.mode === 'focus' ? [15, 25, 45, 60] : [5, 10, 15];
  const container = $('#duration-presets');
  container.replaceChildren();
  for (const duration of presets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.duration = String(duration);
    button.textContent = String(duration);
    button.setAttribute('aria-label', `${duration} ${t('minutes')}`);
    container.append(button);
  }
}

function renderTimer() {
  const timer = state.timer;
  const remaining = remainingSeconds(timer);
  const active = timer.status === 'running' || timer.status === 'paused';
  $('#timer-display').textContent = formatTime(remaining);
  $('#timer-progress-fill').style.width = `${Math.max(0, Math.min(100, 100 * (1 - remaining / timer.totalSeconds)))}%`;
  const statuses = { idle: 'statusReady', running: 'statusRunning', paused: 'statusPaused', complete: 'statusComplete' };
  $('#timer-status').textContent = t(statuses[timer.status] || 'statusReady');
  $('#timer-hint').textContent = t(timer.status === 'complete' ? (timer.mode === 'focus' ? 'completeFocus' : 'completeBreak') : (timer.mode === 'focus' ? 'focusHint' : 'breakHint'));
  const action = timer.status === 'running' ? 'pause' : timer.status === 'paused' ? 'resume' : timer.status === 'complete' ? 'again' : timer.mode === 'break' ? 'startBreak' : 'start';
  $('#start-text').textContent = t(action);
  $('#start-icon').textContent = timer.status === 'running' ? 'Ⅱ' : '▶';
  $('#duration-input').disabled = active;
  if (document.activeElement !== $('#duration-input')) $('#duration-input').value = String(timer.totalSeconds / 60);
  document.querySelectorAll('[data-duration]').forEach((button) => {
    button.disabled = active;
    button.classList.toggle('active', Number(button.dataset.duration) === timer.totalSeconds / 60);
    button.setAttribute('aria-pressed', String(Number(button.dataset.duration) === timer.totalSeconds / 60));
  });
  document.querySelectorAll('[data-mode]').forEach((button) => {
    const selected = button.dataset.mode === timer.mode;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  document.title = timer.status === 'running' ? `${formatTime(remaining)} · Orbit Garden` : 'Orbit Garden — Make space for what matters';
}

function renderTasks() {
  const list = $('#task-list');
  list.replaceChildren();
  for (const task of state.tasks) {
    const item = document.createElement('li');
    item.className = `task-item${task.done ? ' done' : ''}`;
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.done;
    checkbox.dataset.taskToggle = task.id;
    checkbox.setAttribute('aria-label', t('taskCheck', { task: task.text }));
    const text = document.createElement('span');
    text.className = 'task-text';
    text.textContent = task.text;
    label.append(checkbox, text);
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'task-delete';
    deleteButton.dataset.taskDelete = task.id;
    deleteButton.setAttribute('aria-label', t('deleteTask', { task: task.text }));
    deleteButton.textContent = '×';
    item.append(label, deleteButton);
    list.append(item);
  }
  const done = state.tasks.filter((task) => task.done).length;
  $('#task-count').textContent = String(state.tasks.length);
  $('#task-summary').textContent = t('completed', { done, total: state.tasks.length });
  $('#empty-tasks').hidden = state.tasks.length > 0;
  $('#clear-done').disabled = done === 0;
}

function renderInsights() {
  const stats = summarizeSessions(state.sessions);
  $('#metric-today').textContent = String(stats.todayMinutes);
  $('#metric-sessions').textContent = String(stats.totalSessions);
  $('#metric-streak').textContent = String(stats.streak);
  $('#stars-count').textContent = t('starsCount', { count: stats.totalSessions });
  const stars = $('#galaxy-stars');
  stars.replaceChildren();
  for (let i = 0; i < Math.min(stats.totalSessions, 32); i++) {
    const star = document.createElement('span');
    star.className = 'galaxy-star';
    star.textContent = i % 4 === 0 ? '✦' : '·';
    star.style.left = `${9 + ((i * 47 + 11) % 82)}%`;
    star.style.top = `${7 + ((i * 31 + 5) % 82)}%`;
    star.style.fontSize = i % 4 === 0 ? '11px' : '16px';
    stars.append(star);
  }
  const chart = $('#chart-bars');
  chart.replaceChildren();
  chart.setAttribute('aria-label', t('chartLabel'));
  const maximum = Math.max(1, ...stats.days.map((day) => day.count));
  const locale = state.settings.language === 'ru' ? 'ru-RU' : 'en-US';
  for (const day of stats.days) {
    const col = document.createElement('div');
    col.className = 'chart-column';
    const label = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day.date).replace('.', '');
    const fullDate = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(day.date);
    col.setAttribute('aria-label', t('chartDay', { day: fullDate, count: day.count }));
    col.title = t('chartDay', { day: fullDate, count: day.count });
    const track = document.createElement('span');
    track.className = 'chart-track';
    const fill = document.createElement('span');
    fill.className = 'chart-fill';
    fill.style.height = `${day.count / maximum * 100}%`;
    track.append(fill);
    const dayLabel = document.createElement('span');
    dayLabel.textContent = label;
    col.append(track, dayLabel);
    chart.append(col);
  }
}

function renderAll() {
  applyLanguage();
  renderPresets();
  renderTimer();
  renderTasks();
  renderInsights();
}

function updateAfterCompletion(result) {
  state = result.state;
  persist();
  renderAll();
  announce(t(result.mode === 'focus' ? 'sessionComplete' : 'breakComplete'));
}

function tick() {
  const result = finishIfDue(state);
  if (result.completed) updateAfterCompletion(result);
  else renderTimer();
}

$('#start-button').addEventListener('click', () => {
  const due = finishIfDue(state);
  if (due.completed) { updateAfterCompletion(due); return; }
  if (state.timer.status === 'running') {
    state.timer = pauseTimer(state.timer, Date.now());
    announce(t('sessionPaused'));
  } else {
    state.timer = startTimer(state.timer, Date.now(), uid());
    announce(t('sessionStarted'));
  }
  persist();
  renderTimer();
});

$('#reset-button').addEventListener('click', () => {
  if (['running', 'paused'].includes(state.timer.status) && !confirm(t('resetConfirm'))) return;
  state.timer = resetTimer(state.timer);
  persist();
  renderTimer();
});

document.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => {
  const mode = button.dataset.mode;
  if (mode === state.timer.mode) return;
  if (['running', 'paused'].includes(state.timer.status) && !confirm(t('switchConfirm'))) return;
  state.timer = createTimer(mode, mode === 'focus' ? state.settings.focusMinutes : state.settings.breakMinutes);
  persist();
  renderPresets();
  renderTimer();
}));

function setDuration(value) {
  if (['running', 'paused'].includes(state.timer.status)) return;
  const number = Number(value);
  if (!String(value).trim() || !Number.isFinite(number)) { renderTimer(); return; }
  const minutes = Math.min(120, Math.max(1, Math.round(number)));
  state.settings[state.timer.mode === 'focus' ? 'focusMinutes' : 'breakMinutes'] = minutes;
  state.timer = createTimer(state.timer.mode, minutes);
  persist();
  renderTimer();
}
$('#duration-presets').addEventListener('click', (event) => {
  const button = event.target.closest('[data-duration]');
  if (button) setDuration(button.dataset.duration);
});
$('#duration-input').addEventListener('change', (event) => setDuration(event.target.value));

$('#task-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#task-input');
  state.tasks = addTask(state.tasks, input.value, uid());
  input.value = '';
  persist();
  renderTasks();
  input.focus();
});
$('#task-list').addEventListener('change', (event) => {
  const id = event.target.dataset.taskToggle;
  if (!id) return;
  state.tasks = toggleTask(state.tasks, id);
  persist();
  renderTasks();
});
$('#task-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-task-delete]');
  if (!button) return;
  state.tasks = removeTask(state.tasks, button.dataset.taskDelete);
  persist();
  renderTasks();
});
$('#clear-done').addEventListener('click', () => {
  state.tasks = state.tasks.filter((task) => !task.done);
  persist();
  renderTasks();
});
$('#language-button').addEventListener('click', () => {
  state.settings.language = state.settings.language === 'en' ? 'ru' : 'en';
  persist();
  renderAll();
});
$('#sound-toggle').addEventListener('click', async () => {
  if (soundBusy) return;
  soundBusy = true;
  try {
    if (soundEnabled) sound.stop();
    else await sound.start();
    soundEnabled = !soundEnabled;
    renderSound();
  } catch {
    alert(t('soundUnavailable'));
  } finally { soundBusy = false; }
});
window.addEventListener('pagehide', () => { sound.stop(); soundEnabled = false; });
window.addEventListener('pageshow', renderSound);

const backupDialog = $('#backup-dialog');
$('#backup-open').addEventListener('click', () => {
  $('#backup-message').textContent = '';
  if (typeof backupDialog.showModal === 'function') backupDialog.showModal();
  else backupDialog.setAttribute('open', '');
});
$('#backup-close').addEventListener('click', () => {
  if (typeof backupDialog.close === 'function') backupDialog.close();
  else backupDialog.removeAttribute('open');
});
backupDialog.addEventListener('click', (event) => { if (event.target === backupDialog && typeof backupDialog.close === 'function') backupDialog.close(); });
$('#backup-download').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(createBackup(state), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `orbit-garden-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  $('#backup-message').textContent = t('backupSaved');
});
$('#backup-restore').addEventListener('click', () => $('#backup-file').click());
$('#backup-file').addEventListener('change', async (event) => {
  const input = event.currentTarget;
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > MAX_BACKUP_SIZE) { $('#backup-message').textContent = t('backupTooLarge'); return; }
    const restored = parseBackup(await file.text());
    if (!confirm(t('backupConfirm'))) return;
    state = restored;
    persist();
    renderAll();
    $('#backup-message').textContent = t('backupRestored');
  } catch { $('#backup-message').textContent = t('backupInvalid'); }
  finally { input.value = ''; }
});

window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try { state = normalizeState(JSON.parse(event.newValue), preferredLanguage); renderAll(); tick(); } catch { /* Keep the last good state. */ }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderInsights(); tick(); } });
let lastCalendarDay = dayKey(new Date());
setInterval(() => {
  const today = dayKey(new Date());
  if (today !== lastCalendarDay) { lastCalendarDay = today; applyLanguage(); renderInsights(); }
  tick();
}, 250);
renderAll();
tick();

// Offline support is optional; the app still works when a service worker is unavailable.
if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
