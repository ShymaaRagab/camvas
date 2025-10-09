/**
 * radians = degrees * (Math.PI / 180);
 *
 */
const canvas = document.getElementById("mycanvas");
const ctx = canvas.getContext("2d");

function startGame() {
  document.getElementById("my-game").classList.add("active");
  resetEnvirnoment();
}

document.getElementById("start-btn").addEventListener("click", startGame);

const resetBtn = document.querySelector(".reset");

resetBtn.addEventListener("click", () => {
  resetEnvirnoment();
});

document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "r") {
    resetEnvirnoment();
  }
});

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

let x = 50;
let y = 50;
let v = 20;
let angle = (45 * Math.PI) / 180; // نحول الزاوية لراديان
let vx = v * Math.cos(angle);
let vy = -v * Math.sin(angle); // سالب لأن y بتزيد لتحت
let g = 0.5;
let bounce = 0.7;
let friction = 0.8;
let radius = 20;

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

  // draw moving ball
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "crimson";
  ctx.fill();
  ctx.closePath();
  requestAnimationFrame(draw);
}

draw(); // start animation
