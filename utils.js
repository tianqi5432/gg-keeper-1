/**
 * Shared utility functions for Giffgaff Keeper
 */

const STORAGE_KEY = 'ggHistory';
const MAX_HISTORY_ENTRIES = 20;

/**
 * Read history entries from localStorage.
 * @returns {Array} Array of history objects
 */
function getHistory() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

/**
 * Persist history entries to localStorage (capped at MAX_HISTORY_ENTRIES).
 * @param {Array} history
 */
function setHistory(history) {
    const trimmed = history.length > MAX_HISTORY_ENTRIES
        ? history.slice(history.length - MAX_HISTORY_ENTRIES)
        : history;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
}

/**
 * Format a Date object as "M/D HH:MM".
 * @param {Date} date
 * @returns {string}
 */
function formatDate(date) {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}/${day} ${hours}:${minutes}`;
}

/**
 * Generate a cache-busted URL for the given filename.
 * @param {string} filename
 * @returns {string}
 */
function cacheBustUrl(filename) {
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(7);
    return `${filename}?t=${timestamp}&r=${randomStr}`;
}

/**
 * Update a status element with a given type, message, and optional details.
 * @param {HTMLElement} el - The status container element
 * @param {'success'|'loading'|'error'} type
 * @param {string} message - Primary status text
 * @param {string} [details] - Secondary details text
 */
function setStatus(el, type, message, details) {
    el.className = type;
    el.innerHTML = `${message}${details ? `<div class='stats'>${details}</div>` : ''}`;
}

/**
 * Convert bytes to a KB string with 2 decimal places.
 * @param {number} bytes
 * @returns {string}
 */
function formatKB(bytes) {
    return (bytes / 1024).toFixed(2);
}
