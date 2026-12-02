// The optional panels, made for a goban type (Milestone 5, steps 4 to 7): the desk makes them for each workspace, and a
// panel in a tab of its own (step 8) makes its own, on its copy of the workspace's session. Each type's panels differ
// only in their options: Review's tree and analysis choose moves, its territory counts a finished game, and each says
// what it waits for.
import { hostClient } from '../engines/client.js';
import type { GobanType, OptionalPanelName } from '../workspaces/presets.js';
import { AnalysisPanel, type AnalysisSource } from './analysis.js';
import { NotesPanel, type NotesSource } from './notes.js';
import { TerritoryPanel, type TerritorySource } from './territory.js';
import { TreePanel, type TreeSource } from './tree.js';

/** What a panel needs of its workspace: a workspace's session, or a tab's copy of it. */
export type PanelSource = TreeSource & NotesSource & AnalysisSource & TerritorySource;

/** A panel made: its element, and what lets it go. */
export interface MadePanel {
  readonly element: HTMLElement;
  /** It has left the workspace (closed): it stops its work and clears what it drew on the goban. */
  leave?(): void;
  dispose(): void;
}

/**
 * One of the optional panels for a goban type, on a source. Problems' panels are Review's, on the player's tries: the
 * tree shows them, and a move chosen there is shown.
 */
export function makePanel(name: OptionalPanelName, type: GobanType, source: PanelSource): MadePanel {
  const review = type !== 'play';
  const empty = (what: Record<GobanType, string>) => what[type];
  switch (name) {
    case 'tree':
      return new TreePanel(source, { choosable: review });
    case 'notes':
      return new NotesPanel(source, {
        empty: empty({ review: 'Open a game to write notes on its moves.', play: 'Start a game to write notes on its moves.', problems: 'Open a problem to write notes on your tries.' }),
      });
    case 'analysis':
      return new AnalysisPanel(source, {
        client: hostClient,
        empty: empty({ review: 'Open a game to analyse it.', play: 'Start a game: it is analysed when it ends.', problems: 'Open a problem to analyse it.' }),
        choosable: review,
      });
    case 'territory':
      return new TerritoryPanel(source, {
        client: hostClient,
        empty: empty({ review: 'Open a game to see who owns the board.', play: 'Start a game: its territory is shown when it ends.', problems: 'Open a problem to see who owns the board.' }),
        counts: review,
      });
  }
}
