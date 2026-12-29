// Aurora Sheet — game flow, input, turns, sweeping and the match loop.

import {
  ENDS_IN_MATCH, SHEET, TEAMS, createMatch, distanceToButton, makeStone,
  resetMatch, startEnd, teamToThrow,
} from "./state.js";
import {
  anyMoving, applyHogRule, launchStone, scoreEnd, shotStone, stepStones,
} from "./physics.js";
import { aiWantsSweep, planAiShot } from "./ai.js";
import { createAudio } from "./audio.js";
import { drawScene } from "./render.js";

const canvas = document.getElementById("ice");
const ctx = canvas.getContext("2d");
const audio = createAudio();
const state = createMatch();
let activeStone = null;
let aiPlan = null;
let endTimer = 0;
let sweepSoundTimer = 0;
const held = { space: false, mouse: false, sweepKey: false };

document.body.classList.add("ready");

function banner(text, seconds = 2.4) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

function spray(x, y, count, colour = "#ffffff") {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.7) * 130,
      vy: (Math.random() - 0.5) * 150,
      life: 0.55 + Math.random() * 0.5,
      size: 1.6 + Math.random() * 2.6,
      colour,
    });
  }
}

function deliver(team, angle, power, curl) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  state.stones.push(stone);
  state.thrown[team] += 1;
  launchStone(stone, angle, power, curl);
  activeStone = stone;
  state.phase = "sliding";
  state.trail = [];
  state.sweeping = false;
  state.power = power;
  audio.release();
  audio.startSlide();
  const weight = power < 0.34 ? "a soft draw" : power < 0.62 ? "draw weight" : power < 0.82 ? "firm weight" : "takeout weight";
  state.lastShot = `${TEAMS[team].name} delivers ${weight}, curl ${curl > 0 ? "down" : curl < 0 ? "up" : "straight"}.`;
  state.message = state.lastShot;
  state.subMessage = team === 0
    ? "Hold Space, mouse or S to sweep — farther and straighter!"
    : "Glacier's sweepers are ready…";
}

function describeRest(stone, hogged) {
  if (hogged) return "Hogged! Short of the far hog line — the stone is lifted.";
  if (stone.removed) return "Through the house and out the back — no count.";
  const dist = distanceToButton(stone);
  const shot = shotStone(state);
  if (shot === stone && dist <= SHEET.rings[3] + 14) return "Right on the button — shot stone!";
  if (shot === stone) return `${TEAMS[stone.team].name} sits shot, closest to the button.`;
  if (dist <= SHEET.rings[0]) return "In the house, but not shot — it still counts for now.";
  if (stone.x > SHEET.farHogX && stone.x < SHEET.houseX - SHEET.rings[0]) {
    return "A guard in front of the house.";
  }
  return "It comes to rest on the sheet.";
}

function finishEnd() {
  const result = scoreEnd(state);
  state.phase = "endScore";
  endTimer = 3.6;
  if (result.team === -1) {
    state.endScores.push("blank");
    state.message = `End ${state.end} is blank — no score.`;
    state.subMessage = `${TEAMS[state.hammer].name} keeps the hammer.`;
    banner("BLANK END");
    audio.blank();
  } else {
    state.scores[result.team] += result.points;
    state.endScores.push(`${TEAMS[result.team].short} ${result.points}`);
    state.message = `${TEAMS[result.team].name} scores ${result.points} in end ${state.end}.`;
    state.subMessage = `Ember ${state.scores[0]} — ${state.scores[1]} Glacier. Hammer passes to ${TEAMS[1 - result.team].name}.`;
    banner(`${TEAMS[result.team].name} SCORES ${result.points}!`);
    audio.score(result.points);
    state.hammer = 1 - result.team;
  }
  activeStone = null;
}

function advanceAfterEnd() {
  const tied = state.scores[0] === state.scores[1];
  if (state.end >= ENDS_IN_MATCH && !tied) {
    state.phase = "matchOver";
    state.winner = state.scores[0] > state.scores[1] ? 0 : 1;
    state.turn = state.winner;
    state.message = `${TEAMS[state.winner].name} takes the match.`;
    state.subMessage = "Click or press Enter for a rematch.";
    audio.fanfare();
    return;
  }
  state.end += 1;
  if (state.end > ENDS_IN_MATCH) banner("EXTRA END — next point wins!");
  startEnd(state);
  prepareTurn();
}

function prepareTurn() {
  state.turn = teamToThrow(state);
  state.power = 0;
  state.chargeDir = 1;
  aiPlan = null;
  if (state.turn === 1) {
    aiPlan = planAiShot(state);
    state.aimAngle = aiPlan.angle;
    state.curl = aiPlan.curl;
    state.power = aiPlan.power;
    state.aiTimer = 1.25;
    state.message = aiPlan.call;
    state.subMessage = "Watch Glacier's line and weight…";
  } else {
    state.aimAngle = 0;
    state.curl = 1;
    state.message = `Your stone, Ember — ${4 - state.thrown[0]} left this end.`;
    state.subMessage = "Mouse or ↑/↓ aims · A/D curl · hold Space or mouse for weight.";
  }
}

function settleShot() {
  const stone = activeStone;
  const hogged = applyHogRule(state, stone);
  audio.stopSlide();
  state.sweeping = false;
  state.message = describeRest(stone, hogged);
  const shot = shotStone(state);
  state.subMessage = shot
    ? `${TEAMS[shot.team].name} holds shot stone. End ${state.end}, hammer ${TEAMS[state.hammer].name}.`
    : "No stone in the house yet.";
  activeStone = null;
  if (state.thrown[0] === 4 && state.thrown[1] === 4) {
    finishEnd();
    return;
  }
  state.phase = "aim";
  prepareTurn();
}

function updateSliding(dt) {
  const sweepingNow = activeStone && activeStone.team === 0
    ? (held.space || held.mouse || held.sweepKey)
    : aiWantsSweep(state, activeStone);
  state.sweeping = Boolean(sweepingNow && activeStone && activeStone.moving);
  if (state.sweeping && activeStone) {
    state.sweepHeat = Math.min(1, state.sweepHeat + dt * 2.4);
    state.trail.push({ x: activeStone.x + 26, y: activeStone.y, heat: state.sweepHeat });
    if (state.trail.length > 130) state.trail.shift();
    spray(activeStone.x + 42, activeStone.y + (Math.random() - 0.5) * 34, 2);
    sweepSoundTimer -= dt;
    if (sweepSoundTimer <= 0) {
      audio.sweep();
      sweepSoundTimer = 0.24;
    }
  } else {
    state.sweepHeat = Math.max(0, state.sweepHeat - dt * 1.6);
  }
  const events = stepStones(state, dt, activeStone);
  for (const event of events) {
    audio.clack(event.force);
    spray(event.x, event.y, Math.min(16, 4 + event.force / 18));
    if (event.force > 150) state.shake = Math.min(7, event.force / 45);
  }
  if (activeStone) {
    const speed = Math.hypot(activeStone.vx, activeStone.vy);
    audio.slideLevel(speed, state.sweeping);
    if (activeStone.moving && Math.random() < 0.5) {
      spray(activeStone.x - 14, activeStone.y + (Math.random() - 0.5) * 20, 1, "#eaf7fb");
    }
  }
  if (!anyMoving(state)) {
    state.phase = "settle";
    state.settleTimer = 0.85;
  }
}

function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 22);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.life -= dt * 1.5;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.paused || state.help || state.showcase) return;

  if (state.phase === "aim" && state.turn === 1 && aiPlan) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const plan = aiPlan;
      aiPlan = null;
      deliver(1, plan.angle, plan.power, plan.curl);
    }
  } else if (state.phase === "charge") {
    state.power += state.chargeDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.chargeDir = -1; }
    if (state.power <= 0) { state.power = 0; state.chargeDir = 1; }
  } else if (state.phase === "sliding") {
    updateSliding(dt);
  } else if (state.phase === "settle") {
    state.settleTimer -= dt;
    if (state.settleTimer <= 0) settleShot();
  } else if (state.phase === "endScore") {
    endTimer -= dt;
    if (endTimer <= 0) advanceAfterEnd();
  }
}

function startMatch() {
  audio.unlock();
  resetMatch(state);
  activeStone = null;
  prepareTurn();
  banner("END 1 — GOOD CURLING!", 1.8);
}

function beginCharge() {
  if (state.phase !== "aim" || state.turn !== 0) return;
  state.phase = "charge";
  state.power = 0;
  state.chargeDir = 1;
  state.message = "Charging weight… release at the draw marker, or go firm!";
}

function releaseCharge() {
  if (state.phase !== "charge") return;
  deliver(0, state.aimAngle, Math.max(0.06, state.power), state.curl);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener("pointermove", (event) => {
  if (state.phase !== "aim" && state.phase !== "charge") return;
  if (state.turn !== 0) return;
  const point = canvasPoint(event);
  const angle = Math.atan2(point.y - SHEET.centreY, Math.max(120, point.x - SHEET.hackX));
  state.aimAngle = Math.max(-0.16, Math.min(0.16, angle));
});

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  audio.unlock();
  held.mouse = true;
  if (state.phase === "title" || state.phase === "matchOver") { startMatch(); return; }
  if (state.showcase) return;
  beginCharge();
});

window.addEventListener("pointerup", () => {
  held.mouse = false;
  releaseCharge();
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if ([" ", "arrowup", "arrowdown"].includes(key)) event.preventDefault();
  audio.unlock();
  if (key === "h") { state.help = !state.help; return; }
  if (key === "m") {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    state.subMessage = state.muted ? "Sound off." : "Sound on.";
    return;
  }
  if (key === "p") { state.paused = !state.paused; return; }
  if (key === "r") { startMatch(); return; }
  if (key === "enter" && (state.phase === "title" || state.phase === "matchOver")) {
    startMatch();
    return;
  }
  if (state.showcase) return;
  if (key === "arrowup" && state.turn === 0) state.aimAngle = Math.max(-0.16, state.aimAngle - 0.006);
  if (key === "arrowdown" && state.turn === 0) state.aimAngle = Math.min(0.16, state.aimAngle + 0.006);
  if (key === "a" && state.turn === 0) state.curl = Math.max(-3, state.curl - 1);
  if (key === "d" && state.turn === 0) state.curl = Math.min(3, state.curl + 1);
  if (key === "s") held.sweepKey = true;
  if (key === " " && !event.repeat) {
    held.space = true;
    if (state.phase === "title" || state.phase === "matchOver") startMatch();
    else beginCharge();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "s") held.sweepKey = false;
  if (key === " ") {
    held.space = false;
    releaseCharge();
  }
});

// Seeded showcase states for screenshots: real game states, frozen mid-play.
function placeStone(team, x, y) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  state.stones.push(stone);
  return stone;
}

function brushTrailTo(x, y) {
  state.trail = [];
  for (let i = 0; i <= 44; i++) {
    const t = i / 44;
    state.trail.push({
      x: 430 + (x - 430) * t,
      y: SHEET.centreY + (y - SHEET.centreY) * t + Math.sin(t * 5.2) * 13,
      heat: 0.35 + t * 0.65,
    });
  }
}

function setupShowcase(scene) {
  state.showcase = true;
  state.phase = "aim";
  if (scene === "cover") {
    state.end = 2;
    state.scores = [3, 2];
    state.hammer = 1;
    state.turn = 0;
    state.thrown = [3, 3];
    placeStone(1, SHEET.houseX - 196, SHEET.houseY - 72); // Glacier guard
    placeStone(0, SHEET.houseX - 38, SHEET.houseY + 30);
    placeStone(1, SHEET.houseX + 44, SHEET.houseY - 40);
    placeStone(0, SHEET.houseX + 82, SHEET.houseY + 66);
    placeStone(1, SHEET.houseX - 96, SHEET.houseY + 88);
    activeStone = placeStone(0, 768, 332);
    activeStone.moving = true;
    activeStone.vx = 210;
    state.phase = "sliding";
    state.sweeping = true;
    state.power = 0.52;
    state.curl = 2;
    brushTrailTo(794, 332);
    state.message = "Ember draws around the guard — sweepers on it!";
    state.subMessage = "End 2 · Glacier holds the hammer · Ember sits shot in the house.";
  } else if (scene === "aim") {
    state.end = 1;
    state.scores = [0, 0];
    state.hammer = 1;
    state.turn = 0;
    state.thrown = [1, 1];
    placeStone(1, SHEET.houseX - 178, SHEET.houseY + 58);
    placeStone(0, SHEET.houseX + 26, SHEET.houseY - 48);
    state.phase = "charge";
    state.aimAngle = -0.028;
    state.curl = 2;
    state.power = 0.5;
    state.message = "Charging weight… release at the draw marker, or go firm!";
    state.subMessage = "Mouse aims · A/D curl · the dotted line bends with the turn.";
  } else if (scene === "sweep") {
    state.end = 3;
    state.scores = [4, 4];
    state.hammer = 0;
    state.turn = 0;
    state.thrown = [2, 3];
    placeStone(1, SHEET.houseX - 24, SHEET.houseY + 18);
    placeStone(1, SHEET.houseX + 70, SHEET.houseY - 62);
    placeStone(0, SHEET.houseX - 150, SHEET.houseY - 96);
    activeStone = placeStone(0, 632, 398);
    activeStone.moving = true;
    activeStone.vx = 168;
    state.phase = "sliding";
    state.sweeping = true;
    state.power = 0.44;
    state.curl = -2;
    brushTrailTo(658, 398);
    state.message = "It's light — SWEEP! Polish the ice and carry it home!";
    state.subMessage = "Sweeping runs the stone farther and holds its line.";
  } else if (scene === "score") {
    state.end = 2;
    state.scores = [3, 2];
    state.hammer = 1;
    state.turn = 1;
    state.thrown = [4, 4];
    placeStone(0, SHEET.houseX - 16, SHEET.houseY + 12);
    placeStone(0, SHEET.houseX + 48, SHEET.houseY - 44);
    placeStone(1, SHEET.houseX + 96, SHEET.houseY + 58);
    placeStone(1, SHEET.houseX - 190, SHEET.houseY - 66);
    placeStone(0, SHEET.houseX - 118, SHEET.houseY + 104);
    placeStone(1, SHEET.houseX + 130, SHEET.houseY - 96);
    scoreEnd(state);
    state.phase = "endScore";
    state.message = "EMBER scores 2 in end 2.";
    state.subMessage = "Gold rings count. Hammer passes to Glacier for end 3.";
    banner("EMBER SCORES 2!", 999);
  }
}

const scene = new URLSearchParams(window.location.search).get("scene");
if (scene) setupShowcase(scene);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawScene(ctx, state, activeStone);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
