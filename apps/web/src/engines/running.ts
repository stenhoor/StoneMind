// The engines running now, by the names the player gave them in Engines: the engines a workspace can play or analyse
// with.
import { loadDefinitions } from './app.js';
import type { EngineHostClient } from './client.js';

export interface RunningEngine {
  readonly id: string;
  readonly name: string;
  /** Whether it runs a human network beside its own, so it can give the moves a player of a rank would play. */
  readonly human: boolean;
}

/** The engines running now, in the host's order; none while the host can't be reached. */
export function runningEngines(client: EngineHostClient | null): RunningEngine[] {
  let status;
  try {
    status = client?.status;
  } catch {
    return [];
  }
  const names = new Map(loadDefinitions().map((d) => [d.id, d.name]));
  return (status?.engines ?? []).filter((e) => e.state === 'running').map((e) => ({ id: e.id, name: names.get(e.id) ?? e.id, human: !!e.humanModel }));
}

/** An engine's name in Engines, or its id. */
export function engineName(id: string): string {
  return loadDefinitions().find((d) => d.id === id)?.name ?? id;
}
