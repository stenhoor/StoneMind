/**
 * The game tree as an SGF file holds it: nodes with their properties, in file order, and each node's children (one
 * child continues the line; more than one are variations). Plain JSON data.
 *
 * Property values are kept as the file writes them, between the brackets with every escape still in place, so a file
 * read and written back loses nothing; `values.ts` decodes them by type, and encodes new ones. A property's id is its
 * FF[4] identifier (uppercase letters only).
 */
export interface SgfProperty {
  readonly id: string;
  /** Each value as written in the file, escapes included, without its brackets. */
  readonly values: readonly string[];
}

export interface SgfNode {
  readonly properties: readonly SgfProperty[];
  readonly children: readonly SgfNode[];
}

/** Every value a node gives for a property, in file order (a property given twice, as some files do, gives both). */
export function propertyValues(node: SgfNode, id: string): string[] {
  const out: string[] = [];
  for (const p of node.properties) if (p.id === id) out.push(...p.values);
  return out;
}

/** The first value a node gives for a property, as written, or undefined. */
export function propertyValue(node: SgfNode, id: string): string | undefined {
  for (const p of node.properties) if (p.id === id) return p.values[0];
  return undefined;
}

/** Whether a node has a property. */
export function hasProperty(node: SgfNode, id: string): boolean {
  return node.properties.some((p) => p.id === id);
}
