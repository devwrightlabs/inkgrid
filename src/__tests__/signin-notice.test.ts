import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clueMatchSummary, clueMatchText } from '../utils/clueMatch';
import { emptyMarks, type Puzzle } from '../utils/nonogram';

const home = readFileSync(new URL('../pages/HomePage.tsx', import.meta.url), 'utf8');

test('homepage keeps one Sign in with Pi button and adds the stay-signed-in notice', () => {
  assert.equal((home.match(/Sign in with Pi/g) || []).length, 1);
  assert.match(home, /You'll stay signed in on this device until you sign out. Sign out on shared phones./);
  assert.match(home, /aria-describedby="signin-stay-notice"/);
  assert.match(home, /id="signin-stay-notice"/);
});

const puzzle: Puzzle = {
  id: 'tiny',
  title: 'Tiny',
  size: 3,
  rows: ['#.#', '###', '...'],
};

test('clue match counts only lines whose marks match the clue groups and ignores the picture', () => {
  const marks = emptyMarks(3);
  assert.deepEqual(clueMatchSummary(puzzle, marks), { rows: 0, cols: 0, size: 3 });
  // Row 2 filled and crossed to match clue 3, without looking at whether those fills are the picture.
  marks[1] = [1, 1, 1];
  const summary = clueMatchSummary(puzzle, marks);
  assert.equal(summary.rows, 1);
  assert.match(clueMatchText(puzzle, marks), /Matching groups can still be in the wrong places/);
  assert.doesNotMatch(clueMatchText(puzzle, marks), /finished|correct|solution/i);
});
