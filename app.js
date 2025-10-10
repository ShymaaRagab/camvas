/**
 * radians = degrees * (Math.PI / 180);
 * Physics Engines: Matter.js, Planck.js, Box2D
 * Canvas Libraries: Fabric.js, Konva.js, Paper.js
 * Game Frameworks: Phaser.js, PixiJS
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

let x = 500;
let y = 70;
let radius = 20;
let v = Number(forceInput.value) / 3;
let angle = (angleInput.value * Math.PI) / 180;
let vx = v * Math.cos(angle);
let vy = -v * Math.sin(angle);
let g = 0.5;
let bounce = 0.7;
let friction = 0.8;

let animationId;
let isLaunched = false;

function startGame() {
  document.getElementById("my-game").classList.add("active");
  resetEnvirnoment();
  draw();
}

document.getElementById("start-btn").addEventListener("click", startGame);

angleInput.addEventListener("input", () => {
  angleValue.textContent = `${angleInput.value}°`;
  angle = (angleInput.value * Math.PI) / 180;
});

forceInput.addEventListener("input", () => {
  forceValue.textContent = `${forceInput.value} N`;
  v = Number(forceInput.value) / 3;
});

resetBtn.addEventListener("click", () => {
  cancelAnimationFrame(animationId);
  isLaunched = false;
  resetEnvirnoment();
  v = 20;
  angle = (45 * Math.PI) / 180;
  vx = v * Math.cos(angle);
  vy = -v * Math.sin(angle);
  draw();
});

defaultControls.addEventListener("click", () => {
  angleInput.value = 45;
  forceInput.value = 60;
  angleValue.textContent = `45°`;
  forceValue.textContent = `60 N`;
});

go_btn.addEventListener("click", () => {
  cancelAnimationFrame(animationId);
  isLaunched = false;
  resetEnvirnoment();
  v = Number(forceInput.value) / 3;
  angle = (angleInput.value * Math.PI) / 180;
  vx = v * Math.cos(angle);
  vy = -v * Math.sin(angle);
  draw();
});

document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "r") {
    resetEnvirnoment();
  }
});

function drawBall(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "crimson";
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

function resetEnvirnoment() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawClouds();

  ctx.beginPath();
  ctx.fillStyle = "#027827";
  ctx.fillRect(0, 440, 900, 30);

  ctx.beginPath();
  ctx.fillStyle = "#301c12ff";
  ctx.fillRect(0, 460, 900, 40);
}

function draw() {
  // clear previous frame
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // draw static background
  resetEnvirnoment();

  x += vx;
  vy += g; // الجاذبية بتزود السرعة الرأسية لتحت
  y += vy;

  // لما تلمس الأرض ترتد
  if (y + radius > canvas.height - 60) {
    y = canvas.height - 60 - radius;
    vx *= friction;
    vy *= -bounce; // ارتداد بسيط مع فقدان طاقة
  }

  // ارتداد من الجدران اليمنى واليسرى
  if (x + radius > canvas.width || x - radius < 0) {
    vx *= -1; // عكس الاتجاه الأفقي
  }

  drawBall(x, y, radius);

  animationId = requestAnimationFrame(draw);
}
