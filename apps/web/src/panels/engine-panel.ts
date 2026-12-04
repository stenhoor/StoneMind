// What the panels that use the workspace's engine share (the analysis panel, step 6, and the territory panel, step 7):
// the engine host, the workspace's game followed as it changes, whether the panel can be seen, and why the engine
// can't be used now. A panel searches only while it can be seen: not closed, behind another tab, or in a workspace
// not shown.
import type { AnalysisEngine } from '@stonemind/engine';
import type { GameSession } from '@stonemind/session';
import type { EngineHostClient } from '../engines/client.js';
import type { EngineStatus } from '../engines/protocol.js';

/** Where a panel finds the game and the engine. */
export interface EngineSource extends EventTarget {
  readonly gameSession: GameSession | null;
  /** The workspace's engine; null with none. */
  readonly engineId: string | null;
  /** The engine's name, for what the panel says; null with none. */
  readonly engineText: string | null;
}

export interface EnginePanelOptions {
  /** The engine host. */
  readonly client: () => Promise<EngineHostClient>;
  /** What the panel says before there is a game. */
  readonly empty: string;
}

export abstract class EnginePanel<S extends EngineSource = EngineSource> {
  readonly element: HTMLElement;
  protected readonly source: S;
  #empty: string;
  #client: EngineHostClient | null = null;
  #clientError: string | null = null;
  #session: GameSession | null | undefined = undefined;
  #unwatch: (() => void) | null = null;
  #visible = false;
  #observer: IntersectionObserver;
  #disposed = false;

  constructor(element: HTMLElement, source: S, options: EnginePanelOptions) {
    this.element = element;
    this.source = source;
    this.#empty = options.empty;
    source.addEventListener('change', this.#bind);
    void options.client().then(
      (client) => {
        if (this.#disposed) return;
        this.#client = client;
        // An engine started or stopped.
        client.addEventListener('status', this.#bind);
        this.#bind();
      },
      (e: unknown) => {
        this.#clientError = e instanceof Error ? e.message : String(e);
        this.update();
      },
    );
    this.#observer = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible === this.#visible) return;
      this.#visible = visible;
      this.update();
    });
    this.#observer.observe(element);
  }

  /** Follows the workspace's game; called by the subclass once it is built. */
  protected start(): void {
    this.#bind();
  }

  /** The game shown; null before there is one. */
  protected get session(): GameSession | null {
    return this.#session ?? null;
  }

  /** Whether some of the panel is on screen. */
  protected get visible(): boolean {
    return this.#visible;
  }

  /** The panel has left the workspace (closed): its search stops, and what it drew on the board goes. */
  leave(): void {
    this.#visible = false;
    this.update();
  }

  dispose(): void {
    this.#disposed = true;
    this.#client?.removeEventListener('status', this.#bind);
    this.leave();
    this.#observer.disconnect();
    this.#unwatch?.();
    this.source.removeEventListener('change', this.#bind);
  }

  /** The game, the engines or what can be seen have changed: the panel starts, restarts or stops its search. */
  protected abstract update(): void;

  /** A different game: what the panel drew for the last one is forgotten. */
  protected sessionChanged(): void {}

  #bind = (): void => {
    const session = this.source.gameSession;
    if (session !== this.#session) {
      this.#unwatch?.();
      this.#unwatch = null;
      this.#session = session;
      this.sessionChanged();
      if (session) {
        const changed = () => this.update();
        for (const type of ['current', 'tree', 'hold']) session.addEventListener(type, changed);
        this.#unwatch = () => {
          for (const type of ['current', 'tree', 'hold']) session.removeEventListener(type, changed);
        };
      }
    }
    this.update();
  };

  /** Why the engine can't be used now, or null if it can. */
  protected blocked(): string | null {
    const s = this.#session;
    if (!s) return this.#empty;
    if (s.holdAnalysis) return 'Analysis waits until the game ends.';
    if (this.#clientError) return `The engine host couldn’t be reached: ${this.#clientError}`;
    if (!this.#client) return 'Connecting to the engines…';
    const id = this.source.engineId;
    if (!id) return 'No engine is running. Start one in Engines, then choose it on the Layouts bar.';
    const status = this.#client.status.engines.find((e) => e.id === id);
    if (status?.state !== 'running') return `${this.source.engineText ?? id} isn’t running. Start it in Engines.`;
    return null;
  }

  /** The workspace's engine as the host has it, or null with none or before the host answers. */
  protected engineStatus(): EngineStatus | null {
    const id = this.source.engineId;
    return (id && this.#client?.status.engines.find((e) => e.id === id)) || null;
  }

  protected engine(): AnalysisEngine | null {
    const id = this.source.engineId;
    return this.#client && id ? this.#client.engine(id) : null;
  }
}
