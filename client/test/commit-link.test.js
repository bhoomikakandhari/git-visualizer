import assert from 'node:assert/strict';
import test from 'node:test';
import { replayCommitHref } from '../src/commit-link.js';

const first = 'c'.repeat(40);
const last = 'd'.repeat(40);

test('the paused frame determines the full immutable commit destination', () => {
  assert.equal(replayCommitHref('Example-org', 'repo.name_v2', { sha: first }, false),
    'https://github.com/Example-org/repo.name_v2/commit/' + first);
  assert.equal(replayCommitHref('Example-org', 'repo.name_v2', { sha: last.toUpperCase() }, false),
    'https://github.com/Example-org/repo.name_v2/commit/' + last);
  assert.equal(replayCommitHref('Example-org', 'repo.name_v2', { sha: first }, true), null);
});

test('missing and old cached frames, invalid IDs and malformed route segments omit the link', () => {
  for (const frame of [undefined, null, { t: 1, a: 0, f: [] }, { sha: first.slice(0, 7) },
    { sha: first.slice(1) + '\n' }, { sha: first + '\n' }, { sha: 'z'.repeat(40) }]) {
    assert.equal(replayCommitHref('owner', 'repo', frame, false), null);
  }
  for (const [owner, name] of [['owner', '..'], ['owner', '.'], ['owner', 'bad\nrepo'],
    ['owner', 'repo\n'], ['owner\n', 'repo'], ['owner', 'repo?next=wrong'], ['invalid/owner', 'repo']]) {
    assert.equal(replayCommitHref(owner, name, { sha: first }, false), null);
  }
});
