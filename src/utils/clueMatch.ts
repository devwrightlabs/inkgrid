import { colClues, isLineComplete, rowClues, type Mark, type Puzzle } from './nonogram';

/**
 * Counts rows and columns whose own marks already match their clue groups.
 * Uses only the clues and the player's marks, never the hidden picture.
 * Matching groups can still sit in the wrong places, so this is not a correctness check.
 */
export function clueMatchSummary(puzzle: Puzzle, marks: Mark[][]): { rows: number; cols: number; size: number } {
  const n = puzzle.size;
  const rows = rowClues(puzzle);
  const cols = colClues(puzzle);
  let rowHits = 0;
  let colHits = 0;
  for (let r = 0; r < n; r++) {
    if (isLineComplete(marks[r] ?? [], rows[r] ?? [])) rowHits++;
  }
  for (let c = 0; c < n; c++) {
    const line: Mark[] = [];
    for (let r = 0; r < n; r++) line.push(marks[r]?.[c] ?? 0);
    if (isLineComplete(line, cols[c] ?? [])) colHits++;
  }
  return { rows: rowHits, cols: colHits, size: n };
}

export function clueMatchText(puzzle: Puzzle, marks: Mark[][]): string {
  const s = clueMatchSummary(puzzle, marks);
  return (
    'Clue groups matched: ' +
    s.rows +
    ' of ' +
    s.size +
    ' rows, ' +
    s.cols +
    ' of ' +
    s.size +
    ' columns. Matching groups can still be in the wrong places.'
  );
}
