const HISTORY_KEY = 'through-borders-history-v1';
const GAME_KEY = 'through-borders-game-v1';
const META_KEY = 'through-borders-meta-v1';

export function readJSON(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
  catch { return fallback; }
}

export function saveHistoryEntry(entry) {
  const history = readJSON(HISTORY_KEY, []);
  const next = [entry, ...history].slice(0, 20);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* storage can be unavailable in private browsing */ }
  return next;
}
export function getHistory() { return readJSON(HISTORY_KEY, []); }
export function saveGame(game) { try { localStorage.setItem(GAME_KEY, JSON.stringify(game)); } catch { /* ignore quota errors */ } }
export function readGame() { return readJSON(GAME_KEY, null); }
export function clearGame() { try { localStorage.removeItem(GAME_KEY); } catch { /* ignore */ } }
export function saveMeta(meta) { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* ignore */ } }
export function readMeta() { return readJSON(META_KEY, { timed: false, startedAt: null }); }
