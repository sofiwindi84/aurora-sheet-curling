// Glacier's skip: reads the house and picks a draw, guard or takeout.

import { SHEET, distanceToButton, liveStones } from "./state.js";
import { drawWeightPower, shotStone } from "./physics.js";

function gauss(scale) {
  return ((Math.random() + Math.random() + Math.random()) / 1.5 - 1) * scale;
}

function aimAt(state, targetX, targetY, extraPower, curlSign) {
  const curl = curlSign * (1 + Math.floor(Math.random() * 2));
  // The stone bends toward its turn, so start it wide of the target.
  const bendAllowance = curl * 26;
  const aimY = targetY - bendAllowance;
  const angle = Math.atan2(aimY - SHEET.centreY, targetX - SHEET.hackX);
  const power = Math.min(1, drawWeightPower(targetX) + extraPower);
  return { angle, power, curl };
}

export function planAiShot(state) {
  const mine = liveStones(state).filter((s) => s.team === 1);
  const theirs = liveStones(state).filter((s) => s.team === 0);
  const shot = shotStone(state);
  const stonesThrown = state.thrown[0] + state.thrown[1];
  const lastStone = state.thrown[1] === 3;
  let plan;
  let call;

  if (shot && shot.team === 0 && distanceToButton(shot) < 120 && Math.random() < 0.82) {
    // Takeout weight at the shot stone, a touch firmer to carry through.
    plan = aimAt(state, shot.x, shot.y, 0.16 + Math.random() * 0.07, shot.y > SHEET.houseY ? -1 : 1);
    call = "Glacier calls the takeout — peel weight on the shot stone.";
  } else if (stonesThrown <= 1 && mine.length === 0 && Math.random() < 0.55) {
    // Early guard in front of the house.
    const guardY = SHEET.houseY + (Math.random() < 0.5 ? -64 : 64);
    plan = aimAt(state, SHEET.farHogX + 74, guardY, -0.015, guardY > SHEET.houseY ? 1 : -1);
    call = "Glacier lays a guard in front of the house.";
  } else if (theirs.length > 0 && shot && shot.team === 1 && !lastStone && Math.random() < 0.5) {
    // Sitting shot: freeze behind cover or add a second counter.
    const side = Math.random() < 0.5 ? -1 : 1;
    plan = aimAt(state, SHEET.houseX - 34, SHEET.houseY + side * 58, -0.01, side);
    call = "Glacier draws for a second counter.";
  } else {
    // Plain draw to the button, favouring the side away from trouble.
    const side = theirs.some((s) => s.y < SHEET.houseY) ? 1 : -1;
    const targetY = SHEET.houseY + side * (lastStone ? 6 : 30);
    plan = aimAt(state, SHEET.houseX - 8, targetY, 0.004, side);
    call = lastStone ? "Hammer stone — Glacier draws for the point." : "Glacier draws toward the button.";
  }

  // Human hands: the skip is good, never perfect.
  plan.angle += gauss(0.0062);
  plan.power = Math.min(1, Math.max(0.05, plan.power + gauss(0.016)));
  return { ...plan, call };
}

// Glacier sweeps when the stone looks light, and leaves it alone when heavy.
export function aiWantsSweep(state, stone) {
  if (!stone || !stone.moving) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const remaining = SHEET.houseX - stone.x;
  if (remaining < 60) return speed < 95;
  const needed = Math.sqrt(2 * 86 * Math.max(0, remaining));
  return speed < needed * 0.94;
}
