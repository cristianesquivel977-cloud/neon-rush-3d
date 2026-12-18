const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  start: document.getElementById("start"),
  message: document.getElementById("message"),
  startButton: document.getElementById("start-button"),
  restartButton: document.getElementById("restart-button"),
  messageTitle: document.getElementById("message-title"),
  messageEyebrow: document.getElementById("message-eyebrow"),
  progress: document.getElementById("progress"),
  progressBar: document.getElementById("progress-bar"),
  lives: document.getElementById("lives"),
  score: document.getElementById("score")
};

let width = 0;
let height = 0;
let dpr = 1;
let running = false;
let won = false;
let lastTime = 0;
let worldTime = 0;

const levelLength = 3200;
const keys = {};
let player;
let obstacles;
let enemies;
let shots;
let particles;
let score;
let lives;
let shake;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function reset() {
  player = { x: 170, y: 0, vy: 0, lane: 0, onGround: true, invincible: 0, angle: 0 };
  obstacles = [
    { x: 720, w: 80, h: 55 },
    { x: 1120, w: 150, h: 70 },
    { x: 1500, w: 70, h: 45 },
    { x: 2050, w: 110, h: 60 },
    { x: 2580, w: 70, h: 50 }
  ];
  enemies = [
    { x: 930, y: 0, alive: true, phase: 0 },
    { x: 1320, y: 0, alive: true, phase: 1 },
    { x: 1770, y: 0, alive: true, phase: 2 },
    { x: 2280, y: 0, alive: true, phase: 3 },
    { x: 2780, y: 0, alive: true, phase: 4 }
  ];
  shots = [];
  particles = [];
  score = 0;
  lives = 3;
  shake = 0;
  won = false;
  updateHud();
}

function updateHud() {
  const progress = Math.max(0, Math.min(100, (player.x / levelLength) * 100));
  ui.progress.textContent = `${Math.floor(progress)}%`;
  ui.progressBar.style.width = `${progress}%`;
  ui.lives.textContent = lives;
  ui.score.textContent = String(score).padStart(5, "0");
}

function startGame() {
  reset();
  running = true;
  lastTime = performance.now();
  ui.start.classList.add("hidden");
  ui.message.classList.add("hidden");
}

function endGame(success) {
  running = false;
  won = success;
  ui.messageEyebrow.textContent = success ? "META ALCANZADA" : "INTÉNTALO DE NUEVO";
  ui.messageTitle.textContent = success ? "¡NIVEL COMPLETO!" : "COLISIONASTE";
  ui.restartButton.textContent = success ? "JUGAR OTRO NIVEL" : "REINTENTAR";
  ui.message.classList.remove("hidden");
}

function jump() {
  if (running && player.onGround) {
    player.vy = 820;
    player.onGround = false;
  }
}

function shoot() {
  if (!running) return;
  shots.push({ x: player.x + 34, y: player.y + 38, vx: 1100, life: 1.2 });
  burst(player.x + 40, player.y + 38, "#ff82c5", 5);
}

window.addEventListener("keydown", event => {
  if (!keys[event.code]) {
    if (event.code === "ArrowUp" || event.code === "KeyW") jump();
    if (event.code === "Space") shoot();
  }
  keys[event.code] = true;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
});

window.addEventListener("keyup", event => { keys[event.code] = false; });
canvas.addEventListener("pointerdown", event => {
  const rect = canvas.getBoundingClientRect();
  if (event.clientX - rect.left > width * .58) shoot();
  else jump();
});
ui.startButton.addEventListener("click", startGame);
ui.restartButton.addEventListener("click", startGame);
window.addEventListener("resize", resize);

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - .5) * 280,
      vy: (Math.random() - .7) * 220,
      life: .35 + Math.random() * .45,
      maxLife: .8,
      color,
      size: 3 + Math.random() * 5
    });
  }
}

function project(worldX, worldY, lane = 0) {
  const horizon = height * .38;
  const ground = height * .79;
  const screenX = lane * (width * .055) + worldX;
  const depthScale = 1;
  return { x: screenX, y: horizon + (ground - horizon) * (1 - worldY * 0.004 * depthScale) };
}

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function update(dt) {
  worldTime += dt;
  const speed = 350;
  player.x += speed * dt;

  if (keys.ArrowLeft || keys.KeyA) player.lane -= 1.9 * dt;
  if (keys.ArrowRight || keys.KeyD) player.lane += 1.9 * dt;
  player.lane = Math.max(-1, Math.min(1, player.lane));

  player.vy -= (keys.KeyS && !player.onGround ? 5200 : 1900) * dt;
  player.vy = Math.max(player.vy, keys.KeyS && !player.onGround ? -1450 : -Infinity);
  player.y += player.vy * dt;
  if (player.y <= 0) {
    player.y = 0;
    player.vy = 0;
    player.onGround = true;
  }
  player.angle += dt * 3.5;

  player.invincible = Math.max(0, player.invincible - dt);

  for (const shot of shots) {
    shot.x += shot.vx * dt;
    shot.life -= dt;
  }
  shots = shots.filter(shot => shot.life > 0);

  for (const shot of shots) {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (Math.abs(shot.x - enemy.x) < 38 && shot.y < 75) {
        enemy.alive = false;
        shot.life = 0;
        score += 250;
        burst(enemy.x - player.x + player.x, 45, "#ff4ba6", 18);
        shake = 8;
      }
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const dx = Math.abs(player.x - enemy.x);
    if (dx < 48 && player.y < 52 && player.invincible <= 0) hurt();
  }

  for (const obstacle of obstacles) {
    const dx = Math.abs(player.x - obstacle.x);
    if (dx < obstacle.w * .55 && player.y < obstacle.h - 8 && player.invincible <= 0) hurt();
  }

  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 400 * dt;
    p.life -= dt;
  }
  particles = particles.filter(p => p.life > 0);

  if (lives <= 0) endGame(false);
  if (player.x >= levelLength) {
    score += lives * 500;
    updateHud();
    endGame(true);
  }
  updateHud();
}

function hurt() {
  lives--;
  player.invincible = 1.5;
  player.vy = 520;
  player.onGround = false;
  shake = 14;
  burst(player.x, player.y + 35, "#ff5678", 14);
  if (lives <= 0) return;
}

function drawSky() {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#090326");
  grad.addColorStop(.55, "#28104e");
  grad.addColorStop(1, "#100733");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const horizon = height * .38;
  ctx.save();
  ctx.globalAlpha = .45;
  ctx.fillStyle = "#ff45aa";
  ctx.beginPath();
  ctx.arc(width * .72, horizon * .58, Math.min(width, height) * .09, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  for (let y = horizon * .42; y < horizon * .68; y += 12) ctx.fillRect(width * .62, y, width * .2, 5);
  ctx.restore();

  ctx.fillStyle = "#08021d";
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let i = 0; i <= 12; i++) {
    const x = i * width / 12;
    const top = horizon - 25 - ((i * 37) % 72);
    ctx.lineTo(x + width / 24, top);
    ctx.lineTo(x + width / 12, horizon);
  }
  ctx.lineTo(width, height * .55);
  ctx.lineTo(0, height * .55);
  ctx.fill();
}

function drawGrid() {
  const horizon = height * .38;
  const bottom = height;
  ctx.save();
  ctx.strokeStyle = "rgba(181, 82, 255, .28)";
  ctx.lineWidth = 1;

  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(width * .5 + i * 12, horizon);
    ctx.lineTo(width * .5 + i * width * .15, bottom);
    ctx.stroke();
  }

  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y = horizon + (bottom - horizon) * t * t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "rgba(255, 57, 169, .08)";
  ctx.fillRect(0, horizon + (bottom - horizon) * .58, width, 2);
}

function drawObstacle(obstacle) {
  const rel = obstacle.x - player.x + width * .32;
  if (rel < -150 || rel > width + 150) return;
  const x = rel;
  const ground = height * .79;
  const y = ground - obstacle.h;
  const size = obstacle.w;

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#bd2a86";
  ctx.fillRect(-size * .5, 0, size, obstacle.h);
  ctx.fillStyle = "#ff65b4";
  ctx.beginPath();
  ctx.moveTo(-size * .5, 0);
  ctx.lineTo(-size * .5 + size * .18, -size * .18);
  ctx.lineTo(size * .5 + size * .18, -size * .18);
  ctx.lineTo(size * .5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#38104f";
  ctx.fillRect(-size * .5 + size * .12, 12, size * .76, obstacle.h - 24);
  ctx.restore();
}

function drawPlayer() {
  const x = width * .32 + player.lane * width * .07;
  const ground = height * .79;
  const y = ground - 58 - player.y;
  if (player.invincible > 0 && Math.floor(worldTime * 12) % 2 === 0) ctx.globalAlpha = .35;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.min(.35, player.vy * -.00025));

  ctx.fillStyle = "#b8e8ff";
  ctx.fillRect(-25, -25, 50, 50);
  ctx.fillStyle = "#69c8ff";
  ctx.fillRect(-25, 20, 50, 10);

  if (keys.KeyS && !player.onGround) {
    const flameLength = 16 + Math.sin(worldTime * 28) * 5;
    ctx.fillStyle = "#ff69b4";
    ctx.beginPath();
    ctx.moveTo(-12, 30);
    ctx.lineTo(0, 30 + flameLength);
    ctx.lineTo(12, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#baf1ff";
    ctx.fillRect(-4, 29, 8, flameLength * .65);
  }

  ctx.fillStyle = "#ffe7fb";
  ctx.beginPath();
  ctx.moveTo(-25, -25);
  ctx.lineTo(25, -25);
  ctx.lineTo(25, -13);
  ctx.lineTo(-25, -13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ff55a9";
  ctx.fillRect(-18, -18, 36, 10);
  ctx.fillRect(-18, 4, 36, 10);
  ctx.fillStyle = "#13205a";
  ctx.fillRect(-5, -5, 10, 10);

  ctx.shadowColor = "#57caff";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#57caff";
  ctx.lineWidth = 3;
  ctx.strokeRect(-25, -25, 50, 50);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawEnemy(enemy) {
  if (!enemy.alive) return;
  const x = enemy.x - player.x + width * .32;
  if (x < -150 || x > width + 150) return;
  const ground = height * .79;
  const bob = Math.sin(worldTime * 5 + enemy.phase) * 4;
  const y = ground - 48 + bob;

  ctx.save();
  ctx.translate(x, y);

  ctx.strokeStyle = "#11102b";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  const step = Math.sin(worldTime * 7 + enemy.phase) * 8;
  ctx.beginPath();
  ctx.moveTo(-18, 20); ctx.lineTo(-30, 38 + step);
  ctx.moveTo(18, 20); ctx.lineTo(30, 38 - step);
  ctx.stroke();
  ctx.strokeStyle = "#ff8dca";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, 20); ctx.lineTo(-30, 38 + step);
  ctx.moveTo(18, 20); ctx.lineTo(30, 38 - step);
  ctx.stroke();

  ctx.fillStyle = "#21103d";
  ctx.fillRect(-32, -28, 64, 52);
  ctx.fillStyle = "#ff4ba6";
  ctx.fillRect(-32, -28, 64, 12);
  ctx.fillStyle = "#ffdfef";
  ctx.fillRect(-22, -10, 44, 18);
  ctx.fillStyle = "#0d0923";
  ctx.fillRect(-13, -5, 8, 8);
  ctx.fillRect(5, -5, 8, 8);

  ctx.fillStyle = "#ff71b9";
  ctx.beginPath();
  ctx.moveTo(-32, 24);
  ctx.lineTo(-20, 52);
  ctx.lineTo(-8, 24);
  ctx.moveTo(32, 24);
  ctx.lineTo(20, 52);
  ctx.lineTo(8, 24);
  ctx.fill();

  ctx.shadowColor = "#ff4ba6";
  ctx.shadowBlur = 12;
  ctx.strokeStyle = "#ff4ba6";
  ctx.lineWidth = 3;
  ctx.strokeRect(-32, -28, 64, 52);
  ctx.restore();
}

function drawShots() {
  for (const shot of shots) {
    const x = shot.x - player.x + width * .32;
    const y = height * .79 - shot.y - 8;
    ctx.save();
    ctx.shadowColor = "#77dcff";
    ctx.shadowBlur = 15;
    ctx.fillStyle = "#baf1ff";
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - player.x + width * .32 + p.x * .02, height * .79 - p.y - p.size, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function render() {
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    shake *= .88;
  }
  drawSky();
  drawGrid();

  for (const enemy of enemies) drawEnemy(enemy);
  for (const obstacle of obstacles) drawObstacle(obstacle);
  drawShots();
  drawPlayer();
  drawParticles();
  ctx.restore();
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000, .033);
  lastTime = time;
  if (running) update(dt);
  render();
  requestAnimationFrame(loop);
}

resize();
reset();
running = false;
requestAnimationFrame(loop);
