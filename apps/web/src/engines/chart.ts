// A small line chart of one measure over time, for the Engines app's performance section. Plain SVG, no library.
//
// One series per chart (the measures differ in scale, so each gets its own chart, side by side, never a second axis);
// the title names it, so there is no legend. The line is the brand's primary colour, which meets 3:1 against every
// theme's background (checked with the dataviz validator); grid and axis text use the text tokens. Hovering shows a
// crosshair and the value at that moment; a summary is given to screen readers, and the data can be read as a table.

export interface Point {
  /** Wall-clock time, ms since the epoch. */
  readonly t: number;
  /** null where the measure has no value then (no batches while the engine is idle): a gap in the line. */
  readonly v: number | null;
}

/** The time a chart spans; charts side by side are given the same one, so they line up. */
export interface Span {
  readonly t0: number;
  readonly t1: number;
}

const SVG = 'http://www.w3.org/2000/svg';
const HEIGHT = 150;
const PAD = { top: 10, right: 12, bottom: 22, left: 44 };

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** A round upper bound for the y-axis: 1, 2 or 5 times a power of ten, at or above the largest value. */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 5, 10]) if (m * p >= max) return m * p;
  return 10 * p;
}

const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

export function formatValue(v: number): string {
  return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
}

export class LineChart {
  readonly element: HTMLElement;
  #title: string;
  #points: readonly Point[] = [];
  #span: Span | null = null;
  #idle: string;
  #svg = svg('svg', { class: 'chart-svg', height: HEIGHT, role: 'img' });
  #readout = document.createElement('p');
  #table = document.createElement('table');
  #width = 320;

  /** @param idle What the readout says when the latest value is missing (e.g. "no network calls now"). */
  constructor(title: string, idle = 'nothing now') {
    this.#title = title;
    this.#idle = idle;
    const heading = document.createElement('h4');
    heading.className = 'chart-title';
    heading.textContent = title;
    this.#readout.className = 'chart-readout';
    this.#readout.setAttribute('aria-live', 'off');
    const details = document.createElement('details');
    details.className = 'chart-data';
    const summary = document.createElement('summary');
    summary.textContent = 'Data table';
    this.#table.className = 'chart-table';
    details.append(summary, this.#table);
    details.addEventListener('toggle', () => details.open && this.#renderTable());
    this.element = document.createElement('figure');
    this.element.className = 'chart';
    this.element.append(heading, this.#readout, this.#svg, details);
    this.#svg.addEventListener('pointermove', (e) => this.#hover(e));
    this.#svg.addEventListener('pointerleave', () => this.#hover(null));
    new ResizeObserver(() => {
      const w = Math.round(this.element.clientWidth);
      if (w && w !== this.#width) {
        this.#width = w;
        this.#render();
      }
    }).observe(this.element);
  }

  update(points: readonly Point[], span?: Span): void {
    this.#points = points;
    this.#span = span ?? null;
    this.#render();
    const details = this.element.querySelector('details');
    if (details?.open) this.#renderTable();
  }

  #values(): number[] {
    return this.#points.flatMap((p) => (p.v === null ? [] : [p.v]));
  }

  #summary(): string {
    const latest = this.#points.at(-1);
    const values = this.#values();
    const peak = values.length ? Math.max(...values) : null;
    const now = latest?.v === null || latest === undefined ? this.#idle : `${formatValue(latest.v)} now`;
    return `${now}${peak !== null ? ` · peak ${formatValue(peak)}` : ''}`;
  }

  #scales() {
    const pts = this.#points;
    const w = this.#width;
    const t0 = this.#span?.t0 ?? pts[0]?.t ?? 0;
    const t1 = this.#span?.t1 ?? pts.at(-1)?.t ?? 1;
    const span = Math.max(1000, t1 - t0);
    const top = niceMax(Math.max(...this.#values(), 0));
    const x = (t: number) => PAD.left + ((t - t0) / span) * (w - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - v / top) * (HEIGHT - PAD.top - PAD.bottom);
    return { x, y, top, t0, t1 };
  }

  #render(): void {
    const pts = this.#points;
    const w = this.#width;
    this.#svg.setAttribute('width', String(w));
    this.#svg.setAttribute('viewBox', `0 0 ${w} ${HEIGHT}`);
    this.#svg.replaceChildren();
    const latest = pts.at(-1);
    if (!latest) {
      this.#svg.setAttribute('aria-label', `${this.#title}: no data yet`);
      this.#readout.textContent = '—';
      return;
    }
    // With samples but no values yet (no network calls), the axes are still drawn over the same span as the others.
    const { x, y, top, t0, t1 } = this.#scales();
    // A recessive grid: zero, half and the top, labelled on the left.
    for (const v of [0, top / 2, top]) {
      this.#svg.append(svg('line', { class: 'chart-grid', x1: PAD.left, x2: w - PAD.right, y1: y(v), y2: y(v) }));
      const label = svg('text', { class: 'chart-axis', x: PAD.left - 6, y: y(v) + 4, 'text-anchor': 'end' });
      label.textContent = formatValue(v);
      this.#svg.append(label);
    }
    const span = Math.round((t1 - t0) / 1000);
    const ago = svg('text', { class: 'chart-axis', x: PAD.left, y: HEIGHT - 6 });
    ago.textContent = span >= 120 ? `${Math.round(span / 60)} min ago` : `${span} s ago`;
    const now = svg('text', { class: 'chart-axis', x: w - PAD.right, y: HEIGHT - 6, 'text-anchor': 'end' });
    now.textContent = 'now';
    this.#svg.append(ago, now);
    // A missing value breaks the line, so a gap shows where the measure had no value.
    let d = '';
    let pen = false;
    for (const p of pts) {
      if (p.v === null) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`;
      pen = true;
    }
    if (d) this.#svg.append(svg('path', { class: 'chart-line', d }));
    if (latest.v !== null) this.#svg.append(svg('circle', { class: 'chart-dot', cx: x(latest.t), cy: y(latest.v), r: 4 }));
    this.#svg.setAttribute('aria-label', `${this.#title} over the last ${span} seconds: ${this.#summary()}.`);
    this.#readout.textContent = this.#summary();
  }

  #hover(e: PointerEvent | null): void {
    this.#svg.querySelector('.chart-cross')?.remove();
    const pts = this.#points;
    const latest = pts.at(-1);
    if (!e || !latest) {
      if (latest) this.#readout.textContent = this.#summary();
      return;
    }
    const { x, y } = this.#scales();
    const box = this.#svg.getBoundingClientRect();
    const px = e.clientX - box.left;
    let near = pts[0] as Point;
    for (const p of pts) if (Math.abs(x(p.t) - px) < Math.abs(x(near.t) - px)) near = p;
    const g = svg('g', { class: 'chart-cross' });
    g.append(svg('line', { class: 'chart-crossline', x1: x(near.t), x2: x(near.t), y1: PAD.top, y2: HEIGHT - PAD.bottom }));
    if (near.v !== null) g.append(svg('circle', { class: 'chart-dot', cx: x(near.t), cy: y(near.v), r: 4 }));
    this.#svg.append(g);
    this.#readout.textContent = near.v === null ? `${this.#idle.replace(/ now$/, '')} at ${clock.format(near.t)}` : `${formatValue(near.v)} at ${clock.format(near.t)}`;
  }

  #renderTable(): void {
    const head = document.createElement('tr');
    for (const h of ['Time', this.#title]) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = h;
      head.append(th);
    }
    const rows = [...this.#points].reverse().slice(0, 120).map((p) => {
      const tr = document.createElement('tr');
      for (const c of [clock.format(p.t), p.v === null ? '—' : formatValue(p.v)]) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.append(td);
      }
      return tr;
    });
    const thead = document.createElement('thead');
    thead.append(head);
    const tbody = document.createElement('tbody');
    tbody.append(...rows);
    this.#table.replaceChildren(thead, tbody);
  }
}
