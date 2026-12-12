// Maze generation: recursive backtracker over odd-sized grid, then a few
// walls knocked through to make loops (a hedge with choices, not a corridor).
import { makeRandom } from './random.js';

export const WALL = 1, FLOOR = 0;

export function generateMaze(cols, rows, seed) {
  const rand = makeRandom(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL;
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rand() * options.length)];
    grid[cy + dy / 2][cx + dx / 2] = FLOOR;
    grid[cy + dy][cx + dx] = FLOOR;
    stack.push([cx + dx, cy + dy]);
  }
  // Knock loops: remove ~7% of interior walls that join two floors.
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (grid[y][x] !== WALL) continue;
    const horiz = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
    const vert = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
    if ((horiz || vert) && rand() < 0.07) grid[y][x] = FLOOR;
  }
  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  grid[exit.y][exit.x] = FLOOR;
  // Lanterns: far dead-ends / far corners, spread apart.
  const dist = bfsDistances(grid, start);
  const floors = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++)
    if (grid[y][x] === FLOOR && dist[y][x] > 6) floors.push({ x, y, d: dist[y][x] });
  floors.sort((a, b) => b.d - a.d);
  const lanterns = [];
  for (const f of floors) {
    if (lanterns.length >= 3) break;
    if (Math.abs(f.x - exit.x) + Math.abs(f.y - exit.y) < 4) continue;
    if (lanterns.some(l => Math.abs(l.x - f.x) + Math.abs(l.y - f.y) < Math.floor(cols / 3))) continue;
    lanterns.push({ x: f.x, y: f.y, taken: false });
  }
  return { grid, cols, rows, start, exit, lanterns, seed };
}

export function bfsDistances(grid, from) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const q = [[from.x, from.y]];
  dist[from.y][from.x] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === WALL || dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[y][x] + 1;
      q.push([nx, ny]);
    }
  }
  return dist;
}

export function findPath(grid, from, to) {
  const rows = grid.length, cols = grid[0].length;
  if (grid[to.y]?.[to.x] === WALL) return null;
  const prev = new Map();
  const key = (x, y) => y * cols + x;
  const q = [[from.x, from.y]];
  prev.set(key(from.x, from.y), null);
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    if (x === to.x && y === to.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === WALL || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [x, y]);
      q.push([nx, ny]);
    }
  }
  if (!prev.has(key(to.x, to.y))) return null;
  const path = [];
  let cur = [to.x, to.y];
  while (cur) { path.push({ x: cur[0], y: cur[1] }); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}
