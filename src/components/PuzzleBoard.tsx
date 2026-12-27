import { useEffect, useRef, useState } from 'react';
import { colClues, rowClues, solutionGrid, type Mark, type Puzzle } from '../utils/nonogram';
import type { Tool } from '../utils/game';

interface Props {
  puzzle: Puzzle;
  marks: Mark[][];
  tool: Tool;
  solved: boolean;
  highlight?: { r: number; c: number }[];
  highlightLine?: { axis: 'row' | 'col'; index: number } | null;
  zoom: boolean;
  /** Move mode: dragging anywhere on the board, including on cells, pans it instead of painting. */
  moveMode?: boolean;
  focusLine?: { axis: 'row' | 'col'; index: number } | null;
  onFocusLine?: (line: { axis: 'row' | 'col'; index: number }) => void;
  onStroke: (cells: { r: number; c: number }[], kind: 'tap' | 'drag') => void;
}

const BIG = 46; // zoomed cell size for 8×8 and 10×10, keeps every cell >= 44px

export function PuzzleBoard({ puzzle, marks, tool, solved, highlight = [], highlightLine = null, zoom, moveMode = false, focusLine = null, onFocusLine, onStroke }: Props) {
  const n = puzzle.size;
  const rows = rowClues(puzzle);
  const cols = colClues(puzzle);
  const maxRowClues = Math.max(1, ...rows.map((c) => c.filter(Boolean).length));
  const maxColClues = Math.max(1, ...cols.map((c) => c.filter(Boolean).length));
  const wrapRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(52);
  const stroke = useRef<{ cells: { r: number; c: number }[]; moved: boolean; id: number } | null>(null);
  const hl = new Set(highlight.map((h) => h.r + ',' + h.c));
  const focused = (r: number, c: number) =>
    Boolean(focusLine && ((focusLine.axis === 'row' && focusLine.index === r) || (focusLine.axis === 'col' && focusLine.index === c)));

  const scrollable = n > 5;
  const moving = scrollable && moveMode && !solved;
  const panTouch = scrollable ? 'pan-x pan-y' : 'none';
  const cell = scrollable ? (zoom ? BIG + 10 : BIG) : fit;

  useEffect(() => {
    if (scrollable) return;
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const clueW = Math.min(64, 14 * maxRowClues + 10);
      const avail = w - clueW - 4;
      setFit(Math.max(48, Math.floor(avail / n)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scrollable, n, maxRowClues]);

  const clueW = scrollable ? Math.max(44, 13 * maxRowClues + 10) : Math.min(64, 14 * maxRowClues + 10);
  const clueH = Math.max(44, 16 * maxColClues + 8);

  function cellFromPoint(x: number, y: number) {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const target = el?.closest('[data-cell]') as HTMLElement | null;
    if (!target) return null;
    const [r, c] = (target.dataset.cell || '').split(',').map(Number);
    if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
    return { r, c };
  }

  function onPointerDown(e: React.PointerEvent) {
    if (solved || moving) return;
    const c = cellFromPoint(e.clientX, e.clientY);
    if (!c) return;
    stroke.current = { cells: [c], moved: false, id: e.pointerId };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    const c = cellFromPoint(e.clientX, e.clientY);
    if (!c) return;
    const last = s.cells[s.cells.length - 1];
    if (last.r === c.r && last.c === c.c) return;
    // Keep strokes straight along a row or column, like drawing a line of ink.
    const first = s.cells[0];
    if (c.r !== first.r && c.c !== first.c) return;
    s.moved = true;
    s.cells.push(c);
  }

  function onPointerUp(e: React.PointerEvent) {
    const s = stroke.current;
    stroke.current = null;
    if (!s || s.id !== e.pointerId || moving) return;
    if (!s.moved) onStroke([s.cells[0]], 'tap');
    else onStroke(s.cells, 'drag');
  }

  // Dim a clue only when that line's filled cells exactly match the picture, so a misplaced run never looks finished.
  const sol = solutionGrid(puzzle);
  const rowDone = marks.map((row, r) => sol[r].every((v, c) => (row[c] === 1) === (v === 1)));
  const colDone = Array.from({ length: n }, (_, c) => sol.every((row, r) => (marks[r][c] === 1) === (row[c] === 1)));

  return (
    <div ref={wrapRef} className="w-full">
      <div
        className={scrollable ? 'max-w-full overflow-auto rounded-2xl border border-[#E3DACA] bg-white p-1' : ''}
        style={scrollable ? { maxHeight: '62dvh', touchAction: panTouch, WebkitOverflowScrolling: 'touch' } : undefined}
        data-move-mode={moving ? 'on' : 'off'}
        data-testid="board-scroll"
      >
        <div
          className="inline-grid select-none"
          style={{
            gridTemplateColumns: clueW + 'px repeat(' + n + ', ' + cell + 'px)',
            gridTemplateRows: clueH + 'px repeat(' + n + ', ' + cell + 'px)',
            touchAction: scrollable ? 'pan-x pan-y' : 'none',
          }}
          role="grid"
          aria-label={puzzle.size + ' by ' + puzzle.size + ' puzzle grid'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            stroke.current = null;
          }}
        >
          <div aria-hidden="true" className={scrollable ? 'sticky left-0 top-0 z-20 bg-white' : ''} />
          {cols.map((clue, c) => (
            <button
              key={'c' + c}
              type="button"
              disabled={solved || !onFocusLine}
              onClick={() => onFocusLine?.({ axis: 'col', index: c })}
              aria-pressed={focusLine?.axis === 'col' && focusLine.index === c}
              className={`${scrollable ? 'sticky top-0 z-10 bg-white ' : ''}flex min-h-[44px] min-w-[44px] flex-col items-center justify-end pb-1 text-[13px] font-bold leading-[16px] ${
                colDone[c] ? 'text-[#B3AB9C] line-through decoration-1' : 'text-[#1E1B3A]'
              } ${(highlightLine?.axis === 'col' && highlightLine.index === c) || (focusLine?.axis === 'col' && focusLine.index === c) ? 'rounded-lg bg-[#FFE3D6]' : ''}`}
              aria-label={'Focus column ' + (c + 1) + ', clues ' + (clue.filter(Boolean).join(' ') || '0')}
            >
              {(clue.filter(Boolean).length ? clue.filter(Boolean) : [0]).map((v, i) => (
                <span key={i}>{v}</span>
              ))}
            </button>
          ))}
          {marks.map((row, r) => (
            <RowFragment key={'r' + r}>
              <button
                type="button"
                disabled={solved || !onFocusLine}
                onClick={() => onFocusLine?.({ axis: 'row', index: r })}
                aria-pressed={focusLine?.axis === 'row' && focusLine.index === r}
                className={`${scrollable ? 'sticky left-0 z-10 bg-white ' : ''}flex min-h-[44px] min-w-[44px] items-center justify-end gap-1 pr-1.5 text-[13px] font-bold ${
                  rowDone[r] ? 'text-[#B3AB9C] line-through decoration-1' : 'text-[#1E1B3A]'
                } ${(highlightLine?.axis === 'row' && highlightLine.index === r) || (focusLine?.axis === 'row' && focusLine.index === r) ? 'rounded-lg bg-[#FFE3D6]' : ''}`}
                aria-label={'Focus row ' + (r + 1) + ', clues ' + (rows[r].filter(Boolean).join(' ') || '0')}
              >
                {(rows[r].filter(Boolean).length ? rows[r].filter(Boolean) : [0]).map((v, i) => (
                  <span key={i}>{v}</span>
                ))}
              </button>
              {row.map((m, c) => {
                const thick = (c + 1) % 5 === 0 && c !== n - 1;
                const thickR = (r + 1) % 5 === 0 && r !== n - 1;
                const label = 'Row ' + (r + 1) + ', column ' + (c + 1) + ', ' + (m === 1 ? 'filled' : m === 2 ? 'crossed' : 'empty');
                return (
                  <button
                    key={c}
                    type="button"
                    data-cell={r + ',' + c}
                    role="gridcell"
                    aria-label={label}
                    disabled={solved}
                    onClick={() => {
                      // In Move mode a tap still marks the cell; only drags pan the board.
                      if (moving) onStroke([{ r, c }], 'tap');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onStroke([{ r, c }], 'tap');
                      }
                    }}
                    className={`relative flex items-center justify-center border-[#CFC3B0] p-0 ${thick ? 'border-r-2 border-r-[#8E86A8]' : 'border-r'} ${
                      thickR ? 'border-b-2 border-b-[#8E86A8]' : 'border-b'
                    } ${c === 0 ? 'border-l' : ''} ${r === 0 ? 'border-t' : ''} ${
                      hl.has(r + ',' + c) ? 'bg-[#FFE3D6] ring-2 ring-inset ring-[#E4572E]' : focused(r, c) ? 'bg-[#FFF1EA]' : 'bg-[#FFFDF9]'
                    }`}
                    style={{ width: cell, height: cell, touchAction: moving ? 'pan-x pan-y' : 'none' }}
                  >
                    {m === 1 ? (
                      <span
                        className={`block rounded-[5px] ${solved ? 'ink-wash bg-[#2B2A6B]' : 'bg-[#2B2A6B]'}`}
                        style={{ width: cell - 8, height: cell - 8, animationDelay: solved ? (r + c) * 45 + 'ms' : undefined }}
                      />
                    ) : m === 2 ? (
                      <svg width={cell * 0.42} height={cell * 0.42} viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4 4l12 12M16 4L4 16" stroke="#9A3412" strokeWidth="2.6" strokeLinecap="round" />
                      </svg>
                    ) : null}
                  </button>
                );
              })}
            </RowFragment>
          ))}
        </div>
      </div>
      {scrollable && !solved ? (
        <p className="mt-2 text-xs text-[#4B4768]" data-testid="board-help">
          {moving
            ? 'Move mode is on. Drag anywhere on the board, even on a cell, to scroll. Tap a cell to mark it. Switch to Draw to paint across a row or column.'
            : 'Cells are ' + cell + 'px. Drag across a row or column to paint with the ' + (tool === 'fill' ? 'Fill' : 'Cross') + ' tool. To scroll the board, turn on Move and drag anywhere.'}
        </p>
      ) : null}
    </div>
  );
}

function RowFragment({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
