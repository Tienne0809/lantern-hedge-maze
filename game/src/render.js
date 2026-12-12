// All drawing for Lantern Hedge: dusk hedge maze, lantern light, fireflies,
// the filling map, HUD panel and screens. Pure canvas, no images.
import { WALL } from './maze.js';
import { hash2 } from './random.js';

export const W = 1280, H = 720;
export const VIEW = { x: 24, y: 24, w: 884, h: 672 };
export const PANEL = { x: 932, y: 24, w: 324, h: 672 };
export const TILE = 46;

const C = {
  sky: '#0b1220', panel: '#131c2e', panelEdge: '#2a3a57', ink: '#eef2e4', dim: '#9fb0c3',
  gold: '#ffc857', goldSoft: '#ffe3a3', leaf: '#2e6b3e', leafHi: '#4c9959', leafDark: '#1d4a2a',
  path: '#cbb98f', pathDark: '#b3a075', rose: '#e56b8c', violet: '#8b7fd4', teal: '#57c7b8',
};

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color = C.ink, align = 'left', weight = 600, font = 'Georgia, serif') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

export function drawWorld(ctx, g, t) {
  const { maze, cam } = g;
  ctx.save();
  rr(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 18); ctx.clip();
  // dusk ground
  const grad = ctx.createLinearGradient(0, VIEW.y, 0, VIEW.y + VIEW.h);
  grad.addColorStop(0, '#23331f'); grad.addColorStop(1, '#16240f');
  ctx.fillStyle = grad; ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(maze.cols - 1, Math.ceil((cam.x + VIEW.w) / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(maze.rows - 1, Math.ceil((cam.y + VIEW.h) / TILE));
  const px = x => VIEW.x + x * TILE - cam.x, py = y => VIEW.y + y * TILE - cam.y;
  // stone paths
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (maze.grid[y][x] === WALL) continue;
    const h = hash2(x, y, maze.seed);
    ctx.fillStyle = h > 0.5 ? C.path : C.pathDark;
    ctx.fillRect(px(x), py(y), TILE, TILE);
    ctx.fillStyle = 'rgba(90,74,44,.35)';
    ctx.beginPath(); ctx.ellipse(px(x) + TILE * (0.25 + h * 0.5), py(y) + TILE * (0.3 + ((h * 7) % 1) * 0.4), 7 + h * 6, 4 + h * 3, h * 3, 0, 7); ctx.fill();
    if (g.trail.has(y * maze.cols + x)) { ctx.fillStyle = 'rgba(255,200,87,.20)'; ctx.fillRect(px(x), py(y), TILE, TILE); }
  }
  // hint path
  if (g.hintUntil > t && g.hintPath) {
    ctx.strokeStyle = 'rgba(87,199,184,.9)'; ctx.lineWidth = 5; ctx.setLineDash([2, 12]); ctx.lineCap = 'round';
    ctx.beginPath();
    g.hintPath.forEach((p, i) => { const cx = px(p.x) + TILE / 2, cy = py(p.y) + TILE / 2; i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // click waypoint
  if (g.waypoint) {
    const cx = px(g.waypoint.x) + TILE / 2, cy = py(g.waypoint.y) + TILE / 2;
    ctx.strokeStyle = C.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 10 + Math.sin(t * 6) * 3, 0, 7); ctx.stroke();
    ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, 7); ctx.fill();
  }
  drawGate(ctx, px(maze.exit.x), py(maze.exit.y), t);
  for (const l of maze.lanterns) if (!l.taken) drawLantern(ctx, px(l.x) + TILE / 2, py(l.y) + TILE / 2, t, l.x * 3 + l.y);
  // hedges (drawn after paths so they overlap edges, with leafy blobs + flowers)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (maze.grid[y][x] !== WALL) continue;
    const bx = px(x), by = py(y), h = hash2(x, y, maze.seed + 9);
    ctx.fillStyle = C.leafDark; ctx.fillRect(bx, by, TILE, TILE);
    for (let i = 0; i < 5; i++) {
      const hh = hash2(x * 5 + i, y * 7 + i, maze.seed);
      ctx.fillStyle = i % 2 ? C.leaf : C.leafHi;
      ctx.beginPath();
      ctx.arc(bx + 6 + hh * (TILE - 12), by + 6 + ((hh * 13) % 1) * (TILE - 12), 8 + hh * 7, 0, 7);
      ctx.fill();
    }
    if (h > 0.72) { // blossom dots
      ctx.fillStyle = h > 0.88 ? C.rose : '#f4e7f0';
      for (let i = 0; i < 3; i++) {
        const hh = hash2(x + i * 11, y - i * 7, maze.seed + 3);
        ctx.beginPath(); ctx.arc(bx + 8 + hh * (TILE - 16), by + 8 + ((hh * 17) % 1) * (TILE - 16), 2.6, 0, 7); ctx.fill();
      }
    }
  }
  drawKeeper(ctx, g, t, px, py);
  // lantern light + dusk vignette
  const kx = px(g.player.x) + TILE / 2, ky = py(g.player.y) + TILE / 2;
  const light = ctx.createRadialGradient(kx, ky, 30, kx, ky, 340);
  light.addColorStop(0, 'rgba(255,205,110,.28)'); light.addColorStop(0.55, 'rgba(20,26,54,.10)'); light.addColorStop(1, 'rgba(8,12,30,.52)');
  ctx.fillStyle = light; ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  // fireflies
  for (let i = 0; i < 26; i++) {
    const fx = VIEW.x + ((hash2(i, 3, maze.seed) * VIEW.w + Math.sin(t * 0.7 + i * 2.1) * 26 + VIEW.w) % VIEW.w);
    const fy = VIEW.y + ((hash2(i, 8, maze.seed) * VIEW.h + Math.cos(t * 0.55 + i * 1.7) * 20 + VIEW.h) % VIEW.h);
    const a = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.6 + i * 2.7));
    ctx.fillStyle = `rgba(255,230,150,${a})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, 7); ctx.fill();
  }
  // exit compass arrow at view edge when gate off-screen
  const ex = px(maze.exit.x) + TILE / 2, ey = py(maze.exit.y) + TILE / 2;
  if (ex < VIEW.x + 30 || ex > VIEW.x + VIEW.w - 30 || ey < VIEW.y + 30 || ey > VIEW.y + VIEW.h - 30) {
    const cx = Math.max(VIEW.x + 44, Math.min(VIEW.x + VIEW.w - 44, ex));
    const cy = Math.max(VIEW.y + 44, Math.min(VIEW.y + VIEW.h - 44, ey));
    const ang = Math.atan2(ey - cy, ex - cx);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = C.gold;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, 'GATE', cx, cy + 26, 13, C.goldSoft, 'center', 700, 'Verdana, sans-serif');
  }
  ctx.restore();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; rr(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 18); ctx.stroke();
}

function drawGate(ctx, bx, by, t) {
  const cx = bx + TILE / 2, pulse = 0.75 + Math.sin(t * 3) * 0.25;
  const beam = ctx.createLinearGradient(0, by - 120, 0, by + TILE);
  beam.addColorStop(0, 'rgba(255,200,87,0)'); beam.addColorStop(1, `rgba(255,200,87,${0.35 * pulse})`);
  ctx.fillStyle = beam; ctx.fillRect(cx - 15, by - 120, 30, 120 + TILE);
  ctx.fillStyle = '#7a5a24'; ctx.fillRect(bx + 3, by + 8, 7, TILE - 8); ctx.fillRect(bx + TILE - 10, by + 8, 7, TILE - 8);
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(cx, by + 12, 17, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(cx, by + 12, 11, Math.PI, 0); ctx.fill();
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(cx, by + 26 + Math.sin(t * 3) * 2, 5, 0, 7); ctx.fill();
  text(ctx, 'EXIT', cx, by - 14, 14, C.gold, 'center', 800, 'Verdana, sans-serif');
}
function drawLantern(ctx, cx, cy, t, phase) {
  const bob = Math.sin(t * 2.4 + phase) * 3;
  const glow = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, 30);
  glow.addColorStop(0, 'rgba(255,214,120,.85)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy + bob, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a4020'; ctx.fillRect(cx - 6, cy - 10 + bob, 12, 4); ctx.fillRect(cx - 6, cy + 8 + bob, 12, 4);
  ctx.fillStyle = '#ffd678'; rr(ctx, cx - 5, cy - 7 + bob, 10, 16, 3); ctx.fill();
  ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(cx, cy + 1 + bob, 3, 0, 7); ctx.fill();
}
function drawKeeper(ctx, g, t, px, py) {
  const p = g.player, cx = px(p.x) + TILE / 2, cy = py(p.y) + TILE / 2;
  const moving = Math.abs(p.vx) + Math.abs(p.vy) > 0.01;
  const bob = moving ? Math.abs(Math.sin(t * 11)) * 3 : Math.sin(t * 2) * 1;
  ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.beginPath(); ctx.ellipse(cx, cy + 15, 13, 5, 0, 0, 7); ctx.fill();
  // cloak
  ctx.fillStyle = '#31539e';
  ctx.beginPath(); ctx.moveTo(cx, cy - 16 - bob);
  ctx.quadraticCurveTo(cx + 14, cy - 4 - bob, cx + 11, cy + 15);
  ctx.quadraticCurveTo(cx, cy + 19, cx - 11, cy + 15);
  ctx.quadraticCurveTo(cx - 14, cy - 4 - bob, cx, cy - 16 - bob); ctx.fill();
  ctx.fillStyle = '#4668b8'; ctx.beginPath(); ctx.arc(cx, cy - 12 - bob, 9, 0, 7); ctx.fill(); // hood
  ctx.fillStyle = '#f2c99a'; ctx.beginPath(); ctx.arc(cx + p.face * 2, cy - 10 - bob, 5.6, 0, 7); ctx.fill(); // face
  ctx.fillStyle = '#24304a';
  ctx.beginPath(); ctx.arc(cx + p.face * 3.6 - 2, cy - 11 - bob, 1.1, 0, 7); ctx.arc(cx + p.face * 3.6 + 2.4, cy - 11 - bob, 1.1, 0, 7); ctx.fill();
  // scarf + held lantern
  ctx.fillStyle = C.rose; rr(ctx, cx - 7, cy - 4 - bob, 14, 5, 2.5); ctx.fill();
  drawLantern(ctx, cx + p.face * 16, cy + 6 - bob, t, 1);
}

export function drawPanel(ctx, g, t, buttons) {
  ctx.fillStyle = C.panel; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.stroke();
  const cx = PANEL.x + PANEL.w / 2;
  text(ctx, '🏮 LANTERN HEDGE', cx, PANEL.y + 38, 27, C.goldSoft, 'center', 800);
  text(ctx, 'reach the golden gate before the stars fade', cx, PANEL.y + 66, 14.5, C.dim, 'center', 400, 'Verdana, sans-serif');
  // timer + steps (the counted run)
  const stat = (x, label, value, color) => {
    ctx.fillStyle = '#0e1626'; rr(ctx, x, PANEL.y + 86, 142, 66, 12); ctx.fill();
    ctx.strokeStyle = C.panelEdge; rr(ctx, x, PANEL.y + 86, 142, 66, 12); ctx.stroke();
    text(ctx, label, x + 71, PANEL.y + 104, 12, C.dim, 'center', 700, 'Verdana, sans-serif');
    text(ctx, value, x + 71, PANEL.y + 131, 30, color, 'center', 800, 'Verdana, sans-serif');
  };
  stat(PANEL.x + 14, '⏱ TIME', fmtTime(g.elapsed), C.ink);
  stat(PANEL.x + 168, '👣 STEPS', String(g.steps), C.teal);
  // lanterns + explored
  const got = g.maze.lanterns.filter(l => l.taken).length;
  text(ctx, `Lanterns  ${'🏮'.repeat(got)}${'·'.repeat(3 - got)}  ${got}/3`, PANEL.x + 16, PANEL.y + 176, 17, C.goldSoft, 'left', 700, 'Verdana, sans-serif');
  text(ctx, `Map ${Math.round(g.exploredPct * 100)}%`, PANEL.x + PANEL.w - 16, PANEL.y + 176, 16, C.dim, 'right', 600, 'Verdana, sans-serif');
  drawMinimap(ctx, g, t);
  text(ctx, 'the map fills as you walk — gold square is the gate', cx, PANEL.y + 512, 13, C.dim, 'center', 400, 'Verdana, sans-serif');
  for (const b of buttons) drawButton(ctx, b, g);
  text(ctx, 'WASD / arrows walk · click a path to stroll', cx, PANEL.y + PANEL.h - 38, 13.5, C.dim, 'center', 400, 'Verdana, sans-serif');
  text(ctx, 'H hint (+10s) · R new maze · P pause · M mute', cx, PANEL.y + PANEL.h - 16, 13.5, C.dim, 'center', 400, 'Verdana, sans-serif');
}

function drawMinimap(ctx, g, t) {
  const { maze } = g;
  const box = { x: PANEL.x + 14, y: PANEL.y + 192, w: PANEL.w - 28, h: 300 };
  ctx.fillStyle = '#0a101d'; rr(ctx, box.x, box.y, box.w, box.h, 12); ctx.fill();
  ctx.strokeStyle = C.panelEdge; rr(ctx, box.x, box.y, box.w, box.h, 12); ctx.stroke();
  const s = Math.min(box.w / maze.cols, box.h / maze.rows);
  const ox = box.x + (box.w - s * maze.cols) / 2, oy = box.y + (box.h - s * maze.rows) / 2;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!g.seen.has(y * maze.cols + x)) continue;
    ctx.fillStyle = maze.grid[y][x] === WALL ? '#2c5a38' : '#d8c491';
    ctx.fillRect(ox + x * s, oy + y * s, Math.ceil(s), Math.ceil(s));
  }
  // exit always marked (worth finding), lanterns once seen
  ctx.fillStyle = C.gold;
  ctx.fillRect(ox + maze.exit.x * s - 1, oy + maze.exit.y * s - 1, s + 2, s + 2);
  for (const l of maze.lanterns) {
    if (l.taken || !g.seen.has(l.y * maze.cols + l.x)) continue;
    ctx.fillStyle = '#ffdf8e'; ctx.beginPath(); ctx.arc(ox + (l.x + 0.5) * s, oy + (l.y + 0.5) * s, Math.max(2.5, s * 0.32), 0, 7); ctx.fill();
  }
  const pxm = ox + (g.player.x + 0.5) * s, pym = oy + (g.player.y + 0.5) * s;
  ctx.fillStyle = 'rgba(255,200,87,.35)'; ctx.beginPath(); ctx.arc(pxm, pym, 7 + Math.sin(t * 4) * 2, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#31539e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pxm, pym, 4, 0, 7); ctx.fill(); ctx.stroke();
}

export function drawButton(ctx, b, g) {
  const active = b.active && b.active(g);
  ctx.fillStyle = active ? '#7a5a24' : (b.hover ? '#22324f' : '#18253d');
  rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  ctx.strokeStyle = active ? C.gold : C.panelEdge; ctx.lineWidth = active ? 2.5 : 1.5;
  rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.size || 16, active ? C.goldSoft : C.ink, 'center', 700, 'Verdana, sans-serif');
}

export function drawStart(ctx, g, t, buttons) {
  ctx.fillStyle = 'rgba(6,10,22,.62)'; ctx.fillRect(0, 0, W, H);
  const cx = VIEW.x + VIEW.w / 2;
  text(ctx, '🏮', cx, 150 + Math.sin(t * 2) * 5, 64, C.gold, 'center');
  text(ctx, 'LANTERN HEDGE', cx, 232, 72, C.goldSoft, 'center', 800);
  text(ctx, 'One keeper. One hedge maze at dusk. One golden gate.', cx, 282, 22, C.ink, 'center', 400);
  const lines = [
    'Walk with WASD or the arrow keys — or click any path and stroll there.',
    'Your map fills in as you explore. The gold square is the gate.',
    'Gather the 3 lost lanterns for a brighter finish. The clock is counting.',
  ];
  lines.forEach((l, i) => text(ctx, l, cx, 332 + i * 32, 19, C.dim, 'center', 400, 'Verdana, sans-serif'));
  for (const b of buttons) drawButton(ctx, b, g);
  text(ctx, 'pick a hedge size, then press Enter or click Begin', cx, 588, 15, C.dim, 'center', 400, 'Verdana, sans-serif');
  if (g.best) text(ctx, `best run on this hedge: ${fmtTime(g.best.time)} · ${g.best.steps} steps`, cx, 618, 16, C.teal, 'center', 600, 'Verdana, sans-serif');
}

export function drawWin(ctx, g, t, buttons) {
  ctx.fillStyle = 'rgba(6,10,22,.66)'; ctx.fillRect(0, 0, W, H);
  const cx = VIEW.x + VIEW.w / 2;
  for (let i = 0; i < 60; i++) { // falling sparks
    const fx = (hash2(i, 21, g.maze.seed) * W + t * (20 + i % 30)) % W;
    const fy = (hash2(i, 33, g.maze.seed) * H + t * (46 + (i % 5) * 14)) % H;
    ctx.fillStyle = ['#ffc857', '#57c7b8', '#e56b8c', '#ffe3a3'][i % 4];
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(t * 2 + i); ctx.fillRect(-4, -2, 8, 4); ctx.restore();
  }
  text(ctx, '✦ THE GATE IS OPEN ✦', cx, 170, 56, C.goldSoft, 'center', 800);
  const got = g.maze.lanterns.filter(l => l.taken).length;
  const grade = g.elapsed < g.par * 0.8 && got === 3 ? 'S — Keeper of the Hedge'
    : g.elapsed < g.par ? 'A — Swift and bright' : g.elapsed < g.par * 1.6 ? 'B — A fine stroll' : 'C — The hedge kept you guessing';
  text(ctx, grade, cx, 228, 26, C.teal, 'center', 700);
  const rows = [
    ['⏱  Time', fmtTime(g.elapsed)], ['👣  Steps', String(g.steps)],
    ['🏮  Lanterns found', `${got} / 3`], ['🗺  Map charted', `${Math.round(g.exploredPct * 100)}%`],
    ['💡  Hints used', String(g.hints)],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, cx - 190, 292 + i * 42, 21, C.dim, 'left', 600, 'Verdana, sans-serif');
    text(ctx, v, cx + 190, 292 + i * 42, 23, C.ink, 'right', 800, 'Verdana, sans-serif');
  });
  for (const b of buttons) drawButton(ctx, b, g);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,10,22,.6)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '⏸  Paused', VIEW.x + VIEW.w / 2, 330, 52, C.goldSoft, 'center', 800);
  text(ctx, 'press P to keep walking', VIEW.x + VIEW.w / 2, 386, 20, C.dim, 'center', 400, 'Verdana, sans-serif');
}
export { C, rr, text };
