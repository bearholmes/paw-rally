import { assignRacerIdentities } from './pets';
import type {
  BarrierObstacle,
  BridgeGateObstacle,
  CrossingObstacle,
  FlagColor,
  ImpactCallback,
  Obstacle,
  PegObstacle,
  RaceState,
  Racer,
  RoadTruckObstacle,
  RockObstacle,
  RollingLogObstacle,
  RoundaboutObstacle,
  SnowballObstacle,
  SplitZone,
  TramCrossingObstacle,
  ZoneInfo,
} from './types';

export const WIDTH = 1100;
export const START = 252;
export const FUNNEL_START = 5190;
export const FINISH = FUNNEL_START + 254;
export const STEP = 1 / 120;

export const ZONES: readonly ZoneInfo[] = [
  { at: 0, name: '설산 슬로프' },
  { at: 1660, name: '침엽수 숲길' },
  { at: 3280, name: '도심 언덕길' },
];

export const SPLITS: readonly SplitZone[] = [
  {
    id: 'ravine',
    name: '계곡 갈림길',
    from: 2369,
    to: 2870,
    spread: 67,
    entry: 0.52,
    bend: -0.15,
    gap: 63,
    shortcut: -1,
  },
  {
    id: 'worksite',
    name: '공사장 갈림길',
    from: 4120,
    to: 4730,
    spread: 65,
    entry: 0.44,
    bend: 0.12,
    gap: 60,
    shortcut: 1,
    ramp: 4420,
    ditchFrom: 4478,
    ditchTo: 4540,
  },
];

export const ICE_RUN = { from: 625, to: 1400 } as const;
export const FOREST_FORD = { from: 2960, to: 3206, skew: 44 } as const;

export const ROUNDABOUT: RoundaboutObstacle = {
  type: 'roundabout',
  x: WIDTH / 2,
  y: 4965,
  outerRadius: 190,
  islandRadius: 55,
  length: 142,
  radius: 9,
  reach: 151,
  angle: -0.48,
  spin: 1.78,
};

const RADIUS = 15;
const THROAT_START = FINISH - 26;
const THROAT_END = FINISH + 32;
const THROAT_HALF_WIDTH = 28;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const zoneAt = (y: number): number => (y >= ZONES[2].at ? 2 : y >= ZONES[1].at ? 1 : 0);

export const splitAt = (y: number): SplitZone | null =>
  SPLITS.find(split => y >= split.from && y <= split.to) ?? null;

const splitWidth = (split: SplitZone, y: number): number =>
  Math.sin(Math.PI * clamp((y - split.from) / (split.to - split.from), 0, 1));

// 각 점은 코스 위 커브의 높이(y), 중심(x), 반폭(halfWidth)을 나타낸다.
const trail: readonly [number, number, number][] = [
  [0, 480, 220],
  [345, 480, 220],
  [790, 763, 174],
  [1280, 361, 171],
  [1750, 708, 161],
  [2260, 312, 158],
  [2745, 723, 169],
  [3190, 397, 163],
  [3580, 751, 178],
  [3995, 358, 166],
  [4445, 715, 175],
  [4756, WIDTH / 2, 204],
  [4802, WIDTH / 2, 127],
  [5135, WIDTH / 2, 127],
  [FUNNEL_START, WIDTH / 2, 153],
];

const summitX = trail[0][1];

function downhillEdges(y: number): [number, number] {
  const next = trail.findIndex(([height]) => height >= y);
  if (next <= 0) return [summitX - trail[0][2], summitX + trail[0][2]];
  const [fromY, fromX, fromWidth] = trail[next - 1];
  const [toY, toX, toWidth] = trail[next];
  const t = (y - fromY) / (toY - fromY);
  const blend = t * t * (3 - 2 * t);
  const center = fromX + (toX - fromX) * blend;
  const halfWidth = fromWidth + (toWidth - fromWidth) * blend;
  return [center - halfWidth, center + halfWidth];
}

const funnelEntry = downhillEdges(FUNNEL_START);
const funnelSlopes: [number, number] = [
  (WIDTH / 2 - THROAT_HALF_WIDTH - funnelEntry[0]) / (THROAT_START - FUNNEL_START),
  (WIDTH / 2 + THROAT_HALF_WIDTH - funnelEntry[1]) / (THROAT_START - FUNNEL_START),
];

export function trackEdges(y: number): [number, number] {
  if (y < FUNNEL_START) {
    const [left, right] = downhillEdges(y);
    const radialSquare = ROUNDABOUT.outerRadius ** 2 - (y - ROUNDABOUT.y) ** 2;
    if (radialSquare > 0) {
      const width = Math.sqrt(radialSquare);
      return [Math.min(left, ROUNDABOUT.x - width), Math.max(right, ROUNDABOUT.x + width)];
    }
    const split = splitAt(y);
    if (!split) return [left, right];
    const widen = split.spread * splitWidth(split, y);
    return [left - widen, right + widen];
  }
  if (y < THROAT_START) {
    return [
      funnelEntry[0] + funnelSlopes[0] * (y - FUNNEL_START),
      funnelEntry[1] + funnelSlopes[1] * (y - FUNNEL_START),
    ];
  }
  const exitSpread = 153 * clamp((y - THROAT_END) / 49, 0, 1);
  const halfWidth = THROAT_HALF_WIDTH + exitSpread;
  return [WIDTH / 2 - halfWidth, WIDTH / 2 + halfWidth];
}

export function trackCenter(y: number): number {
  const [left, right] = trackEdges(y);
  return (left + right) / 2;
}

export function splitEdges(split: SplitZone, y: number): [number, number] {
  const [left, right] = trackEdges(y);
  const spread = splitWidth(split, y);
  const center = left + (right - left) * (split.entry + split.bend * spread);
  return [center - split.gap * spread, center + split.gap * spread];
}

export function laneEdges(split: SplitZone, y: number, side: number): [number, number] {
  const [left, right] = trackEdges(y);
  const [innerLeft, innerRight] = splitEdges(split, y);
  return side < 0 ? [left, innerLeft] : [innerRight, right];
}

export function iceEdges(y: number): [number, number] {
  const [left, right] = trackEdges(y);
  const width = right - left;
  const taper = Math.min(1, (y - ICE_RUN.from) / 75, (ICE_RUN.to - y) / 75);
  const center = left + width * (0.5 + 0.18 * Math.sin((y - ICE_RUN.from) / 115));
  return [center - width * 0.2 * taper, center + width * 0.2 * taper];
}

export interface FordBanks {
  left: number;
  right: number;
  shallowLeft: number;
  shallowRight: number;
}

export function fordBanks(y: number): FordBanks {
  const { from, to, skew } = FOREST_FORD;
  const [left, right] = trackEdges(y);
  const width = right - left;
  const l = left + width * clamp((y - to + skew) / skew, 0, 1);
  const r = left + width * clamp((y - from) / skew, 0, 1);
  const shallow = left + width * (0.54 + 0.2 * Math.sin((y - from + 18) / 59));
  return {
    left: l,
    right: r,
    shallowLeft: clamp(shallow - width * 0.16, l, r),
    shallowRight: clamp(shallow + width * 0.16, l, r),
  };
}

export function fordDepth(x: number, y: number): number {
  if (y <= FOREST_FORD.from || y >= FOREST_FORD.to) return 0;
  const { left, right, shallowLeft, shallowRight } = fordBanks(y);
  if (x <= left || x >= right) return 0;
  const distance = Math.max(0, shallowLeft - x, x - shallowRight);
  const shoreline = clamp(Math.min(x - left, right - x) / 18, 0, 1);
  return shoreline * (0.17 + 0.83 * clamp(distance / 57, 0, 1));
}

export function fordFlow(time: number, phase: number): number {
  return 0.76 + 0.24 * Math.sin((time + phase) * Math.PI * 0.91);
}

type UnplacedSmallObstacle =
  Omit<PegObstacle, 'x'> | Omit<RockObstacle, 'x'> | Omit<BarrierObstacle, 'x'>;

function peg(lane: number, y: number, color: FlagColor, radius = 9): Omit<PegObstacle, 'x'> {
  return { type: 'peg', lane, y, radius, color, reach: radius };
}

function rock(lane: number, y: number, radius = 30): Omit<RockObstacle, 'x'> {
  return { type: 'rock', lane, y, radius, reach: radius };
}

function barrier(
  lane: number,
  y: number,
  length: number,
  angle: number,
): Omit<BarrierObstacle, 'x'> {
  return { type: 'barrier', lane, y, length, angle, radius: 9, reach: length + 9 };
}

function snowball(y: number, radius: number, offset: number): SnowballObstacle {
  const [left, right] = trackEdges(y);
  return {
    type: 'snowball',
    x: (left + right) / 2,
    y,
    radius,
    reach: radius + 23,
    travel: (right - left) * 0.38,
    offset,
  };
}

function rollingLog(y: number, length: number, period: number, offset: number): RollingLogObstacle {
  const [left, right] = trackEdges(y);
  const radius = 14;
  return {
    type: 'log',
    x: (left + right) / 2,
    y,
    length,
    radius,
    reach: radius,
    period,
    offset,
    travel: (right - left) / 2 - length + 26,
  };
}

function crossing(y: number, period: number): CrossingObstacle {
  const [left, right] = trackEdges(y);
  return {
    type: 'crossing',
    x: (left + right) / 2,
    left,
    right,
    y,
    period,
    radius: 8,
    reach: 68,
    island: 54,
  };
}

export const TRAM_CROSSING: TramCrossingObstacle = (() => {
  const y = 3550;
  const railY = y + 52;
  const [left, right] = trackEdges(railY);
  return {
    type: 'tramCrossing',
    x: (left + right) / 2,
    left,
    right,
    y,
    railY,
    period: 4.9,
    radius: 9,
    reach: 104,
    tramLength: 123,
    tramRadius: 18,
    triggerY: railY - 170,
  };
})();

function bridgeGate(y: number): BridgeGateObstacle {
  const [left, right] = laneEdges(SPLITS[0], y, -1);
  return {
    type: 'bridgeGate',
    x: (left + right) / 2,
    y,
    post: left - 10,
    closedTip: right + 4,
    radius: 9,
    reach: 9,
    period: 3.02,
  };
}

function roadTruck(y: number): RoadTruckObstacle {
  const [left, right] = laneEdges(SPLITS[1], y, -1);
  return {
    type: 'truck',
    x: left + (right - left) * 0.58,
    y,
    angle: 1.16,
    length: 26,
    radius: 17,
    reach: 43,
  };
}

function worksiteSideObstacle<T extends UnplacedSmallObstacle>(obstacle: T): T & { x: number } {
  const verticalExtent =
    obstacle.type === 'barrier'
      ? Math.abs(Math.sin(obstacle.angle)) * obstacle.length + obstacle.radius
      : obstacle.radius;
  const horizontalExtent =
    obstacle.type === 'barrier'
      ? Math.abs(Math.cos(obstacle.angle)) * obstacle.length + obstacle.radius
      : obstacle.radius;
  const [laneLeft, laneRight] = laneEdges(SPLITS[1], obstacle.y, -1);
  const desiredX = laneLeft + (laneRight - laneLeft) * obstacle.lane;
  const edges = [-1, -0.5, 0, 0.5, 1].map(factor =>
    laneEdges(
      SPLITS[1],
      clamp(
        obstacle.y + factor * (verticalExtent + RADIUS),
        SPLITS[1].from + 10,
        SPLITS[1].to - 10,
      ),
      -1,
    ),
  );
  const left = Math.max(...edges.map(([x]) => x));
  const right = Math.min(...edges.map(([, x]) => x));
  const clearance = RADIUS * 2 + 12;
  const minX = left + horizontalExtent + 10;
  const maxX = right - horizontalExtent - 10;
  // 한쪽 벽에 너무 붙지 않으면서 반대쪽에 최소 통과 폭(clearance)을 확보한다.
  const clampedX = clamp(desiredX, minX, maxX);
  if (
    clampedX - horizontalExtent - left < clearance &&
    right - (clampedX + horizontalExtent) < clearance
  ) {
    return { ...obstacle, x: (left + right) / 2 };
  }
  return { ...obstacle, x: clampedX };
}

function keepPassable<T extends UnplacedSmallObstacle>(obstacle: T): T & { x: number } {
  const verticalExtent =
    obstacle.type === 'barrier'
      ? Math.abs(Math.sin(obstacle.angle)) * obstacle.length + obstacle.radius
      : obstacle.radius;
  const horizontalExtent =
    obstacle.type === 'barrier'
      ? Math.abs(Math.cos(obstacle.angle)) * obstacle.length + obstacle.radius
      : obstacle.radius;
  const [laneLeft, laneRight] = trackEdges(obstacle.y);
  const desiredX = laneLeft + (laneRight - laneLeft) * obstacle.lane;
  const edges = [-1, -0.5, 0, 0.5, 1].map(factor =>
    trackEdges(obstacle.y + factor * (verticalExtent + RADIUS)),
  );
  const left = Math.max(...edges.map(([x]) => x));
  const right = Math.min(...edges.map(([, x]) => x));
  const clearance = RADIUS * 2 + 13;
  return {
    ...obstacle,
    x: clamp(desiredX, left + horizontalExtent + clearance, right - horizontalExtent - clearance),
  };
}

const smallObstacles: Obstacle[] = [
  peg(0.23, 426, 'coral'),
  peg(0.69, 456, 'blue'),
  rock(0.56, 555, 30),
  peg(0.65, 1140, 'blue'),
  rock(0.64, 1263, 33),
  barrier(0.35, 1385, 43, -0.44),
  peg(0.72, 1468, 'blue'),
  rock(0.5, 1552, 27),
  peg(0.21, 1718, 'blue', 13),
  barrier(0.65, 1777, 47, 0.53),
  peg(0.7, 2183, 'coral', 14),
  rock(0.77, 2500, 22),
  peg(0.77, 2705, 'blue', 11),
  rock(0.68, 3016, 29),
  rock(0.27, 3093, 25),
  rock(0.57, 3150, 20),
  rock(0.36, 3235, 31),
  peg(0.29, 3405, 'coral'),
  peg(0.71, 3470, 'coral'),
  barrier(0.32, 3710, 44, -0.5),
  peg(0.72, 3810, 'coral'),
].map(keepPassable);

const worksiteCobbleObstacles: Obstacle[] = [
  barrier(0.3, 4235, 32, 0.42),
  peg(0.74, 4285, 'coral', 10),
  rock(0.66, 4355, 22),
  peg(0.25, 4400, 'coral', 10),
  barrier(0.32, 4460, 34, -0.45),
  peg(0.28, 4645, 'coral', 10),
].map(worksiteSideObstacle);

export const CHALLENGES: readonly Obstacle[] = [
  snowball(812, 37, 0.8),
  snowball(1060, 31, 3.25),
  rollingLog(1928, 75, 2.7, 0.7),
  bridgeGate(2535),
  TRAM_CROSSING,
  crossing(3995, 2.96),
  roadTruck(4565),
  ROUNDABOUT,
];

export const COURSE: readonly Obstacle[] = [
  ...smallObstacles,
  ...worksiteCobbleObstacles,
  ...CHALLENGES,
].sort((a, b) => a.y - b.y);

export function roundaboutAngle(time: number, phase: number): number {
  return ROUNDABOUT.angle + (time + phase) * ROUNDABOUT.spin;
}

export function logMotion(
  log: RollingLogObstacle,
  time: number,
  phase: number,
): { x: number; vx: number } {
  const frequency = (Math.PI * 2) / log.period;
  const cycle = (time + phase) * frequency + log.offset;
  return {
    x: log.x + Math.sin(cycle) * log.travel,
    vx: Math.cos(cycle) * log.travel * frequency,
  };
}

export function snowMotion(
  ball: SnowballObstacle,
  time: number,
  phase: number,
): { x: number; y: number; vx: number; vy: number } {
  const frequency = (Math.PI * 2) / 2.9;
  const cycle = (time + phase) * frequency + ball.offset;
  return {
    x: ball.x + Math.sin(cycle) * ball.travel,
    y: ball.y + Math.cos(cycle) * 22,
    vx: Math.cos(cycle) * ball.travel * frequency,
    vy: -Math.sin(cycle) * 22 * frequency,
  };
}

export interface GateArm {
  post: number;
  tip: number;
  open: number;
}

function barrierArms(gate: CrossingObstacle, openings: number[]): GateArm[] {
  return openings.map((open, index) => {
    const post = index === 0 ? gate.left - 12 : gate.right + 12;
    const closedTip = gate.x + (index === 0 ? 3 : -3);
    return { post, tip: closedTip + (post - closedTip) * open, open };
  });
}

export function crossingArms(gate: CrossingObstacle, time: number, phase: number): GateArm[] {
  const t = (time + phase) / gate.period;
  const openings = [0, 1].map(index => {
    const elapsed = t + index * 0.5 - Math.floor(t + index * 0.5);
    return clamp(Math.min(elapsed, 0.46 - elapsed) / 0.086, 0, 1);
  });
  return barrierArms(gate, openings);
}

export interface TramCrossingStatus {
  warning: boolean;
  tram: { x: number; vx: number } | null;
}

export function tramCrossingState(
  gate: TramCrossingObstacle,
  time: number,
  phase: number,
  tramTriggerTime: number | null = null,
  farthestY = START,
): TramCrossingStatus {
  const halfSpan = gate.tramLength + gate.tramRadius;
  // 대기 위치: 건널목 서쪽 신호기 바로 뒤 철길 위에서 3량 열차가 온전히 보이도록 정차 대기
  const waitX = gate.left - 34 - halfSpan;
  const west = -260 - halfSpan;
  const east = WIDTH + 260 + halfSpan;
  const speed = 530;
  const _ = phase;
  void _;

  if (tramTriggerTime === null) {
    // 선두가 건널목 전방에 가까워지면 경보등이 먼저 점멸하며 출발을 예고한다.
    const approaching = time > 0 && farthestY >= gate.triggerY - 120;
    return {
      warning: approaching,
      tram: { x: waitX, vx: 0 },
    };
  }

  // 1) 선두가 기차 근처(triggerY)에 진입하는 순간 대기 위치(waitX)에서 출발해 선두 집단과 충돌!
  const elapsed = Math.max(0, time - tramTriggerTime);
  const firstRunDuration = (east - waitX) / speed;
  if (elapsed < firstRunDuration) {
    return {
      warning: true,
      tram: { x: waitX + speed * elapsed, vx: speed },
    };
  }

  // 2) 첫 열차 통과 후에는 일정한 주기(gapDuration + fullRunDuration)마다 서쪽 끝 -> 동쪽 끝으로 이동!
  const gapDuration = 1.35;
  const fullRunDuration = (east - west) / speed;
  const cyclePeriod = gapDuration + fullRunDuration;
  const afterFirst = (elapsed - firstRunDuration) % cyclePeriod;

  if (afterFirst < gapDuration) {
    return {
      warning: afterFirst >= gapDuration - 0.5,
      tram: null,
    };
  }

  const runTime = afterFirst - gapDuration;
  return {
    warning: true,
    tram: { x: west + speed * runTime, vx: speed },
  };
}

export function bridgeArm(
  gate: BridgeGateObstacle,
  time: number,
  phase: number,
): { open: number; tip: number } {
  const cycle = (time + phase) / gate.period;
  const progress = cycle - Math.floor(cycle);
  const open = clamp(Math.min(progress - 0.36, 0.94 - progress) / 0.085, 0, 1);
  return { open, tip: gate.closedTip + (gate.post - gate.closedTip) * open };
}

export function makeRacers(
  names: string[],
  random: () => number = Math.random,
  released = false,
): Racer[] {
  const identities = assignRacerIdentities(names);
  const rows = names.length <= 8 ? 1 : names.length <= 16 ? 2 : 3;
  const columns = Math.max(1, Math.ceil(names.length / rows));
  const rowGap = rows <= 2 ? 42 : 38;

  return names.map((name, id) => {
    const row = Math.floor(id / columns);
    const position = id % columns;
    const count = Math.min(columns, names.length - row * columns);
    const spacing = Math.min(64, 380 / Math.max(1, count - 1));
    const stagger = rows > 1 ? (row % 2 === 0 ? -1 : 1) * Math.min(14, spacing * 0.24) : 0;
    const x = summitX + (position - (count - 1) / 2) * spacing + stagger;
    const y = START - rowGap * row;
    const identity = identities[id];
    const idleTurn = clamp(((summitX - x) / 260) * 0.24, -0.28, 0.28);
    return {
      id,
      name,
      x: x + (released ? (random() - 0.5) * 4 : 0),
      y,
      vx: released ? (random() - 0.5) * 104 : 0,
      vy: released ? 8 + random() * 38 : 0,
      radius: RADIUS,
      color: identity.color,
      pet: identity.pet,
      breed: identity.breed,
      heading: idleTurn,
      time: null,
      impact: -5,
      highY: y,
      advancedAt: 0,
      split: null,
      side: 0,
      lift: 0,
      liftSpeed: 0,
      jumped: false,
    };
  });
}

function collide(
  racer: Racer,
  x: number,
  y: number,
  radius: number,
  vx: number,
  vy: number,
  restitution: number,
): number {
  const dx = racer.x - x;
  const dy = racer.y - y;
  const target = racer.radius + radius;
  const square = dx * dx + dy * dy;
  if (square >= target * target) return 0;
  const length = Math.sqrt(square);
  const nx = length ? dx / length : 1;
  const ny = length ? dy / length : 0;
  racer.x += nx * (target - length + 0.04);
  racer.y += ny * (target - length + 0.04);
  const normalVelocity = (racer.vx - vx) * nx + (racer.vy - vy) * ny;
  if (normalVelocity >= 0) return 0;
  const rebound = clamp((-normalVelocity - 40) / 70, 0, 1);
  const impulse = -normalVelocity * (1 + restitution * rebound);
  racer.vx += impulse * nx;
  racer.vy += impulse * ny;
  return -normalVelocity;
}

function collideArms(
  racer: Racer,
  gate: CrossingObstacle | TramCrossingObstacle,
  arms: GateArm[],
): number {
  let impact = 0;
  for (const { post, tip, open } of arms) {
    if (open === 1) continue;
    const closestX = clamp(racer.x, Math.min(post, tip), Math.max(post, tip));
    impact = Math.max(impact, collide(racer, closestX, gate.y, gate.radius, 0, 0, 0.2));
  }
  return impact;
}

function collideObstacle(
  racer: Racer,
  obstacle: Obstacle,
  time: number,
  phase: number,
  tramTriggerTime: number | null,
  farthestY: number,
): number {
  if (obstacle.type === 'peg') {
    return collide(racer, obstacle.x, obstacle.y, obstacle.radius, 0, 0, 0.39);
  }
  if (obstacle.type === 'rock') {
    return collide(racer, obstacle.x, obstacle.y, obstacle.radius, 0, 0, 0.43);
  }
  if (obstacle.type === 'log') {
    const motion = logMotion(obstacle, time, phase);
    const nearestX = clamp(racer.x, motion.x - obstacle.length, motion.x + obstacle.length);
    const impact = collide(racer, nearestX, obstacle.y, obstacle.radius, motion.vx, 0, 0.3);
    if (impact > 0 && nearestX === racer.x) {
      racer.vx += clamp(motion.vx - racer.vx, -60, 60) * 0.065;
    }
    return impact;
  }
  if (obstacle.type === 'snowball') {
    const motion = snowMotion(obstacle, time, phase);
    return collide(racer, motion.x, motion.y, obstacle.radius, motion.vx, motion.vy, 0.51);
  }
  if (obstacle.type === 'crossing') {
    const closestY = clamp(racer.y, obstacle.y - obstacle.island, obstacle.y + obstacle.island);
    const impact = collide(racer, obstacle.x, closestY, 12, 0, 0, 0.17);
    return Math.max(impact, collideArms(racer, obstacle, crossingArms(obstacle, time, phase)));
  }
  if (obstacle.type === 'tramCrossing') {
    const { tram } = tramCrossingState(obstacle, time, phase, tramTriggerTime, farthestY);
    if (!tram) return 0;
    const closestX = clamp(racer.x, tram.x - obstacle.tramLength, tram.x + obstacle.tramLength);
    const impact = collide(racer, closestX, obstacle.railY, obstacle.tramRadius, tram.vx, 0, 0.46);
    if (impact > 0) {
      // 달리는 기차 옆면/전두부에 치였을 때 기차 진행 방향으로 강하게 튕겨나가는 운동량 전달
      racer.vx = clamp(racer.vx + (tram.vx - racer.vx) * 0.46, -640, 640);
      if (racer.y <= obstacle.railY) {
        racer.vy = Math.min(racer.vy, -145);
      }
      return Math.max(impact, 160);
    }
    return 0;
  }
  if (obstacle.type === 'bridgeGate') {
    const { open, tip } = bridgeArm(obstacle, time, phase);
    if (open === 1) return 0;
    return collide(
      racer,
      clamp(racer.x, obstacle.post, tip),
      obstacle.y,
      obstacle.radius,
      0,
      0,
      0.21,
    );
  }
  const rotating = obstacle.type === 'roundabout';
  const islandHit = rotating
    ? collide(racer, obstacle.x, obstacle.y, obstacle.islandRadius, 0, 0, 0.21)
    : 0;
  const angle = rotating ? roundaboutAngle(time, phase) : obstacle.angle;
  const spin = rotating ? obstacle.spin : 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const extent = clamp(
    (racer.x - obstacle.x) * cos + (racer.y - obstacle.y) * sin,
    -obstacle.length,
    obstacle.length,
  );
  const armHit = collide(
    racer,
    obstacle.x + extent * cos,
    obstacle.y + extent * sin,
    obstacle.radius,
    -extent * sin * spin,
    extent * cos * spin,
    rotating ? 0.49 : 0.31,
  );
  return Math.max(islandHit, armHit);
}

function collideRacers(a: Racer, b: Racer): void {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const target = a.radius + b.radius;
  const square = dx * dx + dy * dy;
  if (square >= target * target) return;
  const length = Math.sqrt(square);
  const nx = length ? dx / length : 1;
  const ny = length ? dy / length : 0;
  const overlap = (target - length) * 0.5;
  a.x += nx * overlap;
  a.y += ny * overlap;
  b.x -= nx * overlap;
  b.y -= ny * overlap;
  const separation = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (separation >= 0) return;
  const impulse = separation * 0.64;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
}

function collideTrackWall(racer: Racer, edge: number, slope: number, inward: number): void {
  const nx = inward / Math.hypot(1, slope);
  const distance = (racer.x - edge) * nx;
  if (distance >= racer.radius) return;
  racer.x += (racer.radius - distance) / nx;
  const ny = -slope * nx;
  const speed = racer.vx * nx + racer.vy * ny;
  if (speed >= 0) return;
  racer.vx -= 1.18 * speed * nx;
  racer.vy -= 1.18 * speed * ny;
}

function collideWalls(racer: Racer): void {
  const y = Math.min(racer.y, FINISH);
  const [left, right] = trackEdges(y);
  if (Math.min(racer.x - left, right - racer.x) < racer.radius * 2) {
    const [leftSlope, rightSlope] =
      y >= FUNNEL_START
        ? y < THROAT_START
          ? funnelSlopes
          : [0, 0]
        : [
            (trackEdges(y + 1)[0] - trackEdges(y - 1)[0]) / 2,
            (trackEdges(y + 1)[1] - trackEdges(y - 1)[1]) / 2,
          ];
    collideTrackWall(racer, left, leftSlope, 1);
    collideTrackWall(racer, right, rightSlope, -1);
  }
  const split = splitAt(y);
  if (split) {
    const inner = splitEdges(split, y);
    if (racer.split !== split) racer.side = racer.x < (inner[0] + inner[1]) / 2 ? -1 : 1;
    const index = racer.side < 0 ? 0 : 1;
    if ((racer.x - inner[index]) * racer.side < racer.radius * 2) {
      const slope = (splitEdges(split, y + 1)[index] - splitEdges(split, y - 1)[index]) / 2;
      collideTrackWall(racer, inner[index], slope, racer.side);
    }
  } else {
    racer.side = 0;
  }
  racer.split = split;
  if (racer.y < 59) {
    racer.y = 59;
    racer.vy = Math.max(0, racer.vy);
  }
}

function advanceRacer(racer: Racer, current: number): void {
  const shortcut = racer.split !== null && racer.side === racer.split.shortcut;
  const onDirt = racer.split?.id === 'ravine' && !shortcut;
  const onCobble = racer.split?.id === 'worksite' && !shortcut;
  const inDitch =
    shortcut &&
    racer.split?.id === 'worksite' &&
    racer.y >= racer.split.ditchFrom &&
    racer.y <= racer.split.ditchTo &&
    racer.lift < 15;

  let onIce = false;
  let inSnow = false;
  if (racer.y > ICE_RUN.from && racer.y < ICE_RUN.to) {
    const [left, right] = iceEdges(racer.y);
    onIce = racer.x >= left && racer.x <= right;
    inSnow = !onIce;
  }

  const depth = fordDepth(racer.x, racer.y);
  const drySpeed = inDitch
    ? 195
    : inSnow
      ? 430
      : onDirt
        ? 508
        : onCobble
          ? 393
          : shortcut || onIce
            ? 895
            : 770;
  const targetSpeed = depth ? 680 - depth * (292 + current * 126) : drySpeed;

  racer.vx *= onDirt || inDitch || inSnow ? 0.982 : 0.997;
  if (depth) racer.vx = racer.vx * (1 - depth * 0.021) - current * depth * 1280 * STEP;

  if (racer.vy > targetSpeed) {
    racer.vy += (targetSpeed - racer.vy) * (inDitch ? 0.11 : 0.038 + depth * 0.075);
  } else {
    racer.vy = clamp(racer.vy + (shortcut || onIce ? 760 : 630) * STEP, -300, targetSpeed);
  }

  racer.x += racer.vx * STEP;
  racer.y += racer.vy * STEP;

  // 역주행 반동 시 180° 뒤집힘을 막고, 좌우 커브 조향 시 3/4 개모차 실루엣이 자연스럽게 드러나도록 보간
  const forwardVy = Math.max(185, racer.vy);
  const targetHeading = clamp(-Math.atan2(racer.vx * 1.38, forwardVy), -1.12, 1.12);
  racer.heading += (targetHeading - racer.heading) * 0.14;

  if (racer.lift || racer.liftSpeed > 0) {
    racer.lift = Math.max(0, racer.lift + racer.liftSpeed * STEP);
    racer.liftSpeed = racer.lift ? racer.liftSpeed - 1320 * STEP : 0;
  }
}

function obstacleHorizontalRange(item: Obstacle): number {
  const length = 'length' in item ? item.length : item.reach;
  const travel = 'travel' in item ? item.travel : 0;
  return length + travel + 28;
}

export function stepRace(race: RaceState, onImpact: ImpactCallback = () => {}): Racer[] {
  const { racers, time, phase } = race;
  const active = racers.filter(racer => racer.time === null);
  const previousY = active.map(racer => racer.y);
  const current = fordFlow(time, phase);

  for (const racer of active) {
    const before = racer.y;
    advanceRacer(racer, current);
    collideWalls(racer);

    if (racer.y > race.farthest) {
      race.farthest = racer.y;
    }
    if (race.tramTriggerTime === null && racer.y >= TRAM_CROSSING.triggerY) {
      race.tramTriggerTime = time;
    }

    if (
      racer.split?.id === 'worksite' &&
      racer.side === racer.split.shortcut &&
      !racer.jumped &&
      before < racer.split.ramp &&
      racer.y >= racer.split.ramp &&
      racer.vy >= 514
    ) {
      racer.jumped = true;
      racer.liftSpeed = 344;
      racer.vy += 236;
      const entry = laneEdges(racer.split, racer.y, racer.side);
      const exit = laneEdges(racer.split, racer.y + 100, racer.side);
      const tangent = (exit[0] + exit[1] - entry[0] - entry[1]) / 200;
      racer.vx = racer.vx * 0.26 + racer.vy * tangent * 0.74;
    }

    for (const obstacle of COURSE) {
      if (obstacle.y - obstacle.reach - racer.radius > racer.y && obstacle.y - 142 > racer.y) {
        break;
      }
      if (Math.abs(racer.y - obstacle.y) > obstacle.reach + racer.radius) continue;
      const impact = collideObstacle(
        racer,
        obstacle,
        time,
        phase,
        race.tramTriggerTime,
        race.farthest,
      );
      if (impact > 45 && time - racer.impact > 0.07) {
        racer.impact = time;
        onImpact(racer, obstacle, impact);
      }
    }
  }

  for (let left = 0; left < active.length; left++) {
    for (let right = left + 1; right < active.length; right++) {
      collideRacers(active[left], active[right]);
    }
  }

  const arrivals: Racer[] = [];
  for (let index = 0; index < active.length; index++) {
    const racer = active[index];
    for (const obstacle of CHALLENGES) {
      if (Math.abs(racer.y - obstacle.y) <= obstacle.reach + racer.radius) {
        collideObstacle(racer, obstacle, time, phase, race.tramTriggerTime, race.farthest);
      }
    }
    collideWalls(racer);

    if (racer.y >= FINISH && previousY[index] < FINISH) {
      const fraction = (FINISH - previousY[index]) / (racer.y - previousY[index]);
      racer.time = time - STEP * (1 - fraction);
      racer.y = FINISH;
      arrivals.push(racer);
      continue;
    }

    if (racer.y > racer.highY + 34) {
      racer.highY = racer.y;
      racer.advancedAt = time;
    }

    if (time - racer.advancedAt > 1.7) {
      const [left, right] = racer.split
        ? laneEdges(racer.split, racer.y, racer.side)
        : trackEdges(racer.y);
      const towardCenter = racer.x < (left + right) / 2 ? 1 : -1;
      const nearby = COURSE.find(
        item =>
          Math.abs(item.y - racer.y) < item.reach + 24 &&
          Math.abs(item.x - racer.x) < obstacleHorizontalRange(item),
      );
      if (nearby?.type === 'log') {
        racer.vx = (logMotion(nearby, time, phase).x > nearby.x ? -1 : 1) * 235;
      } else if (nearby?.type === 'crossing') {
        if (Math.abs(racer.x - nearby.x) < 30) racer.vx = (racer.x < nearby.x ? -1 : 1) * 130;
      } else if (nearby?.type === 'tramCrossing') {
        if (!tramCrossingState(nearby, time, phase, race.tramTriggerTime, race.farthest).tram) {
          racer.vx = towardCenter * 145;
        }
      } else if (nearby?.type === 'bridgeGate' && racer.side < 0) {
        if (bridgeArm(nearby, time, phase).open > 0.8) racer.vx = towardCenter * 115;
      } else if (nearby) {
        const awayFromCenter = racer.x < nearby.x ? -1 : 1;
        const room = awayFromCenter < 0 ? racer.x - left : right - racer.x;
        racer.vx = (room > 66 ? awayFromCenter : towardCenter) * 295;
      } else {
        racer.vx = towardCenter * 220;
      }
      racer.advancedAt = time;
    }

    racer.vx = clamp(racer.vx, -650, 650);
  }

  return arrivals.sort((a, b) => (a.time ?? 0) - (b.time ?? 0) || b.vy - a.vy || a.id - b.id);
}
