const STORAGE_KEY = 'hexaphish_history';
const MAX_HISTORY_ITEMS = 50;

export function getScanHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScanEntry(entry) {
  try {
    const history = getScanHistory();
    const updated = [entry, ...history].slice(0, MAX_HISTORY_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function removeScanEntry(timestamp, url) {
  try {
    const history = getScanHistory();
    const index = history.findIndex((item) => item.timestamp === timestamp && item.url === url);
    if (index === -1) return history;
    const updated = [...history.slice(0, index), ...history.slice(index + 1)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return getScanHistory();
  }
}

export function clearScanHistory() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}
