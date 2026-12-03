// What a failing browser test saw, printed with its failure, so a failure that happens only now and then (most of them
// in CI's WebKit, which doesn't run here) can be diagnosed from the run's log instead of guessed at.
//
// A witness watches every page of the browsers a test opens: console messages, uncaught errors, failed requests and
// those still unanswered,
// workers started and ended and their console (dedicated workers: Playwright doesn't show shared ones), crashes and closes, each with the seconds since the test started. When the test fails,
// it prints that log and each open page's address and text, before the browsers are closed. A test that passes prints
// nothing.
//
// It also keeps the browsers to the test server: every request elsewhere is refused at once, and noted, so tests
// depend on nothing outside this computer. The pages once linked a font stylesheet on the internet, and a page parses
// no further than the script after it until that answers: a slow answer left a page with no body, and the test waiting,
// until its time ran out. The fonts are now kept in @stonemind/brand.
//
//   const witness = new Witness();
//   afterEach((t) => witness.report(t));        // before the hook that closes the browsers
//   await witness.watch(context);               // each browser context a test opens, before it opens a page

const TEXT_LIMIT = 3000;
/** How long the report waits for a page's text: a page that hangs is reported as hanging. */
const TEXT_WAIT_MS = 3000;

export class Witness {
  #contexts = new Set();
  #log = [];
  /** Requests sent and not yet answered, with when they were sent. */
  #pending = new Map();
  #start = Date.now();

  /** Watches a browser context's pages, those open now and those to come, and keeps it local. Returns the context. */
  async watch(context) {
    await context.route(notLocal, (route) => this.#refuse(route));
    this.#contexts.add(context);
    for (const page of context.pages()) this.#watchPage(page);
    context.on('page', (page) => this.#watchPage(page));
    context.on('close', () => this.#note('context closed'));
    return context;
  }

  /** Watches one page, and keeps it local, for a test whose browser is shared between tests. Returns the page. */
  async watchPage(page) {
    await page.route(notLocal, (route) => this.#refuse(route));
    this.#contexts.add(page.context());
    this.#watchPage(page);
    return page;
  }

  /**
   * After each test: if it failed, prints what its pages saw. Either way, starts a fresh log for the next test.
   * @param {import('node:test').TestContext} t
   */
  async report(t) {
    const contexts = [...this.#contexts];
    const log = this.#log;
    const pending = [...this.#pending.values()];
    this.#contexts = new Set();
    this.#log = [];
    this.#pending = new Map();
    const started = this.#start;
    this.#start = Date.now();
    if (t.passed) return;
    const out = [`\n----- what the browser saw: ${t.name} -----`, ...log];
    for (const p of pending) out.push(`still waiting for an answer: ${p}`);
    for (const context of contexts) {
      for (const page of context.pages()) {
        out.push(`page ${page.url()} at ${seconds(started)}:`);
        out.push(indent(await pageText(page)));
      }
    }
    out.push('----- end -----\n');
    process.stderr.write(out.join('\n') + '\n');
  }

  #watchPage(page) {
    const where = () => shortUrl(page.url());
    this.#note(`page opened ${where()}`);
    page.on('console', (m) => !m.worker?.() && this.#note(`console.${m.type()} ${m.text()} (${where()})`));
    page.on('pageerror', (e) => this.#note(`page error ${e.stack ?? e} (${where()})`));
    page.on('request', (r) => this.#pending.set(r, `${shortUrl(r.url())} (sent at ${seconds(this.#start).trim()})`));
    page.on('requestfinished', (r) => this.#pending.delete(r));
    page.on('requestfailed', (r) => {
      this.#pending.delete(r);
      this.#note(`request failed ${shortUrl(r.url())}: ${r.failure()?.errorText ?? ''}`);
    });
    page.on('framenavigated', (f) => f === page.mainFrame() && this.#note(`navigated to ${where()}`));
    page.on('worker', (w) => {
      this.#note(`worker started ${shortUrl(w.url())}`);
      w.on('console', (m) => this.#note(`worker console.${m.type()} ${m.text()} (${shortUrl(w.url())})`));
      w.on('close', () => this.#note(`worker ended ${shortUrl(w.url())}`));
    });
    page.on('crash', () => this.#note(`page crashed (${where()})`));
    page.on('close', () => this.#note(`page closed (${where()})`));
  }

  #refuse(route) {
    this.#note(`refused ${route.request().url()} (not the test server)`);
    return route.abort('blockedbyclient');
  }

  #note(text) {
    this.#log.push(`${seconds(this.#start)} ${text}`);
  }
}

/** Whether a request goes anywhere but the test server (http on this computer) or a page's own data and blobs. */
const notLocal = (url) => !/^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/|data:|blob:)/.test(url.href);
const seconds = (since) => `${((Date.now() - since) / 1000).toFixed(1).padStart(6)}s`;
const shortUrl = (u) => u.replace(/^https?:\/\/(localhost|127\.0\.0\.1):\d+/, '');
const indent = (text) => text.split('\n').map((l) => `    ${l}`).join('\n');

/** The page's visible text, cut short; or why it couldn't be read. */
async function pageText(page) {
  let timer;
  const hung = new Promise((resolve) => (timer = setTimeout(() => resolve(`(the page didn't answer within ${TEXT_WAIT_MS / 1000} s)`), TEXT_WAIT_MS)));
  try {
    const text = await Promise.race([page.evaluate(() => document.body?.innerText ?? '(no body)').catch((e) => `(couldn't read the page: ${e.message})`), hung]);
    return text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT)}… (${text.length} characters)` : text;
  } finally {
    clearTimeout(timer);
  }
}
