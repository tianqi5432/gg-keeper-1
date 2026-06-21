/**
 * Core logic for Giffgaff Keeper.
 *
 * Each function receives its dependencies (storage, DOM helpers) so the
 * module stays environment-agnostic and fully testable.
 */

/**
 * Format a Date into the "M/D H:MM" string used in history entries.
 */
function formatDate(date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${month}/${day} ${hours}:${minutes}`;
}

/**
 * Read the history array from storage.
 * @param {Storage} storage – an object implementing getItem/setItem
 * @returns {Array} parsed history entries
 */
function getHistory(storage) {
  return JSON.parse(storage.getItem('ggHistory') || '[]');
}

/**
 * Persist the history array to storage.
 */
function setHistory(storage, history) {
  storage.setItem('ggHistory', JSON.stringify(history));
}

/**
 * Render the history list into HTML.
 * Shows the most recent 5 entries in reverse-chronological order.
 * @param {Array} history
 * @returns {string} HTML string
 */
function renderHistory(history) {
  if (history.length === 0) {
    return '<div class="history-item">暂无记录</div>';
  }
  return history
    .slice(-5)
    .reverse()
    .map(item => `<div class="history-item">✓ ${item.date} - ${item.size} KB</div>`)
    .join('');
}

/**
 * Add a new entry to history, enforcing a maximum of 20 records.
 * @param {Storage} storage
 * @param {number|string} sizeKB – data consumed in KB
 * @param {Date} [now] – optional timestamp (defaults to current time)
 * @returns {Array} the updated history
 */
function addHistoryEntry(storage, sizeKB, now) {
  now = now || new Date();
  const history = getHistory(storage);

  history.push({
    date: formatDate(now),
    size: sizeKB,
    timestamp: now.getTime(),
  });

  if (history.length > 20) {
    history.shift();
  }

  setHistory(storage, history);
  return history;
}

/**
 * Build a cache-busting URL for the payload file.
 * @param {string} basePath – e.g. "payload.txt"
 * @param {number} timestamp
 * @param {string} randomStr
 * @returns {string}
 */
function buildPayloadUrl(basePath, timestamp, randomStr) {
  return `${basePath}?t=${timestamp}&r=${randomStr}`;
}

/**
 * Convert a blob size in bytes to a KB string with 2 decimal places.
 */
function bytesToKB(bytes) {
  return (bytes / 1024).toFixed(2);
}

/**
 * Compute elapsed time in seconds (2 decimal places) between two timestamps.
 */
function elapsedSeconds(startMs, endMs) {
  return ((endMs - startMs) / 1000).toFixed(2);
}

// CommonJS exports for Jest; the HTML page loads its own inline copy.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    formatDate,
    getHistory,
    setHistory,
    renderHistory,
    addHistoryEntry,
    buildPayloadUrl,
    bytesToKB,
    elapsedSeconds,
  };
}
