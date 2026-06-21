/**
 * @jest-environment jsdom
 */

const {
  formatDate,
  getHistory,
  setHistory,
  renderHistory,
  addHistoryEntry,
  buildPayloadUrl,
  bytesToKB,
  elapsedSeconds,
} = require('../src/keeper');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createMockStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: jest.fn((key) => (key in store ? store[key] : null)),
    setItem: jest.fn((key, value) => {
      store[key] = value;
    }),
    _store: store,
  };
}

// ---------------------------------------------------------------------------
// formatDate
// ---------------------------------------------------------------------------

describe('formatDate', () => {
  it('formats a date as "M/D H:MM"', () => {
    const d = new Date(2025, 0, 5, 9, 3); // Jan 5 09:03
    expect(formatDate(d)).toBe('1/5 9:03');
  });

  it('pads minutes to 2 digits', () => {
    const d = new Date(2025, 11, 25, 14, 7); // Dec 25 14:07
    expect(formatDate(d)).toBe('12/25 14:07');
  });

  it('handles midnight', () => {
    const d = new Date(2025, 5, 15, 0, 0); // Jun 15 00:00
    expect(formatDate(d)).toBe('6/15 0:00');
  });

  it('handles end of day', () => {
    const d = new Date(2025, 5, 15, 23, 59);
    expect(formatDate(d)).toBe('6/15 23:59');
  });
});

// ---------------------------------------------------------------------------
// getHistory / setHistory
// ---------------------------------------------------------------------------

describe('getHistory', () => {
  it('returns an empty array when storage has no key', () => {
    const storage = createMockStorage();
    expect(getHistory(storage)).toEqual([]);
    expect(storage.getItem).toHaveBeenCalledWith('ggHistory');
  });

  it('parses stored JSON', () => {
    const entries = [{ date: '1/1 10:00', size: '120.00', timestamp: 1000 }];
    const storage = createMockStorage({ ggHistory: JSON.stringify(entries) });
    expect(getHistory(storage)).toEqual(entries);
  });
});

describe('setHistory', () => {
  it('serialises the array to storage under ggHistory', () => {
    const storage = createMockStorage();
    const entries = [{ date: '3/4 8:05', size: '55.00', timestamp: 2000 }];
    setHistory(storage, entries);
    expect(storage.setItem).toHaveBeenCalledWith('ggHistory', JSON.stringify(entries));
  });
});

// ---------------------------------------------------------------------------
// renderHistory
// ---------------------------------------------------------------------------

describe('renderHistory', () => {
  it('returns placeholder text when history is empty', () => {
    const html = renderHistory([]);
    expect(html).toContain('暂无记录');
    expect(html).toContain('history-item');
  });

  it('shows up to 5 entries in reverse order', () => {
    const items = Array.from({ length: 7 }, (_, i) => ({
      date: `1/${i + 1} 10:00`,
      size: (100 + i).toString(),
    }));
    const html = renderHistory(items);

    // Should only contain the last 5 (indices 2-6), reversed
    expect(html).toContain('1/7 10:00');
    expect(html).toContain('1/3 10:00');
    expect(html).not.toContain('1/1 10:00');
    expect(html).not.toContain('1/2 10:00');
  });

  it('renders all entries when fewer than 5 exist', () => {
    const items = [
      { date: '2/1 8:00', size: '120.00' },
      { date: '2/2 9:00', size: '121.00' },
    ];
    const html = renderHistory(items);
    expect(html).toContain('2/1 8:00');
    expect(html).toContain('2/2 9:00');
    // reversed: most recent first
    expect(html.indexOf('2/2 9:00')).toBeLessThan(html.indexOf('2/1 8:00'));
  });

  it('includes size in KB for each entry', () => {
    const items = [{ date: '3/1 12:00', size: '99.50' }];
    const html = renderHistory(items);
    expect(html).toContain('99.50 KB');
  });
});

// ---------------------------------------------------------------------------
// addHistoryEntry
// ---------------------------------------------------------------------------

describe('addHistoryEntry', () => {
  it('adds a new entry with formatted date, size, and timestamp', () => {
    const storage = createMockStorage();
    const now = new Date(2025, 3, 10, 16, 45); // Apr 10 16:45
    const result = addHistoryEntry(storage, '120.00', now);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      date: '4/10 16:45',
      size: '120.00',
      timestamp: now.getTime(),
    });
  });

  it('appends to existing history', () => {
    const existing = [{ date: '1/1 0:00', size: '50.00', timestamp: 1000 }];
    const storage = createMockStorage({ ggHistory: JSON.stringify(existing) });
    const now = new Date(2025, 1, 2, 3, 4);
    const result = addHistoryEntry(storage, '75.00', now);
    expect(result).toHaveLength(2);
  });

  it('trims oldest entry when exceeding 20 records', () => {
    const existing = Array.from({ length: 20 }, (_, i) => ({
      date: `1/${i + 1} 0:00`,
      size: '100.00',
      timestamp: i * 1000,
    }));
    const storage = createMockStorage({ ggHistory: JSON.stringify(existing) });
    const now = new Date(2025, 5, 1, 0, 0);
    const result = addHistoryEntry(storage, '200.00', now);

    expect(result).toHaveLength(20);
    // oldest entry (1/1) should have been shifted out
    expect(result[0].date).toBe('1/2 0:00');
    expect(result[result.length - 1].size).toBe('200.00');
  });

  it('persists updated history to storage', () => {
    const storage = createMockStorage();
    addHistoryEntry(storage, '110.00', new Date(2025, 0, 1, 12, 0));
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const stored = JSON.parse(storage.setItem.mock.calls[0][1]);
    expect(stored).toHaveLength(1);
  });

  it('uses current time when now is not supplied', () => {
    const storage = createMockStorage();
    const before = Date.now();
    const result = addHistoryEntry(storage, '50.00');
    const after = Date.now();
    expect(result[0].timestamp).toBeGreaterThanOrEqual(before);
    expect(result[0].timestamp).toBeLessThanOrEqual(after);
  });
});

// ---------------------------------------------------------------------------
// buildPayloadUrl
// ---------------------------------------------------------------------------

describe('buildPayloadUrl', () => {
  it('appends timestamp and random string as query params', () => {
    const url = buildPayloadUrl('payload.txt', 1234567890, 'abc123');
    expect(url).toBe('payload.txt?t=1234567890&r=abc123');
  });

  it('works with a custom base path', () => {
    const url = buildPayloadUrl('data/file.bin', 999, 'xyz');
    expect(url).toBe('data/file.bin?t=999&r=xyz');
  });

  it('produces unique URLs for different timestamps', () => {
    const url1 = buildPayloadUrl('payload.txt', 1000, 'a');
    const url2 = buildPayloadUrl('payload.txt', 2000, 'a');
    expect(url1).not.toBe(url2);
  });

  it('produces unique URLs for different random strings', () => {
    const url1 = buildPayloadUrl('payload.txt', 1000, 'abc');
    const url2 = buildPayloadUrl('payload.txt', 1000, 'def');
    expect(url1).not.toBe(url2);
  });
});

// ---------------------------------------------------------------------------
// bytesToKB
// ---------------------------------------------------------------------------

describe('bytesToKB', () => {
  it('converts bytes to KB with 2 decimal places', () => {
    expect(bytesToKB(1024)).toBe('1.00');
  });

  it('handles 0 bytes', () => {
    expect(bytesToKB(0)).toBe('0.00');
  });

  it('handles non-round values', () => {
    expect(bytesToKB(22880)).toBe('22.34');
  });

  it('handles very large values', () => {
    expect(bytesToKB(1048576)).toBe('1024.00'); // 1 MB
  });

  it('rounds correctly', () => {
    // 1500 / 1024 = 1.46484375
    expect(bytesToKB(1500)).toBe('1.46');
  });
});

// ---------------------------------------------------------------------------
// elapsedSeconds
// ---------------------------------------------------------------------------

describe('elapsedSeconds', () => {
  it('computes elapsed time in seconds with 2 decimal places', () => {
    expect(elapsedSeconds(1000, 3500)).toBe('2.50');
  });

  it('returns 0 for identical timestamps', () => {
    expect(elapsedSeconds(5000, 5000)).toBe('0.00');
  });

  it('handles sub-second durations', () => {
    expect(elapsedSeconds(0, 150)).toBe('0.15');
  });

  it('handles large durations', () => {
    expect(elapsedSeconds(0, 60000)).toBe('60.00');
  });
});
