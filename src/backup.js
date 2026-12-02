import { createTimer, normalizeState } from './core.js';

export const BACKUP_FORMAT = 'orbit-garden-backup';
export const MAX_BACKUP_SIZE = 5 * 1024 * 1024;

/** A readable, portable snapshot. A live timer is deliberately not exported. */
export function createBackup(state, now = Date.now()) {
  return {
    format: BACKUP_FORMAT,
    version: 1,
    exportedAt: new Date(now).toISOString(),
    data: { settings: state.settings, tasks: state.tasks, sessions: state.sessions },
  };
}

/** Validate the envelope, sanitize known fields, and restore with an idle timer. */
export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > MAX_BACKUP_SIZE) throw new Error('Invalid backup');
  let backup;
  try { backup = JSON.parse(text); } catch { throw new Error('Invalid backup'); }
  const data = backup?.data;
  if (backup?.format !== BACKUP_FORMAT || backup.version !== 1 || !data || typeof data !== 'object' || Array.isArray(data)
    || !data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)
    || !Array.isArray(data.tasks) || !Array.isArray(data.sessions)) throw new Error('Invalid backup');
  const clean = normalizeState({ settings: data.settings, tasks: data.tasks, sessions: data.sessions });
  clean.timer = createTimer('focus', clean.settings.focusMinutes);
  return clean;
}
