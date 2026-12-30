const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const derive = html.slice(html.indexOf('  function derive(match)'), html.indexOf('  function validData'));
const stats = html.slice(html.indexOf('  function playerStats('), html.indexOf('  function renderPlayers'));
const context = vm.createContext({ data: { matches: [] } });
vm.runInContext(`${derive}\nconst liveGame=derive;\n${stats}`, context);

let serial = 0;
const match = (day, ids, visits, extra = {}) => ({
  id: String(++serial), startedAt: `2026-01-0${day}T00:00:00Z`,
  players: [...ids].map(id => ({ id })), out: 'straight', bestOf: 1,
  finishMode: ids.length > 2 ? 'placements' : 'first', abandoned: false,
  visits: visits.map(v => ({ darts: 3, double: false, bust: false, ...(typeof v === 'number' ? { total: v } : v) })),
  ...extra,
});
const percent = n => Number(n.toFixed(8));
const trends = id => Array.from(context.playerStats(id, true).trends, p => [p.played, percent(p.winRate), percent(p.noobRate), p.pointsPerVisit]);
const loss = match(1, 'ab', [180, 0, 121]);
const win = match(2, 'ba', [180, 10, 130, 0, 120, 0, { total: 1, darts: 1 }]);
const solo = match(3, 'b', [180, 121]);
const legacy = match(3, 'acb', [180, 10, 20, 121], { finishMode: 'first' });
context.data.matches = [
  solo, legacy, win, loss, match(1, 'a', [180, 121]),
  match(2, 'ba', [120]), match(2, 'ba', [180, 0, 121], { abandoned: true }),
];
const original = context.data.matches.slice();
assert.deepEqual(trends('b'), [
  [1, 0, 100, 0],       // A zero-score visit still counts.
  [2, 50, 50, 301 / 4], // The 130 bust is excluded and the one-dart checkout counts once.
  [3, percent(200 / 3), percent(100 / 3), 602 / 6],
  [4, 50, 25, 622 / 7],
], 'Running figures use completed games in start order, retaining ties and weighting by visits');
const dartAverages = id => Array.from(context.playerStats(id, true).trends, t => t.threeDartAverage);
assert.deepEqual(dartAverages('b').map(n => n.toFixed(4)),
  [0, 301 * 3 / 10, 602 * 3 / 16, 622 * 3 / 19].map(n => n.toFixed(4)),
  'Use actual darts, including misses and a one-dart checkout, excluding busts, unfinished games and abandoned games');
assert.deepEqual(context.data.matches, original, 'Computing trends preserves saved match order');
assert.deepEqual(trends('c'), [[1, 0, 0, 10]], 'Each player starts at game one');
assert.deepEqual(trends('d'), [], 'No games means no points');

// First leg ends with C last. B finishes last in the deciding leg.
const multi = match(4, 'abc', [180, 180, 0, 121, 121, 0, 180, 180, 0, 0, 121, 0, 121], { bestOf: 3 });
context.data.matches = [loss, multi];
assert.deepEqual(trends('b'), [[1, 0, 100, 0], [2, 0, 100, 301 / 6]], 'Use all legs for scoring and only final standings for Noob');
assert.deepEqual(trends('c'), [[1, 0, 0, 301 / 4]], 'Earlier last places do not count');
context.data.matches.shift();
assert.deepEqual(trends('b'), [[1, 0, 100, 301 / 5]], 'Deleting a match renumbers and recalculates the series');
multi.visits.pop();
assert.deepEqual(trends('b'), [], 'Undoing the final placement removes the incomplete game');
context.data.matches = [match(1, 'ab', [180, { total: 20, bust: true }, 121])];
assert.deepEqual(trends('b'), [[1, 0, 100, null]], 'No eligible visits leaves the average undefined');
assert.deepEqual(dartAverages('b'), [null], 'A player with only busts has no 3-dart average');
console.log('Player trend checks passed.');
