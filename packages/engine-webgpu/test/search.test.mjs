// The batched search's bookkeeping. The search goldens (native KataGo's analysis) are in test/search-goldens-*.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadModel, forward, buildHistory, gtpMove, Search } from '../dist/index.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const model = await loadModel(new Uint8Array(readFileSync(here('./fixtures/g170-b6c96-s175395328-d26788732.bin.gz'))));
const golden = JSON.parse(readFileSync(here('./goldens/search-g170-b6c96-s175395328-d26788732.json'), 'utf8'));
const reference = { maxBatch: 64, evaluate: async (inputs) => inputs.map((i) => forward(model, i)) };
const historyOf = (q) => buildHistory({ xSize: q.size, ySize: q.size, rules: q.rules, komi: q.komi, moves: q.moves.map(([c, l]) => gtpMove(c, l, q.size)) });

test('batched search: every visit is accounted for and no leaf is left waiting', async () => {
  const q = golden.queries.find((x) => x.id === 'opening-9');
  const search = new Search(model, reference, historyOf(q), { batchSize: 16, seed: 3 });
  await search.run({ maxVisits: 80 });
  const a = search.analysis();
  assert.equal(a.rootVisits, 80);
  // Mirror-image copies (root symmetry pruning) repeat a searched move's visits, so they're left out of the sum.
  assert.equal(a.moveInfos.filter((m) => m.isSymmetryOf === undefined).reduce((s, m) => s + m.visits, 0), 79);
  // With graph search a node can be reached more than one way, so each is checked once.
  const seen = new Set();
  const walk = (n) => {
    if (seen.has(n)) return;
    seen.add(n);
    assert.equal(n.virtualLosses, 0);
    assert.notEqual(n.state, 1, 'no node left waiting for the network');
    for (const e of n.children) walk(e.node);
  };
  walk(search.root);
  assert.ok(search.stats.batches < 79, 'leaves were batched');
});


test('a short search gathers fewer leaves at once, as KataGo runs it on fewer threads (minPlayoutsPerThread)', async () => {
  const q = golden.queries.find((x) => x.id === 'opening-9');
  // The largest network call a search makes. Only the calls' sizes are checked, so every position is given the network's
  // outputs for the first one asked about (the cost of the reference network is in the other tests).
  let outputs = null;
  const largestCall = async (params, runs) => {
    let largest = 0;
    const counting = {
      maxBatch: 64,
      evaluate: async (inputs) => {
        largest = Math.max(largest, inputs.length);
        outputs ??= forward(model, inputs[0]);
        return inputs.map(() => structuredClone(outputs));
      },
    };
    const search = new Search(model, counting, historyOf(q), { batchSize: 16, seed: 3, ...params });
    const sizes = [];
    for (const maxVisits of runs) {
      largest = 0;
      await search.run({ maxVisits });
      sizes.push(largest);
    }
    return sizes;
  };
  // KataGo runWholeSearch: floor(playouts to make / 8) threads, so 5 for 40 visits and 4 for 39. The playouts to make
  // are counted from the root's visits when the search starts, before its first playout (the root's evaluation): 8
  // more after 40 is one thread.
  const [forty, eightMore] = await largestCall({}, [40, 48]);
  assert.equal(forty, 5);
  assert.equal(eightMore, 1);
  const [thirtyNine] = await largestCall({}, [39]);
  assert.equal(thirtyNine, 4);
  // 0 turns the cap off: all 16.
  const [uncapped] = await largestCall({ minPlayoutsPerThread: 0 }, [40]);
  assert.ok(uncapped > 5, `with no cap, 40 visits use larger calls, not ${uncapped}`);
});
