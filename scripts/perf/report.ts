import { gzipSync } from 'node:zlib';

export interface BundleMetrics {
  /** Entry + modulepreload JS files referenced by dist/index.html */
  initialJsBytes: number;
  initialJsGzipBytes: number;
  /** Render-blocking CSS stylesheets referenced by dist/index.html */
  initialCssBytes: number;
  initialCssGzipBytes: number;
  /** Lazy-loaded Map chunk (tracked for visibility, not gated as initial load) */
  mapChunkGzipBytes: number;
  mapCssGzipBytes: number;
  /** MapLibre web worker (loaded lazily by MapLibre) */
  workerBytes: number;
  initialJsFiles: string[];
  initialCssFiles: string[];
}

export interface LighthouseMetrics {
  /** Performance score 0–100 */
  score: number;
  fcpMs: number;
  lcpMs: number;
  cls: number;
  tbtMs: number;
  speedIndexMs: number;
  /** HTML snippet or label of the detected LCP element */
  lcpElement: string | null;
}

export interface CruxMetrics {
  /** 28-day mobile p75 field metrics from PageSpeed Insights / CrUX */
  lcpMs: number | null;
  fcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
  ttfbMs: number | null;
  overallCategory: string | null;
}

export interface PerfSnapshot {
  date: string;
  sha: string;
  shortSha: string;
  trigger: string;
  bundle: BundleMetrics;
  lighthouse: LighthouseMetrics;
  crux?: CruxMetrics;
}

export interface BudgetCheck {
  metric: string;
  actual: number;
  limit: number;
  unit: 'kb' | 'ms' | 'score' | 'cls';
  passed: boolean;
}

export const PERF_BUDGETS = {
  initialJsGzipBytes: 160 * 1024,
  initialCssGzipBytes: 18 * 1024,
  fcpMs: 1800,
  lcpMs: 2500,
  cls: 0.1,
} as const;

export const MAX_HISTORY_ENTRIES = 200;

export const PR_COMMENT_MARKER = '<!-- perf-ci-report -->';

/** Extract root-relative initial JS (entry + modulepreload) and CSS hrefs from built index.html. */
export function parseInitialAssets(indexHtml: string): { js: string[]; css: string[] } {
  const js = new Set<string>();
  const css = new Set<string>();

  for (const match of indexHtml.matchAll(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["'](\/assets\/[^"']+\.js)["']/gi)) {
    js.add(match[1]);
  }
  for (const match of indexHtml.matchAll(/<link\b[^>]*\brel=["']modulepreload["'][^>]*\bhref=["'](\/assets\/[^"']+\.js)["']/gi)) {
    js.add(match[1]);
  }
  for (const match of indexHtml.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["'](\/assets\/[^"']+\.css)["']/gi)) {
    css.add(match[1]);
  }

  return { js: [...js].sort(), css: [...css].sort() };
}

/** Measure initial and lazy bundle sizes from a built dist directory. */
export async function measureBundle(distDir: string): Promise<BundleMetrics> {
  const indexHtml = await Bun.file(`${distDir}/index.html`).text();
  const { js, css } = parseInitialAssets(indexHtml);

  const measureFile = async (relPath: string) => {
    const bytes = new Uint8Array(await Bun.file(`${distDir}${relPath}`).arrayBuffer());
    return { raw: bytes.byteLength, gzip: gzipSync(bytes).byteLength };
  };

  let initialJsBytes = 0;
  let initialJsGzipBytes = 0;
  for (const file of js) {
    const { raw, gzip } = await measureFile(file);
    initialJsBytes += raw;
    initialJsGzipBytes += gzip;
  }

  let initialCssBytes = 0;
  let initialCssGzipBytes = 0;
  for (const file of css) {
    const { raw, gzip } = await measureFile(file);
    initialCssBytes += raw;
    initialCssGzipBytes += gzip;
  }

  // Track lazy MapLibre chunks for visibility without counting them against initial load
  const assetsGlob = new Bun.Glob('*');
  let mapChunkGzipBytes = 0;
  let mapCssGzipBytes = 0;
  let workerBytes = 0;
  for await (const name of assetsGlob.scan(`${distDir}/assets`)) {
    if (/^Map-.*\.js$/.test(name)) {
      mapChunkGzipBytes += (await measureFile(`/assets/${name}`)).gzip;
    } else if (/^Map-.*\.css$/.test(name)) {
      mapCssGzipBytes += (await measureFile(`/assets/${name}`)).gzip;
    } else if (/^maplibre-gl-worker-.*\.js$/.test(name)) {
      workerBytes += (await measureFile(`/assets/${name}`)).raw;
    }
  }

  return {
    initialJsBytes,
    initialJsGzipBytes,
    initialCssBytes,
    initialCssGzipBytes,
    mapChunkGzipBytes,
    mapCssGzipBytes,
    workerBytes,
    initialJsFiles: js,
    initialCssFiles: css,
  };
}

/** Pick the median value from a non-empty list of numbers. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('median requires at least one value');
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Aggregate multiple Lighthouse runs by median, returning the index of the run closest to median LCP. */
export function aggregateLighthouseRuns(runs: readonly LighthouseMetrics[]): {
  metrics: LighthouseMetrics;
  representativeIndex: number;
} {
  if (runs.length === 0) throw new Error('At least one Lighthouse run is required');

  const lcpMedian = median(runs.map(r => r.lcpMs));
  let representativeIndex = 0;
  let bestDiff = Infinity;
  runs.forEach((run, index) => {
    const diff = Math.abs(run.lcpMs - lcpMedian);
    if (diff < bestDiff) {
      bestDiff = diff;
      representativeIndex = index;
    }
  });

  return {
    representativeIndex,
    metrics: {
      score: Math.round(median(runs.map(r => r.score))),
      fcpMs: Math.round(median(runs.map(r => r.fcpMs))),
      lcpMs: Math.round(lcpMedian),
      cls: Number(median(runs.map(r => r.cls)).toFixed(4)),
      tbtMs: Math.round(median(runs.map(r => r.tbtMs))),
      speedIndexMs: Math.round(median(runs.map(r => r.speedIndexMs))),
      lcpElement: runs[representativeIndex].lcpElement,
    },
  };
}

/** Parse a Lighthouse JSON report object into our compact LighthouseMetrics shape. */
export function parseLighthouseReport(lhr: Record<string, unknown>): LighthouseMetrics {
  const categories = lhr.categories as Record<string, { score?: number | null }> | undefined;
  const audits = lhr.audits as Record<
    string,
    { numericValue?: number; details?: { items?: Array<{ node?: { snippet?: string; nodeLabel?: string }; items?: Array<{ node?: { snippet?: string; nodeLabel?: string } }> }> } }
  > | undefined;

  const num = (id: string) => audits?.[id]?.numericValue ?? 0;

  let lcpElement: string | null = null;
  const lcpItems = audits?.['largest-contentful-paint-element']?.details?.items;
  if (Array.isArray(lcpItems)) {
    for (const item of lcpItems) {
      const direct = item?.node?.snippet || item?.node?.nodeLabel;
      if (direct) {
        lcpElement = direct;
        break;
      }
      const nested = item?.items?.[0]?.node?.snippet || item?.items?.[0]?.node?.nodeLabel;
      if (nested) {
        lcpElement = nested;
        break;
      }
    }
  }

  return {
    score: Math.round((categories?.performance?.score ?? 0) * 100),
    fcpMs: Math.round(num('first-contentful-paint')),
    lcpMs: Math.round(num('largest-contentful-paint')),
    cls: Number(num('cumulative-layout-shift').toFixed(4)),
    tbtMs: Math.round(num('total-blocking-time')),
    speedIndexMs: Math.round(num('speed-index')),
    lcpElement: lcpElement ? lcpElement.replace(/\s+/g, ' ').slice(0, 140) : null,
  };
}

/** Parse mobile field metrics (28-day p75) from a PageSpeed Insights API v5 response. */
export function parseCruxFromPsi(psi: Record<string, unknown>): CruxMetrics | undefined {
  const exp = psi.loadingExperience as
    | {
        overall_category?: string;
        metrics?: Record<string, { percentile?: number }>;
      }
    | undefined;
  if (!exp?.metrics) return undefined;

  const p = (key: string) => {
    const val = exp.metrics?.[key]?.percentile;
    return typeof val === 'number' ? val : null;
  };
  const clsRaw = p('CUMULATIVE_LAYOUT_SHIFT_SCORE');

  return {
    lcpMs: p('LARGEST_CONTENTFUL_PAINT_MS'),
    fcpMs: p('FIRST_CONTENTFUL_PAINT_MS'),
    inpMs: p('INTERACTION_TO_NEXT_PAINT'),
    cls: clsRaw !== null ? Number((clsRaw / 100).toFixed(2)) : null,
    ttfbMs: p('EXPERIMENTAL_TIME_TO_FIRST_BYTE'),
    overallCategory: exp.overall_category ?? null,
  };
}

export function evaluateBudgets(snapshot: PerfSnapshot): BudgetCheck[] {
  return [
    {
      metric: 'Initial JS (gzip)',
      actual: Number((snapshot.bundle.initialJsGzipBytes / 1024).toFixed(1)),
      limit: Math.round(PERF_BUDGETS.initialJsGzipBytes / 1024),
      unit: 'kb',
      passed: snapshot.bundle.initialJsGzipBytes <= PERF_BUDGETS.initialJsGzipBytes,
    },
    {
      metric: 'Initial CSS (gzip)',
      actual: Number((snapshot.bundle.initialCssGzipBytes / 1024).toFixed(1)),
      limit: Math.round(PERF_BUDGETS.initialCssGzipBytes / 1024),
      unit: 'kb',
      passed: snapshot.bundle.initialCssGzipBytes <= PERF_BUDGETS.initialCssGzipBytes,
    },
    {
      metric: 'Mobile FCP (lab)',
      actual: snapshot.lighthouse.fcpMs,
      limit: PERF_BUDGETS.fcpMs,
      unit: 'ms',
      passed: snapshot.lighthouse.fcpMs <= PERF_BUDGETS.fcpMs,
    },
    {
      metric: 'Mobile LCP (lab)',
      actual: snapshot.lighthouse.lcpMs,
      limit: PERF_BUDGETS.lcpMs,
      unit: 'ms',
      passed: snapshot.lighthouse.lcpMs <= PERF_BUDGETS.lcpMs,
    },
    {
      metric: 'Mobile CLS (lab)',
      actual: snapshot.lighthouse.cls,
      limit: PERF_BUDGETS.cls,
      unit: 'cls',
      passed: snapshot.lighthouse.cls <= PERF_BUDGETS.cls,
    },
  ];
}

/**
 * Append a new snapshot to history, replacing an existing entry if the same commit SHA
 * was already recorded on the same UTC date (e.g. re-run), and capping length.
 */
export function appendHistory(history: readonly PerfSnapshot[], entry: PerfSnapshot, maxEntries = MAX_HISTORY_ENTRIES): PerfSnapshot[] {
  const day = entry.date.slice(0, 10);
  const filtered = history.filter(item => !(item.sha === entry.sha && item.date.slice(0, 10) === day));
  const next = [...filtered, entry];
  return next.length > maxEntries ? next.slice(next.length - maxEntries) : next;
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDelta(current: number, previous: number | undefined, unit: 'kb' | 'ms' | 'cls' | 'score'): string {
  if (previous === undefined) return '—';
  const diff = current - previous;
  if (Math.abs(diff) < 0.0001) return '0';
  const sign = diff > 0 ? '+' : '';
  if (unit === 'kb') return `${sign}${(diff / 1024).toFixed(1)} KB`;
  if (unit === 'ms') return `${sign}${Math.round(diff)} ms`;
  if (unit === 'cls') return `${sign}${diff.toFixed(4)}`;
  return `${sign}${Math.round(diff)}`;
}

function formatBudgetValue(value: number, unit: BudgetCheck['unit']): string {
  if (unit === 'kb') return `${value} KB`;
  if (unit === 'ms') return `${value} ms`;
  if (unit === 'cls') return `${value}`;
  return `${value}`;
}

/** Render a GitHub Markdown summary (for Step Summary and PR comments) including a Mermaid trend chart. */
export function renderMarkdownReport(
  current: PerfSnapshot,
  history: readonly PerfSnapshot[],
  options: { includeTrend?: boolean; runs?: number } = {},
): string {
  const { includeTrend = true, runs } = options;
  const baseline = history.length > 0 ? history[history.length - 1] : undefined;
  const budgets = evaluateBudgets(current);
  const allPassed = budgets.every(b => b.passed);

  const lines: string[] = [
    PR_COMMENT_MARKER,
    `## ${allPassed ? '✅' : '❌'} Mobile Performance Report (\`${current.shortSha}\`)`,
    '',
    baseline
      ? `Compared against \`main\` baseline \`${baseline.shortSha}\` (${baseline.date.slice(0, 10)}).`
      : 'No prior `main` baseline recorded yet.',
    '',
    `### Lab Web Vitals (Lighthouse Mobile${runs && runs > 1 ? `, median of ${runs} runs` : ''})`,
    '',
    '| Metric | Current | Delta vs `main` | Budget | Status |',
    '| --- | ---: | ---: | ---: | :---: |',
    `| Performance Score | **${current.lighthouse.score}** | ${formatDelta(current.lighthouse.score, baseline?.lighthouse.score, 'score')} | — | — |`,
    `| FCP | **${current.lighthouse.fcpMs} ms** | ${formatDelta(current.lighthouse.fcpMs, baseline?.lighthouse.fcpMs, 'ms')} | ≤ ${PERF_BUDGETS.fcpMs} ms | ${current.lighthouse.fcpMs <= PERF_BUDGETS.fcpMs ? '✅' : '❌'} |`,
    `| LCP | **${current.lighthouse.lcpMs} ms** | ${formatDelta(current.lighthouse.lcpMs, baseline?.lighthouse.lcpMs, 'ms')} | ≤ ${PERF_BUDGETS.lcpMs} ms | ${current.lighthouse.lcpMs <= PERF_BUDGETS.lcpMs ? '✅' : '❌'} |`,
    `| CLS | **${current.lighthouse.cls}** | ${formatDelta(current.lighthouse.cls, baseline?.lighthouse.cls, 'cls')} | ≤ ${PERF_BUDGETS.cls} | ${current.lighthouse.cls <= PERF_BUDGETS.cls ? '✅' : '❌'} |`,
    `| TBT | ${current.lighthouse.tbtMs} ms | ${formatDelta(current.lighthouse.tbtMs, baseline?.lighthouse.tbtMs, 'ms')} | — | — |`,
    `| Speed Index | ${current.lighthouse.speedIndexMs} ms | ${formatDelta(current.lighthouse.speedIndexMs, baseline?.lighthouse.speedIndexMs, 'ms')} | — | — |`,
    '',
  ];

  if (current.lighthouse.lcpElement) {
    lines.push(`**LCP element:** \`${current.lighthouse.lcpElement.replace(/`/g, "'")}\``, '');
  }

  lines.push(
    '### Initial Load Bundle',
    '',
    '| Asset Group | Current (gzip) | Delta vs `main` | Budget | Status |',
    '| --- | ---: | ---: | ---: | :---: |',
    `| Initial JS | **${formatKb(current.bundle.initialJsGzipBytes)}** | ${formatDelta(current.bundle.initialJsGzipBytes, baseline?.bundle.initialJsGzipBytes, 'kb')} | ≤ ${Math.round(PERF_BUDGETS.initialJsGzipBytes / 1024)} KB | ${current.bundle.initialJsGzipBytes <= PERF_BUDGETS.initialJsGzipBytes ? '✅' : '❌'} |`,
    `| Initial CSS | **${formatKb(current.bundle.initialCssGzipBytes)}** | ${formatDelta(current.bundle.initialCssGzipBytes, baseline?.bundle.initialCssGzipBytes, 'kb')} | ≤ ${Math.round(PERF_BUDGETS.initialCssGzipBytes / 1024)} KB | ${current.bundle.initialCssGzipBytes <= PERF_BUDGETS.initialCssGzipBytes ? '✅' : '❌'} |`,
    `| Lazy Map JS | ${formatKb(current.bundle.mapChunkGzipBytes)} | ${formatDelta(current.bundle.mapChunkGzipBytes, baseline?.bundle.mapChunkGzipBytes, 'kb')} | — | — |`,
    `| Lazy Map CSS | ${formatKb(current.bundle.mapCssGzipBytes)} | ${formatDelta(current.bundle.mapCssGzipBytes, baseline?.bundle.mapCssGzipBytes, 'kb')} | — | — |`,
    '',
  );

  if (current.crux && (current.crux.lcpMs !== null || current.crux.fcpMs !== null)) {
    lines.push(
      `### Field CrUX (28-day Mobile p75${current.crux.overallCategory ? ` — ${current.crux.overallCategory}` : ''})`,
      '',
      '| LCP | FCP | INP | CLS | TTFB |',
      '| ---: | ---: | ---: | ---: | ---: |',
      `| ${current.crux.lcpMs !== null ? `${current.crux.lcpMs} ms` : '—'} | ${current.crux.fcpMs !== null ? `${current.crux.fcpMs} ms` : '—'} | ${current.crux.inpMs !== null ? `${current.crux.inpMs} ms` : '—'} | ${current.crux.cls !== null ? `${current.crux.cls}` : '—'} | ${current.crux.ttfbMs !== null ? `${current.crux.ttfbMs} ms` : '—'} |`,
      '',
    );
  }

  const failed = budgets.filter(b => !b.passed);
  if (failed.length > 0) {
    lines.push(
      '### Budget Violations',
      '',
      ...failed.map(b => `- ❌ **${b.metric}**: ${formatBudgetValue(b.actual, b.unit)} exceeds limit of ${formatBudgetValue(b.limit, b.unit)}`),
      '',
    );
  }

  const series = appendHistory(history, current);
  if (includeTrend && series.length >= 2) {
    const recent = series.slice(-20);
    const labels = recent.map(item => `"${item.date.slice(5, 10)}"`).join(', ');
    const lcps = recent.map(item => item.lighthouse.lcpMs).join(', ');
    const fcps = recent.map(item => item.lighthouse.fcpMs).join(', ');
    const maxMs = Math.max(2500, ...recent.map(item => item.lighthouse.lcpMs)) + 300;

    lines.push(
      '### Trend Over Time (last 20 runs)',
      '',
      '```mermaid',
      'xychart-beta',
      '    title "Mobile Lab LCP & FCP (ms)"',
      `    x-axis [${labels}]`,
      `    y-axis "ms" 0 --> ${Math.ceil(maxMs / 500) * 500}`,
      `    line [${lcps}]`,
      `    line [${fcps}]`,
      '```',
      '',
      '| Date | Commit | Score | FCP | LCP | CLS | Init JS (gz) | CrUX LCP |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...[...recent].reverse().slice(0, 10).map(item =>
        `| ${item.date.slice(0, 10)} | \`${item.shortSha}\` | ${item.lighthouse.score} | ${item.lighthouse.fcpMs} ms | ${item.lighthouse.lcpMs} ms | ${item.lighthouse.cls} | ${formatKb(item.bundle.initialJsGzipBytes)} | ${item.crux?.lcpMs != null ? `${item.crux.lcpMs} ms` : '—'} |`,
      ),
      '',
    );
  }

  return lines.join('\n');
}
