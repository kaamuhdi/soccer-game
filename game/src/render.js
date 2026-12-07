// Everything Garuda Kick shows: the night village pitch, the two goals, the
// players, the ball, the scoreboard, the clock, and the menu / goal / winner
// overlays. All art is drawn with Canvas 2D — no images, no outside files.

import { COLORS, CROWD_SEED, PITCH, VIEW } from './config.js';
import { goalMouth } from './physics.js';
import { mulberry32 } from './random.js';
import { AWAY, HOME } from './teams.js';

const crowdDots = buildCrowd();

function buildCrowd() {
  const rng = mulberry32(CROWD_SEED);
  // Mostly warm white and gold, a few blue and red shirts: a crowd, not confetti.
  const colors = ['#f8f9fa', '#f8f9fa', '#ffd166', '#ffd166', '#8ecae6', '#ef476f'];
  const dots = [];
  for (let row = 0; row < 2; row += 1) {
    const yBase = 46 + row * 26;
    for (let x = 26; x < VIEW.width - 20; x += 10) {
      // Nothing behind the scoreboard: it would be painted over anyway.
      if (x > 350 && x < 930 && yBase < 78) continue;
      dots.push({
        x: x + (rng() - 0.5) * 6,
        y: yBase + (rng() - 0.5) * 8,
        r: 2 + rng() * 1.5,
        color: colors[Math.floor(rng() * colors.length)],
        phase: rng() * Math.PI * 2,
      });
    }
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 150);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, 150);
  // Moon, top right, with a soft halo — clear of the scoreboard.
  const mx = 1195;
  const my = 34;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 60);
  halo.addColorStop(0, 'rgba(255,244,200,0.5)');
  halo.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 60, my - 60, 120, 120);
  ctx.fillStyle = '#ffedb8';
  ctx.beginPath();
  ctx.arc(mx, my, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(210,180,120,0.7)';
  ctx.beginPath();
  ctx.arc(mx - 8, my - 4, 5, 0, Math.PI * 2);
  ctx.arc(mx + 7, my + 8, 4, 0, Math.PI * 2);
  ctx.fill();
  // Floodlight towers: two masts, three lamps each, and a soft vertical wash
  // of light under each one. The wash is an axis-aligned rectangle with a
  // vertical gradient: no diagonal edges, so every paint rasterises identically.
  for (const lx of [150, 1130]) {
    ctx.strokeStyle = '#3a4668';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lx, 132);
    ctx.lineTo(lx, 34);
    ctx.stroke();
    const wash = ctx.createLinearGradient(0, 40, 0, 640);
    wash.addColorStop(0, 'rgba(255,246,200,0.12)');
    wash.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(lx - 110, 40, 220, 600);
    ctx.fillStyle = '#fff3b0';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(lx + i * 18, 38, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void time;
}

function drawStands(ctx, world) {
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 30, VIEW.width, 82);
  ctx.fillStyle = COLORS.standRoof;
  ctx.fillRect(0, 26, VIEW.width, 10);
  // The crowd: seeded dots, bobbing a little when a goal goes in.
  const wave = world.crowdWave;
  for (const d of crowdDots) {
    const bob = wave > 0 ? Math.sin(d.phase + world.elapsed * 9) * 3 * wave : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y + bob, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A hand-painted banner across the stand.
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ SEPAK BOLA KAMPUNG ★ GARUDA KICK ★', VIEW.width / 2, 106);
}

function drawPitch(ctx) {
  // Mow stripes, then the white lines: touchlines, halfway line, centre
  // circle, penalty boxes and the two goals.
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchA : COLORS.pitchB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 8, PITCH.y, PITCH.width / 8, PITCH.height);
  }
  ctx.strokeStyle = COLORS.pitchLine;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.pitchLine;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    const gx = side === -1 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === -1 ? 1 : -1;
    ctx.strokeRect(
      side === -1 ? gx : gx - 130,
      PITCH.y + (PITCH.height - 300) / 2,
      130,
      300,
    );
    ctx.strokeRect(
      side === -1 ? gx : gx - 52,
      PITCH.y + (PITCH.height - 190) / 2,
      52,
      190,
    );
    void dir;
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
    [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const mouth = goalMouth(side);
  const gx = mouth.x;
  const depth = PITCH.goalDepth * (side === -1 ? -1 : 1);
  // Net: a pale mesh box behind the line, so the goal reads at any size.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(Math.min(gx, gx + depth), mouth.top, Math.abs(depth), mouth.bottom - mouth.top);
  ctx.strokeStyle = COLORS.goalNet;
  ctx.lineWidth = 1;
  for (let y = mouth.top + 8; y < mouth.bottom; y += 12) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + depth, y);
    ctx.stroke();
  }
  for (let x = 6; x < Math.abs(depth); x += 10) {
    ctx.beginPath();
    ctx.moveTo(gx + (side === -1 ? -x : x), mouth.top);
    ctx.lineTo(gx + (side === -1 ? -x : x), mouth.bottom);
    ctx.stroke();
  }
  // Frame: two posts and a crossbar, thick and white.
  ctx.strokeStyle = COLORS.goalFrame;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, mouth.top);
  ctx.lineTo(gx + depth, mouth.top);
  ctx.lineTo(gx + depth, mouth.bottom);
  ctx.lineTo(gx, mouth.bottom);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawPlayer(ctx, player, world, controlled) {
  const team = player.team === 'home' ? HOME : AWAY;
  // Shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + player.radius + 4, player.radius, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Feet: two dark dots that swing with the run, so the token reads as a
  // player running, not a counter sliding across the grass.
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 40) {
    const swing = Math.sin(world.elapsed * 14 + player.index * 1.7) * Math.min(8, speed / 40);
    const px = -player.faceY;
    const py = player.faceX;
    ctx.fillStyle = '#1b1b1b';
    for (const s of [swing, -swing]) {
      ctx.beginPath();
      ctx.arc(player.x + player.faceX * s + px * 10, player.y + player.faceY * s + py * 10, 6, 0, Math.PI * 2);
      ctx.arc(player.x + player.faceX * s - px * 10, player.y + player.faceY * s - py * 10, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Controlled player: a gold ring and a little arrow above.
  if (controlled) {
    ctx.strokeStyle = COLORS.ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(world.elapsed * 6) * 3;
    ctx.fillStyle = COLORS.ring;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - player.radius - 22 + bob);
    ctx.lineTo(player.x - 8, player.y - player.radius - 32 + bob);
    ctx.lineTo(player.x + 8, player.y - player.radius - 32 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Body: jersey circle, trim ring, number, and a nose dot that shows facing.
  // The jersey NEVER turns white: a white player next to a white ball reads
  // as two balls on the contact sheet.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // A kick flashes a gold ring that blooms and fades — never a white jersey.
  if (player.kickFlash > 0) {
    const t = 1 - player.kickFlash / 0.22;
    ctx.globalAlpha = 0.9 * (1 - t);
    ctx.strokeStyle = COLORS.ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 6 + t * 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = team.trim;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 1);
  // Nose: a trim dot at the rim, in the direction the player faces.
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.arc(player.x + player.faceX * (player.radius - 2), player.y + player.faceY * (player.radius - 2), 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Keeper wears gloves: two white dots at the sides.
  if (player.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(player.x - player.radius + 2, player.y + 8, 4, 0, Math.PI * 2);
    ctx.arc(player.x + player.radius - 2, player.y + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (player.stun > 0) {
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('✦', player.x, player.y - player.radius - 12);
  }
  // Stamina bar under the controlled player: green, then gold, then red.
  if (controlled) {
    const w = 44;
    const h = 5;
    const bx = player.x - w / 2;
    const by = player.y + player.radius + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
    ctx.fillStyle = player.stamina > 50 ? '#06d6a0' : player.stamina > 25 ? '#ffd60a' : '#ef476f';
    ctx.fillRect(bx, by, (w * player.stamina) / 100, h);
  }
}

function drawBall(ctx, ball) {
  // The ball climbs (ball.z) while its shadow stays on the grass and shrinks:
  // that is how a rising shot reads on a top-down pitch.
  const lift = ball.z;
  const groundY = ball.y;
  const drawY = groundY - lift;
  const scale = 1 + lift / 140;
  const shadowScale = Math.max(0.45, 1 - lift / 160);
  // Trail: ONE continuous path through the recorded points, stroked twice
  // (a wide faint under-stroke, then a narrower brighter core). Per-segment
  // strokes left visible beads with gaps between them.
  if (ball.trail.length > 1) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [width, alpha] of [[12, 0.15], [6, 0.3]]) {
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(ball.trail[0].x, ball.trail[0].y);
      for (let i = 1; i < ball.trail.length; i += 1) ctx.lineTo(ball.trail[i].x, ball.trail[i].y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, groundY + ball.radius + 5, ball.radius * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // A soft white halo keeps the ball the most prominent white object on the pitch.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, ball.radius * scale + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, ball.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.ballMark;
  const r = ball.radius * scale;
  // A pentagon panel in the middle: the mark that says "soccer ball".
  ctx.beginPath();
  for (let k = 0; k < 5; k += 1) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    const px = ball.x + Math.cos(a) * r * 0.34;
    const py = drawY + Math.sin(a) * r * 0.34;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - r * 0.62, drawY - r * 0.45, 2.2, 0, Math.PI * 2);
  ctx.arc(ball.x + r * 0.62, drawY - r * 0.45, 2.2, 0, Math.PI * 2);
  ctx.arc(ball.x, drawY + r * 0.62, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world) {
  const w = 560;
  const h = 64;
  const x = (VIEW.width - w) / 2;
  const y = 8;
  ctx.fillStyle = COLORS.board;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  // Home side, red.
  ctx.fillStyle = HOME.color;
  roundRect(ctx, x + 10, y + 10, 150, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(HOME.short, x + 85, y + 33);
  // Away side, green.
  ctx.fillStyle = AWAY.color;
  roundRect(ctx, x + w - 160, y + 10, 150, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(AWAY.short, x + w - 85, y + 33);
  // Score, big in the middle.
  ctx.fillStyle = COLORS.boardText;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${world.scoreHome}  :  ${world.scoreAway}`, VIEW.width / 2, y + 27);
  // Clock under the score, with a first-to-3 note.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = world.timeLeft <= 15 ? '#ff5d5d' : '#ffe066';
  ctx.fillText(`⏱ ${formatClock(world.timeLeft)}   •   FIRST TO 3`, VIEW.width / 2, y + 54);
}

function drawHintBar(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,28,0.85)';
  ctx.fillRect(0, 684, VIEW.width, 36);
  ctx.fillStyle = '#dfe6f3';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const line = world.mode === '2p'
    ? 'P1: WASD gerak • F operan • G tembak • C tackle • Shift sprint (stamina)      |      P2: Panah gerak • , operan • . tembak • / tackle      |      R rematch • M suara'
    : 'WASD / Panah gerak • F operan • G tembak • C tackle • Shift sprint (stamina) • 1 vs AI • 2 dua pemain • R rematch • M suara';
  ctx.fillText(line, VIEW.width / 2, 702);
}

function drawButton(ctx, label, x, y, w, h, hover, accent) {
  ctx.fillStyle = hover ? '#ffd60a' : accent;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#101828';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

export function menuButtons() {
  return [
    { id: 'ai', label: '▶  MAIN vs AI', x: 440, y: 452, w: 400, h: 62 },
    { id: '2p', label: '▶  DUA PEMAIN', x: 440, y: 528, w: 400, h: 62 },
  ];
}

export function overButtons() {
  return [
    { id: 'rematch', label: '↻  MAIN LAGI  (R)', x: 440, y: 520, w: 400, h: 62 },
    { id: 'menu', label: 'MENU', x: 540, y: 596, w: 200, h: 46 },
  ];
}

function drawMenu(ctx, world, mouse) {
  ctx.fillStyle = 'rgba(6,10,26,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('GARUDA KICK', VIEW.width / 2, 218);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('— SEPAK BOLA KAMPUNG —', VIEW.width / 2, 282);
  ctx.fillStyle = '#cdd7ea';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Elang Merah vs Komodo Hijau  •  4 lawan 4  •  2 menit  •  pertama ke 3 gol menang', VIEW.width / 2, 322);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('P1: WASD gerak • F operan • G tembak • C tackle • Shift sprint (stamina)', VIEW.width / 2, 354);
  ctx.fillText('P2: Panah gerak • , operan • . tembak • / tackle • Ctrl sprint', VIEW.width / 2, 380);
  ctx.fillStyle = '#9fb0cc';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Klik tombol atau tekan 1 (vs AI) / 2 (dua pemain)', VIEW.width / 2, 410);
  for (const b of menuButtons()) {
    const hover = mouse.inside && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
    drawButton(ctx, b.label, b.x, b.y, b.w, b.h, hover, '#ffffff');
  }
}

function drawGoalBanner(ctx, world) {
  if (world.goalBanner <= 0) return;
  const a = Math.min(1, world.goalBanner * 2);
  ctx.globalAlpha = a;
  // A dark pill behind the text: players and the centre circle must never
  // eat the letters.
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  roundRect(ctx, VIEW.width / 2 - 330, 236, 660, 170, 20);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('GOOOL!', VIEW.width / 2, 300);
  const team = world.lastScorer === 'home' ? HOME : AWAY;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${team.name}  •  ${world.scoreHome} – ${world.scoreAway}`, VIEW.width / 2, 372);
  ctx.globalAlpha = 1;
}

function drawOver(ctx, world, mouse) {
  ctx.fillStyle = 'rgba(6,10,26,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const draw = world.scoreHome === world.scoreAway;
  const winner = draw ? null : world.scoreHome > world.scoreAway ? HOME : AWAY;
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(draw ? 'SERI!' : `${winner.name} MENANG!`, VIEW.width / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(`${HOME.short}  ${world.scoreHome}  –  ${world.scoreAway}  ${AWAY.short}`, VIEW.width / 2, 292);
  ctx.fillStyle = '#cdd7ea';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(draw ? 'Tidak ada yang kalah malam ini.' : 'Juara kampung malam ini!', VIEW.width / 2, 344);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('🏆', VIEW.width / 2, 420);
  for (const b of overButtons()) {
    const hover = mouse.inside && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
    drawButton(ctx, b.label, b.x, b.y, b.w, b.h, hover, b.id === 'rematch' ? '#ffd60a' : '#ffffff');
  }
}

export function render(ctx, world, mouse) {
  // Start from a clean slate every frame: translucent washes, netting and
  // halos would otherwise pile up frame over frame and change the picture
  // with how long the page had been open.
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, world.elapsed);
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  // Players and ball are hidden behind the winner overlay: drawing them would
  // let a frozen scrum poke through the dark panel (seen in the win shot).
  if (world.screen !== 'over') {
    for (const p of world.away) drawPlayer(ctx, p, world, world.mode === '2p' && world.away[world.controlAway] === p);
    for (const p of world.home) drawPlayer(ctx, p, world, world.home[world.controlHome] === p);
    drawBall(ctx, world.ball);
  }
  drawParticles(ctx, world);
  drawScoreboard(ctx, world);
  drawHintBar(ctx, world);
  if (world.screen === 'menu') drawMenu(ctx, world, mouse);
  if (world.screen === 'goal') drawGoalBanner(ctx, world);
  if (world.screen === 'over') drawOver(ctx, world, mouse);
}
