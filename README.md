# InkGrid

Daily nonogram picture-logic puzzle by DevWright Labs.

InkGrid gives one shared picture puzzle every day. Fill cells from the number clues to reveal the hidden picture. Every bundled puzzle is checked to be solvable by line logic alone with exactly one solution.

## Features

- Daily Mini (5x5, large cells) plus an optional Daily Challenge (10x10) with drag-to-paint, Fill/Cross toggle, and zoom
- Tap to fill or cross, drag along a row or column, undo, reset
- Logic Compass: points to the next line that logic can settle and explains why, or flags marks that contradict the clues
- Ink Reserve: every 5 streak days earns a reserve that covers one missed day
- Zen or Strict mode, auto-cross of completed lines, dimmed clues for finished lines
- Practice puzzles in 5x5, 8x8, and 10x10
- Streaks, spoiler-safe share text with a validated result link, PNG picture card, daily reminder .ics
- All progress stored on the device

## Stack

- React 19, Vite, TypeScript, Tailwind CSS
- Cloudflare Pages worker with PiNet framing CSP and 404 `X-Robots-Tag: noindex, nofollow`
- Pi Auth only, verified server-side with Pi Platform `GET /v2/me`
- No payments, no database

## Scripts

```bash
npm test
npm run build
```

Not deployed. Prepared for CTO Ship Gate.
