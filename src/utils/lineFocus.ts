import { colClues, rowClues, type Mark, type Puzzle } from './nonogram';

export interface LineRef {
  axis: 'row' | 'col';
  index: number;
}

/**
 * Line Focus: tapping a row or column clue pins that line and reports progress
 * from the clues and the player's own marks only. It never reads the hidden picture.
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
    return name + ' (' + clueText + '): all ' + needed + ' filled cells are marked. Cross any cells still empty in this line.';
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
