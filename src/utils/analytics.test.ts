import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createSearchTracker, track } from './analytics';

const originalWindow = globalThis.window;

function setMockWindow(win: Partial<Window> | undefined) {
  if (win === undefined) {
    // @ts-expect-error test cleanup
    delete globalThis.window;
  } else {
    // @ts-expect-error minimal window stub for unit tests
    globalThis.window = win;
  }
}

beforeEach(() => {
  setMockWindow({});
});

afterEach(() => {
  if (originalWindow === undefined) {
    setMockWindow(undefined);
  } else {
    setMockWindow(originalWindow);
  }
});

describe('track', () => {
  test('is a no-op when window is undefined (SSR / prerender)', () => {
    setMockWindow(undefined);
    expect(() => track('select_point', { city: 'taipei', has_live: false })).not.toThrow();
  });

  test('is a no-op when neither window.gtag nor window.dataLayer is defined', () => {
    const win: Partial<Window> = {};
    setMockWindow(win);
    expect(() => track('select_point', { city: 'taipei', has_live: false })).not.toThrow();
    expect(win.dataLayer).toBeUndefined();
  });

  test('forwards events to window.gtag and drops undefined params', () => {
    const calls: unknown[][] = [];
    setMockWindow({
      gtag: (...args: unknown[]) => {
        calls.push(args);
      },
    });

    track('select_point', { city: 'new-taipei', has_live: true, extra: undefined });
    track('pwa_installed');
    track('star_stop', { city: undefined });

    expect(calls).toEqual([
      ['event', 'select_point', { city: 'new-taipei', has_live: true }],
      ['event', 'pwa_installed'],
      ['event', 'star_stop'],
    ]);
  });

  test('queues onto window.dataLayer via the inline gtag stub before gtag.js loads', () => {
    const dataLayer: unknown[] = [];
    setMockWindow({
      dataLayer,
      // Exact stub pattern used by index.html while gtag/js loads lazily
      gtag: function () {
        // biome-ignore lint/complexity/noArguments: mirrors index.html stub
        dataLayer.push(arguments);
      },
    });

    track('share', { method: 'clipboard', city: 'taipei' });

    expect(dataLayer).toHaveLength(1);
    expect(Array.from(dataLayer[0] as ArrayLike<unknown>)).toEqual([
      'event',
      'share',
      { method: 'clipboard', city: 'taipei' },
    ]);
  });

  test('queues onto window.dataLayer as an Arguments object when gtag is not defined yet', () => {
    const dataLayer: unknown[] = [];
    setMockWindow({ dataLayer });

    track('open_route_view', { city: 'taichung', entry: 'popup' });

    expect(dataLayer).toHaveLength(1);
    expect(Object.prototype.toString.call(dataLayer[0])).toBe('[object Arguments]');
    expect(Array.from(dataLayer[0] as ArrayLike<unknown>)).toEqual([
      'event',
      'open_route_view',
      { city: 'taichung', entry: 'popup' },
    ]);
  });

  test('swallows errors thrown by window.gtag', () => {
    setMockWindow({
      gtag: () => {
        throw new Error('blocked');
      },
    });
    expect(() => track('get_directions', { city: 'kaohsiung' })).not.toThrow();
  });
});

describe('createSearchTracker', () => {
  test('debounces typing and does not fire on every keystroke', async () => {
    const sent: string[] = [];
    const tracker = createSearchTracker(term => sent.push(term), { delayMs: 25 });

    tracker.onChange('大');
    tracker.onChange('大安');
    tracker.onChange('大安區');
    expect(sent).toEqual([]);

    await Bun.sleep(45);
    expect(sent).toEqual(['大安區']);
  });

  test('skips firing while IME composition is active', async () => {
    const sent: string[] = [];
    const tracker = createSearchTracker(term => sent.push(term), { delayMs: 20 });

    tracker.onChange('ㄉㄚˋ', true);
    await Bun.sleep(40);
    expect(sent).toEqual([]);

    tracker.onChange('大安', false);
    await Bun.sleep(40);
    expect(sent).toEqual(['大安']);
  });

  test('flushes immediately on commit and avoids duplicate firing on subsequent blur or timer', async () => {
    const sent: string[] = [];
    const tracker = createSearchTracker(term => sent.push(term), { delayMs: 40 });

    tracker.onChange('天母');
    tracker.commit('天母');
    tracker.commit('天母');
    await Bun.sleep(60);

    expect(sent).toEqual(['天母']);
  });

  test('does not fire for initial URL search term or empty clears, but tracks re-search after clear', () => {
    const sent: string[] = [];
    const tracker = createSearchTracker(term => sent.push(term), { initialTerm: '大安區', delayMs: 20 });

    tracker.commit('大安區');
    expect(sent).toEqual([]);

    tracker.onChange('   ');
    tracker.commit('');
    expect(sent).toEqual([]);

    tracker.commit('大安區');
    expect(sent).toEqual(['大安區']);
  });

  test('cancel stops pending debounced search', async () => {
    const sent: string[] = [];
    const tracker = createSearchTracker(term => sent.push(term), { delayMs: 20 });

    tracker.onChange('信義');
    tracker.cancel();
    await Bun.sleep(40);

    expect(sent).toEqual([]);
  });
});
