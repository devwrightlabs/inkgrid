import { colClues, rowClues, type Mark, type Puzzle } from './nonogram';

export interface LineRef {
  axis: 'row' | 'col';
  index: number;
}

/** Runs of filled cells in the player's own marks. Unknown and crossed cells both end a run. */
export function filledRuns(cells: Mark[]): number[] {
  const runs: number[] = [];
  let run = 0;
  for (const m of cells) {
    if (m === 1) run++;
    else if (run) {
      runs.push(run);
      run = 0;
    }
  }
  if (run) runs.push(run);
  return runs;
}

function sameRuns(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/**
 * Line Focus: tapping a row or column clue pins that line and reports progress
 * from the clues and the player's own marks only. It never reads the hidden picture.
 * Matching filled runs only means the group lengths match the clues. The groups can
 * still sit in the wrong places, so the message never says the line is finished.
 */
export function lineFocusText(puzzle: Puzzle, marks: Mark[][], line: LineRef): string {
  const n = puzzle.size;
  const clues = (line.axis === 'row' ? rowClues(puzzle)[line.index] : colClues(puzzle)[line.index]).filter(Boolean);
  const needed = clues.reduce((sum, v) => sum + v, 0);
  const cells: Mark[] = [];
  for (let i = 0; i < n; i++) {
    cells.push(line.axis === 'row' ? marks[line.index][i] : marks[i][line.index]);
  }
  const filled = cells.filter((m) => m === 1).length;
  const crossed = cells.filter((m) => m === 2).length;
  const name = (line.axis === 'row' ? 'Row ' : 'Column ') + (line.index + 1);
  const clueText = clues.length ? clues.join(' ') : '0';
  if (filled > needed) {
    return name + ' (' + clueText + ') has ' + filled + ' filled cells, more than its clues allow (' + needed + '). Undo or clear the extra fill.';
  }
  if (needed === 0) {
    return name + ' is empty in the picture. Cross every cell in this line.';
  }
  const left = needed - filled;
  if (left === 0) {
    if (sameRuns(filledRuns(cells), clues)) {
      return (
        name +
        ' (' +
        clueText +
        '): the filled groups match the clue lengths, but they may still be in the wrong places. This does not confirm the line is finished.'
      );
    }
    return (
      name +
      ' (' +
      clueText +
      '): ' +
      filled +
      ' cells are filled, but the filled groups do not match the clues yet. Check the gaps between groups, and move or clear fills that are in the wrong place.'
    );
  }
  return (
    name +
    ' (' +
    clueText +
    '): ' +
    filled +
    ' of ' +
    needed +
    ' filled, ' +
    left +
    (left === 1 ? ' still to fill' : ' still to fill') +
    '. ' +
    crossed +
    (crossed === 1 ? ' cell is crossed.' : ' cells are crossed.') +
    ' Tap the clue again to clear the focus.'
  );
}
