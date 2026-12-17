import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableFiles, fileDate, languages, replayCopy } from '../src/components/replay-ui.js';

test('only paths already seen in this frame are offered, including lowercase matches', () => {
  const catalog = [{ i: 0, path: 'README.md', changed: 0 }, { i: 1, path: 'src/Later.js', changed: 4 },
    { i: 2, path: 'package-lock.json', changed: 1 }];
  const generated = (path) => path.endsWith('lock.json');
  assert.deepEqual(availableFiles(catalog, 1, '', true, generated).map(({ i }) => i), [0]);
  assert.deepEqual(availableFiles(catalog, 5, '  LATER ', false, generated).map(({ i }) => i), [1]);
  assert.deepEqual(availableFiles(catalog, 2, 'later', false, generated), []);
});

test('each language contains every control label and a guide; unknown locale falls back', () => {
  const english = replayCopy('en');
  for (const locale of Object.keys(languages)) {
    assert.deepEqual(Object.keys(replayCopy(locale)), Object.keys(english));
    assert.ok(replayCopy(locale).guideIntro.length > 15);
    assert.ok(fileDate(1_720_000_000, locale).includes('2024'));
  }
  assert.equal(replayCopy('bad-locale'), english);
});
