import { describe, expect, test } from 'bun:test';
import {
  aggregateLighthouseRuns,
  appendHistory,
  evaluateBudgets,
  median,
  parseCruxFromPsi,
  parseInitialAssets,
  parseLighthouseReport,
  renderMarkdownReport,
  type LighthouseMetrics,
  type PerfSnapshot,
} from './report';

const sampleSnapshot = (overrides: Partial<PerfSnapshot> = {}): PerfSnapshot => ({
  date: '2026-12-05T14:00:00.000Z',
  sha: '45e831a400000000000000000000000000000000',
  shortSha: '45e831a',
  trigger: 'push',
  bundle: {
    initialJsBytes: 360_000,
    initialJsGzipBytes: 127 * 1024,
    initialCssBytes: 70_000,
    initialCssGzipBytes: 12.3 * 1024,
    mapChunkGzipBytes: 327 * 1024,
    mapCssGzipBytes: 10.2 * 1024,
    workerBytes: 519_000,
    initialJsFiles: ['/assets/main-abc.js', '/assets/i18n-def.js'],
    initialCssFiles: ['/assets/main-ghi.css'],
  },
  lighthouse: {
    score: 96,
    fcpMs: 820,
    lcpMs: 1120,
    cls: 0.004,
    tbtMs: 90,
    speedIndexMs: 1400,
    lcpElement: '<p class="mt-3 text-sm">載入地圖與站點資料中…</p>',
  },
  ...overrides,
});

describe('parseInitialAssets', () => {
  test('extracts entry module script, modulepreload scripts, and stylesheets', () => {
    const html = `
      <head>
        <script type="module" crossorigin src="/assets/main-Q7fXfojw.js"></script>
        <link rel="modulepreload" crossorigin href="/assets/i18n-AXk87nhN.js">
        <link rel="modulepreload" crossorigin href="/assets/star-CVxvw2Ss.js">
        <link rel="stylesheet" crossorigin href="/assets/main-DWX9OemC.css">
      </head>
    `;
    expect(parseInitialAssets(html)).toEqual({
      js: ['/assets/i18n-AXk87nhN.js', '/assets/main-Q7fXfojw.js', '/assets/star-CVxvw2Ss.js'],
      css: ['/assets/main-DWX9OemC.css'],
    });
  });
});

describe('median and Lighthouse aggregation', () => {
  test('computes median for odd and even counts', () => {
    expect(median([3000, 1000, 2000])).toBe(2000);
    expect(median([1000, 4000, 2000, 3000])).toBe(2500);
  });

  test('picks median across runs and identifies representative run by LCP', () => {
    const runs: LighthouseMetrics[] = [
      { score: 92, fcpMs: 950, lcpMs: 1800, cls: 0.01, tbtMs: 140, speedIndexMs: 2100, lcpElement: '<p>slow</p>' },
      { score: 98, fcpMs: 700, lcpMs: 900, cls: 0, tbtMs: 50, speedIndexMs: 1200, lcpElement: '<p>fast</p>' },
      { score: 95, fcpMs: 800, lcpMs: 1100, cls: 0.005, tbtMs: 80, speedIndexMs: 1500, lcpElement: '<p>median</p>' },
    ];
    const { metrics, representativeIndex } = aggregateLighthouseRuns(runs);
    expect(representativeIndex).toBe(2);
    expect(metrics).toEqual({
      score: 95,
      fcpMs: 800,
      lcpMs: 1100,
      cls: 0.005,
      tbtMs: 80,
      speedIndexMs: 1500,
      lcpElement: '<p>median</p>',
    });
  });

  test('parses Lighthouse JSON report and LCP element snippet', () => {
    const parsed = parseLighthouseReport({
      categories: { performance: { score: 0.94 } },
      audits: {
        'first-contentful-paint': { numericValue: 742.6 },
        'largest-contentful-paint': { numericValue: 1089.2 },
        'cumulative-layout-shift': { numericValue: 0.00734 },
        'total-blocking-time': { numericValue: 64.9 },
        'speed-index': { numericValue: 1320.1 },
        'largest-contentful-paint-element': {
          details: {
            items: [{ items: [{ node: { snippet: '<p class="loading">載入地圖中…</p>' } }] }],
          },
        },
      },
    });
    expect(parsed).toEqual({
      score: 94,
      fcpMs: 743,
      lcpMs: 1089,
      cls: 0.0073,
      tbtMs: 65,
      speedIndexMs: 1320,
      lcpElement: '<p class="loading">載入地圖中…</p>',
    });
  });
});

describe('CrUX PSI parsing', () => {
  test('extracts mobile p75 field metrics', () => {
    const crux = parseCruxFromPsi({
      loadingExperience: {
        overall_category: 'SLOW',
        metrics: {
          LARGEST_CONTENTFUL_PAINT_MS: { percentile: 4300 },
          FIRST_CONTENTFUL_PAINT_MS: { percentile: 1500 },
          INTERACTION_TO_NEXT_PAINT: { percentile: 149 },
          CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 0 },
          EXPERIMENTAL_TIME_TO_FIRST_BYTE: { percentile: 400 },
        },
      },
    });
    expect(crux).toEqual({
      lcpMs: 4300,
      fcpMs: 1500,
      inpMs: 149,
      cls: 0,
      ttfbMs: 400,
      overallCategory: 'SLOW',
    });
  });
});

describe('budgets, history, and Markdown report', () => {
  test('flags budget violations when LCP or JS exceeds thresholds', () => {
    const bad = sampleSnapshot({
      bundle: { ...sampleSnapshot().bundle, initialJsGzipBytes: 200 * 1024 },
      lighthouse: { ...sampleSnapshot().lighthouse, lcpMs: 3200 },
    });
    const failed = evaluateBudgets(bad).filter(b => !b.passed).map(b => b.metric);
    expect(failed).toEqual(['Initial JS (gzip)', 'Mobile LCP (lab)']);
  });

  test('deduplicates same-day re-runs of the same commit and caps history length', () => {
    const a = sampleSnapshot({ sha: 'aaa', shortSha: 'aaa', date: '2026-12-01T00:00:00Z' });
    const b1 = sampleSnapshot({ sha: 'bbb', shortSha: 'bbb', date: '2026-12-02T01:00:00Z' });
    const b2 = sampleSnapshot({ sha: 'bbb', shortSha: 'bbb', date: '2026-12-02T02:00:00Z', lighthouse: { ...a.lighthouse, lcpMs: 999 } });
    const c = sampleSnapshot({ sha: 'ccc', shortSha: 'ccc', date: '2026-12-03T00:00:00Z' });

    const updated = appendHistory([a, b1], b2, 2);
    expect(updated.map(x => x.shortSha)).toEqual(['aaa', 'bbb']);
    expect(updated[1].lighthouse.lcpMs).toBe(999);

    const capped = appendHistory(updated, c, 2);
    expect(capped.map(x => x.shortSha)).toEqual(['bbb', 'ccc']);
  });

  test('renders delta table, LCP element, and Mermaid trend chart', () => {
    const prev = sampleSnapshot({
      date: '2026-12-01T00:00:00Z',
      sha: '1111111',
      shortSha: '1111111',
      lighthouse: { ...sampleSnapshot().lighthouse, lcpMs: 4300, fcpMs: 1500 },
    });
    const curr = sampleSnapshot({
      crux: { lcpMs: 4300, fcpMs: 1500, inpMs: 149, cls: 0, ttfbMs: 400, overallCategory: 'SLOW' },
    });
    const md = renderMarkdownReport(curr, [prev]);
    expect(md).toContain('<!-- perf-ci-report -->');
    expect(md).toContain('-3180 ms');
    expect(md).toContain('**LCP element:**');
    expect(md).toContain('Field CrUX');
    expect(md).toContain('xychart-beta');
  });
});
