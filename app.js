/**
 * radians = degrees * (Math.PI / 180);
 * dist < r1 + r2 => collision
 */
const canvas = document.getElementById("mycanvas");
const ctx = canvas.getContext("2d");
const resetBtn = document.querySelector(".reset");
const go_btn = document.querySelector(".go-btn");
const defaultControls = document.querySelector(".reset-btn");

const angleInput = document.getElementById("angle");
const forceInput = document.getElementById("force");
const angleValue = document.getElementById("angle-value");
const forceValue = document.getElementById("force-value");
const scoreValue = document.getElementById("score-value");
const finalScore = document.getElementById("final-score");
const highScore = document.getElementById("high-score");

const successCard = document.querySelector(".success-card");
const loseCard = document.querySelector(".lose-card");
const gameTries = document.querySelector(".game-tries");

let storageHighScore = Number(localStorage.getItem("highScore")) || 0;

let radius = 20;
let x = 200;
let y = canvas.height - 60 - radius;
let v = Number(forceInput.value) / 3;
let angle = (angleInput.value * Math.PI) / 180;
let vx = v * Math.cos(angle);
let vy = -v * Math.sin(angle);
let g = 0.5;
let bounce = 0.7;
let friction = 0.8;

let animationId;
let showPrediction = true;
let isLaunched = false;
let path = []; // store ball positions to draw the curve
let score = 0;
let tries = 0;
const maxTries = 3;

const enemies = [
  { x: 650, y: 380, r: 22, hit: false, color: "#f54e42" },
  { x: 600, y: 250, r: 20, hit: false, color: "#f54e42" },
  { x: 850, y: 310, r: 10, hit: false, color: "#f54e42" },
  { x: 700, y: 400, r: 10, hit: false, color: "#f54e42" },
];

function startGame() {
  document.getElementById("my-game").classList.add("active");
  x = 200;
  y = canvas.height - 60 - radius;
  showPrediction = true;
  resetEnvirnoment();
  drawBall(x, y, radius);
  hearts();
}

function hearts() {
  // Clear all hearts first
  gameTries.innerHTML = "";

  for (let i = 0; i < maxTries - tries; i++) {
    const span = document.createElement("span");
    span.textContent = "❤️";
    gameTries.appendChild(span);
  }
}

document.getElementById("start-btn").addEventListener("click", startGame);

angleInput.addEventListener("input", () => {
  angleValue.textContent = `${angleInput.value}°`;
  angle = (angleInput.value * Math.PI) / 180;
  showPrediction = true;
  resetEnvirnoment();
  drawBall(x, y, radius);
});

forceInput.addEventListener("input", () => {
  forceValue.textContent = `${forceInput.value} N`;
  v = Number(forceInput.value) / 3;
  showPrediction = true;
  resetEnvirnoment();
  drawBall(x, y, radius);
});

resetBtn.addEventListener("click", () => {
  cancelAnimationFrame(animationId);
  go_btn.disabled = false;
  angleInput.value = 45;
  forceInput.value = 60;
  angleValue.textContent = `45°`;
  forceValue.textContent = `60 N`;
  defaultControls.disabled = false;
  tries = 0;
  isLaunched = false;
  x = 200;
  y = canvas.height - 60 - radius;
  score = 0;
  showPrediction = true;
  scoreValue.textContent = score;
  enemies.forEach((e) => {
    e.hit = false;
    e.color = "#f54e42";
  });
  successCard.classList.remove("active-card");
  loseCard.classList.remove("active-card");
  resetEnvirnoment();
  drawBall(x, y, radius);
  hearts();
});

defaultControls.addEventListener("click", () => {
  angleInput.value = 45;
  forceInput.value = 60;
  angleValue.textContent = `45°`;
  forceValue.textContent = `60 N`;
  showPrediction = true;
  resetEnvirnoment();
  drawBall(x, y, radius);
});

go_btn.addEventListener("click", () => {
  if (isLaunched) return;
  cancelAnimationFrame(animationId);
  showPrediction = false;
  resetEnvirnoment();
  v = Number(forceInput.value) / 3;
  angle = (angleInput.value * Math.PI) / 180;
  vx = v * Math.cos(angle);
  vy = -v * Math.sin(angle);

  tries++;
  console.log("Launched. Tries:", tries);
  hearts();

  // mark launched and clear path
  isLaunched = true;
  path.length = 0;
  draw();
});

document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "r") {
    resetEnvirnoment();
  }
});

function drawBall(x, y, r, color = "#032185ff") {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.closePath();
}

function makeHalfCircles(x, y, radius, color = "#fff") {
  ctx.beginPath();
  ctx.arc(x, y, radius, Math.PI, 0);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawClouds() {
  const clouds = [
    // left Cloud
    [20, 130, 50],
    [80, 130, 70],
    // middle cloud
    [230, 220, 40],
    [300, 220, 60],
    [360, 220, 30],
    // middle cloud
    [630, 160, 25],
    [660, 160, 35],
    [690, 160, 40],
    [730, 160, 30],
    // middle cloud
    [400, 100, 30],
    [460, 100, 50],
    [510, 100, 10],
    // right cloud
    [890, 110, 20],
  ];

  // Draw all clouds
  clouds.forEach(([x, y, r]) => makeHalfCircles(x, y, r));
}

function drawEnemies() {
  enemies.forEach((e) => {
    if (!e.hit) drawBall(e.x, e.y, e.r, e.color);
  });
}

function allEnemiesHit() {
  return enemies.every((e) => e.hit === true);
}

function resetEnvirnoment() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawClouds();
  drawEnemies();
  //the ground
  ctx.beginPath();
  ctx.fillStyle = "#027827";
  ctx.fillRect(0, 440, 900, 30);

  ctx.beginPath();
  ctx.fillStyle = "#301c12ff";
  ctx.fillRect(0, 460, 900, 40);

  if (showPrediction) {
    drawPredictedPath();
  }
}

function checkCollision(ballX, ballY, ballR, enemy) {
  const dx = ballX - enemy.x;
  const dy = ballY - enemy.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance < ballR + enemy.r; // true if touching
}

function draw() {
  // clear all frames
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // draw background (clouds, ground, enemies)
  resetEnvirnoment();
  x += vx;
  vy += g;
  y += vy;
  const stoppedThreshold = 0.5; // speed small enough to consider stopped
  // if ball goes out of screen or stops moving
  if (
    y > canvas.height ||
    (Math.abs(vx) < stoppedThreshold && Math.abs(vy) < stoppedThreshold)
  ) {
    isLaunched = false;
    if (tries >= maxTries && !allEnemiesHit()) {
      showLoseCard();
    }
  }

  // --------------> COLLISION WITH GROUND OR WALLS <---------------
  if (y + radius > canvas.height - 60) {
    y = canvas.height - 60 - radius;
    vx *= friction;
    vy *= -bounce;
  }

  if (x + radius > canvas.width || x - radius < 0) {
    vx *= -1;
  }

  //---------------> DRAW TRAIL PATH <---------------
  path.push({ x, y });
  if (path.length > 200) path.shift();

  ctx.beginPath();
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 20, 60, ${i / path.length})`;
    ctx.fill();
  }
  ctx.closePath();

  // ====== COLLISION WITH ENEMIES ======
  enemies.forEach((enemy) => {
    if (!enemy.hit && checkCollision(x, y, radius, enemy)) {
      enemy.hit = true;
      score += 100;
      scoreValue.textContent = score;

      // success if all enemies hit
      if (allEnemiesHit()) {
        cancelAnimationFrame(animationId);
        showSuccessCard();
      }
    }
  });

  // ====== DRAW THE BALL ======
  drawBall(x, y, radius);

  // request next frame
  animationId = requestAnimationFrame(draw);
}

function drawPredictedPath() {
  const tempX = x;
  const tempY = canvas.height - 60 - radius;
  const tempV = Number(forceInput.value) / 3;
  const tempAngle = (angleInput.value * Math.PI) / 180;

  let tempVx = tempV * Math.cos(tempAngle);
  let tempVy = -tempV * Math.sin(tempAngle);

  let tempPosX = tempX;
  let tempPosY = tempY;

  ctx.beginPath();
  ctx.setLineDash([5, 10]);
  ctx.strokeStyle = "#8c7700c6";
  ctx.lineWidth = 2;
  ctx.moveTo(tempPosX, tempPosY);

  // simulate motion for about 100 frames
  for (let i = 0; i < 100; i++) {
    tempVy += g;
    tempPosX += tempVx;
    tempPosY += tempVy;

    // stop drawing the path if the ball reach the ground
    if (tempPosY + radius > canvas.height - 60) break;

    ctx.lineTo(tempPosX, tempPosY);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function showSuccessCard() {
  successCard.classList.add("active-card");
  loseCard.classList.remove("active-card");
    if (score > storageHighScore) {
    storageHighScore = score;
    localStorage.setItem("highScore", storageHighScore);
  }
  finalScore.textContent = `Your Score: ${score}`;
  highScore.textContent = `High Score: ${storageHighScore}`;
  go_btn.disabled = true;
  defaultControls.disabled = true;
}

function showLoseCard() {
  loseCard.classList.add("active-card");
  successCard.classList.remove("active-card");
    if (score > storageHighScore) {
    storageHighScore = score;
    localStorage.setItem("highScore", storageHighScore);
  }
  go_btn.disabled = true;
  defaultControls.disabled = true;
}
