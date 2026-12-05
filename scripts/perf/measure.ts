import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import {
  aggregateLighthouseRuns,
  appendHistory,
  evaluateBudgets,
  measureBundle,
  parseCruxFromPsi,
  parseLighthouseReport,
  renderMarkdownReport,
  type CruxMetrics,
  type LighthouseMetrics,
  type PerfSnapshot,
} from './report';

interface CliArgs {
  distDir: string;
  outDir: string;
  runs: number;
  port: number;
  historyPath: string | null;
  fetchCrux: boolean;
  noFail: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    distDir: 'dist',
    outDir: 'perf-out',
    runs: 3,
    port: 4173,
    historyPath: null,
    fetchCrux: false,
    noFail: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dist' && argv[i + 1]) args.distDir = argv[++i];
    else if (arg === '--out' && argv[i + 1]) args.outDir = argv[++i];
    else if (arg === '--runs' && argv[i + 1]) args.runs = Math.max(1, Number.parseInt(argv[++i], 10) || 3);
    else if (arg === '--port' && argv[i + 1]) args.port = Number.parseInt(argv[++i], 10) || 4173;
    else if (arg === '--history' && argv[i + 1]) args.historyPath = argv[++i];
    else if (arg === '--crux') args.fetchCrux = true;
    else if (arg === '--no-fail') args.noFail = true;
  }
  return args;
}

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await Bun.sleep(250);
  }
  throw new Error(`Preview server at ${url} did not become ready within ${timeoutMs} ms`);
}

async function gitSha(): Promise<string> {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    const out = await Bun.$`git rev-parse HEAD`.quiet().text();
    return out.trim() || 'local';
  } catch {
    return 'local';
  }
}

async function fetchLiveCrux(siteUrl: string): Promise<CruxMetrics | undefined> {
  const apiUrl = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  apiUrl.searchParams.set('url', siteUrl);
  apiUrl.searchParams.set('strategy', 'mobile');
  apiUrl.searchParams.set('category', 'performance');
  if (process.env.PAGESPEED_API_KEY) {
    apiUrl.searchParams.set('key', process.env.PAGESPEED_API_KEY);
  }

  try {
    const res = await fetch(apiUrl, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) {
      console.warn(`CrUX PSI fetch skipped (HTTP ${res.status})`);
      return undefined;
    }
    const json = (await res.json()) as Record<string, unknown>;
    return parseCruxFromPsi(json);
  } catch (error) {
    console.warn(`CrUX PSI fetch skipped: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}

async function runSingleLighthouse(url: string, outPrefix: string): Promise<LighthouseMetrics> {
  const chromeFlags = '--headless=new --no-sandbox --disable-dev-shm-usage --lang=zh-TW';
  const proc = Bun.spawn(
    [
      'npx',
      '--yes',
      'lighthouse@12',
      url,
      '--only-categories=performance',
      '--form-factor=mobile',
      '--screenEmulation.mobile=true',
      // Use real DevTools 4G + 4x CPU throttling instead of Lantern's unthrottled localhost
      // simulation, which otherwise races lazy MapLibre chunks against initial paint on 127.0.0.1.
      '--throttling-method=devtools',
      '--output=json',
      '--output=html',
      `--output-path=${outPrefix}`,
      `--chrome-flags=${chromeFlags}`,
      '--quiet',
    ],
    {
      stdout: 'pipe',
      stderr: 'pipe',
      env: process.env,
    },
  );

  const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  if (exitCode !== 0) {
    throw new Error(`Lighthouse exited with code ${exitCode}:\n${stderr.slice(-1500)}`);
  }

  const lhr = (await Bun.file(`${outPrefix}.report.json`).json()) as Record<string, unknown>;
  return parseLighthouseReport(lhr);
}

async function loadHistory(path: string | null): Promise<PerfSnapshot[]> {
  if (!path) return [];
  const file = Bun.file(path);
  if (!(await file.exists())) return [];
  try {
    const parsed = await file.json();
    return Array.isArray(parsed) ? (parsed as PerfSnapshot[]) : [];
  } catch {
    return [];
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!(await Bun.file(join(args.distDir, 'index.html')).exists())) {
    throw new Error(`Missing ${args.distDir}/index.html. Run vite build first.`);
  }

  await mkdir(args.outDir, { recursive: true });
  const runsDir = join(args.outDir, 'runs');
  await mkdir(runsDir, { recursive: true });

  console.log(`Measuring bundle sizes in ${args.distDir}...`);
  const bundle = await measureBundle(args.distDir);

  const url = `http://127.0.0.1:${args.port}/`;
  console.log(`Starting preview server at ${url}...`);
  const preview = Bun.spawn(
    ['bun', 'run', 'preview', '--', '--host', '127.0.0.1', '--port', String(args.port), '--strictPort'],
    { stdout: 'ignore', stderr: 'pipe' },
  );

  const runResults: LighthouseMetrics[] = [];
  try {
    await waitForServer(url);
    for (let i = 0; i < args.runs; i++) {
      console.log(`Running Lighthouse mobile (${i + 1}/${args.runs})...`);
      const prefix = join(runsDir, `run-${i + 1}`);
      const result = await runSingleLighthouse(url, prefix);
      console.log(
        `  Run ${i + 1}: score=${result.score}, FCP=${result.fcpMs}ms, LCP=${result.lcpMs}ms, CLS=${result.cls}, TBT=${result.tbtMs}ms`,
      );
      runResults.push(result);
    }
  } finally {
    preview.kill();
    await preview.exited.catch(() => {});
  }

  const { metrics: lighthouse, representativeIndex } = aggregateLighthouseRuns(runResults);
  const repPrefix = join(runsDir, `run-${representativeIndex + 1}`);
  await Bun.write(join(args.outDir, 'lighthouse.report.json'), Bun.file(`${repPrefix}.report.json`));
  await Bun.write(join(args.outDir, 'lighthouse.report.html'), Bun.file(`${repPrefix}.report.html`));
  await rm(runsDir, { recursive: true, force: true });

  const crux = args.fetchCrux ? await fetchLiveCrux('https://garbage.yukai.dev/') : undefined;
  const sha = await gitSha();
  const snapshot: PerfSnapshot = {
    date: new Date().toISOString(),
    sha,
    shortSha: sha.slice(0, 7),
    trigger: process.env.GITHUB_EVENT_NAME ?? 'local',
    bundle,
    lighthouse,
    ...(crux ? { crux } : {}),
  };

  const history = await loadHistory(args.historyPath);
  const updatedHistory = appendHistory(history, snapshot);
  const markdown = renderMarkdownReport(snapshot, history, { runs: args.runs });

  await Bun.write(join(args.outDir, 'snapshot.json'), `${JSON.stringify(snapshot, null, 2)}\n`);
  await Bun.write(join(args.outDir, 'history.json'), `${JSON.stringify(updatedHistory, null, 2)}\n`);
  await Bun.write(join(args.outDir, 'summary.md'), `${markdown}\n`);

  console.log(`\n${markdown}`);

  const failures = evaluateBudgets(snapshot).filter(b => !b.passed);
  if (failures.length > 0 && !args.noFail) {
    console.error(`\nPerformance budget failed (${failures.length} violation(s)).`);
    process.exit(1);
  }
}

if (import.meta.main) {
  await main();
}
