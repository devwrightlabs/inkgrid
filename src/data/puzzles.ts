import type { Puzzle } from '../utils/nonogram';

// Hand-drawn picture pack. Every puzzle is checked by scripts/validate-puzzles.ts
// (and by the unit tests) to be solvable by line logic alone with exactly one solution.

export const MINI_PUZZLES: Puzzle[] = [
  { id: 'mini-heart', title: 'Heart', size: 5, rows: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
  { id: 'mini-cup', title: 'Cup', size: 5, rows: ['####.', '####.', '####.', '.###.', '.....'] },
  { id: 'mini-arrow', title: 'Arrow', size: 5, rows: ['..#..', '...#.', '#####', '...#.', '..#..'] },
  { id: 'mini-house', title: 'House', size: 5, rows: ['..#..', '.###.', '#####', '##.##', '##.##'] },
  { id: 'mini-tree', title: 'Tree', size: 5, rows: ['..#..', '.###.', '#####', '..#..', '.###.'] },
  { id: 'mini-fish', title: 'Fish', size: 5, rows: ['..##.', '#.###', '#####', '#.###', '..##.'] },
  { id: 'mini-moon', title: 'Moon', size: 5, rows: ['..###', '.##..', '##...', '.##..', '..###'] },
  { id: 'mini-key', title: 'Key', size: 5, rows: ['.##..', '#..#.', '.##..', '..#.#', '..###'] },
  { id: 'mini-boat', title: 'Boat', size: 5, rows: ['..#..', '..##.', '..###', '#####', '..##.'] },
  { id: 'mini-star', title: 'Star', size: 5, rows: ['..#..', '#####', '.###.', '.##.#', '#...#'] },
  { id: 'mini-mushroom', title: 'Mushroom', size: 5, rows: ['.###.', '#####', '#####', '..#..', '.##..'] },
  { id: 'mini-umbrella', title: 'Umbrella', size: 5, rows: ['..#..', '.###.', '#####', '..#..', '.##..'] },
  { id: 'mini-flag', title: 'Flag', size: 5, rows: ['#.###', '#.###', '#....', '#....', '#....'] },
  { id: 'mini-crown', title: 'Crown', size: 5, rows: ['#.#.#', '#.#.#', '#####', '#####', '.....'] },
  { id: 'mini-cat', title: 'Cat', size: 5, rows: ['#...#', '#####', '#.#.#', '#####', '.###.'] },
  { id: 'mini-anchor', title: 'Anchor', size: 5, rows: ['..#..', '.###.', '..#..', '#.#.#', '.###.'] },
  { id: 'mini-diamond', title: 'Diamond', size: 5, rows: ['..#..', '.###.', '#####', '.###.', '..#..'] },
  { id: 'mini-bell', title: 'Bell', size: 5, rows: ['..#..', '.###.', '.###.', '#####', '..#..'] },
  { id: 'mini-ghost', title: 'Ghost', size: 5, rows: ['.###.', '#####', '#.#.#', '#####', '#.#.#'] },
  { id: 'mini-rocket', title: 'Rocket', size: 5, rows: ['..#..', '.###.', '.###.', '#####', '#.#.#'] },
  { id: 'mini-leaf', title: 'Leaf', size: 5, rows: ['...##', '..###', '.####', '###..', '#....'] },
  { id: 'mini-hourglass', title: 'Hourglass', size: 5, rows: ['#####', '.###.', '..#..', '.###.', '#####'] },
  { id: 'mini-plus', title: 'Plus', size: 5, rows: ['..#..', '..#..', '#####', '..#..', '..#..'] },
  { id: 'mini-check', title: 'Check mark', size: 5, rows: ['....#', '...##', '#.##.', '###..', '##...'] },
  { id: 'mini-stairs', title: 'Stairs', size: 5, rows: ['#....', '##...', '###..', '####.', '#####'] },
  { id: 'mini-smile', title: 'Smile', size: 5, rows: ['.#.#.', '.#.#.', '.....', '##.##', '.###.'] },
  { id: 'mini-bird', title: 'Bird', size: 5, rows: ['..##.', '#.##.', '.###.', '..##.', '...#.'] },
  { id: 'mini-candle', title: 'Candle', size: 5, rows: ['..#..', '..#..', '.###.', '.###.', '.###.'] },
  { id: 'mini-envelope', title: 'Envelope', size: 5, rows: ['#####', '##.##', '#.#.#', '#...#', '#####'] },
  { id: 'mini-paw', title: 'Paw print', size: 5, rows: ['#.#.#', '#.#.#', '.....', '.###.', '.###.'] },
];

export const EIGHT_PUZZLES: Puzzle[] = [
  { id: 'eight-apple', title: 'Apple', size: 8, rows: ['...##...', '..#.....', '.######.', '########', '########', '########', '.######.', '..#..#..'] },
  { id: 'eight-butterfly', title: 'Butterfly', size: 8, rows: ['##....##', '###..###', '########', '.######.', '.######.', '########', '###..###', '##....##'] },
  { id: 'eight-sailboat', title: 'Sailboat', size: 8, rows: ['...#....', '...##...', '...###..', '...####.', '...#####', '........', '########', '.######.'] },
  { id: 'eight-flower', title: 'Flower', size: 8, rows: ['..####..', '.######.', '.######.', '..####..', '...##...', '#..##..#', '#######.', '...##...'] },
  { id: 'eight-mug', title: 'Coffee mug', size: 8, rows: ['..#.#...', '........', '######..', '######.#', '######.#', '######.#', '######..', '.####...'] },
  { id: 'eight-castle', title: 'Castle', size: 8, rows: ['#.#..#.#', '###..###', '###..###', '########', '########', '###..###', '###..###', '###..###'] },
];

export const TEN_PUZZLES: Puzzle[] = [
  {
    id: 'ten-lighthouse', title: 'Lighthouse', size: 10,
    rows: ['....##....', '...####...', '...#..#...', '...####...', '....##....', '....##....', '...####...', '...####...', '..######..', '.########.'],
  },
  {
    id: 'ten-heart', title: 'Big heart', size: 10,
    rows: ['.##....##.', '####..####', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....', '..........'],
  },
  {
    id: 'ten-rocket', title: 'Rocket launch', size: 10,
    rows: ['....##....', '...####...', '...####...', '...#..#...', '...####...', '..######..', '.########.', '.########.', '..#.##.#..', '...#..#...'],
  },
  {
    id: 'ten-cat', title: 'Cat face', size: 10,
    rows: ['.#......#.', '.##....##.', '.########.', '##########', '##.####.##', '##########', '####..####', '.########.', '..######..', '...####...'],
  },
  {
    id: 'ten-tree', title: 'Pine tree', size: 10,
    rows: ['....##....', '...####...', '..######..', '...####...', '..######..', '.########.', '..######..', '.########.', '##########', '....##....'],
  },
  {
    id: 'ten-fish', title: 'Fish', size: 10,
    rows: ['..........', '...####..#', '..#####.##', '.######.##', '#########.', '.######.##', '..#####.##', '...####..#', '..........', '..........'],
  },
  {
    id: 'ten-house', title: 'Cottage', size: 10,
    rows: ['....##....', '...####...', '..######..', '.########.', '##########', '.########.', '.##.##.##.', '.##.##.##.', '.########.', '.########.'],
  },
  {
    id: 'ten-cup', title: 'Teacup', size: 10,
    rows: ['...#..#...', '..........', '########..', '########.#', '########.#', '########.#', '########..', '.######...', '..####....', '.########.'],
  },
  {
    id: 'ten-star', title: 'Star', size: 10,
    rows: ['....##....', '....##....', '...####...', '.########.', '##########', '.########.', '..######..', '.###..###.', '###....###', '..........'],
  },
  {
    id: 'ten-anchor', title: 'Anchor', size: 10,
    rows: ['....##....', '...#..#...', '....##....', '..######..', '....##....', '....##....', '#...##...#', '#...##...#', '.##.##.##.', '..######..'],
  },
];

export const PRACTICE_PUZZLES: Puzzle[] = [...MINI_PUZZLES, ...EIGHT_PUZZLES, ...TEN_PUZZLES];

export function puzzleById(id: string): Puzzle | undefined {
  return PRACTICE_PUZZLES.find((p) => p.id === id);
}
