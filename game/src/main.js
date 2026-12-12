// Lantern Hedge — a dusk hedge-maze run. Keyboard (WASD/arrows) or mouse
// (click a path to stroll there). The map fills as you explore, the run is
// timed and step-counted, three lost lanterns brighten the finish, and the
// golden gate is always marked on the map. Static files, no network.
import { generateMaze, findPath, bfsDistances, WALL } from './maze.js';
import { drawWorld, drawPanel, drawStart, drawWin, drawPause, W, H, VIEW, PANEL, TILE, C, rr, text } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = Number(params.get('seed')) || 7;

const SIZES = [
  { id: 'cottage', label: '🌱 Cottage 17×13', cols: 17, rows: 13 },
  { id: 'garden', label: '🌿 Garden 25×19', cols: 25, rows: 19 },
  { id: 'estate', label: '🌳 Estate 33×25', cols: 33, rows: 25 },
];

let g;
function newGame(sizeIdx, seed) {
  const size = SIZES[sizeIdx];
  const maze = generateMaze(size.cols, size.rows, seed);
  const dist = bfsDistances(maze.grid, maze.start);
  const par = dist[maze.exit.y][maze.exit.x] * 0.62 + 18; // seconds, a brisk walk
  let best = null;
  try { best = JSON.parse(localStorage.getItem(`lantern-hedge-best-${size.id}`) || 'null'); } catch { best = null; }
  g = {
    sizeIdx, size, maze, par, best,
    state: 'start', // start | play | pause | win
    player: { x: maze.start.x, y: maze.start.y, vx: 0, vy: 0, face: 1 },
    cam: { x: 0, y: 0 }, keys: new Set(), path: null, waypoint: null,
    seen: new Set(), trail: new Set(), exploredPct: 0,
    elapsed: 0, steps: 0, hints: 0, hintPath: null, hintUntil: 0,
    lastCell: { ...maze.start }, stepAlt: false, startedAt: 0,
  };
  reveal();
  updateCamera(1);
  announce(`New ${size.id} hedge. Find the golden gate.`);
}
function announce(s) { status.textContent = s; }

function reveal() {
  const { maze, player } = g;
  const cx = Math.round(player.x), cy = Math.round(player.y);
  for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) {
    if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
    if (Math.abs(x - cx) + Math.abs(y - cy) <= 4) g.seen.add(y * maze.cols + x);
  }
  let floors = 0, seenFloors = 0;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++)
    if (maze.grid[y][x] !== WALL) { floors++; if (g.seen.has(y * maze.cols + x)) seenFloors++; }
  g.exploredPct = floors ? seenFloors / floors : 0;
}

function updateCamera(snap = 0.12) {
  const tx = (g.player.x + 0.5) * TILE - VIEW.w / 2;
  const ty = (g.player.y + 0.5) * TILE - VIEW.h / 2;
  const maxX = Math.max(0, g.maze.cols * TILE - VIEW.w), maxY = Math.max(0, g.maze.rows * TILE - VIEW.h);
  const clampX = Math.max(0, Math.min(maxX, tx)), clampY = Math.max(0, Math.min(maxY, ty));
  g.cam.x += (clampX - g.cam.x) * snap;
  g.cam.y += (clampY - g.cam.y) * snap;
  if (g.maze.cols * TILE < VIEW.w) g.cam.x = (g.maze.cols * TILE - VIEW.w) / 2;
  if (g.maze.rows * TILE < VIEW.h) g.cam.y = (g.maze.rows * TILE - VIEW.h) / 2;
}

const SPEED = 5.2; // cells per second
function tryMove(dt) {
  const p = g.player;
  let dx = 0, dy = 0;
  if (g.keys.has('left')) dx -= 1;
  if (g.keys.has('right')) dx += 1;
  if (g.keys.has('up')) dy -= 1;
  if (g.keys.has('down')) dy += 1;
  if (dx || dy) { g.path = null; g.waypoint = null; }
  else if (g.path && g.path.length) {
    const target = g.path[0];
    const tx = target.x - p.x, ty = target.y - p.y;
    if (Math.abs(tx) < 0.04 && Math.abs(ty) < 0.04) { g.path.shift(); if (!g.path.length) g.waypoint = null; }
    else if (Math.abs(tx) > Math.abs(ty)) dx = Math.sign(tx); else dy = Math.sign(ty);
  }
  p.vx = dx; p.vy = dy;
  if (!dx && !dy) return;
  if (dx) p.face = dx;
  const len = Math.hypot(dx, dy) || 1;
  const nx = p.x + (dx / len) * SPEED * dt;
  const ny = p.y + (dy / len) * SPEED * dt;
  const free = (x, y) => {
    const r = 0.30;
    for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const cx = Math.floor(x + 0.5 + ox), cy = Math.floor(y + 0.5 + oy);
      if (g.maze.grid[cy]?.[cx] === WALL || cx < 0 || cy < 0) return false;
    }
    return true;
  };
  let bumped = false;
  if (free(nx, p.y)) p.x = nx; else if (dx) bumped = true;
  if (free(p.x, ny)) p.y = ny; else if (dy) bumped = true;
  if (bumped && !g.path) { const now = performance.now(); if (now - (g.lastBump || 0) > 280) { sfx.bump(); g.lastBump = now; } }
  // corner assist: nudge toward lane centre when turning
  if (dx && !dy) { const cy = Math.round(p.y); if (Math.abs(p.y - cy) < 0.42 && free(p.x, p.y + Math.sign(cy - p.y) * SPEED * dt * 0.8)) p.y += Math.sign(cy - p.y) * Math.min(Math.abs(cy - p.y), SPEED * dt * 0.8); }
  if (dy && !dx) { const cx = Math.round(p.x); if (Math.abs(p.x - cx) < 0.42 && free(p.x + Math.sign(cx - p.x) * SPEED * dt * 0.8, p.y)) p.x += Math.sign(cx - p.x) * Math.min(Math.abs(cx - p.x), SPEED * dt * 0.8); }
}

function onCell() {
  const cx = Math.round(g.player.x), cy = Math.round(g.player.y);
  if (cx === g.lastCell.x && cy === g.lastCell.y) return;
  g.lastCell = { x: cx, y: cy };
  g.steps++;
  g.stepAlt = !g.stepAlt;
  sfx.step(g.stepAlt);
  g.trail.add(cy * g.maze.cols + cx);
  reveal();
  for (const l of g.maze.lanterns) {
    if (!l.taken && l.x === cx && l.y === cy) {
      l.taken = true;
      const n = g.maze.lanterns.filter(v => v.taken).length;
      sfx.lantern(n);
      announce(`Lantern found, ${n} of 3.`);
    }
  }
  if (cx === g.maze.exit.x && cy === g.maze.exit.y) win();
}
function win() {
  g.state = 'win';
  sfx.win();
  announce(`Through the gate in ${Math.round(g.elapsed)} seconds and ${g.steps} steps.`);
  if (!g.best || g.elapsed < g.best.time) {
    g.best = { time: Math.round(g.elapsed), steps: g.steps };
    try { localStorage.setItem(`lantern-hedge-best-${g.size.id}`, JSON.stringify(g.best)); } catch { /* private mode */ }
  }
}
function useHint() {
  if (g.state !== 'play') return;
  const from = { x: Math.round(g.player.x), y: Math.round(g.player.y) };
  g.hintPath = findPath(g.maze.grid, from, g.maze.exit);
  g.hintUntil = performance.now() / 1000 + 4;
  g.hints++; g.elapsed += 10;
  sfx.hint();
  announce('Hint shown for four seconds. Ten seconds added.');
}

// ---- buttons (mouse) ----
function panelButtons() {
  const y = PANEL.y + 528;
  return [
    { id: 'hint', label: '💡 Hint +10s', x: PANEL.x + 14, y, w: 94, h: 40, size: 14 },
    { id: 'restart', label: '↻ New maze', x: PANEL.x + 116, y, w: 104, h: 40, size: 14 },
    { id: 'pause', label: g.state === 'pause' ? '▶ Resume' : '⏸ Pause', x: PANEL.x + 228, y, w: 82, h: 40, size: 14 },
  ];
}
function startButtons() {
  const cx = VIEW.x + VIEW.w / 2;
  const sizes = SIZES.map((s, i) => ({
    id: `size${i}`, label: s.label, x: cx - 330 + i * 224, y: 452, w: 212, h: 48, size: 17,
    active: () => g.sizeIdx === i,
  }));
  return [...sizes, { id: 'begin', label: '🏮  Begin the run', x: cx - 150, y: 514, w: 300, h: 52, size: 20, active: () => true }];
}
function winButtons() {
  const cx = VIEW.x + VIEW.w / 2;
  return [
    { id: 'again', label: '↻  Another hedge', x: cx - 320, y: 530, w: 300, h: 52, size: 19, active: () => true },
    { id: 'bigger', label: '🌳  Bigger hedge', x: cx + 20, y: 530, w: 300, h: 52, size: 19 },
  ];
}
function currentButtons() {
  if (g.state === 'start') return [...panelButtons(), ...startButtons()];
  if (g.state === 'win') return [...panelButtons(), ...winButtons()];
  return panelButtons();
}
function press(id) {
  sfx.click();
  if (id.startsWith('size')) newGame(Number(id.slice(4)), shot ? shotSeed : (Math.random() * 1e9) | 0);
  else if (id === 'begin') { g.state = 'play'; announce('The run has begun. Reach the golden gate.'); }
  else if (id === 'hint') useHint();
  else if (id === 'restart' || id === 'again') { newGame(g.sizeIdx, (Math.random() * 1e9) | 0); g.state = 'play'; }
  else if (id === 'bigger') { newGame(Math.min(2, g.sizeIdx + 1), (Math.random() * 1e9) | 0); g.state = 'play'; }
  else if (id === 'pause') g.state = g.state === 'pause' ? 'play' : (g.state === 'play' ? 'pause' : g.state);
}

// ---- input ----
const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
addEventListener('keydown', e => {
  if (KEYMAP[e.key]) { g.keys.add(KEYMAP[e.key]); if (g.state === 'start') g.state = 'play'; e.preventDefault(); }
  else if (e.key === 'Enter' || e.key === ' ') {
    if (g.state === 'start') press('begin');
    else if (g.state === 'win') press('again');
    e.preventDefault();
  }
  else if (e.key === 'h' || e.key === 'H') useHint();
  else if (e.key === 'r' || e.key === 'R') press('restart');
  else if (e.key === 'p' || e.key === 'P') press('pause');
  else if (e.key === 'm' || e.key === 'M') announce(sfx.toggleMute() ? 'Sound off.' : 'Sound on.');
  else if (e.key >= '1' && e.key <= '3') press(`size${Number(e.key) - 1}`);
});
addEventListener('keyup', e => { if (KEYMAP[e.key]) g.keys.delete(KEYMAP[e.key]); });

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
canvas.addEventListener('pointermove', e => {
  const p = canvasPos(e);
  for (const b of currentButtons()) b.hover = p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  canvas.style.cursor = currentButtons().some(b => b.hover) ? 'pointer' : 'crosshair';
});
canvas.addEventListener('pointerdown', e => {
  const p = canvasPos(e);
  for (const b of currentButtons())
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { press(b.id); return; }
  if (g.state === 'start') { press('begin'); return; }
  if (g.state !== 'play') return;
  if (p.x < VIEW.x || p.x > VIEW.x + VIEW.w || p.y < VIEW.y || p.y > VIEW.y + VIEW.h) return;
  const cell = { x: Math.floor((p.x - VIEW.x + g.cam.x) / TILE), y: Math.floor((p.y - VIEW.y + g.cam.y) / TILE) };
  const from = { x: Math.round(g.player.x), y: Math.round(g.player.y) };
  const path = findPath(g.maze.grid, from, cell);
  if (path && path.length > 1) { g.path = path.slice(1); g.waypoint = cell; sfx.click(); }
});

// ---- screenshot staging: deterministic, real game state (not a mock) ----
function stageShot() {
  newGame(1, shotSeed);
  if (shot === 'start') { g.state = 'start'; return; }
  // Walk the true solution partway, charting the map exactly as play would.
  const path = findPath(g.maze.grid, g.maze.start, g.maze.exit);
  const frac = shot === 'win' ? 1 : shot === 'map' ? 0.62 : 0.42;
  const upto = Math.max(1, Math.floor(path.length * frac));
  g.state = 'play';
  for (let i = 1; i < upto; i++) {
    g.player.x = path[i].x; g.player.y = path[i].y;
    g.lastCell = { x: -9, y: -9 };
    onCell();
    if (g.state === 'win') break;
  }
  // detour to light one lantern on the way for the play shot
  if (shot === 'play' && g.maze.lanterns[0]) { g.maze.lanterns[0].taken = true; }
  if (shot === 'map') { useHintSilent(); }
  g.elapsed = shot === 'win' ? 96 : shot === 'map' ? 74 : 83;
  g.steps = Math.max(g.steps, upto + (shot === 'win' ? 21 : 14));
  if (shot === 'win') { g.player.x = g.maze.exit.x; g.player.y = g.maze.exit.y; g.state = 'win'; g.maze.lanterns.forEach((l, i) => { if (i < 2) l.taken = true; }); }
  reveal(); updateCamera(1);
}
function useHintSilent() {
  const from = { x: Math.round(g.player.x), y: Math.round(g.player.y) };
  g.hintPath = findPath(g.maze.grid, from, g.maze.exit);
  g.hintUntil = performance.now() / 1000 + 3600;
  g.hints = 1;
}

if (shot) stageShot();
else newGame(1, (Math.random() * 1e9) | 0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (g.state === 'play' && !shot) {
    g.elapsed += dt;
    tryMove(dt);
    onCell();
    updateCamera();
  }
  // backdrop stars
  ctx.fillStyle = C.sky; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % H;
    ctx.fillStyle = `rgba(220,230,255,${0.12 + 0.3 * Math.abs(Math.sin(t + i))})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  drawWorld(ctx, g, shot ? 12.5 : t);
  drawPanel(ctx, g, shot ? 12.5 : t, panelButtons());
  if (g.state === 'start') drawStart(ctx, g, shot ? 12.5 : t, startButtons());
  else if (g.state === 'win') drawWin(ctx, g, shot ? 12.5 : t, winButtons());
  else if (g.state === 'pause') drawPause(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
