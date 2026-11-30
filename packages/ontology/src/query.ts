import type {
  EdgeType,
  OntologyDocument,
  OntologyEdge,
  OntologyNode,
  OntologyNodeKind,
  StyleDimension,
  Term,
  TermLanguage,
} from "@stonemind/domain";
import { PARENT_LINK_TYPES, PARENT_LINK_WEIGHTS } from "./rules.js";
import type { ParentLinkType } from "./rules.js";

export interface ParentLink {
  parent: string;
  type: ParentLinkType;
  /** The edge's own weight, or the default for its type (see PARENT_LINK_WEIGHTS). */
  weight: number;
}

/**
 * In-memory queries over an ontology document. Callers use these named functions rather than reading `edges`
 * directly, so a graph-database implementation can replace this class later without changing them.
 * Only active records are returned unless a method says otherwise.
 */
export class OntologyIndex {
  readonly #nodes = new Map<string, OntologyNode>();
  readonly #termsById = new Map<string, Term>();
  readonly #from = new Map<string, OntologyEdge[]>();
  readonly #to = new Map<string, OntologyEdge[]>();
  readonly #styleDimensions = new Map<string, StyleDimension>();

  constructor(readonly doc: OntologyDocument) {
    for (const n of doc.nodes) this.#nodes.set(n.id, n);
    for (const t of doc.terms) this.#termsById.set(t.id, t);
    for (const d of doc.styleDimensions) this.#styleDimensions.set(d.id, d);
    for (const e of doc.edges) {
      if (e.status === "deprecated") continue;
      const out = this.#from.get(e.from) ?? [];
      out.push(e);
      this.#from.set(e.from, out);
      const into = this.#to.get(e.to) ?? [];
      into.push(e);
      this.#to.set(e.to, into);
    }
  }

  /** A node of any status (so deprecated ids can still be looked up). */
  node(id: string): OntologyNode | undefined {
    return this.#nodes.get(id);
  }

  nodes(kind?: OntologyNodeKind): OntologyNode[] {
    return this.doc.nodes.filter((n) => n.status !== "deprecated" && (kind === undefined || n.kind === kind));
  }

  styleDimension(id: string): StyleDimension | undefined {
    return this.#styleDimensions.get(id);
  }

  edgesFrom(id: string, ...types: EdgeType[]): OntologyEdge[] {
    return (this.#from.get(id) ?? []).filter((e) => types.length === 0 || types.includes(e.type));
  }

  edgesTo(id: string, ...types: EdgeType[]): OntologyEdge[] {
    return (this.#to.get(id) ?? []).filter((e) => types.length === 0 || types.includes(e.type));
  }

  /** The nodes a node draws its starting estimate from, with the weight of each link. */
  parentsOf(id: string): ParentLink[] {
    return this.edgesFrom(id, ...PARENT_LINK_TYPES).map((e) => {
      const type = e.type as ParentLinkType;
      return { parent: e.to, type, weight: e.weight ?? PARENT_LINK_WEIGHTS[type] };
    });
  }

  /** Nodes that draw on this one through IS_A, PART_OF or APPLIED_IN (all of them, or only the types given). */
  childrenOf(id: string, ...types: ParentLinkType[]): string[] {
    const wanted = types.length === 0 ? PARENT_LINK_TYPES : types;
    return this.edgesTo(id, ...wanted).map((e) => e.from);
  }

  /** Everything above a node through IS_A and PART_OF (the hierarchy proper, not APPLIED_IN), nearest first. */
  ancestorsOf(id: string): string[] {
    const out: string[] = [];
    const seen = new Set<string>([id]);
    let frontier = [id];
    while (frontier.length > 0) {
      const next: string[] = [];
      for (const current of frontier) {
        for (const e of this.edgesFrom(current, "IS_A", "PART_OF")) {
          if (seen.has(e.to)) continue;
          seen.add(e.to);
          out.push(e.to);
          next.push(e.to);
        }
      }
      frontier = next;
    }
    return out;
  }

  /** Everything a node requires, to the depth given (default all), nearest first. Direct prerequisites only are stored. */
  prerequisitesOf(id: string, depth = Number.POSITIVE_INFINITY): string[] {
    const out: string[] = [];
    const seen = new Set<string>([id]);
    let frontier = [id];
    for (let level = 0; level < depth && frontier.length > 0; level++) {
      const next: string[] = [];
      for (const current of frontier) {
        for (const e of this.edgesFrom(current, "REQUIRES")) {
          if (seen.has(e.to)) continue;
          seen.add(e.to);
          out.push(e.to);
          next.push(e.to);
        }
      }
      frontier = next;
    }
    return out;
  }

  /** Terms that denote a node, in a language if given, preferred ones first. */
  termsOf(id: string, lang?: TermLanguage): Term[] {
    const found = this.edgesTo(id, "DENOTES")
      .map((e) => ({ term: this.#termsById.get(e.from), preferred: e.preferred === true }))
      .filter((x): x is { term: Term; preferred: boolean } => x.term !== undefined && (lang === undefined || x.term.lang === lang));
    return found.sort((a, b) => Number(b.preferred) - Number(a.preferred)).map((x) => x.term);
  }

  preferredTerm(id: string, lang: TermLanguage): Term | undefined {
    const first = this.edgesTo(id, "DENOTES").find((e) => e.preferred === true && this.#termsById.get(e.from)?.lang === lang);
    return first ? this.#termsById.get(first.from) : undefined;
  }

  /** The node's name in a language (English by default); falls back to English, then to the id. */
  name(id: string, lang: TermLanguage = "en"): string {
    return (this.preferredTerm(id, lang) ?? this.preferredTerm(id, "en"))?.written ?? this.#styleDimensions.get(id)?.name ?? id;
  }

  /** Every node a term (by id) can denote, with the sense each carries. */
  meaningsOf(termId: string): { node: string; sense?: string; preferred: boolean }[] {
    return this.edgesFrom(termId, "DENOTES").map((e) => ({
      node: e.to,
      preferred: e.preferred === true,
      ...(e.sense === undefined ? {} : { sense: e.sense }),
    }));
  }

  /**
   * Follows `replacedBy` from a possibly retired id to the active ids that took its place. An active id returns
   * itself; an id retired with no replacement returns an empty list; an unknown id returns undefined.
   */
  resolve(id: string): string[] | undefined {
    const known = this.#nodes.get(id);
    if (!known) return this.#styleDimensions.has(id) ? [id] : undefined;
    const out = new Set<string>();
    const seen = new Set<string>();
    const walk = (current: string): void => {
      if (seen.has(current)) return;
      seen.add(current);
      const node = this.#nodes.get(current);
      if (!node || node.status !== "deprecated") {
        out.add(current);
        return;
      }
      for (const next of node.replacedBy ?? []) walk(next);
    };
    walk(id);
    return [...out];
  }
}
