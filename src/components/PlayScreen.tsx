import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Eraser, Lightbulb, Move, Share2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { solutionGrid, type Mark, type Puzzle } from '../utils/nonogram';
import {
  applyCells,
  computeStreak,
  formatTime,
  isSolved,
  logicCompass,
  newBoard,
  reconcileReserves,
  shareText,
  undo,
  wrongFills,
  type Board,
  type CompassHint,
  type Tool,
} from '../utils/game';
import { loadBoard, loadPrefs, loadStats, saveBoard, savePrefs, saveStats, type Prefs } from '../utils/store';
import { buildSharedResultPath } from '../utils/shareLinks';
import { lineFocusText } from '../utils/lineFocus';
import { clueMatchText } from '../utils/clueMatch';

export type PlayKind = 'daily' | 'challenge' | 'practice';

interface Props {
  puzzle: Puzzle;
  kind: PlayKind;
  boardId: string;
  label: string;
  today: string;
  onStatsChange?: () => void;
}

export function PlayScreen({ puzzle, kind, boardId, label, today, onStatsChange }: Props) {
  const n = puzzle.size;
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [board, setBoard] = useState<Board>(() => newBoard(n));
  const [elapsed, setElapsed] = useState(0);
  const [hints, setHints] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hint, setHint] = useState<CompassHint | null>(null);
  const [zoom, setZoom] = useState(false);
  const [moveMode, setMoveMode] = useState(false);
  const [focusLine, setFocusLine] = useState<{ axis: 'row' | 'col'; index: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const running = useRef(false);

  // Load saved progress for this puzzle.
  useEffect(() => {
    const saved = loadBoard(kind, boardId, n);
    if (saved) {
      setBoard({ marks: saved.marks, history: saved.history });
      setElapsed(saved.elapsed);
      setHints(saved.hints);
      setMistakes(saved.mistakes);
      setSolved(saved.solved || isSolved(puzzle, saved.marks));
    } else {
      setBoard(newBoard(n));
      setElapsed(0);
      setHints(0);
      setMistakes(0);
      setSolved(false);
    }
    setHint(null);
    setFocusLine(null);
    setNotice(null);
    setShareMsg(null);
    setLoaded(true);
  }, [kind, boardId, n, puzzle]);

  // Persist.
  useEffect(() => {
    if (!loaded) return;
    saveBoard(kind, boardId, { marks: board.marks, history: board.history, elapsed, hints, mistakes, solved });
  }, [board, elapsed, hints, mistakes, solved, loaded, kind, boardId]);

  // Timer runs while the page is visible and the puzzle is unsolved, after the first move.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (solved || document.hidden) return;
      if (!running.current) return;
      setElapsed((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [solved]);

  useEffect(() => {
    running.current = board.history.length > 0 || elapsed > 0;
  }, [board.history.length, elapsed]);

  const recordSolve = useCallback(
    (seconds: number, h: number, m: number) => {
      const stats = loadStats();
      if (kind === 'daily') {
        if (!stats.daily[today]) stats.daily[today] = { seconds, hints: h, mistakes: m };
      } else if (kind === 'challenge') {
        if (!stats.challenge[today]) stats.challenge[today] = { seconds, hints: h, mistakes: m };
      } else if (!stats.practiceSolved[puzzle.id]) {
        stats.practiceSolved[puzzle.id] = { seconds, hints: h };
      }
      saveStats(reconcileReserves(stats, today));
      onStatsChange?.();
    },
    [kind, today, puzzle.id, onStatsChange]
  );

  function commit(next: Board, changedCells: { r: number; c: number }[]) {
    if (solved) return;
    running.current = true;
    setHint(null);
    let result = next;
    let newMistakes = mistakes;
    if (prefs.strict) {
      const wrong = wrongFills(puzzle, result.marks).filter((w) => changedCells.some((c) => c.r === w.r && c.c === w.c));
      if (wrong.length) {
        newMistakes += wrong.length;
        // Strict: a wrong fill turns into a cross and counts as a mistake. No lives, nothing to buy.
        const marks = result.marks.map((row) => row.slice());
        const last = result.history[result.history.length - 1];
        for (const w of wrong) marks[w.r][w.c] = 2;
        result = { marks, history: last ? [...result.history.slice(0, -1), { ...last, cells: last.cells }] : result.history };
        setNotice(wrong.length === 1 ? 'That cell is not part of the picture. Marked with a cross.' : wrong.length + ' cells were not part of the picture.');
      }
    }
    if (prefs.autoCross && !isSolved(puzzle, result.marks)) {
      result = autoCrossLines(result);
    }
    setMistakes(newMistakes);
    setBoard(result);
    if (isSolved(puzzle, result.marks)) {
      setSolved(true);
      recordSolve(elapsed, hints, newMistakes);
    }
  }

  function autoCrossLines(b: Board): Board {
    // When a line's filled cells already satisfy its clues, cross its remaining cells in the same undo step.
    const marks = b.marks.map((row) => row.slice());
    const added: { r: number; c: number; prev: Mark }[] = [];
    // A line counts as done only when its filled cells are exactly the picture's cells in that line.
    // Matching clue counts alone is not enough: a misplaced run can have the same counts.
    const sol = solutionGrid(puzzle);
    const rowDone = (r: number) => sol[r].every((v, c) => (marks[r][c] === 1) === (v === 1)) && sol[r].some((v) => v === 1);
    const colDone = (c: number) => sol.every((row, r) => (marks[r][c] === 1) === (row[c] === 1)) && sol.some((row) => row[c] === 1);
    for (let r = 0; r < n; r++) {
      if (!rowDone(r)) continue;
      for (let c = 0; c < n; c++) if (marks[r][c] === 0) {
        added.push({ r, c, prev: 0 });
        marks[r][c] = 2;
      }
    }
    for (let c = 0; c < n; c++) {
      if (!colDone(c)) continue;
      for (let r = 0; r < n; r++) if (marks[r][c] === 0) {
        added.push({ r, c, prev: 0 });
        marks[r][c] = 2;
      }
    }
    if (!added.length || b.history.length === 0) return b;
    const last = b.history[b.history.length - 1];
    return { marks, history: [...b.history.slice(0, -1), { ...last, cells: [...last.cells, ...added] }] };
  }

  function handleStroke(cells: { r: number; c: number }[], strokeKind: 'tap' | 'drag') {
    if (solved || cells.length === 0) return;
    if (strokeKind === 'tap') {
      commit(applyCells(board, cells, 'tap', prefs.tool, 'tap'), cells);
      return;
    }
    const first = board.marks[cells[0].r][cells[0].c];
    const want: Mark = prefs.tool === 'fill' ? 1 : 2;
    const value: Mark = first === want ? 0 : want;
    commit(applyCells(board, cells, value, prefs.tool, 'drag'), cells);
  }

  function setTool(tool: Tool) {
    const next = { ...prefs, tool };
    setPrefs(next);
    savePrefs(next);
  }

  function togglePref(key: 'strict' | 'autoCross') {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    savePrefs(next);
  }

  function handleUndo() {
    if (solved) return;
    setBoard((b) => undo(b));
    setHint(null);
  }

  function handleCompass() {
    if (solved) return;
    const h = logicCompass(puzzle, board.marks);
    setHint(h);
    if (h.kind === 'deduction') setHints((x) => x + 1);
  }

  function applyHint() {
    if (!hint || hint.kind !== 'deduction') return;
    let b = board;
    for (const cell of hint.cells) b = applyCells(b, [cell], cell.value, prefs.tool, 'hint');
    // group as one undo step
    const merged = {
      cells: hint.cells.map((c) => ({ r: c.r, c: c.c, prev: board.marks[c.r][c.c] })),
      label: 'hint',
    };
    const marks = board.marks.map((r) => r.slice());
    for (const c of hint.cells) marks[c.r][c.c] = c.value;
    void b;
    const next = { marks, history: [...board.history, merged] };
    setBoard(next);
    setHint(null);
    if (isSolved(puzzle, marks)) {
      setSolved(true);
      recordSolve(elapsed, hints, mistakes);
    }
  }

  function handleReset() {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    setBoard(newBoard(n));
    setElapsed(0);
    setHint(null);
    setConfirmReset(false);
    setSolved(false);
  }

  const streak = useMemo(() => computeStreak(loadStats(), today).current, [solved, today]);

  async function handleShare() {
    const streakNow = computeStreak(loadStats(), today).current;
    const link =
      window.location.origin +
      buildSharedResultPath({ date: today, kind, size: n as 5 | 8 | 10, seconds: elapsed, hints, mistakes, streak: kind === 'daily' ? streakNow : 0 });
    const text = shareText({ label, seconds: elapsed, hints, mistakes, streak: kind === 'daily' ? streakNow : 0, size: n, strict: prefs.strict }) + '\n' + link;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'InkGrid', text });
        setShareMsg('Result shared.');
        return;
      }
    } catch {
      /* fall through to copy */
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareMsg('Result copied. It shows your time, not the picture.');
    } catch {
      setShareMsg(text);
    }
  }

  function downloadCard() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FBF7F0';
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = '#1E1B3A';
    ctx.fillRect(0, 0, 1080, 170);
    ctx.fillStyle = '#FBF7F0';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('InkGrid', 64, 112);
    ctx.font = '36px sans-serif';
    ctx.fillText(label, 420, 108);
    const gridPx = 640;
    const cs = gridPx / n;
    const ox = (1080 - gridPx) / 2;
    const oy = 230;
    const sol = solutionGrid(puzzle);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = sol[r][c] ? '#2B2A6B' : '#EFE7DA';
        ctx.fillRect(ox + c * cs + 3, oy + r * cs + 3, cs - 6, cs - 6);
      }
    }
    ctx.fillStyle = '#1E1B3A';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(puzzle.title, 64, 960);
    ctx.font = '40px sans-serif';
    ctx.fillStyle = '#4B4768';
    ctx.fillText('Solved in ' + formatTime(elapsed) + '  ·  Hints ' + hints, 64, 1024);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'inkgrid-' + boardId + '.png';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setShareMsg('Picture card saved.');
    }, 'image/png');
  }

  const highlight = hint?.kind === 'deduction' ? hint.cells.map((c) => ({ r: c.r, c: c.c })) : [];

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-[#E4572E]">{label}</p>
          <h1 className="text-xl font-bold leading-tight">{solved ? puzzle.title : n + '×' + n + ' picture puzzle'}</h1>
        </div>
        <div className="shrink-0 rounded-2xl border border-[#E3DACA] bg-white px-3 py-2 text-right">
          <p className="text-xs font-semibold text-[#4B4768]">Time</p>
          <p className="text-lg font-extrabold tabular-nums" data-testid="timer">{formatTime(elapsed)}</p>
        </div>
      </div>

      {n > 5 && !solved ? (
        <div className="flex items-center justify-between gap-2" data-testid="drag-mode-bar">
          <p className="text-xs font-semibold text-[#4B4768]">Board drag</p>
          <div className="inline-flex overflow-hidden rounded-full border border-[#E3DACA] bg-white" role="group" aria-label="Board drag mode">
            <button
              type="button"
              aria-pressed={!moveMode}
              onClick={() => setMoveMode(false)}
              className={`inline-flex min-h-[44px] items-center px-4 text-xs font-bold ${!moveMode ? 'bg-[#2B2A6B] text-white' : 'text-[#1E1B3A]'}`}
            >
              Draw
            </button>
            <button
              type="button"
              aria-pressed={moveMode}
              onClick={() => setMoveMode(true)}
              className={`inline-flex min-h-[44px] items-center gap-1 px-4 text-xs font-bold ${moveMode ? 'bg-[#2B2A6B] text-white' : 'text-[#1E1B3A]'}`}
            >
              <Move className="h-4 w-4" aria-hidden="true" />
              Move
            </button>
          </div>
        </div>
      ) : null}

      {focusLine && !solved ? (
        <p className="rounded-2xl border border-[#E3DACA] bg-white px-3 py-2 text-sm text-[#1E1B3A]" role="status" data-testid="line-focus">
          {lineFocusText(puzzle, board.marks, focusLine)}
        </p>
      ) : null}

      <PuzzleBoard
        puzzle={puzzle}
        marks={board.marks}
        tool={prefs.tool}
        solved={solved}
        highlight={highlight}
        highlightLine={hint?.line ?? focusLine}
        focusLine={focusLine}
        onFocusLine={(line) => setFocusLine((cur) => (cur && line && cur.axis === line.axis && cur.index === line.index ? null : line))}
        zoom={zoom}
        moveMode={moveMode}
        onStroke={handleStroke}
      />

      {!solved ? (
        <p className="rounded-2xl border border-[#E3DACA] bg-white px-3 py-2 text-xs leading-relaxed text-[#4B4768]" role="status" data-testid="clue-match">
          {clueMatchText(puzzle, board.marks)}
        </p>
      ) : null}

      {notice && !solved ? (
        <p className="rounded-2xl border border-[#F0C9BA] bg-[#FFF6F2] px-3 py-2 text-sm text-[#9A3412]" role="status">{notice}</p>
      ) : null}

      {!solved ? (
        <>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Drawing tool">
            <button
              type="button"
              aria-pressed={prefs.tool === 'fill'}
              onClick={() => setTool('fill')}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border text-sm font-extrabold ${
                prefs.tool === 'fill' ? 'border-[#2B2A6B] bg-[#2B2A6B] text-white' : 'border-[#E3DACA] bg-white text-[#1E1B3A]'
              }`}
            >
              <span className={`inline-block h-5 w-5 rounded ${prefs.tool === 'fill' ? 'bg-white' : 'bg-[#2B2A6B]'}`} aria-hidden="true" />
              Fill
            </button>
            <button
              type="button"
              aria-pressed={prefs.tool === 'cross'}
              onClick={() => setTool('cross')}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border text-sm font-extrabold ${
                prefs.tool === 'cross' ? 'border-[#9A3412] bg-[#9A3412] text-white' : 'border-[#E3DACA] bg-white text-[#1E1B3A]'
              }`}
            >
              <span className="text-lg leading-none" aria-hidden="true">✕</span>
              Cross
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={handleUndo} disabled={board.history.length === 0} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#E3DACA] bg-white text-sm font-bold disabled:opacity-50">
              <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo
            </button>
            <button type="button" onClick={handleCompass} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#E4572E] bg-[#FFF1EA] text-sm font-bold text-[#9A3412]">
              <Compass className="h-4 w-4" aria-hidden="true" /> Compass
            </button>
            <button type="button" onClick={handleReset} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#E3DACA] bg-white text-sm font-bold">
              <Eraser className="h-4 w-4" aria-hidden="true" /> {confirmReset ? 'Confirm' : 'Reset'}
            </button>
          </div>

          {hint ? (
            <section className={`rounded-2xl border px-3 py-3 ${hint.kind === 'conflict' ? 'border-[#F0C9BA] bg-[#FFF6F2]' : 'border-[#F3C7B4] bg-[#FFF8F4]'}`} role="status" aria-live="polite">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A3412]">
                <Lightbulb className="h-4 w-4" aria-hidden="true" /> Logic Compass
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#1E1B3A]">{hint.message}</p>
              {hint.kind === 'deduction' ? (
                <button type="button" onClick={applyHint} className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#E4572E] px-3 text-sm font-extrabold text-white">
                  Apply this deduction
                </button>
              ) : null}
            </section>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={prefs.strict} onClick={() => togglePref('strict')} className="inline-flex min-h-[44px] items-center rounded-full border border-[#E3DACA] bg-white px-4 text-xs font-bold">
              {prefs.strict ? 'Strict mode on' : 'Zen mode on'}
            </button>
            {n > 5 ? (
              <button type="button" aria-pressed={zoom} onClick={() => setZoom((z) => !z)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E3DACA] bg-white px-4 text-xs font-bold">
                {zoom ? <ZoomOut className="h-4 w-4" aria-hidden="true" /> : <ZoomIn className="h-4 w-4" aria-hidden="true" />}
                {zoom ? 'Zoom out' : '2× zoom'}
              </button>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-[#4B4768]">
            Tap a cell to use the selected tool, tap it again to clear it. Drag along a row or column to paint several cells. Logic Compass explains the next deduction from the clues.
          </p>
        </>
      ) : (
        <section className="space-y-3 rounded-3xl border border-[#C9DDCB] bg-[#EAF5EC] p-4" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1F5A34]">Solved</p>
          <h2 className="text-xl font-extrabold text-[#1E1B3A]">You revealed: {puzzle.title}</h2>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white p-2"><dt className="text-xs font-semibold text-[#4B4768]">Time</dt><dd className="text-base font-extrabold">{formatTime(elapsed)}</dd></div>
            <div className="rounded-2xl bg-white p-2"><dt className="text-xs font-semibold text-[#4B4768]">Hints</dt><dd className="text-base font-extrabold">{hints}</dd></div>
            <div className="rounded-2xl bg-white p-2"><dt className="text-xs font-semibold text-[#4B4768]">{kind === 'daily' ? 'Streak' : 'Mistakes'}</dt><dd className="text-base font-extrabold">{kind === 'daily' ? streak : mistakes}</dd></div>
          </dl>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={handleShare} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#2B2A6B] text-sm font-extrabold text-white">
              <Share2 className="h-4 w-4" aria-hidden="true" /> Share result
            </button>
            <button type="button" onClick={downloadCard} className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#2B2A6B] bg-white text-sm font-extrabold text-[#2B2A6B]">
              Save picture card
            </button>
          </div>
          {shareMsg ? <p className="whitespace-pre-line rounded-2xl bg-white px-3 py-2 text-sm text-[#1E1B3A]" role="status">{shareMsg}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            {kind !== 'challenge' ? (
              <Link to="/challenge" className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E3DACA] bg-white text-sm font-bold">10×10 challenge</Link>
            ) : (
              <Link to="/daily" className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E3DACA] bg-white text-sm font-bold">Daily Mini</Link>
            )}
            <Link to="/practice" className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E3DACA] bg-white text-sm font-bold">Practice more</Link>
            <Link to="/shelf" className="col-span-2 flex min-h-[48px] items-center justify-center rounded-2xl border border-[#D6D1F0] bg-[#EEEBFA] text-sm font-bold text-[#2B2A6B]">See it on your Picture Shelf</Link>
          </div>
        </section>
      )}
    </div>
  );
}
