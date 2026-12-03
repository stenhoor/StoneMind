// Run the WebGPU network on the golden positions in a browser and compare it with the reference forward pass and
// with native KataGo's outputs; optionally benchmark evaluations per second by batch size.
//
//   npm run build -w @stonemind/engine-webgpu
//   node packages/engine-webgpu/scripts/gpu-check.mjs [--bench [--batches 1,8,64]] [--tune] [--model <net.bin.gz> [--golden <goldens.json>]]
//   node packages/engine-webgpu/scripts/gpu-check.mjs --agreement [--visits 100,500] [--agreement-batches 16,64] [--every 5] [--model ...]
//   node packages/engine-webgpu/scripts/gpu-check.mjs --search [--live-visits 2000] [--review-moves 250] [--review-visits 100] [--model ...]
//   node packages/engine-webgpu/scripts/gpu-check.mjs --serve [--model ...] [--human-model <human net.bin.gz>] [--out report.json]
//     Serves the page to open in any browser. Each run's report is posted back and saved to --out
//     (default gpu-check-report.json in the current directory).
//     --human-model serves a second network, KataGo's human network, for the page's analysis benchmark
//     (window.runAnalysisBench; scripts/native-analysis-bench.mjs runs the same work on native KataGo).
//
// With --model, the slow TypeScript reference comparison is skipped unless --reference is given; the goldens decide.
//
// Without --serve it drives headless Chromium through Playwright (a devDependency of this package; install its browser
// once with `npx playwright install chromium`, or point STONEMIND_CHROMIUM at a Chromium executable). Extra Chromium
// flags can be passed with --chromium-args "...". Without --model it uses the test network (npm run fixtures).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const model = option('--model') ? resolve(option('--model')) : undefined;
const humanModel = option('--human-model') ? resolve(option('--human-model')) : undefined;
const golden = option('--golden') ? resolve(option('--golden')) : undefined;
for (const f of [model, humanModel, golden]) if (f && !existsSync(f)) throw new Error(`no such file: ${f}`);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.map': 'application/json' };
const out = resolve(option('--out') ?? 'gpu-check-report.json');
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (req.method === 'POST' && path === '/report') {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const report = JSON.parse(body);
      writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
      console.log(`Saved the report to ${out} (ok: ${report.ok}).`);
      res.writeHead(204).end();
    });
    return;
  }
  let file;
  if (path === '/model.bin.gz') file = model;
  else if (path === '/human.bin.gz') file = humanModel;
  else if (path === '/golden.json') file = golden;
  else {
    file = normalize(join(pkg, path));
    if (!file.startsWith(pkg)) file = undefined;
  }
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(Number(option('--port') ?? 0), '127.0.0.1', r));
const query = new URLSearchParams();
if (model) query.set('model', '/model.bin.gz');
if (humanModel) query.set('human', '/human.bin.gz');
if (golden) query.set('golden', '/golden.json');
else if (model) query.set('golden', '/none.json');
if (flag('--reference')) query.set('reference', '1');
if (option('--variants')) query.set('variants', option('--variants'));
if (option('--search-variant')) query.set('searchVariant', option('--search-variant'));
const url = `http://127.0.0.1:${server.address().port}/test/gpu/index.html${query.size ? `?${query}` : ''}`;

if (flag('--serve')) {
  console.log(`Serving the GPU check page at ${url}`);
  console.log(`Open it in a browser with WebGPU, then press a button. Reports are saved to ${out}. Ctrl+C stops the server.`);
} else {
  const { chromium } = await import('playwright');
  const extra = option('--chromium-args')?.split(' ').filter(Boolean) ?? [];
  const executablePath = process.env.STONEMIND_CHROMIUM;
  const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu', ...extra], ...(executablePath ? { executablePath } : {}) });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(`[page] ${e.message}`));
  await page.goto(url);
  const batches = option('--batches')?.split(',').map(Number);
  const tune = flag('--tune');
  const report = flag('--agreement')
    ? await page.evaluate((opts) => window.runAgreement(opts), {
        ...(option('--visits') ? { visits: option('--visits').split(',').map(Number) } : {}),
        ...(option('--every') ? { every: Number(option('--every')) } : {}),
        ...(option('--agreement-batches') ? { batches: option('--agreement-batches').split(',').map(Number) } : {}),
      })
    : flag('--search')
    ? await page.evaluate((opts) => window.runSearchBench(opts), {
        ...(option('--live-visits') ? { liveVisits: Number(option('--live-visits')) } : {}),
        ...(option('--review-moves') ? { reviewMoves: Number(option('--review-moves')) } : {}),
        ...(option('--review-visits') ? { reviewVisits: Number(option('--review-visits')) } : {}),
      })
    : await page.evaluate((opts) => window.runCheck(opts), {
        bench: flag('--bench') || tune,
        tune,
        ...(batches ? { batches } : tune ? { batches: [16, 64] } : {}),
      });
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  if (!report.ok) process.exitCode = 1;
}
