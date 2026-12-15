/** The kinds of entry in a novel's glossary and lore wiki. */
export const TERM_KINDS = ["character", "title", "place", "group", "item", "power", "term"] as const;
export type TermKind = (typeof TERM_KINDS)[number];

/** How each kind is named on screen. */
export const KIND_LABELS: Record<TermKind, string> = {
  character: "Character",
  title: "Title",
  place: "Place",
  group: "Group",
  item: "Item",
  power: "Power system",
  term: "Term or skill",
};
