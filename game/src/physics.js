// Stone physics: ice friction, curl, sweeping and stone-on-stone contact.

import { SHEET, distanceToButton, liveStones } from "./state.js";

export const ICE_FRICTION = 86; // px/s^2 of deceleration on unswept ice
export const SWEPT_FRICTION = 52; // sweeping polishes the path, stone runs farther
export const MIN_SPEED = 285;
export const MAX_SPEED = 492;

export function speedForPower(power) {
  return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.min(1, Math.max(0, power));
}

export function powerForSpeed(speed) {
  return (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
}

// Weight that stops a stone at a given x if nobody sweeps and it hits nothing.
export function drawWeightPower(targetX) {
  const distance = Math.max(60, targetX - SHEET.hackX);
  const speed = Math.sqrt(2 * ICE_FRICTION * distance);
  return Math.min(1, Math.max(0, powerForSpeed(speed)));
}

export function launchStone(stone, angle, power, curl) {
  const speed = speedForPower(power);
  stone.x = SHEET.hackX;
  stone.y = SHEET.centreY;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;
  stone.moving = true;
  stone.delivered = true;
}

function applyIce(stone, dt, sweeping) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= 0) return;
  const friction = sweeping ? SWEPT_FRICTION : ICE_FRICTION;
  // Curl grows as the stone slows: the handle bites late in the run.
  const bite = Math.min(1.6, 190 / Math.max(70, speed));
  const curlAccel = stone.spin * 6.4 * bite * (sweeping ? 0.45 : 1);
  const px = -stone.vy / speed;
  const py = stone.vx / speed;
  stone.vx += px * curlAccel * dt;
  stone.vy += py * curlAccel * dt;
  const slowed = Math.max(0, speed - friction * dt);
  if (slowed <= 2.5) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const scale = slowed / speed;
  stone.vx *= scale;
  stone.vy *= scale;
  stone.angle += stone.spin * dt * 0.55;
}

function collide(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = SHEET.stoneRadius * 2;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq === 0) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const relative = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (relative <= 0) return;
  const restitution = 0.94;
  const impulse = relative * restitution;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  a.moving = Math.hypot(a.vx, a.vy) > 3;
  b.moving = Math.hypot(b.vx, b.vy) > 3;
  if (!b.delivered) b.delivered = true;
  events.push({ type: "clack", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: relative });
}

export function stepStones(state, dt, activeStone) {
  const events = [];
  const stones = liveStones(state);
  for (const stone of stones) {
    if (!stone.moving) continue;
    const sweeping = state.sweeping && stone === activeStone;
    applyIce(stone, dt, sweeping);
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      if (stones[i].moving || stones[j].moving) collide(stones[i], stones[j], events);
    }
  }
  for (const stone of stones) {
    if (stone.x - SHEET.stoneRadius > SHEET.backLineX) stone.removed = true;
    if (stone.y < SHEET.top - 6 || stone.y > SHEET.bottom + 6) stone.removed = true;
    if (stone.x < SHEET.left - 30) stone.removed = true;
    if (stone.removed) {
      stone.moving = false;
      stone.vx = 0;
      stone.vy = 0;
    }
  }
  return events;
}

export function anyMoving(state) {
  return liveStones(state).some((stone) => stone.moving);
}

// A delivered stone that stops short of the far hog line is hogged and lifted.
export function applyHogRule(state, stone) {
  if (!stone || stone.removed) return false;
  if (stone.x + SHEET.stoneRadius < SHEET.farHogX) {
    stone.removed = true;
    return true;
  }
  return false;
}

// Curling scoring: only the team with the shot stone scores, one per stone
// of theirs that sits closer than the other team's best.
export function scoreEnd(state) {
  const inHouse = liveStones(state)
    .filter((stone) => distanceToButton(stone) <= SHEET.rings[0] + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  for (const stone of state.stones) stone.counting = false;
  if (inHouse.length === 0) return { team: -1, points: 0, counting: [] };
  const scoringTeam = inHouse[0].team;
  const counting = [];
  for (const stone of inHouse) {
    if (stone.team !== scoringTeam) break;
    stone.counting = true;
    counting.push(stone);
  }
  return { team: scoringTeam, points: counting.length, counting };
}

export function shotStone(state) {
  const inHouse = liveStones(state)
    .filter((stone) => distanceToButton(stone) <= SHEET.rings[0] + SHEET.stoneRadius)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return inHouse[0] || null;
}

// Predicted resting place for the aim guide, ignoring other stones.
export function predictPath(angle, power, curl, steps = 90) {
  const ghost = {
    x: SHEET.hackX, y: SHEET.centreY, vx: 0, vy: 0, spin: curl, angle: 0, moving: true,
  };
  const speed = speedForPower(power);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  const points = [];
  const dt = 1 / 30;
  for (let i = 0; i < steps && ghost.moving; i++) {
    applyIce(ghost, dt, false);
    ghost.x += ghost.vx * dt;
    ghost.y += ghost.vy * dt;
    if (i % 3 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
