// Drawing the Aurora Sheet: ice, house, stones, sweepers, brush trail, HUD.

import { SHEET, TEAMS, VIEW, stonesLeft } from "./state.js";
import { drawWeightPower, predictPath, shotStone } from "./physics.js";

const INK = "#14344a";
const PAPER = "#f4fbff";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seededSpeckles(ctx) {
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 420; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.fillRect(x, y, 2.2, 1.4);
  }
  ctx.fillStyle = "rgba(90,150,180,0.16)";
  for (let i = 0; i < 180; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.fillRect(x, y, 3.4, 1.6);
  }
}

function drawAurora(ctx, state) {
  const bands = [
    ["rgba(64,224,178,0.30)", 0],
    ["rgba(84,160,255,0.24)", 26],
    ["rgba(190,120,255,0.18)", 52],
  ];
  for (const [colour, offset] of bands) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + offset + Math.sin(x / 210 + state.time * 0.35 + offset) * 15;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW.width, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

function drawSheet(ctx, state) {
  const grad = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  grad.addColorStop(0, "#eef8fb");
  grad.addColorStop(0.5, "#d9edf4");
  grad.addColorStop(1, "#c7e2ee");
  ctx.fillStyle = "#0a2236";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawAurora(ctx, state);
  // Wooden boards around the sheet.
  ctx.fillStyle = "#5d3b22";
  roundRect(ctx, SHEET.left - 16, SHEET.top - 16, SHEET.right - SHEET.left + 32, SHEET.bottom - SHEET.top + 32, 18);
  ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fill();
  seededSpeckles(ctx);

  // Lane lines.
  ctx.strokeStyle = "rgba(20,80,120,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left + 8, SHEET.centreY);
  ctx.lineTo(SHEET.right - 8, SHEET.centreY);
  ctx.stroke();
  for (const x of [SHEET.nearHogX, SHEET.farHogX]) {
    ctx.strokeStyle = "#c0392b";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top + 6);
    ctx.lineTo(x, SHEET.bottom - 6);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(20,80,120,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.backLineX, SHEET.top + 6);
  ctx.lineTo(SHEET.backLineX, SHEET.bottom - 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(SHEET.houseX, SHEET.top + 6);
  ctx.lineTo(SHEET.houseX, SHEET.bottom - 6);
  ctx.stroke();

  drawHouse(ctx);
  drawHack(ctx);

  ctx.fillStyle = "rgba(20,52,74,0.55)";
  ctx.font = "700 17px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("HOG LINE", SHEET.farHogX, SHEET.top + 26);
  ctx.fillText("BACK LINE", SHEET.backLineX - 4, SHEET.bottom - 14);
  ctx.save();
  ctx.translate(112, SHEET.centreY);
  ctx.rotate(-Math.PI / 2);
  ctx.font = "700 20px Georgia, serif";
  ctx.fillStyle = "rgba(20,52,74,0.42)";
  ctx.fillText("A U R O R A   S H E E T", 0, 0);
  ctx.restore();
}

function drawHouse(ctx) {
  const ringColours = ["#146b8a", "#ffffff", "#e8a13a", "#e4572e"];
  for (let i = 0; i < SHEET.rings.length; i++) {
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, SHEET.rings[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = "rgba(20,52,74,0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(SHEET.houseX, SHEET.houseY, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}

function drawHack(ctx) {
  ctx.fillStyle = "#33424f";
  roundRect(ctx, SHEET.hackX - 34, SHEET.centreY - 30, 16, 60, 5);
  ctx.fill();
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(SHEET.hackX - 30, SHEET.centreY - 4, 9, 8);
  ctx.fillStyle = "rgba(20,52,74,0.55)";
  ctx.font = "700 15px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("HACK", SHEET.hackX - 26, SHEET.centreY - 44);
}

function drawBrushTrail(ctx, state) {
  if (state.trail.length < 2) return;
  ctx.lineCap = "round";
  for (let i = 1; i < state.trail.length; i++) {
    const a = state.trail[i - 1];
    const b = state.trail[i];
    const alpha = Math.min(0.75, b.heat) * (i / state.trail.length);
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(120,200,225,${alpha * 0.8})`;
    ctx.lineWidth = 3;
    for (const off of [-11, -4, 4, 11]) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + off);
      ctx.lineTo(b.x, b.y + off);
      ctx.stroke();
    }
  }
}

function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneRadius;
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,52,74,0.28)";
  ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, r + 2);
  body.addColorStop(0, "#8d9aa5");
  body.addColorStop(0.55, "#5d6b76");
  body.addColorStop(1, "#39454f");
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(10,30,45,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Team handle band.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.colour;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.pale;
  roundRect(ctx, -9, -3.4, 18, 6.8, 3.4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = team.dark;
  ctx.fill();
  ctx.restore();
  if (stone.counting) {
    const pulse = 3 + Math.sin(state.time * 5) * 1.6;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 6 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = "#f2c14e";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawFigure(ctx, x, y, team, pose, state, broomAngle = 0.7) {
  const t = TEAMS[team];
  const bob = Math.sin(state.time * 7 + x * 0.05) * (pose === "sweep" ? 2.4 : 0.8);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.beginPath();
  ctx.ellipse(2, 16, 15, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,52,74,0.25)";
  ctx.fill();
  // Legs in a slider stride.
  ctx.strokeStyle = "#22384a";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(pose === "deliver" ? -17 : -8, 17);
  ctx.moveTo(0, 4);
  ctx.lineTo(pose === "deliver" ? 15 : 9, 16);
  ctx.stroke();
  // Body jacket.
  ctx.beginPath();
  ctx.ellipse(0, -4, 13, 16, pose === "deliver" ? 0.35 : 0.12, 0, Math.PI * 2);
  ctx.fillStyle = t.colour;
  ctx.fill();
  ctx.strokeStyle = t.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = t.pale;
  ctx.fillRect(-2.5, -17, 5, 24);
  // Head with a lantern cap.
  ctx.beginPath();
  ctx.arc(3, -24, 9, 0, Math.PI * 2);
  ctx.fillStyle = "#f0c297";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(3, -27, 9, Math.PI, Math.PI * 2);
  ctx.fillStyle = t.dark;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(3, -37, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd76a";
  ctx.fill();
  if (pose === "sweep" || pose === "skip") {
    const swing = pose === "sweep" ? Math.sin(state.time * 13 + x) * 0.34 : 0.12;
    ctx.save();
    ctx.rotate(broomAngle + swing);
    ctx.strokeStyle = "#7a4a21";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(6, -8);
    ctx.lineTo(38, 12);
    ctx.stroke();
    ctx.fillStyle = "#f2c14e";
    roundRect(ctx, 34, 8, 22, 10, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(122,74,33,0.8)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(38 + i * 4, 18);
      ctx.lineTo(36 + i * 4, 24);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawPeople(ctx, state, activeStone) {
  const turnTeam = state.turn;
  // Skip waits beside the house, broom down as the target.
  drawFigure(ctx, SHEET.houseX + 58, SHEET.houseY - 178, turnTeam, "skip", state, 1.25);
  if (state.phase === "aim" || state.phase === "charge" || state.phase === "title") {
    drawFigure(ctx, SHEET.hackX - 52, SHEET.centreY + 44, turnTeam, "deliver", state);
    drawFigure(ctx, SHEET.hackX + 66, SHEET.centreY - 86, turnTeam, "sweep", state, 0.9);
    drawFigure(ctx, SHEET.hackX + 66, SHEET.centreY + 92, turnTeam, "sweep", state, -0.9);
  } else if (activeStone && (state.phase === "sliding" || state.phase === "settle")) {
    const ahead = 46;
    drawFigure(ctx, activeStone.x + ahead, activeStone.y - 58, activeStone.team, "sweep", state, 0.95);
    drawFigure(ctx, activeStone.x + ahead, activeStone.y + 62, activeStone.team, "sweep", state, -0.95);
    drawFigure(ctx, SHEET.hackX - 52, SHEET.centreY + 44, activeStone.team, "deliver", state);
  }
}

function drawAimGuide(ctx, state) {
  if (state.phase !== "aim" && state.phase !== "charge") return;
  const power = state.phase === "charge" ? state.power : drawWeightPower(SHEET.houseX);
  const points = predictPath(state.aimAngle, power, state.curl);
  ctx.fillStyle = TEAMS[state.turn].colour;
  points.forEach((point, i) => {
    if (point.x > SHEET.right - 10) return;
    ctx.globalAlpha = 0.85 - i / points.length * 0.55;
    ctx.beginPath();
    ctx.arc(point.x, point.y, i === points.length - 1 ? 9 : 4.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  const end = points[points.length - 1];
  if (end && end.x < SHEET.right) {
    ctx.beginPath();
    ctx.arc(end.x, end.y, SHEET.stoneRadius, 0, Math.PI * 2);
    ctx.strokeStyle = TEAMS[state.turn].dark;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function hammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  roundRect(ctx, -16, -7, 32, 14, 4);
  ctx.fill();
  ctx.fillStyle = "#8a5a2b";
  ctx.fillRect(-3, 5, 6, 24);
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.fillStyle = "rgba(6,26,42,0.92)";
  ctx.fillRect(0, 0, VIEW.width, 96);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd76a";
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("AURORA SHEET", 28, 38);
  ctx.fillStyle = "#bde3f2";
  ctx.font = "16px Georgia, serif";
  ctx.fillText("Lantern Curling Club", 29, 64);

  // Scoreboard centre.
  const cx = VIEW.width / 2;
  ctx.textAlign = "right";
  ctx.fillStyle = TEAMS[0].pale;
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText(`EMBER  ${state.scores[0]}`, cx - 34, 48);
  ctx.textAlign = "center";
  ctx.fillStyle = PAPER;
  ctx.font = "700 26px Georgia, serif";
  ctx.fillText("—", cx, 48);
  ctx.textAlign = "left";
  ctx.fillStyle = TEAMS[1].pale;
  ctx.fillText(`${state.scores[1]}  GLACIER`, cx + 34, 48);
  ctx.textAlign = "center";
  ctx.fillStyle = "#bde3f2";
  ctx.font = "16px Georgia, serif";
  const endLabel = state.end > 4 ? "EXTRA END" : `END ${state.end} OF 4`;
  ctx.fillText(endLabel, cx, 76);

  // Hammer and stones remaining, right side.
  ctx.textAlign = "right";
  ctx.fillStyle = PAPER;
  ctx.font = "700 19px Georgia, serif";
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name}`, VIEW.width - 28, 38);
  hammerIcon(ctx, VIEW.width - 292, 26, TEAMS[state.hammer].colour);
  for (let team = 0; team < 2; team++) {
    const y = 62 + team * 0; // pips share one row, colour tells the team
    const left = stonesLeft(state, team);
    for (let i = 0; i < 4; i++) {
      const x = VIEW.width - 168 + team * 86 + i * 19;
      ctx.beginPath();
      ctx.arc(x, y + 8, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? TEAMS[team].colour : "rgba(255,255,255,0.16)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // Turn lantern under the club name, clear of the scoreboard.
  const turn = TEAMS[state.turn];
  ctx.beginPath();
  ctx.arc(40, 82, 9, 0, Math.PI * 2);
  ctx.fillStyle = turn.colour;
  ctx.fill();
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = PAPER;
  ctx.font = "700 16px Georgia, serif";
  ctx.fillText(state.phase === "matchOver" ? "MATCH OVER" : `${turn.name} TO THROW`, 56, 88);
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = "rgba(6,26,42,0.94)";
  ctx.fillRect(0, 634, VIEW.width, 86);
  ctx.textAlign = "left";
  ctx.fillStyle = PAPER;
  ctx.font = "700 21px Georgia, serif";
  ctx.fillText(state.message, 28, 668);
  ctx.fillStyle = "#bde3f2";
  ctx.font = "16px Georgia, serif";
  ctx.fillText(state.subMessage, 28, 694);

  // Weight meter with the draw-weight marker.
  const barX = 830;
  const barY = 652;
  const barW = 300;
  ctx.fillStyle = PAPER;
  ctx.font = "700 15px Georgia, serif";
  ctx.fillText("WEIGHT", barX, barY - 6);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, barX, barY, barW, 18, 9);
  ctx.fill();
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, "#57c785");
  grad.addColorStop(0.55, "#f2c14e");
  grad.addColorStop(1, "#e4572e");
  ctx.fillStyle = grad;
  if (state.power > 0.01) {
    roundRect(ctx, barX, barY, barW * state.power, 18, 9);
    ctx.fill();
  }
  const drawX = barX + barW * drawWeightPower(SHEET.houseX);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(drawX - 2, barY - 5, 4, 28);
  ctx.font = "13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("draw", drawX, barY + 38);
  ctx.fillText("takeout", barX + barW - 34, barY + 38);

  // Curl indicator.
  ctx.textAlign = "left";
  ctx.fillStyle = PAPER;
  ctx.font = "700 15px Georgia, serif";
  ctx.fillText("CURL", 1160, barY - 6);
  for (let i = -3; i <= 3; i++) {
    const x = 1168 + (i + 3) * 14;
    ctx.beginPath();
    ctx.arc(x, barY + 9, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i === state.curl ? "#ffd76a" : "rgba(255,255,255,0.22)";
    ctx.fill();
  }
  ctx.font = "13px Georgia, serif";
  ctx.fillText(state.curl === 0 ? "straight" : state.curl > 0 ? "bends down" : "bends up", 1160, barY + 38);

  if (state.sweeping) {
    ctx.save();
    ctx.fillStyle = "rgba(6,26,42,0.88)";
    roundRect(ctx, VIEW.width / 2 - 190, 128, 380, 52, 14);
    ctx.fill();
    ctx.strokeStyle = "#ffd76a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd76a";
    ctx.font = "700 32px Georgia, serif";
    ctx.fillText("SWEEP! SWEEP!", VIEW.width / 2, 165);
    ctx.restore();
  }
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.bannerUntil) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (state.bannerUntil - state.time) / 0.4);
  ctx.fillStyle = "rgba(6,26,42,0.88)";
  roundRect(ctx, VIEW.width / 2 - 360, 150, 720, 74, 16);
  ctx.fill();
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.font = "700 34px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(state.banner, VIEW.width / 2, 198);
  ctx.restore();
}

function drawOverlay(ctx, state) {
  if (state.help) {
    ctx.fillStyle = "rgba(6,26,42,0.9)";
    roundRect(ctx, 300, 150, 680, 420, 20);
    ctx.fill();
    ctx.strokeStyle = "#ffd76a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PAPER;
    ctx.textAlign = "left";
    ctx.font = "700 32px Georgia, serif";
    ctx.fillText("How to curl", 350, 205);
    ctx.font = "20px Georgia, serif";
    const lines = [
      "Aim with the mouse or ↑ / ↓.  A / D sets the curl.",
      "Hold Space or the mouse to charge weight, release to deliver.",
      "While your stone runs, hold Space / mouse / S to sweep:",
      "sweeping polishes the ice, so the stone runs farther",
      "and holds its line — watch the brush trail shine.",
      "",
      "Four stones each, four ends. Closest stone scores;",
      "every stone of yours inside their best counts one.",
      "Score and the hammer passes over. Blank end keeps it.",
      "Stones stopping short of the far hog line are lifted.",
      "",
      "P pause · M mute · R restart · H help",
    ];
    lines.forEach((line, i) => ctx.fillText(line, 350, 248 + i * 27));
    return;
  }
  if (state.phase === "title") {
    ctx.fillStyle = "rgba(6,26,42,0.72)";
    roundRect(ctx, 290, 196, 700, 330, 24);
    ctx.fill();
    ctx.strokeStyle = "#ffd76a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd76a";
    ctx.font = "700 54px Georgia, serif";
    ctx.fillText("AURORA SHEET", VIEW.width / 2, 278);
    ctx.fillStyle = PAPER;
    ctx.font = "24px Georgia, serif";
    ctx.fillText("Lantern Curling — Ember against Glacier", VIEW.width / 2, 320);
    ctx.font = "20px Georgia, serif";
    ctx.fillText("Aim, charge your weight, then sweep the stone home.", VIEW.width / 2, 362);
    ctx.fillText("Four stones each · four ends · hammer to Glacier first.", VIEW.width / 2, 392);
    ctx.fillStyle = "#ffd76a";
    ctx.font = "700 26px Georgia, serif";
    ctx.fillText("Click or press Enter to play", VIEW.width / 2, 462);
    ctx.fillStyle = "#bde3f2";
    ctx.font = "16px Georgia, serif";
    ctx.fillText("H for help · M mute · P pause", VIEW.width / 2, 496);
  }
  if (state.phase === "matchOver") {
    ctx.fillStyle = "rgba(6,26,42,0.82)";
    roundRect(ctx, 320, 220, 640, 280, 24);
    ctx.fill();
    ctx.strokeStyle = "#ffd76a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = "center";
    const winner = TEAMS[state.winner];
    ctx.fillStyle = winner.pale;
    ctx.font = "700 48px Georgia, serif";
    ctx.fillText(`${winner.name} WINS`, VIEW.width / 2, 312);
    ctx.fillStyle = PAPER;
    ctx.font = "30px Georgia, serif";
    ctx.fillText(`Ember ${state.scores[0]} — ${state.scores[1]} Glacier`, VIEW.width / 2, 364);
    ctx.font = "19px Georgia, serif";
    ctx.fillStyle = "#bde3f2";
    ctx.fillText(state.endScores.map((s, i) => `End ${i + 1}: ${s}`).join("   ·   "), VIEW.width / 2, 404);
    ctx.fillStyle = "#ffd76a";
    ctx.font = "700 24px Georgia, serif";
    ctx.fillText("Click or press Enter for a rematch", VIEW.width / 2, 462);
  }
  if (state.paused && state.phase !== "title") {
    ctx.fillStyle = "rgba(6,26,42,0.55)";
    ctx.fillRect(0, 96, VIEW.width, 538);
    ctx.fillStyle = PAPER;
    ctx.font = "700 44px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", VIEW.width / 2, 380);
  }
}

export function drawScene(ctx, state, activeStone) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  drawAimGuide(ctx, state);
  const shot = shotStone(state);
  if (shot && state.phase !== "title") {
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, SHEET.stoneRadius + 5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,215,106,0.85)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const stone of state.stones) {
    if (!stone.removed) drawStone(ctx, stone, state);
  }
  if ((state.phase === "aim" || state.phase === "charge") && !activeStone) {
    drawStone(ctx, {
      team: state.turn, x: SHEET.hackX, y: SHEET.centreY, angle: state.time * 0.4, counting: false,
    }, state);
  }
  drawPeople(ctx, state, activeStone);
  drawParticles(ctx, state);
  ctx.restore();
  drawHud(ctx, state);
  drawBottomBar(ctx, state);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
}
