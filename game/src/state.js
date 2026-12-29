// Aurora Sheet — match state, sheet geometry and the two lantern teams.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 70,
  right: 1210,
  top: 118,
  bottom: 618,
  hackX: 188,
  centreY: 368,
  nearHogX: 405,
  farHogX: 722,
  backLineX: 1154,
  houseX: 1006,
  houseY: 368,
  rings: [148, 99, 53, 17],
  stoneRadius: 17,
};

export const TEAMS = [
  {
    id: "ember",
    name: "EMBER",
    short: "EMB",
    colour: "#e4572e",
    dark: "#93300f",
    pale: "#ffd9a8",
    player: true,
  },
  {
    id: "glacier",
    name: "GLACIER",
    short: "GLA",
    colour: "#12809a",
    dark: "#0a4d63",
    pale: "#bdeef5",
    player: false,
  },
];

export const STONES_PER_END = 4;
export const ENDS_IN_MATCH = 4;

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    angle: Math.random() * Math.PI * 2,
    moving: false,
    removed: false,
    counting: false,
    delivered: false,
  };
}

export function createMatch() {
  return {
    phase: "title", // title | aim | charge | sliding | settle | endScore | matchOver
    end: 1,
    scores: [0, 0],
    endScores: [],
    hammer: 1, // Glacier holds the hammer first, so Ember throws first.
    stones: [],
    thrown: [0, 0],
    turn: 0,
    aimAngle: 0,
    curl: 1, // -3..3, sign is the turn, size is how hard the stone bends
    power: 0,
    chargeDir: 1,
    sweeping: false,
    sweepHeat: 0,
    trail: [],
    particles: [],
    message: "Welcome to the Aurora Sheet.",
    subMessage: "Click, tap or press Enter to step onto the ice.",
    banner: "",
    bannerUntil: 0,
    aiTimer: 0,
    settleTimer: 0,
    lastShot: "",
    winner: -1,
    paused: false,
    muted: false,
    help: false,
    showcase: false,
    time: 0,
    shake: 0,
  };
}

export function teamToThrow(state) {
  const first = 1 - state.hammer;
  const totalThrown = state.thrown[0] + state.thrown[1];
  return totalThrown % 2 === 0 ? first : state.hammer;
}

export function stonesLeft(state, team) {
  return STONES_PER_END - state.thrown[team];
}

export function liveStones(state) {
  return state.stones.filter((stone) => !stone.removed);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function startEnd(state) {
  state.stones = [];
  state.thrown = [0, 0];
  state.trail = [];
  state.particles = [];
  state.turn = teamToThrow(state);
  state.phase = "aim";
  state.power = 0;
  state.aimAngle = 0;
  state.curl = state.turn === 0 ? 1 : -1;
  state.message = `End ${state.end} — ${TEAMS[state.hammer].name} has the hammer.`;
  state.subMessage = state.turn === 0
    ? "Move the mouse to aim, A/D for curl, hold Space or mouse for weight."
    : "Glacier is reading the ice…";
  state.aiTimer = 1.1;
}

export function resetMatch(state) {
  const fresh = createMatch();
  Object.assign(state, fresh);
  state.phase = "aim";
  startEnd(state);
  state.message = "End 1 — Glacier has the hammer, Ember throws first.";
  return state;
}
