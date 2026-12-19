// A small, neutral timeline in the same shape as Otletter/timeline/data.js ({ LANES, NODES, LINKS }).
// The core tests use the real timeline when it is there (the Planner repo) and this one where it is not (the Ötlettér
// home in tech-service): Otletter/timeline/ is VRG's own idea history and does not move (docs/otlettar/HARNESS.md §6, §9).
// Rows: [id, lane, date ('~' = inferred), type B|D|I|X|Q, title, brief, evidence, fate?]; links: [from, to, kind, inferred?].
const LANES = [
  ['g', 'Garden', 'Growing food on a small roof.'],
  ['w', 'Water', 'Catching, storing and moving water.'],
  ['r', 'Reading + notes', 'What was read and kept, and the plans that came from it.'],
];

const NODES = [
  ['o1', 'g', '~2026-03-02', 'I', 'A roof garden', 'Grow herbs and tomatoes in boxes on the flat roof.', 'inferred root'],
  ['g2', 'g', '2026-04-11', 'D', 'Raised boxes', 'Three raised boxes with a liner and a gravel layer; drawn and measured.', 'notes/boxes.md'],
  ['g3', 'g', '2026-05-20', 'B', 'First harvest', 'Basil and cherry tomatoes from the boxes; photos and the weight list.', 'a1b2c3d4, notes/harvest.md'],
  ['g4', 'g', '2026-06-01', 'X', 'Bees on the roof', 'A small hive next to the boxes; parked until the neighbours agree.', 'notes/bees.md, devline Fern', 'parked: ask the neighbours'],
  ['w1', 'w', '~2026-04-15', 'I', 'Rain barrel', 'Catch the roof water in a barrel and water the boxes from it.', ''],
  ['w2', 'w', '2026-06-10', 'D', 'Drip line on a timer', 'A drip line from the barrel, a small pump and a timer; parts listed.', 'notes/drip.md, mem:water-notes'],
  ['w3', 'w', '2026-07-03', 'Q', 'Enough rain in August?', 'Does one barrel last through a dry August, or does it need a second one?', ''],
  ['r1', 'r', '2026-02-20', 'B', 'A book on small gardens', 'Read and summarised: soil depth, sun hours, what grows in boxes.', 'notes/reading.md'],
  ['r18', 'r', '2026-12-19', 'D', 'The garden plan', 'One plan for next year: boxes, water, a second barrel, and what to sow when.', 'e5f6a7b8, notes/plan.md'],
];

const LINKS = [
  ['r1', 'o1', 'trig'], ['o1', 'g2', 'dev'], ['g2', 'g3', 'dev'], ['o1', 'g4', 'fork', 1],
  ['o1', 'w1', 'trig', 1], ['w1', 'w2', 'dev'], ['w2', 'w3', 'rel', 1], ['g3', 'r18', 'feed'],
  ['w2', 'r18', 'merge'], ['r1', 'r18', 'meth'], ['g2', 'w2', 'look', 1],
];

module.exports = { LANES, NODES, LINKS };
