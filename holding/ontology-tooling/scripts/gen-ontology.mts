import { writeFileSync } from "node:fs";
import { hepburn, revisedRomanization, stripDiacritics } from "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/romanization.ts";

const V = "0.2.0";
const OLD = "0.1.0";
const DATE = "2026-11-30";
const SEED = "src-seed-v0-1";
const DESIGN = "src-ontology-design";

// ---------------------------------------------------------------- sources
const sl = (slug: string, page: string, title: string) => ({
  id: `src-sl-${slug}`, kind: "web", title: `Sensei's Library: ${title}`, url: `https://senseis.xmp.net/?${page}`,
});
const sources: any[] = [
  { id: SEED, kind: "editorial", title: "StoneMind Ontology Seed v0.1 (superseded)", locator: "docs/StoneMind-Ontology-Seed.md, in git history before the ontology plan's Phase 0" },
  { id: DESIGN, kind: "editorial", title: "StoneMind Ontology Design Specification", locator: "docs/StoneMind-Ontology-Design.md" },
  sl("aji", "Aji", "Aji"), sl("sente", "Sente", "Sente"), sl("gote", "Gote", "Gote"), sl("thickness", "Thickness", "Thickness"),
  sl("sabaki", "Sabaki", "Sabaki"), sl("reduction", "Reduction", "Reduction"), sl("invasion", "Invasion", "Invasion"),
  sl("moyo", "Moyo", "Moyo"), sl("overconcentration", "Overconcentration", "Overconcentration"), sl("efficiency", "Efficiency", "Efficiency"),
  sl("direction-of-play", "DirectionOfPlay", "Direction of Play"), sl("timing", "Timing", "Timing"), sl("weak-group", "WeakGroup", "Weak Group"),
  sl("strong-group", "StrongGroup", "Strong Group"), sl("attack", "Attack", "Attack"), sl("attack-and-defense", "AttackAndDefense", "Attack and Defense"),
  sl("influence", "Influence", "Influence"), sl("positional-judgment", "PositionalJudgment", "Positional Judgment"), sl("counting", "Counting", "Counting"),
  sl("ko", "Ko", "Ko"), sl("sacrifice", "Sacrifice", "Sacrifice"), sl("tesuji", "Tesuji", "Tesuji"), sl("life-and-death", "LifeAndDeath", "Life and Death"),
  sl("capturing-race", "CapturingRace", "Capturing Race"), sl("joseki", "Joseki", "Joseki"), sl("fuseki", "Fuseki", "Fuseki"),
  sl("good-shape", "GoodShape", "Good Shape"), sl("bad-shape", "BadShape", "Bad Shape"), sl("shape", "Shape", "Shape"), sl("endgame", "Endgame", "Endgame"),
  sl("liberty", "Liberty", "Liberty"), sl("reading", "Reading", "Reading"), sl("territory", "Territory", "Territory"), sl("connection", "Connection", "Connection"),
  sl("cutting-point", "CuttingPoint", "Cutting Point"), sl("fast", "Fast", "Fast"), sl("furikawari", "Furikawari", "Furikawari"),
  sl("playing-style", "PlayingStyle", "Playing Style"), sl("professional-styles", "ProfessionalPlayersGoStyles", "Professional Players' Go Styles"),
  sl("japanese-go-terms", "JapaneseGoTerms", "Japanese Go Terms"), sl("korean-go-terms", "KoreanGoTerms", "Korean Go Terms"), sl("chinese-go-terms", "ChineseGoTerms", "Chinese Go Terms"),
  { id: "src-baudis-moudrik-2012", kind: "paper", title: "Baudiš and Moudřík, On Move Pattern Trends in a Large Go Games Corpus (2012)", url: "https://arxiv.org/abs/1209.5251" },
  { id: "src-moudrik-2015", kind: "paper", title: "Moudřík, Baudiš and Neruda, Evaluating Go Game Records for Prediction of Player Attributes (2015)", url: "https://arxiv.org/abs/1512.08969" },
  { id: "src-shin-2023", kind: "paper", title: "Shin, Kim, van Opheusden and Griffiths, Superhuman artificial intelligence can improve human decision-making by increasing novelty (PNAS, 2023)", url: "https://www.pnas.org/doi/10.1073/pnas.2214840120" },
];

// ---------------------------------------------------------------- nodes
type NodeSpec = {
  id: string; kind: string; assessment: string; polarity?: string; since?: string; src: string[]; def: string;
  band?: string; det?: string; detNote?: string; rules?: string; mis?: string[]; attrs?: Record<string, unknown>;
};
const N: NodeSpec[] = [];
const dom = (id: string, assessment: string, src: string[], def: string, det?: string, detNote?: string, since = OLD) => N.push({ id, kind: "Domain", assessment, since, src: [DESIGN, ...src], def, ...(det ? { det } : {}), ...(detNote ? { detNote } : {}) });
const con = (id: string, assessment: string, src: string[], def: string, o: Partial<NodeSpec> = {}) => N.push({ id, kind: "Concept", assessment, src, def, ...o });
const tech = (id: string, assessment: string, src: string[], def: string, o: Partial<NodeSpec> = {}) => N.push({ id, kind: "Technique", assessment, src, def, ...o });

// Domains (12)
dom("fundamentals", "direct", [], "The basic tactical ideas that every other part of the game rests on: liberties, reading, tesuji and the vital points of a shape.", "medium", "Liberty counts are exact; judging which tactical idea a move used needs a short search and an engine check.", V);
dom("capturing", "direct", [], "Techniques whose aim is to capture stones, such as ladders, nets, snapbacks and throw-ins.", "medium", "Ladders and snapbacks are found by board rules; nets and squeezes need a short capture search.", V);
dom("connection-and-cutting", "direct", [SEED], "Keeping stones connected and separating the opponent's: connectivity, cutting points and the techniques that link or cut groups.", "high", "Connections and cutting points follow directly from the board.", V);
dom("life-and-death", "direct", ["src-sl-life-and-death"], "Whether a group can make two eyes or be killed, including eye space and the techniques for killing and living.", "medium", "Settled status comes from engine ownership; unsettled groups need a local search.");
dom("capturing-race", "direct", ["src-sl-capturing-race"], "Fights between two groups that cannot both live, decided by liberties, eyes and move order.", "medium", "Liberty counts are exact; the outcome is checked against the engine.");
dom("ko", "direct", ["src-sl-ko"], "Repeated single-stone capture, ko fights and ko threats, and how ko interacts with life and death and whole-board play.", "high", "Ko captures and the alternation of threats are visible in the move history.");
dom("shape", "direct", ["src-sl-shape"], "How a player's own stones fit together: efficiency, flexibility and weakness in local formations, always judged against the enemy stones nearby.", "medium", "Shapes are recognised by board rules; whether a shape was right in its position is judged by engine evaluation.", V);
dom("fighting", "direct", [SEED], "Conflict between groups: attacking, defending, running, sacrificing and trading.", "medium", "Group strength comes from engine ownership.", V);
dom("initiative", "pooled", [SEED], "Who has the move and what it is worth: sente and gote, forcing moves, timing and the possibilities a position still holds.");
dom("whole-board-strategy", "pooled", [], "Plans for the whole board: the opening, direction of play, influence and territory, and judging the position.", undefined, undefined, V);
dom("endgame", "direct", ["src-sl-endgame"], "The final boundary plays once the main groups are settled, chosen by their size and by whether they keep the initiative.", "medium", "Endgame values can be computed; the engine shows the loss from a wrong order.", V);
dom("principles", "knowledge-only", [], "General ideas that cut across the areas of play, such as efficiency, balance and flexibility.", undefined, undefined, V);

// Concepts and techniques carried over from the seed
con("efficiency", "pooled", [SEED, "src-sl-efficiency"], "Getting the most from each stone and each move with the least waste. Shape, thickness and direction of play are all judged partly by how efficiently they use their stones.");
con("timing", "pooled", [SEED, "src-sl-timing"], "Choosing when to play a move, when to wait and how urgent a move is. The same move can be excellent or wasteful depending on when it is played.");
con("balance", "knowledge-only", [SEED], "Weighing territory, influence, thickness and risk against each other so that none of them is overdone.");
con("flexibility", "knowledge-only", [SEED], "Keeping several options open and adapting to what the opponent does. It is closely tied to aji and to light shape.");
con("fuseki", "pooled", [SEED, "src-sl-fuseki"], "The opening: planning the whole board in the first moves, including how the corners and sides are developed.", { attrs: { aspects: ["corner development", "side development"] } });
con("joseki", "direct", [SEED, "src-sl-joseki"], "Locally accepted sequences, usually in a corner, that leave both sides a fair result.", { det: "medium", detNote: "A known line can be matched exactly if a joseki source with a suitable licence is available; a departure from it is judged by engine evaluation.", mis: ["Knowing sequences without understanding their purpose."] });
con("direction-of-play", "pooled", [SEED, "src-sl-direction-of-play"], "Choosing which part of the board to play in so that stones work together and the opponent's strength is not helped.");
con("influence", "pooled", [SEED, "src-sl-influence"], "The effect that stones have on the area around them: it is easier for their owner to live or take territory there and harder for the opponent.");
con("territory", "pooled", [SEED, "src-sl-territory"], "Points that one player has secured and will keep to the end of the game.");
con("thickness", "pooled", [SEED, "src-sl-thickness"], "Strong, well-connected stones that are hard to attack and give power to the area around them. They are used mainly to attack and to build influence, not to make territory directly.", { mis: ["Overconcentration: piling up stones for little gain."] });
con("aji", "pooled", [SEED, "src-sl-aji"], "Latent possibilities left in a position, such as a weakness or a forcing move that can be used later.");
con("good-shape", "direct", [SEED, "src-sl-good-shape"], "An arrangement of stones that uses them efficiently: it connects, makes eyes and gains liberties without waste. Whether a shape is good always depends on the position around it.", { det: "medium", detNote: "Shape patterns are found by board rules; whether the shape was the right move is judged by engine evaluation, never by the pattern alone." });
con("bad-shape", "direct", [SEED, "src-sl-bad-shape"], "An arrangement that wastes stones or leaves weaknesses. A shape is bad only where a better move was available in that position.", { polarity: "error", det: "medium", detNote: "Judged by the loss against the engine's preferred move, not by the pattern." });
con("connectivity", "direct", [SEED, "src-sl-connection"], "How well stones work together as one group, and how easily they could be separated.", { det: "high", detNote: "Connection and separation follow from the board." });
con("cutting-points", "direct", [SEED, "src-sl-cutting-point"], "Points where the opponent could separate stones. A weakness to fix when they are the player's own, and a target when they are the opponent's.", { det: "high", detNote: "Cutting points are found from the board." });
con("sabaki", "pooled", [SEED, "src-sl-sabaki"], "Settling a group that is under pressure by playing lightly: giving up the stones that are not needed and making shape with the rest.");
con("attack", "pooled", [SEED, "src-sl-attack"], "Putting pressure on a group so that it has to run, live small or give something up, in order to profit. Killing is not the usual aim.");
con("defense", "pooled", [SEED, "src-sl-attack-and-defense"], "Protecting weak points and keeping a position safe, often with the lightest move that does the job.");
con("weak-group", "direct", [SEED, "src-sl-weak-group"], "A group that has no secure eye space or base yet and needs attention. When it belongs to the opponent it is an opportunity.", { since: V, det: "medium", detNote: "Weak groups show as low or unsettled ownership in the engine's analysis." });
con("strong-group", "direct", [SEED, "src-sl-strong-group"], "A secure group that needs little maintenance and gives its owner freedom to play elsewhere.", { since: V, det: "medium", detNote: "Strong groups show as settled ownership in the engine's analysis." });
con("sacrifice", "pooled", [SEED, "src-sl-sacrifice"], "Giving up stones on purpose to gain something larger. The skill is telling which stones are needed and which can be given up.");
tech("reduction", "pooled", [SEED, "src-sl-reduction"], "Limiting an opponent's potential territory with a shallow, safe move instead of invading.");
tech("invasion", "pooled", [SEED, "src-sl-invasion"], "Entering an opponent's potential territory in order to live, escape or cause damage. It depends on skill at life and death.");
con("reading", "pooled", [SEED, "src-sl-reading"], "Picturing and checking sequences of moves ahead of time. Nearly every tactical skill depends on it.");
con("tesuji", "pooled", [SEED, "src-sl-tesuji"], "A skilful local move or sequence that achieves more than it first appears to.");
con("liberties", "direct", [SEED, "src-sl-liberty"], "The empty points next to a group. They are the basic resource in capturing, escaping and racing.", { band: "30k-20k", det: "high", detNote: "Counted exactly from the board." });
con("sente", "direct", [SEED, "src-sl-sente"], "A move that the opponent must answer, so that the player keeps the initiative and can play elsewhere next.", { det: "medium", detNote: "Whether the opponent answers is visible; whether answering was necessary is judged by engine evaluation." });
con("gote", "direct", [SEED, "src-sl-gote"], "A move after which the opponent gets the next move. It can still be the right move when it is worth more than the initiative.", { det: "medium", detNote: "Judged together with sente." });
con("counting", "pooled", [SEED, "src-sl-counting"], "Estimating the score during the game and judging how large each move is.");
con("yose", "direct", [SEED, "src-sl-endgame"], "Optimising the boundary plays at the end of the game by their size in points and by whether they keep sente.", { det: "medium", detNote: "Endgame values can be computed; the engine shows the loss from a wrong choice." });

// New in the migration
con("moyo", "pooled", [DESIGN, "src-sl-moyo"], "A large area where one player has influence and may still make territory, but has not secured it.", { since: V });
con("positional-judgment", "pooled", [DESIGN, "src-sl-positional-judgment"], "Estimating who is ahead and why, by weighing territory, influence, thickness and efficiency, in order to choose a strategy.", { since: V });
con("endgame-order", "direct", [DESIGN], "Choosing the order of endgame plays so that the biggest and most urgent are played first.", { since: V, det: "medium", detNote: "The engine shows the loss from playing a smaller move first." });
con("overconcentration", "pooled", [DESIGN, "src-sl-overconcentration"], "Having too many stones in one area for what they achieve: thickness or solidity taken too far.", { since: V, polarity: "error" });

// Retired v0.1 ids
type Retired = { id: string; def: string; replacedBy: string[] };
const retired: Retired[] = [
  { id: "weak-groups", def: "Groups requiring attention.", replacedBy: ["weak-group"] },
  { id: "strong-groups", def: "Secure groups requiring little maintenance.", replacedBy: ["strong-group"] },
  { id: "endgame-prioritization", def: "Selecting the highest-value endgame plays.", replacedBy: ["endgame-order"] },
  { id: "framework", def: "Potential territory.", replacedBy: ["moyo"] },
  { id: "framework-development", def: "Creating large-scale potential territory.", replacedBy: ["moyo"] },
  { id: "whole-board-judgment", def: "Ability to evaluate the board as an integrated system.", replacedBy: ["positional-judgment"] },
  { id: "judgment", def: "Evaluation, decision making and prioritisation.", replacedBy: ["positional-judgment"] },
  { id: "corner-development", def: "Securing efficient corner positions.", replacedBy: ["fuseki"] },
  { id: "side-development", def: "Expanding influence and territory along the sides.", replacedBy: ["fuseki"] },
  { id: "pattern-recognition", def: "Recognising recurring structures. Retired: study habits are not part of the Go ontology.", replacedBy: [] },
  { id: "conceptual-understanding", def: "Knowing why something works. Retired: study habits are not part of the Go ontology.", replacedBy: [] },
  { id: "practical-application", def: "Executing understanding during games. Retired: study habits are not part of the Go ontology.", replacedBy: [] },
  { id: "review-discipline", def: "Learning from games. Retired: study habits are not part of the Go ontology.", replacedBy: [] },
  { id: "reflection", def: "Active evaluation of learning. Retired: study habits are not part of the Go ontology.", replacedBy: [] },
  { id: "aggression", def: "Retired style concept. Style now lives in the style dimensions.", replacedBy: ["calm-fighting"] },
  { id: "stability", def: "Retired style concept. Style now lives in the style dimensions.", replacedBy: ["solidity-speed"] },
  { id: "territory-orientation", def: "Retired style concept. Style now lives in the style dimensions.", replacedBy: ["territory-influence"] },
  { id: "influence-orientation", def: "Retired style concept. Style now lives in the style dimensions.", replacedBy: ["territory-influence"] },
  { id: "tactical-orientation", def: "Retired style concept. Tactical against strategic is a skill, not a preference, so it has no style dimension.", replacedBy: [] },
  { id: "strategic-orientation", def: "Retired style concept. Tactical against strategic is a skill, not a preference, so it has no style dimension.", replacedBy: [] },
  { id: "risk-tolerance", def: "Retired style concept. Style now lives in the style dimensions.", replacedBy: ["volatility"] },
  { id: "complexity-preference", def: "Retired style concept. Style now lives in the style dimensions.", replacedBy: ["volatility"] },
];

const nodes: any[] = [];
for (const n of N) {
  nodes.push({
    id: n.id, kind: n.kind, status: "active",
    ...(n.polarity ? { polarity: n.polarity } : {}),
    assessment: n.assessment,
    definition: { en: n.def },
    ...(n.band ? { band: n.band } : {}),
    ...(n.det ? { detectability: n.det } : {}),
    ...(n.detNote ? { detectionNote: n.detNote } : {}),
    ...(n.rules ? { rulesNote: n.rules } : {}),
    ...(n.mis ? { commonMisunderstandings: n.mis } : {}),
    ...(n.attrs ? { attributes: n.attrs } : {}),
    sources: n.src, since: n.since ?? OLD,
  });
}
for (const r of retired) {
  nodes.push({ id: r.id, kind: "Concept", status: "deprecated", replacedBy: r.replacedBy, definition: { en: r.def }, sources: [SEED], since: OLD });
}
const nodeIds = new Set(nodes.map((n) => n.id));

// ---------------------------------------------------------------- style records
const styleSources = (...extra: string[]) => [DESIGN, ...extra];
const styleDimensions = [
  { id: "territory-influence", name: "Territory ↔ Influence", leftExtreme: "Territory", rightExtreme: "Influence",
    description: "Whether the player prefers to secure points early or to build strength and potential that pays off later.",
    indicators: ["Change in secured ownership (above 0.8) compared with potential (0.3 to 0.8) from the chosen move", "Line height of opening moves", "Undercut against pincer or cap responses", "Early 3-3 entries", "Depth of invasions and reductions"],
    sources: styleSources("src-baudis-moudrik-2012", "src-moudrik-2015") },
  { id: "calm-fighting", name: "Calm ↔ Fighting", leftExtreme: "Calm", rightExtreme: "Fighting",
    description: "Whether the player prefers to keep the game quiet or to start and accept fights.",
    indicators: ["Rate of contact, cut and attach moves", "Moves that lower the minimum ownership of the opponent's groups", "Number of unsettled groups the player creates or leaves"],
    sources: styleSources("src-baudis-moudrik-2012", "src-moudrik-2015") },
  { id: "volatility", name: "Low ↔ High volatility", leftExtreme: "Low volatility", rightExtreme: "High volatility",
    description: "How much uncertainty the player is willing to carry: settled positions against open, double-edged ones. It includes appetite for ko and whether the player simplifies when ahead.",
    indicators: ["Spread of outcomes after the chosen move compared with the alternatives", "Ownership entropy after the move", "Starting or accepting a ko", "How these change when the player is ahead against when behind"],
    sources: styleSources("src-sl-playing-style") },
  { id: "solidity-speed", name: "Solidity ↔ Speed", leftExtreme: "Solidity (honte)", rightExtreme: "Speed",
    description: "Whether the player prefers the proper, thick move or the faster one that leaves some weakness behind.",
    indicators: ["Defensive and connecting moves against tenuki", "Cutting points and thin groups left behind", "Rate of ending a sequence in gote voluntarily"],
    sources: styleSources("src-sl-fast", "src-baudis-moudrik-2012") },
  { id: "local-tenuki", name: "Answer locally ↔ Tenuki", leftExtreme: "Answer locally", rightExtreme: "Tenuki",
    description: "Whether the player usually answers the opponent's last move nearby or plays elsewhere, when both are about equally good.",
    indicators: ["Fraction of replies within a set distance of the opponent's last move when local and distant replies are close in value"],
    sources: styleSources("src-sl-playing-style") },
  { id: "orthodox-novel", name: "Orthodox ↔ Novel", leftExtreme: "Orthodox", rightExtreme: "Novel",
    description: "Whether the player's moves follow what players of their rank usually play or depart from it.",
    indicators: ["How surprising the chosen move is under a model of human moves at the player's rank, against the baseline for the era and rank"],
    sources: styleSources("src-baudis-moudrik-2012", "src-shin-2023") },
  { id: "save-trade", name: "Save stones ↔ Trade/sacrifice", leftExtreme: "Save stones", rightExtreme: "Trade/sacrifice",
    description: "Whether the player tends to keep every stone or is willing to give some up for something larger.",
    indicators: ["Abandoning own stones without a loss in score", "Trades: large swings in ownership in two regions within a few moves", "Choosing a shallow reduction against a heavy rescue"],
    sources: styleSources("src-sl-furikawari", "src-sl-sabaki") },
].map((d) => ({ ...d, since: V }));

const archetypes = [
  { id: "cosmic", name: "Cosmic / Moyo", description: "Builds large frameworks in the centre and open areas, moves quickly and accepts open, uncertain positions.", sources: [DESIGN, "src-sl-professional-styles"] },
  { id: "amashi", name: "Amashi / Shinogi", description: "Takes territory first, lets the opponent build, then reduces or invades and lives inside the framework. Stays calm.", sources: [DESIGN, "src-sl-professional-styles"] },
  { id: "honte-classicist", name: "Honte classicist", description: "Prefers the proper, solid move and well-known lines, and keeps the game calm.", sources: [DESIGN, "src-sl-professional-styles"] },
  { id: "fighter", name: "Fighter", description: "Looks for conflict and open positions where fighting decides the game.", sources: [DESIGN, "src-sl-professional-styles"] },
  { id: "trader", name: "Trader", description: "Gives up stones readily for gains elsewhere, and likes fast and unusual play.", sources: [DESIGN, "src-sl-professional-styles"] },
  { id: "balanced", name: "Balanced", description: "Shows no consistent lean on any dimension: values stay near the middle and choices vary little. It is defined by the absence of a lean, so it has no leans of its own.", sources: [DESIGN] },
].map((a) => ({ ...a, since: V }));

const lv = (...names: string[]) => names.map((n) => ({ id: n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: n }));
const contextFactors = [
  { id: "score-state", name: "Score state", description: "Whether the player is ahead, level or behind, from the engine's estimate of the score.", levels: lv("Ahead", "Even", "Behind"), sources: [DESIGN] },
  { id: "game-phase", name: "Game phase", description: "Opening, middle game or endgame.", levels: lv("Opening", "Middle game", "Endgame"), sources: [DESIGN] },
  { id: "handicap", name: "Handicap", description: "Whether the game is even or a handicap game.", levels: lv("Even", "Handicap"), sources: [DESIGN] },
  { id: "colour", name: "Colour", description: "Whether the player has Black or White.", levels: lv("Black", "White"), sources: [DESIGN] },
  { id: "opponent-strength", name: "Opponent strength", description: "How the opponent's strength compares with the player's.", levels: lv("Weaker", "Similar", "Stronger"), sources: [DESIGN] },
  { id: "time-pressure", name: "Time pressure", description: "Whether the player has time to think or is short of it.", levels: lv("Relaxed", "Pressured"), sources: [DESIGN] },
  { id: "reference-era", name: "Reference era", description: "Which era of play the baseline for novelty is taken from: before or after strong AI.", levels: lv("Before AI", "After AI"), sources: [DESIGN, "src-shin-2023"] },
].map((c) => ({ ...c, since: V }));

// ---------------------------------------------------------------- edges
const edges: any[] = [];
const SYMMETRIC = new Set(["CONTRASTS_WITH", "OVERLAPS_WITH"]);
const add = (type: string, from: string, to: string, extra: Record<string, unknown> = {}, src = [SEED], since = V) => {
  if (SYMMETRIC.has(type) && !(from < to)) throw new Error(`symmetric order ${from} ${to}`);
  edges.push({ id: `${type}|${from}|${to}`, type, from, to, status: "active", ...extra, sources: src, since });
};
const many = (type: string, from: string, tos: string[], extra: Record<string, unknown> = {}, src = [SEED]) => tos.forEach((t) => add(type, from, t, extra, src));

// Hierarchy: domain membership and parts
const partOf: Record<string, string[]> = {
  efficiency: ["principles"], timing: ["initiative", "principles"], balance: ["principles"], flexibility: ["principles"],
  fuseki: ["whole-board-strategy"], joseki: ["whole-board-strategy"], "direction-of-play": ["whole-board-strategy"], influence: ["whole-board-strategy"],
  territory: ["whole-board-strategy"], thickness: ["whole-board-strategy"], aji: ["initiative"], "good-shape": ["shape"], "bad-shape": ["shape"],
  connectivity: ["connection-and-cutting"], "cutting-points": ["connection-and-cutting"], sabaki: ["fighting"], attack: ["fighting"], defense: ["fighting"],
  "weak-group": ["fighting"], "strong-group": ["fighting"], sacrifice: ["fundamentals", "fighting"], reduction: ["whole-board-strategy"], invasion: ["whole-board-strategy"],
  reading: ["fundamentals"], tesuji: ["fundamentals"], liberties: ["fundamentals"], sente: ["initiative"], gote: ["initiative"], counting: ["whole-board-strategy", "endgame"],
  yose: ["endgame"], moyo: ["whole-board-strategy"], "positional-judgment": ["whole-board-strategy"], "endgame-order": ["endgame"], overconcentration: ["whole-board-strategy"],
};
for (const [from, tos] of Object.entries(partOf)) many("PART_OF", from, tos, {}, [SEED]);
many("APPLIED_IN", "tesuji", ["capturing", "life-and-death", "capturing-race", "connection-and-cutting", "endgame"], {}, [DESIGN]);
many("APPLIED_IN", "liberties", ["life-and-death", "capturing-race"]);

const supports: [string, string[]][] = [
  ["joseki", ["fuseki"]], ["fuseki", ["direction-of-play", "moyo", "balance"]], ["influence", ["attack", "reduction", "moyo"]], ["territory", ["counting", "endgame"]],
  ["thickness", ["attack", "influence"]], ["aji", ["flexibility"]], ["good-shape", ["flexibility", "efficiency"]], ["connectivity", ["defense"]], ["cutting-points", ["attack"]],
  ["weak-group", ["attack"]], ["strong-group", ["initiative"]], ["life-and-death", ["attack"]], ["counting", ["endgame-order", "positional-judgment"]], ["balance", ["positional-judgment"]],
];
for (const [from, tos] of supports) many("SUPPORTS", from, tos);

const requires: [string, string[]][] = [
  ["direction-of-play", ["influence", "thickness"]], ["positional-judgment", ["counting", "influence", "territory", "thickness"]], ["sabaki", ["good-shape", "flexibility", "reading"]],
  ["attack", ["thickness", "reading", "weak-group"]], ["defense", ["good-shape", "positional-judgment"]], ["sacrifice", ["positional-judgment", "influence"]],
  ["reduction", ["influence", "timing"]], ["invasion", ["life-and-death", "reading", "timing"]], ["life-and-death", ["reading"]], ["tesuji", ["reading", "good-shape"]],
  ["capturing-race", ["reading", "liberties"]], ["ko", ["reading", "positional-judgment"]], ["fighting", ["reading"]], ["yose", ["counting", "sente", "gote"]],
  ["endgame-order", ["counting", "positional-judgment"]],
];
for (const [from, tos] of requires) many("REQUIRES", from, tos);

many("RESULTS_IN", "moyo", ["reduction", "invasion"]);
many("RESULTS_IN", "bad-shape", ["cutting-points", "overconcentration"]);
add("CONTRASTS_WITH", "gote", "sente");
add("CONTRASTS_WITH", "influence", "territory");
add("OVERLAPS_WITH", "direction-of-play", "positional-judgment", { note: "Direction of play chooses where to play; positional judgment assesses who is ahead and why. Each informs the other, but neither is a step towards the other, so neither requires the other." }, [DESIGN]);
add("OVERLAPS_WITH", "invasion", "reduction", { note: "Both limit an opponent's potential territory. A reduction stays shallow and safe and only limits the area; an invasion goes deep to live or to cause damage and carries more risk." }, [DESIGN]);
add("OVERLAPS_WITH", "sente", "timing", { note: "Sente concerns who holds the initiative after a move; timing concerns when a move should be played at all. A move can be well timed and still be gote." }, [DESIGN]);
add("FAILURE_OF", "bad-shape", "good-shape");
many("FAILURE_OF", "overconcentration", ["efficiency", "thickness"], {}, [DESIGN]);

const expresses: [string, string, "left" | "right", number][] = [
  ["moyo", "territory-influence", "right", 0.6], ["influence", "territory-influence", "right", 0.6], ["territory", "territory-influence", "left", 0.6],
  ["invasion", "territory-influence", "left", 0.4], ["attack", "calm-fighting", "right", 0.6], ["sacrifice", "save-trade", "right", 0.6],
];
for (const [f, t, pole, strength] of expresses) add("EXPRESSES", f, t, { pole, strength }, [DESIGN]);
const enables: [string, string, "left" | "right", number][] = [
  ["life-and-death", "calm-fighting", "right", 0.7], ["capturing-race", "calm-fighting", "right", 0.7], ["reading", "calm-fighting", "right", 0.6],
  ["sabaki", "territory-influence", "left", 0.5], ["invasion", "territory-influence", "left", 0.6], ["life-and-death", "territory-influence", "left", 0.6],
  ["positional-judgment", "volatility", "left", 0.5], ["counting", "volatility", "left", 0.5],
];
for (const [f, t, pole, strength] of enables) add("ENABLES", f, t, { pole, strength }, [DESIGN]);
const leans: [string, string, "left" | "right", number][] = [
  ["cosmic", "territory-influence", "right", 0.8], ["cosmic", "solidity-speed", "right", 0.5], ["cosmic", "volatility", "right", 0.4],
  ["amashi", "territory-influence", "left", 0.7], ["amashi", "calm-fighting", "left", 0.5],
  ["honte-classicist", "solidity-speed", "left", 0.8], ["honte-classicist", "orthodox-novel", "left", 0.8], ["honte-classicist", "calm-fighting", "left", 0.5],
  ["fighter", "calm-fighting", "right", 0.9], ["fighter", "volatility", "right", 0.6],
  ["trader", "save-trade", "right", 0.9], ["trader", "orthodox-novel", "right", 0.5], ["trader", "solidity-speed", "right", 0.4],
];
for (const [f, t, pole, weight] of leans) add("LEANS", f, t, { pole, weight }, [DESIGN]);

// ---------------------------------------------------------------- terms
const terms: any[] = [];
const dens = (term: string, list: [string, number?, string?][]) =>
  list.forEach(([node, pref = 1, sense]) => add("DENOTES", term, node, { preferred: pref === 1, ...(sense ? { sense } : {}) }, [terms.find((t) => t.id === term).sources[0]]));

const englishName: Record<string, string> = {
  fundamentals: "Fundamentals", capturing: "Capturing", "connection-and-cutting": "Connection and Cutting", "life-and-death": "Life and Death", "capturing-race": "Capturing Race",
  ko: "Ko", shape: "Shape", fighting: "Fighting", initiative: "Initiative", "whole-board-strategy": "Whole-Board Strategy", endgame: "Endgame", principles: "Principles",
  efficiency: "Efficiency", timing: "Timing", balance: "Balance", flexibility: "Flexibility", fuseki: "Fuseki", joseki: "Joseki", "direction-of-play": "Direction of Play",
  influence: "Influence", territory: "Territory", thickness: "Thickness", aji: "Aji", "good-shape": "Good Shape", "bad-shape": "Bad Shape", connectivity: "Connectivity",
  "cutting-points": "Cutting Points", sabaki: "Sabaki", attack: "Attack", defense: "Defense", "weak-group": "Weak Group", "strong-group": "Strong Group", sacrifice: "Sacrifice",
  reduction: "Reduction", invasion: "Invasion", reading: "Reading", tesuji: "Tesuji", liberties: "Liberties", sente: "Sente", gote: "Gote", counting: "Counting", yose: "Yose",
  moyo: "Moyo", "positional-judgment": "Positional Judgment", "endgame-order": "Endgame Order", overconcentration: "Overconcentration",
};
for (const n of N) {
  const name = englishName[n.id];
  if (!name) throw new Error(`no English name for ${n.id}`);
  const id = `term-en-${n.id}`;
  terms.push({ id, lang: "en", written: name, sources: [n.since === V ? DESIGN : SEED], since: n.since ?? V });
  dens(id, [[n.id, 1]]);
}
const altEnglish: [string, string, string][] = [
  ["defense", "Defence", "defence"], ["weak-group", "Weak Groups", "weak-groups"], ["strong-group", "Strong Groups", "strong-groups"],
  ["positional-judgment", "Whole Board Judgment", "whole-board-judgment"], ["positional-judgment", "Positional Judgement", "positional-judgement"],
  ["moyo", "Framework", "framework"], ["liberties", "Liberty", "liberty"], ["endgame-order", "Endgame Prioritization", "endgame-prioritization"],
];
for (const [node, written, slug] of altEnglish) {
  const id = `term-en-${slug}`;
  terms.push({ id, lang: "en", written, sources: [SEED], since: V });
  dens(id, [[node, 0]]);
}

const JA: [string, string, string, [string, number?, string?][]][] = [
  ["sente", "先手", "せんて", [["sente"]]], ["gote", "後手", "ごて", [["gote"]]], ["aji", "味", "あじ", [["aji"]]], ["atsumi", "厚み", "あつみ", [["thickness"]]],
  ["joseki", "定石", "じょうせき", [["joseki"]]], ["fuseki", "布石", "ふせき", [["fuseki"]]], ["ko", "劫", "こう", [["ko"]]], ["sabaki", "捌き", "さばき", [["sabaki"]]],
  ["keshi", "消し", "けし", [["reduction"]]], ["moyo", "模様", "もよう", [["moyo"]]], ["katachi", "形", "かたち", [["shape"]]],
  ["keisei-handan", "形勢判断", "けいせい はんだん", [["positional-judgment"]]], ["korigatachi", "凝り形", "こりがたち", [["overconcentration"]]],
  ["jakuseki", "弱石", "じゃくせき", [["weak-group"]]], ["seme", "攻め", "せめ", [["attack"]]], ["mokusan", "目算", "もくさん", [["counting"]]],
  ["seiryoku", "勢力", "せいりょく", [["influence"]]], ["tesuji", "手筋", "てすじ", [["tesuji"]]],
  ["yose", "寄せ", "よせ", [["yose"], ["endgame", 1, "endgame as a phase of the game"]]], ["sute-ishi", "捨て石", "すていし", [["sacrifice"]]],
  ["uchikomi", "打ち込み", "うちこみ", [["invasion"]]], ["kokyuten", "呼吸点", "こきゅうてん", [["liberties"]]], ["danten", "断点", "だんてん", [["cutting-points"]]],
  ["gukei", "愚形", "ぐけい", [["bad-shape"]]], ["ji", "地", "じ", [["territory"]]], ["shikatsu", "死活", "しかつ", [["life-and-death"]]],
  ["semeai", "攻め合い", "せめあい", [["capturing-race"]]],
];
for (const [slug, written, reading, den] of JA) {
  const h = hepburn(reading);
  const id = `term-ja-${slug}`;
  terms.push({ id, lang: "ja", written, reading, romanizations: [{ scheme: "hepburn", text: h, ascii: stripDiacritics(h) }], sources: ["src-sl-japanese-go-terms"], since: V });
  dens(id, den as any);
}

const KO: [string, string, string | null, [string, number?, string?][]][] = [
  ["pae", "패", "P'ae", [["ko"]]], ["seonsu", "선수", "Sŏnsu", [["sente"]]], ["husu", "후수", "Husu", [["gote"]]], ["jeongseok", "정석", "Chŏngsŏk", [["joseki"]]],
  ["poseok", "포석", "P'osŏk", [["fuseki"]]], ["kkeunnaegi", "끝내기", "Kkŭnnaegi", [["yose"], ["endgame", 1, "endgame as a phase of the game"]]],
  ["dwinmat", "뒷맛", "Twinmat", [["aji"]]], ["gyega", "계가", "Kyega", [["counting"]]], ["jungbok", "중복", null, [["overconcentration"]]],
  ["gonggyeok", "공격", "Konggyŏk", [["attack"]]], ["chimip", "침입", "Ch'imip", [["invasion"]]], ["sakgam", "삭감", "Sakkam", [["reduction"]]],
  ["sahwal", "사활", "Sahwal", [["life-and-death"]]], ["susangjeon", "수상전", "Susangjŏn", [["capturing-race"]]],
  ["moyang", "모양", "Moyang", [["shape", 1, "shape; the word is also used for the framework of a territory"]]], ["hwallo", "활로", "Hwallo", [["liberties"]]], ["maek", "맥", "Maek", [["tesuji"]]],
];
for (const [slug, written, mr, den] of KO) {
  const rr = revisedRomanization(written);
  const roms: any[] = [{ scheme: "revised-romanization", text: rr, ascii: rr }];
  if (mr) roms.push({ scheme: "mccune-reischauer", text: mr, ascii: stripDiacritics(mr).toLowerCase().replace(/['’]/g, ""), reviewed: true });
  const id = `term-ko-${slug}`;
  terms.push({ id, lang: "ko", written, romanizations: roms, sources: ["src-sl-korean-go-terms"], since: V });
  dens(id, den as any);
}

const ZH: [string, string, string, string, [string, number?, string?][], string?][] = [
  ["xianshou", "先手", "先手", "xiān shǒu", [["sente"]]], ["houshou", "后手", "後手", "hòu shǒu", [["gote"]]], ["dingshi", "定式", "定式", "dìng shì", [["joseki"]]],
  ["buju", "布局", "佈局", "bù jú", [["fuseki"]]], ["jie", "劫", "劫", "jié", [["ko"]]], ["tengnuo", "腾挪", "騰挪", "téng nuó", [["sabaki"]]],
  ["shoujin", "手筋", "手筋", "shǒu jīn", [["tesuji"]]], ["guanzi", "官子", "官子", "guān zǐ", [["yose"], ["endgame", 1, "endgame as a phase of the game"]]],
  ["gongji", "攻击", "攻擊", "gōng jī", [["attack"]]], ["weidao", "味道", "味道", "wèi dào", [["aji"]], "Listed as aji on Sensei's Library, together with 余味. It is also an everyday word for flavour."],
  ["yuwei", "余味", "餘味", "yú wèi", [["aji", 0]]], ["qixing", "棋形", "棋形", "qí xíng", [["shape"]]], ["daru", "打入", "打入", "dǎ rù", [["invasion"]]],
  ["moyang", "模样", "模樣", "mó yàng", [["moyo"]]], ["xingshi-panduan", "形势判断", "形勢判斷", "xíng shì pàn duàn", [["positional-judgment"]]],
  ["shili", "势力", "勢力", "shì lì", [["influence"]]], ["ningxing", "凝形", "凝形", "níng xíng", [["overconcentration"]]], ["ruoqi", "弱棋", "弱棋", "ruò qí", [["weak-group"]]],
  ["dianmu", "点目", "點目", "diǎn mù", [["counting"]]], ["qi", "气", "氣", "qì", [["liberties"]]], ["qizi", "弃子", "棄子", "qì zǐ", [["sacrifice"]]],
  ["huaixing", "坏形", "壞形", "huài xíng", [["bad-shape"]]], ["duisha", "对杀", "對殺", "duì shā", [["capturing-race"]]], ["sihuo", "死活", "死活", "sǐ huó", [["life-and-death"]]],
];
for (const [slug, hans, hant, py, den, note] of ZH) {
  for (const [lang, written, tag] of [["zh-Hans", hans, "zh-hans"], ["zh-Hant", hant, "zh-hant"]] as const) {
    const id = `term-${tag}-${slug}`;
    terms.push({ id, lang, written, romanizations: [{ scheme: "pinyin", text: py, ascii: stripDiacritics(py) }], ...(note ? { usageNote: note } : {}), sources: ["src-sl-chinese-go-terms"], since: V });
    dens(id, den as any);
  }
}

// ---------------------------------------------------------------- change log
const newIds = ["fundamentals", "capturing", "connection-and-cutting", "shape", "fighting", "endgame", "principles", "whole-board-strategy", "weak-group", "strong-group", "moyo", "positional-judgment", "endgame-order", "overconcentration"];
const changes: any[] = [
  { op: "add", ids: newIds, version: V, at: DATE, note: "Domains and merged or renamed concepts that did not exist in the v0.1 seed." },
  { op: "add", ids: [...styleDimensions.map((d) => d.id), ...archetypes.map((a) => a.id), ...contextFactors.map((c) => c.id)], version: V, at: DATE, note: "Style dimensions, archetypes and context factors, replacing the seed's style concepts." },
  { op: "edit", ids: ["initiative", "life-and-death", "capturing-race", "ko"], version: V, at: DATE, note: "Promoted from Concept to Domain; the id and the meaning are unchanged." },
  { op: "deprecate", id: "weak-groups", replacedBy: ["weak-group"], version: V, at: DATE, note: "Renamed to the singular." },
  { op: "deprecate", id: "strong-groups", replacedBy: ["strong-group"], version: V, at: DATE, note: "Renamed to the singular." },
  { op: "deprecate", id: "endgame-prioritization", replacedBy: ["endgame-order"], version: V, at: DATE, note: "Renamed." },
  { op: "merge", from: ["framework", "framework-development"], into: "moyo", version: V, at: DATE, note: "The seed's two framework concepts overlapped." },
  { op: "merge", from: ["whole-board-judgment", "judgment"], into: "positional-judgment", version: V, at: DATE, note: "Judgment was the same skill as whole-board judgment, and it removes the seed's cycle with direction of play." },
  { op: "merge", from: ["corner-development", "side-development"], into: "fuseki", version: V, at: DATE, note: "Now aspects of the opening." },
  ...["pattern-recognition", "conceptual-understanding", "practical-application", "review-discipline", "reflection"].map((id) => ({ op: "deprecate", id, replacedBy: [], version: V, at: DATE, note: "Study habits are not part of the Go ontology." })),
  ...retired.filter((r) => ["aggression", "stability", "territory-orientation", "influence-orientation", "tactical-orientation", "strategic-orientation", "risk-tolerance", "complexity-preference"].includes(r.id))
    .map((r) => ({ op: "deprecate", id: r.id, replacedBy: r.replacedBy, version: V, at: DATE, note: "Style concepts moved to the style dimensions." })),
];

// ---------------------------------------------------------------- write
const doc = { format: "stonemind-ontology", formatVersion: 1, ontologyVersion: V, nodes, terms, edges, sources, styleDimensions, archetypes, contextFactors, changes };
for (const e of edges) if (!nodeIds.has(e.from) && !terms.some((t) => t.id === e.from) && !archetypes.some((a) => a.id === e.from)) throw new Error(`edge from unknown ${e.from}`);
writeFileSync("/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/ontology.json", JSON.stringify(doc, null, 2) + "\n");
console.log(`nodes ${nodes.length} (active ${N.length}), terms ${terms.length}, edges ${edges.length}, sources ${sources.length}`);
