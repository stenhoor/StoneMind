import type { OntologyDocument, StyleDimension } from "@stonemind/domain";
import ontologyJson from "./ontology.json" with { type: "json" };

/**
 * The Go Ontology as shipped. `src/ontology.json` is the data (an open-format artifact usable on its own); this is
 * the same document typed. The tests validate it, so the cast is checked, not trusted.
 */
export const ONTOLOGY = ontologyJson as unknown as OntologyDocument;

/** The style dimensions, in the order the ontology document lists them. */
export const STYLE_DIMENSIONS: readonly StyleDimension[] = ONTOLOGY.styleDimensions;
