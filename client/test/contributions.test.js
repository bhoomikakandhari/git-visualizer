import assert from 'node:assert/strict';
import test from 'node:test';
import { CONTRIBUTION_WEEKS, contributionLevel, contributionWindow, summarizeContributions } from '../src/contributions.js';

const sha = 'ab'.repeat(20);
const indexed = (t, a, id = sha) => ({ t, a, sha: id, f: [] });

test('counts imported frames once and groups original timestamp into UTC days', () => {
  const summary = summarizeContributions([
    indexed(86_400, 0), indexed(86_399, 0), indexed(86_399, 1, 'legacy'),
    indexed(-1, 2), indexed(null, -1),
  ], ['Same Name', 'Same Name', 'Other']);
  assert.equal(summary.datedCount, 4);
  assert.equal(summary.totalCount, 5);
  assert.equal(summary.firstDay, -1);
  assert.equal(summary.lastDay, 1);
  assert.deepEqual(summary.days.get(0).map(({ index, t, shortId }) => [index, t, shortId]),
    [[2, 86_399, null], [1, 86_399, 'abababa']]);
  assert.equal(summary.days.get(1)[0].index, 0);
  assert.equal(summary.contributors.filter(({ name }) => name === 'Same Name').length, 2);
  assert.deepEqual(summary.contributors.find(({ authorIndex }) => authorIndex === null),
    { name: 'Unknown author', authorIndex: null, count: 1 });
});

test('calendar paginates non-overlapping Sunday–Saturday windows with coverage', () => {
  const summary = summarizeContributions([indexed(0, 0), indexed(86_400 * 600, 0)], ['One']);
  const recent = contributionWindow(summary);
  const older = contributionWindow(summary, 1);
  assert.equal(recent.cells.length, CONTRIBUTION_WEEKS * 7);
  assert.equal((recent.start + 4) % 7, 0);
  assert.equal(older.end, recent.start - 1);
  assert.equal(recent.hasOlder, true);
  assert.equal(older.hasOlder, false);
  assert.equal(recent.cells.find(({ day }) => day === 600).level, 1);
  const emptyCovered = older.cells.find(({ day }) => day === 1);
  assert.equal(emptyCovered.covered, true);
  assert.equal(emptyCovered.count, 0);
  assert.equal(older.cells.find(({ day }) => day === -1).covered, false);
});

test('supports empty history, rejects off-range timestamps and labels levels consistently', () => {
  assert.equal(contributionWindow(summarizeContributions([], [])), null);
  assert.equal(contributionWindow(summarizeContributions([indexed(Number.MAX_SAFE_INTEGER, 0)], ['A'])), null);
  assert.deepEqual([0, 1, 2, 3, 4, 6, 7, 999].map(contributionLevel), [0, 1, 2, 2, 3, 3, 4, 4]);
});
