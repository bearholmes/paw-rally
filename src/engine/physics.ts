import { assignRacerIdentities } from './pets';
import type {
  BarrierObstacle,
  BridgeGateObstacle,
  CrossingObstacle,
  DuckCrosswalkObstacle,
  FlagColor,
  HazardSpriteKind,
  ImpactCallback,
  Obstacle,
  PegObstacle,
  RaceEventCallback,
  RaceState,
  Racer,
  RoadTruckObstacle,
  RoamerKind,
  RoamingHazard,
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
export const FUNNEL_START = 7980;
export const FINISH = FUNNEL_START + 254;
export const STEP = 1 / 120;

export const ZONES: readonly ZoneInfo[] = [
  { at: 0, name: '설산 슬로프' },
  { at: 1820, name: '침엽수 숲길' },
  { at: 5000, name: '도심 언덕길' },
];

export const SPLITS: readonly SplitZone[] = [
  {
    id: 'ravine',
    name: '계곡 갈림길',
    from: 3580,
    to: 4080,
    spread: 67,
    entry: 0.52,
    bend: -0.12,
    gap: 63,
    shortcut: -1,
  },
  {
    id: 'worksite',
    name: '공사장 갈림길',
    from: 6480,
    to: 7090,
    spread: 65,
    entry: 0.5,
    bend: 0.1,
    gap: 60,
    shortcut: 1,
    ramp: 6780,
    ditchFrom: 6838,
    ditchTo: 6900,
  },
];

export const ICE_RUN = { from: 625, to: 1400 } as const;
export const FOREST_FORD = { from: 4180, to: 4426, skew: 44 } as const;

export const SNOW_GORGE = {
  from: 1745,
  to: 2445,
  leftX: 376,
  rightX: 716,
  slope: 0.28,
  rampBaseY: 1765,
  rampLength: 34,
  gapY: 96,
  cliffBaseY: 1861,
  apexX: 752,
  apexY: 1861 + 0.28 * (752 - 376),
  widenFrom: 1862,
  mergeY: 2330,
  widenTo: 2445,
  maxWiden: 224,
  dividerWidth: 36,
  clearLift: 9,
} as const;

export const ROUNDABOUT: RoundaboutObstacle = {
  type: 'roundabout',
  x: WIDTH / 2,
  y: 7415,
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
  [1630, 546, 170],
  [1985, 546, 170],
  [2360, 412, 172],
  [2810, 668, 178],
  [3260, 396, 175],
  [3600, 444, 174],
  [3880, 376, 168],
  [4320, 712, 166],
  [4750, 368, 180],
  [5240, 748, 178],
  [5650, 356, 186],
  [5970, 700, 182],
  [6235, 388, 174],
  [6500, 458, 174],
  [6720, 445, 174],
  [6970, 705, 175],
  [7205, WIDTH / 2, 204],
  [7255, WIDTH / 2, 127],
  [7585, WIDTH / 2, 127],
  [7670, WIDTH / 2, 166],
  [7910, WIDTH / 2, 166],
  [FUNNEL_START, WIDTH / 2, 153],
];

const summitX = trail[0][1];

function downhillEdges(y: number): [number, number] {
  let next = -1;
  for (let i = 0; i < trail.length; i++) {
    if (trail[i][0] >= y) {
      next = i;
      break;
    }
  }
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

export const gorgeRampY = (x: number): number =>
  SNOW_GORGE.rampBaseY + SNOW_GORGE.slope * (x - SNOW_GORGE.leftX);

export const gorgeCliffY = (x: number): number =>
  SNOW_GORGE.cliffBaseY + SNOW_GORGE.slope * (x - SNOW_GORGE.leftX);

export function gorgeStreamCenterY(x: number): number {
  const dx = x - SNOW_GORGE.leftX;
  const baseSlope = dx <= 376 ? 0.274 * dx : 0.274 * 376 + 0.215 * (dx - 376);
  const meander = 5.8 * Math.sin(dx / 52 + 0.35) + 2.8 * Math.cos(dx / 28 - 0.6);
  return 1827 + baseSlope + meander;
}

export function gorgeStreamHalfWidth(x: number): number {
  const dx = x - SNOW_GORGE.leftX;
  return 21.5 + 3.4 * Math.sin(dx / 39 + 1.1) + 1.8 * Math.cos(dx / 22);
}

export function gorgeStreamDepth(x: number, y: number): number {
  if (x < SNOW_GORGE.leftX - 8 || y < SNOW_GORGE.rampBaseY || y > SNOW_GORGE.apexY + 34) {
    return 0;
  }
  const [, outerRight] = trackEdges(y);
  if (x > outerRight) return 0;
  const cy = gorgeStreamCenterY(x);
  const hw = gorgeStreamHalfWidth(x);
  const dist = Math.abs(y - cy);
  if (dist >= hw + 6) return 0;
  return clamp(1 - dist / (hw + 6), 0, 1);
}

export function gorgeRightWiden(y: number): number {
  if (y <= SNOW_GORGE.widenFrom || y >= SNOW_GORGE.widenTo) return 0;
  const u = clamp((y - SNOW_GORGE.widenFrom) / (SNOW_GORGE.widenTo - SNOW_GORGE.widenFrom), 0, 1);
  return SNOW_GORGE.maxWiden * Math.sin(Math.PI * Math.pow(u, 0.7));
}

export function gorgeDividerWidth(y: number): number {
  if (y < SNOW_GORGE.apexY || y >= SNOW_GORGE.mergeY) return 0;
  const v = clamp((y - SNOW_GORGE.apexY) / (SNOW_GORGE.mergeY - SNOW_GORGE.apexY), 0, 1);
  return SNOW_GORGE.dividerWidth * (1 - v * v);
}

export function mainTrackEdges(y: number): [number, number] {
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

export function trackEdges(y: number): [number, number] {
  const [left, right] = mainTrackEdges(y);
  const gorgeWiden = gorgeRightWiden(y);
  return gorgeWiden > 0 ? [left, right + gorgeWiden] : [left, right];
}

export function gorgeDetourEdges(y: number): [number, number] {
  const [, mainRight] = mainTrackEdges(y);
  const [, outerRight] = trackEdges(y);
  return [mainRight + gorgeDividerWidth(y), outerRight];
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
  const y = 5350;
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

function splitLaneObstacle<T extends UnplacedSmallObstacle>(
  splitIndex: 0 | 1,
  side: -1 | 1,
): (obstacle: T) => T & { x: number } {
  return obstacle => {
    const split = SPLITS[splitIndex];
    const verticalExtent =
      obstacle.type === 'barrier'
        ? Math.abs(Math.sin(obstacle.angle)) * obstacle.length + obstacle.radius
        : obstacle.radius;
    const horizontalExtent =
      obstacle.type === 'barrier'
        ? Math.abs(Math.cos(obstacle.angle)) * obstacle.length + obstacle.radius
        : obstacle.radius;
    const [laneLeft, laneRight] = laneEdges(split, obstacle.y, side);
    const desiredX = laneLeft + (laneRight - laneLeft) * obstacle.lane;
    const edges = [-1, -0.5, 0, 0.5, 1].map(factor =>
      laneEdges(
        split,
        clamp(obstacle.y + factor * (verticalExtent + RADIUS), split.from + 10, split.to - 10),
        side,
      ),
    );
    const left = Math.max(...edges.map(([x]) => x));
    const right = Math.min(...edges.map(([, x]) => x));
    const clearance = RADIUS * 2 + 12;
    const minX = left + horizontalExtent + 10;
    const maxX = right - horizontalExtent - 10;
    const clampedX = clamp(desiredX, minX, maxX);
    if (
      clampedX - horizontalExtent - left < clearance &&
      right - (clampedX + horizontalExtent) < clearance
    ) {
      return { ...obstacle, x: (left + right) / 2 };
    }
    return { ...obstacle, x: clampedX };
  };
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

function placeInEdges<T extends UnplacedSmallObstacle>(
  edgeFn: (y: number) => [number, number],
  minY: number,
  maxY: number,
): (obstacle: T) => T & { x: number } {
  return obstacle => {
    const verticalExtent =
      obstacle.type === 'barrier'
        ? Math.abs(Math.sin(obstacle.angle)) * obstacle.length + obstacle.radius
        : obstacle.radius;
    const horizontalExtent =
      obstacle.type === 'barrier'
        ? Math.abs(Math.cos(obstacle.angle)) * obstacle.length + obstacle.radius
        : obstacle.radius;
    const [laneLeft, laneRight] = edgeFn(obstacle.y);
    const desiredX = laneLeft + (laneRight - laneLeft) * obstacle.lane;
    const edges = [-1, -0.5, 0, 0.5, 1].map(factor =>
      edgeFn(clamp(obstacle.y + factor * (verticalExtent + RADIUS), minY, maxY)),
    );
    const left = Math.max(...edges.map(([x]) => x));
    const right = Math.min(...edges.map(([, x]) => x));
    const clearance = RADIUS * 2 + 12;
    const minX = left + horizontalExtent + 10;
    const maxX = right - horizontalExtent - 10;
    const clampedX = clamp(desiredX, minX, maxX);
    if (
      clampedX - horizontalExtent - left < clearance &&
      right - (clampedX + horizontalExtent) < clearance
    ) {
      return { ...obstacle, x: (left + right) / 2 };
    }
    return { ...obstacle, x: clampedX };
  };
}

const smallObstacles: Obstacle[] = [
  peg(0.23, 426, 'coral'),
  peg(0.69, 456, 'blue'),
  rock(0.56, 555, 30),
  peg(0.65, 1140, 'blue'),
  rock(0.64, 1263, 33),
  barrier(0.35, 1385, 43, -0.44),
  peg(0.74, 1495, 'blue'),
  peg(0.52, 1565, 'coral', 11),
  rock(0.27, 1650, 27),
  rock(0.73, 1686, 27),
  peg(0.28, 2680, 'coral', 12),
  rock(0.72, 2985, 25),
  peg(0.26, 3365, 'blue', 12),
  rock(0.68, 4235, 29),
  rock(0.27, 4315, 25),
  rock(0.57, 4375, 20),
  rock(0.24, 4485, 27),
  peg(0.75, 4650, 'coral', 12),
  peg(0.29, 5085, 'coral'),
  peg(0.71, 5265, 'coral'),
  barrier(0.27, 5495, 42, -0.46),
  rock(0.76, 5635, 25),
  peg(0.24, 5795, 'coral'),
  rock(0.25, 5955, 26),
  barrier(0.71, 6115, 42, 0.44),
  peg(0.72, 6215, 'coral'),
].map(keepPassable);

const gorgeMainObstacles: Obstacle[] = [
  peg(0.66, 2085, 'blue', 12),
  barrier(0.34, 2205, 42, 0.46),
].map(placeInEdges(mainTrackEdges, SNOW_GORGE.apexY + 12, SNOW_GORGE.mergeY - 12));

const gorgeDetourObstacles: Obstacle[] = [peg(0.36, 2175, 'coral', 10)].map(
  placeInEdges(gorgeDetourEdges, SNOW_GORGE.apexY + 14, SNOW_GORGE.mergeY - 14),
);

const ravineLeftObstacles: Obstacle[] = [peg(0.68, 3935, 'blue', 10)].map(splitLaneObstacle(0, -1));

const ravineRightObstacles: Obstacle[] = [
  rock(0.35, 3705, 21),
  peg(0.68, 3830, 'blue', 11),
  rock(0.34, 3955, 20),
].map(splitLaneObstacle(0, 1));

const worksiteLeftObstacles: Obstacle[] = [peg(0.68, 6615, 'coral', 10), rock(0.32, 6750, 19)].map(
  splitLaneObstacle(1, -1),
);

const worksiteRightObstacles: Obstacle[] = [rock(0.66, 6605, 19), peg(0.32, 6695, 'coral', 10)].map(
  splitLaneObstacle(1, 1),
);

export const DUCK_CROSSWALK: DuckCrosswalkObstacle = (() => {
  const y = 7800;
  const [left, right] = trackEdges(y);
  return {
    type: 'duckCrosswalk',
    x: (left + right) / 2,
    left,
    right,
    y,
    reach: 44,
    triggerY: 7240,
    ducklingCount: 6,
  };
})();

export const CHALLENGES: readonly Obstacle[] = [
  snowball(812, 37, 0.8),
  snowball(1060, 31, 3.25),
  rollingLog(2495, 74, 2.7, 0.7),
  bridgeGate(3745),
  rollingLog(4875, 72, 2.55, 2.1),
  TRAM_CROSSING,
  crossing(6320, 2.96),
  roadTruck(6925),
  ROUNDABOUT,
  DUCK_CROSSWALK,
];

const ROAMER_SPAWNS: readonly { kind: RoamerKind; homeY: number; roamY: number }[] = [
  // 산 구간 (설산 점프대 진입 직전 & 합류 이후 완만한 침엽수 산길): 야생 고라니 4마리
  { kind: 'gorani', homeY: 1595, roamY: 85 },
  { kind: 'gorani', homeY: 2810, roamY: 130 },
  { kind: 'gorani', homeY: 3320, roamY: 125 },
  { kind: 'gorani', homeY: 4645, roamY: 135 },
  // 도심 구간 (기찻길 상단 초입 1대 + 번화가 애비뉴 2대 + 교차로 광장 1대): 무법 킥라니 4대 분산 배치
  { kind: 'kickrani', homeY: 5185, roamY: 95 },
  { kind: 'kickrani', homeY: 5665, roamY: 115 },
  { kind: 'kickrani', homeY: 6095, roamY: 110 },
  { kind: 'kickrani', homeY: 7165, roamY: 58 },
];

export function makeRoamers(random: () => number = Math.random): RoamingHazard[] {
  return ROAMER_SPAWNS.map((spawn, id) => {
    const [left, right] = trackEdges(spawn.homeY);
    const margin = 36;
    const x = left + margin + random() * Math.max(24, right - left - margin * 2);
    const y = spawn.homeY + (random() - 0.5) * spawn.roamY * 0.85;
    const angle = random() * Math.PI * 2;
    const baseSpeed = spawn.kind === 'gorani' ? 92 + random() * 24 : 105 + random() * 25;
    const vx = Math.cos(angle) * baseSpeed;
    const vy = Math.sin(angle) * baseSpeed * 0.65;
    return {
      type: spawn.kind,
      id,
      homeY: spawn.homeY,
      roamY: spawn.roamY,
      baseSpeed,
      aggroRadius: spawn.kind === 'gorani' ? 140 : 150,
      charging: false,
      chargeTargetId: null,
      chargeTimer: 0,
      aggroCooldown: 0,
      chargedTargets: new Set<number>(),
      x,
      y,
      vx,
      vy,
      targetVx: vx,
      targetVy: vy,
      heading: Math.atan2(-vx, vy),
      radius: 18.5,
      decisionTimer: 0.25 + random() * 0.65,
      stridePhase: random() * Math.PI * 2,
    };
  });
}

export const COURSE: readonly Obstacle[] = [
  ...smallObstacles,
  ...gorgeMainObstacles,
  ...gorgeDetourObstacles,
  ...ravineLeftObstacles,
  ...ravineRightObstacles,
  ...worksiteLeftObstacles,
  ...worksiteRightObstacles,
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

export interface DuckParadeMember {
  id: number;
  kind: Extract<HazardSpriteKind, 'duckMom' | 'duckling'>;
  x: number;
  y: number;
  vx: number;
  heading: number;
  radius: number;
  bobLift: number;
}

export interface DuckCrosswalkStatus {
  marching: boolean;
  ducks: DuckParadeMember[];
}

export function duckCrosswalkState(
  crosswalk: DuckCrosswalkObstacle,
  time: number,
  phase: number,
  duckTriggerTime: number | null = null,
  farthestY = START,
): DuckCrosswalkStatus {
  const { left, right, y, ducklingCount } = crosswalk;
  const speed = 118;
  const startLeft = left + 10;
  const endRight = right + 124;
  const startRight = right - 10;
  const endLeft = left - 124;
  const oneWayDist = endRight - startLeft;
  const walkDuration = oneWayDist / speed;
  const pauseDuration = 0.4;
  const halfCycle = walkDuration + pauseDuration;
  const fullCycle = halfCycle * 2;
  const _ = phase;
  void _;

  let momX = startLeft;
  let dir = 1;
  let moving = false;
  let heading = -Math.PI / 2;

  if (duckTriggerTime === null) {
    // 선두가 회전교차로에 진입하기 전에는 어미 오리와 아기 오리들이 왼쪽 연석 위에서 출발 대기
    const alert = time > 0 && farthestY >= crosswalk.triggerY - 140;
    moving = alert;
    momX = startLeft;
    dir = 1;
    heading = -Math.PI / 2;
  } else {
    const elapsed = Math.max(0, time - duckTriggerTime) % fullCycle;
    if (elapsed < walkDuration) {
      // 1구간: 왼쪽 연석 -> 오른쪽 연석으로 일렬 행진!
      dir = 1;
      moving = true;
      momX = startLeft + speed * elapsed;
      heading = -Math.PI / 2;
    } else if (elapsed < halfCycle) {
      // 오른쪽 연석 위에서 뒤돌아 정렬
      const turnT = (elapsed - walkDuration) / pauseDuration;
      dir = 1;
      moving = false;
      momX = startRight + (endRight - startRight) * (1 - turnT);
      heading = -Math.PI / 2 + Math.PI * turnT;
    } else if (elapsed < halfCycle + walkDuration) {
      // 2구간: 오른쪽 연석 -> 왼쪽 연석으로 일렬 복귀 행진!
      const walkBack = elapsed - halfCycle;
      dir = -1;
      moving = true;
      momX = startRight - speed * walkBack;
      heading = Math.PI / 2;
    } else {
      // 왼쪽 연석 위에서 다시 오른쪽을 향해 정렬
      const turnT = (elapsed - halfCycle - walkDuration) / pauseDuration;
      dir = -1;
      moving = false;
      momX = startLeft + (endLeft - startLeft) * (1 - turnT);
      heading = Math.PI / 2 - Math.PI * turnT;
    }
  }

  const walkPhase = time * 10.5;
  const ducks: DuckParadeMember[] = [];
  const total = 1 + ducklingCount;

  for (let i = 0; i < total; i++) {
    const isMom = i === 0;
    const behind = isMom ? 0 : 24 + (i - 1) * 18.5;
    const dx = momX - dir * behind;
    const waveY = moving
      ? Math.sin(walkPhase - i * 0.75) * (isMom ? 2.0 : 3.1)
      : Math.sin(time * 3.5 + i) * 0.8;
    const bobLift = moving
      ? Math.abs(Math.sin(walkPhase * (isMom ? 1.8 : 2.3) - i * 0.85)) * (isMom ? 2.2 : 2.7)
      : 0;
    const wiggleHeading = moving ? Math.sin(walkPhase * 1.4 - i * 0.7) * 0.12 : 0;

    ducks.push({
      id: 200 + i,
      kind: isMom ? 'duckMom' : 'duckling',
      x: dx,
      y: y + waveY,
      vx: moving ? dir * speed : 0,
      heading: (isMom ? heading : dir > 0 ? -Math.PI / 2 : Math.PI / 2) + wiggleHeading,
      radius: isMom ? 15.5 : 11.5,
      bobLift,
    });
  }

  return {
    marching: moving,
    ducks,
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
  const identities = assignRacerIdentities(names, random);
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
      finishIndex: -1,
      impact: -5,
      highY: y,
      advancedAt: 0,
      split: null,
      side: 0,
      lift: 0,
      liftSpeed: 0,
      jumped: false,
      gorgeJumped: false,
      clearedGorge: false,
      inGorge: false,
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

interface StepObstacleCache {
  tram?: TramCrossingStatus;
  duck?: DuckCrosswalkStatus;
  roundaboutCos?: number;
  roundaboutSin?: number;
  logs: Map<RollingLogObstacle, { x: number; vx: number }>;
  snowballs: Map<SnowballObstacle, { x: number; y: number; vx: number; vy: number }>;
  crossings: Map<CrossingObstacle, GateArm[]>;
  bridgeGates: Map<BridgeGateObstacle, { open: number; tip: number }>;
}

const stepCache: StepObstacleCache = {
  logs: new Map(),
  snowballs: new Map(),
  crossings: new Map(),
  bridgeGates: new Map(),
};

function resetStepCache(): void {
  stepCache.tram = undefined;
  stepCache.duck = undefined;
  stepCache.roundaboutCos = undefined;
  stepCache.roundaboutSin = undefined;
  stepCache.logs.clear();
  stepCache.snowballs.clear();
  stepCache.crossings.clear();
  stepCache.bridgeGates.clear();
}

const activeRacersBuffer: Racer[] = [];
const previousYBuffer: number[] = [];

function collideObstacle(
  racer: Racer,
  obstacle: Obstacle,
  time: number,
  phase: number,
  tramTriggerTime: number | null,
  duckTriggerTime: number | null,
  farthestY: number,
): number {
  if (obstacle.type === 'peg') {
    return collide(racer, obstacle.x, obstacle.y, obstacle.radius, 0, 0, 0.39);
  }
  if (obstacle.type === 'rock') {
    return collide(racer, obstacle.x, obstacle.y, obstacle.radius, 0, 0, 0.43);
  }
  if (obstacle.type === 'log') {
    let motion = stepCache.logs.get(obstacle);
    if (!motion) {
      motion = logMotion(obstacle, time, phase);
      stepCache.logs.set(obstacle, motion);
    }
    const nearestX = clamp(racer.x, motion.x - obstacle.length, motion.x + obstacle.length);
    const impact = collide(racer, nearestX, obstacle.y, obstacle.radius, motion.vx, 0, 0.3);
    if (impact > 0 && nearestX === racer.x) {
      racer.vx += clamp(motion.vx - racer.vx, -60, 60) * 0.065;
    }
    return impact;
  }
  if (obstacle.type === 'snowball') {
    let motion = stepCache.snowballs.get(obstacle);
    if (!motion) {
      motion = snowMotion(obstacle, time, phase);
      stepCache.snowballs.set(obstacle, motion);
    }
    return collide(racer, motion.x, motion.y, obstacle.radius, motion.vx, motion.vy, 0.51);
  }
  if (obstacle.type === 'crossing') {
    const closestY = clamp(racer.y, obstacle.y - obstacle.island, obstacle.y + obstacle.island);
    const impact = collide(racer, obstacle.x, closestY, 12, 0, 0, 0.17);
    let arms = stepCache.crossings.get(obstacle);
    if (!arms) {
      arms = crossingArms(obstacle, time, phase);
      stepCache.crossings.set(obstacle, arms);
    }
    return Math.max(impact, collideArms(racer, obstacle, arms));
  }
  if (obstacle.type === 'tramCrossing') {
    stepCache.tram ??= tramCrossingState(obstacle, time, phase, tramTriggerTime, farthestY);
    const { tram } = stepCache.tram;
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
  if (obstacle.type === 'duckCrosswalk') {
    stepCache.duck ??= duckCrosswalkState(obstacle, time, phase, duckTriggerTime, farthestY);
    const { ducks } = stepCache.duck;
    let maxImpact = 0;
    for (const duck of ducks) {
      // 도로 연석 안쪽(횡단보도 위)을 건너는 오리들과 충돌 판정
      if (duck.x < obstacle.left - 8 || duck.x > obstacle.right + 8) continue;
      const hit = collide(
        racer,
        duck.x,
        duck.y,
        duck.radius,
        duck.vx,
        0,
        duck.kind === 'duckMom' ? 0.56 : 0.46,
      );
      if (hit > 0) {
        racer.vx = clamp(racer.vx + (duck.vx - racer.vx) * 0.26, -520, 520);
        if (racer.y <= duck.y) {
          racer.vy = Math.min(racer.vy, 95);
        }
        maxImpact = Math.max(maxImpact, hit, 105);
      }
    }
    return maxImpact;
  }
  if (obstacle.type === 'bridgeGate') {
    let arm = stepCache.bridgeGates.get(obstacle);
    if (!arm) {
      arm = bridgeArm(obstacle, time, phase);
      stepCache.bridgeGates.set(obstacle, arm);
    }
    if (arm.open === 1) return 0;
    return collide(
      racer,
      clamp(racer.x, obstacle.post, arm.tip),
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
  let cos: number;
  let sin: number;
  if (rotating) {
    if (stepCache.roundaboutCos === undefined || stepCache.roundaboutSin === undefined) {
      const angle = roundaboutAngle(time, phase);
      stepCache.roundaboutCos = Math.cos(angle);
      stepCache.roundaboutSin = Math.sin(angle);
    }
    cos = stepCache.roundaboutCos;
    sin = stepCache.roundaboutSin;
  } else {
    cos = Math.cos(obstacle.angle);
    sin = Math.sin(obstacle.angle);
  }
  const spin = rotating ? obstacle.spin : 0;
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
  if (a.inGorge !== b.inGorge && Math.min(a.y, b.y) < SNOW_GORGE.mergeY) return;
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

const GORGE_CLIFF_LEN = Math.hypot(1, SNOW_GORGE.slope);
const GORGE_CLIFF_NX = SNOW_GORGE.slope / GORGE_CLIFF_LEN;
const GORGE_CLIFF_NY = -1 / GORGE_CLIFF_LEN;

function collideGorgeWalls(racer: Racer): void {
  if (racer.y < SNOW_GORGE.from || racer.y > SNOW_GORGE.widenTo) return;

  if (!racer.inGorge) {
    // 본선(점프 체공 및 착지 고원) 레이서는 합류점 이전까지 본선 우측 난간 안쪽으로 유지
    if (racer.y >= SNOW_GORGE.widenFrom && racer.y <= SNOW_GORGE.mergeY) {
      const [, mainRight] = mainTrackEdges(racer.y);
      if (mainRight - racer.x < racer.radius * 2) {
        const rightSlope = (mainTrackEdges(racer.y + 1)[1] - mainTrackEdges(racer.y - 1)[1]) / 2;
        collideTrackWall(racer, mainRight, rightSlope, -1);
      }
    }
    return;
  }

  // 계곡 추락 레이서: 1) 점프대 아래 북쪽 수직 단차 역주행 방지
  if (racer.x <= SNOW_GORGE.rightX + 8) {
    const northY = gorgeRampY(clamp(racer.x, SNOW_GORGE.leftX, SNOW_GORGE.rightX));
    const northDist = (racer.y - northY) / GORGE_CLIFF_LEN;
    if (northDist < racer.radius) {
      const push = racer.radius - northDist;
      racer.x -= GORGE_CLIFF_NX * push;
      racer.y -= GORGE_CLIFF_NY * push;
      const vn = -(racer.vx * GORGE_CLIFF_NX + racer.vy * GORGE_CLIFF_NY);
      if (vn < 0) {
        racer.vx += 1.08 * vn * GORGE_CLIFF_NX;
        racer.vy += 1.08 * vn * GORGE_CLIFF_NY;
      }
    }
  }

  // 2) 대각선(↘) 건너편 절벽 옹벽 충돌 -> 반동 튕김 없이 대각선 협곡 바닥 방향(+x, +y)으로 매끄럽게 활주 전환
  const dxApex = racer.x - SNOW_GORGE.apexX;
  const dyApex = racer.y - SNOW_GORGE.apexY;
  const projAlongCliff = dxApex + dyApex * SNOW_GORGE.slope;
  if (projAlongCliff <= 0 && racer.y < SNOW_GORGE.apexY + 45) {
    const dist = (gorgeCliffY(racer.x) - racer.y) / GORGE_CLIFF_LEN;
    if (dist < racer.radius) {
      const push = racer.radius - dist + 0.02;
      racer.x += GORGE_CLIFF_NX * push;
      racer.y += GORGE_CLIFF_NY * push;
      const vn = racer.vx * GORGE_CLIFF_NX + racer.vy * GORGE_CLIFF_NY;
      if (vn < 0) {
        racer.vx -= 1.02 * vn * GORGE_CLIFF_NX;
        racer.vy -= 1.02 * vn * GORGE_CLIFF_NY;
        const slideBoost = -vn * 0.34;
        racer.vx += slideBoost * -GORGE_CLIFF_NY;
        racer.vy += slideBoost * GORGE_CLIFF_NX;
      }
    }
  } else if (racer.y < SNOW_GORGE.apexY + racer.radius + 8) {
    // 대각선 절벽 끝단과 우회로 내측 절벽이 만나는 꼭짓점(apex) 매끄러운 라운드 연결
    collide(racer, SNOW_GORGE.apexX, SNOW_GORGE.apexY, 0, 0, 0, 0.08);
  }

  // 3) 우측 계곡 우회로 내측 절벽 분리대 (본선 고원과의 경계)
  if (racer.y >= SNOW_GORGE.apexY && racer.y <= SNOW_GORGE.mergeY) {
    const [detourLeft] = gorgeDetourEdges(racer.y);
    if (racer.x - detourLeft < racer.radius * 2) {
      const slope = (gorgeDetourEdges(racer.y + 1)[0] - gorgeDetourEdges(racer.y - 1)[0]) / 2;
      collideTrackWall(racer, detourLeft, slope, 1);
    }
  } else if (Math.abs(racer.y - SNOW_GORGE.mergeY) < racer.radius + 6) {
    const [, mergeX] = mainTrackEdges(SNOW_GORGE.mergeY);
    collide(racer, mergeX, SNOW_GORGE.mergeY, 2, 0, 0, 0.12);
  }
}

function collideWalls(racer: Racer): void {
  const y = Math.min(racer.y, FINISH);
  const [left, outerRight] = trackEdges(y);
  const useMainRight = !racer.inGorge && y >= SNOW_GORGE.widenFrom && y <= SNOW_GORGE.mergeY;
  const right = useMainRight ? mainTrackEdges(y)[1] : outerRight;
  if (Math.min(racer.x - left, right - racer.x) < racer.radius * 2) {
    const [leftSlope, rightSlope] =
      y >= FUNNEL_START
        ? y < THROAT_START
          ? funnelSlopes
          : [0, 0]
        : [
            (trackEdges(y + 1)[0] - trackEdges(y - 1)[0]) / 2,
            useMainRight
              ? (mainTrackEdges(y + 1)[1] - mainTrackEdges(y - 1)[1]) / 2
              : (trackEdges(y + 1)[1] - trackEdges(y - 1)[1]) / 2,
          ];
    collideTrackWall(racer, left, leftSlope, 1);
    collideTrackWall(racer, right, rightSlope, -1);
  }
  collideGorgeWalls(racer);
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
  const onSpeedBump =
    shortcut &&
    racer.split?.id === 'worksite' &&
    racer.y >= racer.split.ramp - 22 &&
    racer.y <= racer.split.ramp + 6;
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

  const rampSampleX = clamp(racer.x, SNOW_GORGE.leftX, SNOW_GORGE.rightX);
  const rampLipY = gorgeRampY(rampSampleX);
  const onSkiRamp =
    !racer.gorgeJumped &&
    !racer.inGorge &&
    racer.y >= rampLipY - SNOW_GORGE.rampLength &&
    racer.y < rampLipY;
  const skiAirborne = racer.gorgeJumped && !racer.inGorge && racer.lift > 0;
  const streamDepth = !skiAirborne && racer.inGorge ? gorgeStreamDepth(racer.x, racer.y) : 0;
  const inDiagonalChasm =
    racer.inGorge && racer.y < SNOW_GORGE.apexY + 18 && racer.x < SNOW_GORGE.apexX + 18;
  const onGorgeDetour =
    racer.inGorge && racer.y >= SNOW_GORGE.apexY && racer.y <= SNOW_GORGE.mergeY;

  const depth = skiAirborne ? 0 : fordDepth(racer.x, racer.y);
  const drySpeed = inDitch
    ? 340
    : onSpeedBump
      ? 330
      : inSnow
        ? 430
        : streamDepth > 0
          ? 620 + streamDepth * 265
          : inDiagonalChasm
            ? 590
            : onDirt
              ? 615
              : onGorgeDetour
                ? 725
                : onCobble
                  ? 355
                  : onIce
                    ? 895
                    : shortcut && racer.split?.id === 'ravine'
                      ? 835
                      : 770;
  const targetSpeed = depth ? 680 - depth * (292 + current * 126) : drySpeed;

  if (!skiAirborne) {
    racer.vx *=
      streamDepth > 0
        ? 0.996
        : onDirt || onGorgeDetour || inDitch || onSpeedBump || inSnow
          ? 0.986
          : 0.997;
    if (streamDepth > 0) {
      // 왼쪽 -> 오른쪽으로 빠르게 흐르는 해빙 급류 시냇물을 타면 물살 가속 이득을 얻어 빠르게 빠져나간다!
      const localSlope = (gorgeStreamCenterY(racer.x + 4) - gorgeStreamCenterY(racer.x - 4)) / 8;
      const invLen = 1 / Math.hypot(1, localSlope);
      const streamTx = invLen;
      const streamTy = localSlope * invLen;
      const currentBoost = (860 + 1040 * streamDepth) * (0.9 + 0.1 * current);
      racer.vx += currentBoost * streamTx * STEP;
      racer.vy += (currentBoost * streamTy + (gorgeStreamCenterY(racer.x) - racer.y) * 3.4) * STEP;
    } else if (inDiagonalChasm) {
      // 시냇물 바깥 협곡 자갈 바닥의 완만한 우하향 경사
      racer.vx += 250 * STEP;
    }
    if (depth) racer.vx = racer.vx * (1 - depth * 0.021) - current * depth * 1280 * STEP;

    if (racer.vy > targetSpeed) {
      racer.vy +=
        (targetSpeed - racer.vy) * (inDitch || onSpeedBump ? 0.13 : 0.038 + depth * 0.075);
    } else {
      const accel = streamDepth > 0 ? 840 : shortcut || onIce ? 760 : 630;
      racer.vy = clamp(racer.vy + accel * STEP, -300, targetSpeed);
    }
  }

  racer.x += racer.vx * STEP;
  racer.y += racer.vy * STEP;

  // 역주행 반동 시 180° 뒤집힘을 막고, 좌우 커브 조향 시 3/4 개모차 실루엣이 자연스럽게 드러나도록 보간
  const forwardVy = Math.max(185, racer.vy);
  const targetHeading = clamp(-Math.atan2(racer.vx * 1.38, forwardVy), -1.12, 1.12);
  racer.heading += (targetHeading - racer.heading) * 0.14;

  if (onSkiRamp) {
    const progress = clamp(
      (racer.y - (rampLipY - SNOW_GORGE.rampLength)) / SNOW_GORGE.rampLength,
      0,
      1,
    );
    racer.lift = Math.max(racer.lift, progress * 10);
    racer.liftSpeed = Math.max(racer.liftSpeed, 135);
  } else if (racer.lift || racer.liftSpeed > 0) {
    const liftGravity = racer.y < 2500 ? 3000 : 1320;
    racer.lift = Math.max(0, racer.lift + racer.liftSpeed * STEP);
    racer.liftSpeed = racer.lift ? racer.liftSpeed - liftGravity * STEP : 0;
  }
}

function obstacleHorizontalRange(item: Obstacle): number {
  const length = 'length' in item ? item.length : item.reach;
  const travel = 'travel' in item ? item.travel : 0;
  return length + travel + 28;
}

const ROAMER_CHARGE_SPEED_MULTIPLIER = 2.4;

function stepRoamers(
  roamers: RoamingHazard[],
  activeRacers: Racer[],
  onEvent: RaceEventCallback = () => {},
  random: () => number = Math.random,
): void {
  for (const roamer of roamers) {
    const isGorani = roamer.type === 'gorani';
    roamer.aggroCooldown = Math.max(0, roamer.aggroCooldown - STEP);

    let target: Racer | null = null;
    if (roamer.chargeTargetId !== null) {
      // 이미 락온한 단일 대상에게 돌격 유지 (최대 지속시간 초과 또는 대상 통과 시 돌격 종료 후 쿨타임 진입)
      roamer.chargeTimer -= STEP;
      const locked = activeRacers.find(racer => racer.id === roamer.chargeTargetId) ?? null;
      if (locked && roamer.chargeTimer > 0 && locked.y <= roamer.y + 58) {
        target = locked;
      } else {
        roamer.chargeTargetId = null;
        roamer.charging = false;
        roamer.aggroCooldown = 1.6;
        roamer.decisionTimer = 0;
      }
    } else if (roamer.aggroCooldown <= 0) {
      // 쿨타임이 끝났을 때만, 아직 한 번도 돌격하지 않은 반경 내 최근접 개모차 1대 탐색
      let closestDist = roamer.aggroRadius;
      for (const racer of activeRacers) {
        if (roamer.chargedTargets.has(racer.id)) continue;
        const dy = racer.y - roamer.y;
        if (dy < -roamer.aggroRadius || dy > 46) continue;
        const dist = Math.hypot(racer.x - roamer.x, dy);
        if (dist <= closestDist) {
          closestDist = dist;
          target = racer;
        }
      }
      if (target) {
        roamer.chargedTargets.add(target.id);
        roamer.chargeTargetId = target.id;
        roamer.chargeTimer = 0.72;
        roamer.charging = true;
        onEvent({ type: 'roamerCharge', kind: roamer.type, x: roamer.x, y: roamer.y });
      }
    }

    if (target) {
      // 돌격 시 일반 속도(baseSpeed)의 2.4배 속도로 달려든다!
      roamer.charging = true;
      roamer.decisionTimer = 0.25;
      const chargeSpeed = roamer.baseSpeed * ROAMER_CHARGE_SPEED_MULTIPLIER;
      const dist = Math.hypot(target.x - roamer.x, target.y - roamer.y);
      const leadTime = clamp(dist / (chargeSpeed + Math.max(0, target.vy * 0.5)), 0.02, 0.24);
      const aimX = target.x + target.vx * leadTime;
      const aimY = clamp(
        target.y + target.vy * leadTime,
        roamer.homeY - roamer.roamY - 40,
        roamer.homeY + roamer.roamY + 40,
      );
      const dx = aimX - roamer.x;
      const dy = aimY - roamer.y;
      const len = Math.hypot(dx, dy) || 1;
      roamer.targetVx = (dx / len) * chargeSpeed;
      roamer.targetVy = (dy / len) * chargeSpeed;
    } else {
      roamer.charging = false;
      roamer.decisionTimer -= STEP;
      if (roamer.decisionTimer <= 0) {
        roamer.decisionTimer = isGorani ? 0.6 + random() * 0.75 : 0.52 + random() * 0.68;
        if (isGorani && random() < 0.2) {
          // 평상시 고라니 특유의 잠깐 멈칫 두리번거림
          roamer.targetVx *= 0.25;
          roamer.targetVy *= 0.25;
        } else {
          // 평상시 배회 구역 내 일반 속도(baseSpeed) 순찰 이동
          const dirSign = roamer.vx >= 0 ? (random() < 0.72 ? -1 : 1) : random() < 0.72 ? 1 : -1;
          const speed = roamer.baseSpeed * (0.9 + random() * 0.2);
          const vertAngle = (random() - 0.5) * 1.25;
          roamer.targetVx = dirSign * Math.cos(vertAngle) * speed;
          roamer.targetVy = Math.sin(vertAngle) * speed;
        }
      }
    }

    // 배회 구역 상·하단 소프트 복원력 (돌진 중일 때 살짝 여유 허용)
    const leashPad = roamer.charging ? 40 : 0;
    const minY = roamer.homeY - roamer.roamY - leashPad;
    const maxY = roamer.homeY + roamer.roamY + leashPad;
    const minReturnVy = roamer.baseSpeed * 0.65;
    if (roamer.y < minY) {
      roamer.targetVy = Math.max(Math.abs(roamer.targetVy), minReturnVy);
    } else if (roamer.y > maxY) {
      roamer.targetVy = -Math.max(Math.abs(roamer.targetVy), minReturnVy);
    }

    // 목표 속도 상한 유지 (경계 복원·반사 중에도 평상시/돌격 속도 초과 방지)
    const maxTargetSpeed = roamer.charging
      ? roamer.baseSpeed * ROAMER_CHARGE_SPEED_MULTIPLIER
      : roamer.baseSpeed * 1.1;
    const targetSpeed = Math.hypot(roamer.targetVx, roamer.targetVy);
    if (targetSpeed > maxTargetSpeed) {
      const scale = maxTargetSpeed / targetSpeed;
      roamer.targetVx *= scale;
      roamer.targetVy *= scale;
    }

    const accel = roamer.charging ? (isGorani ? 0.24 : 0.27) : isGorani ? 0.09 : 0.11;
    roamer.vx += (roamer.targetVx - roamer.vx) * accel;
    roamer.vy += (roamer.targetVy - roamer.vy) * accel;

    roamer.x += roamer.vx * STEP;
    roamer.y = clamp(roamer.y + roamer.vy * STEP, minY - 24, maxY + 24);

    // 트랙 좌우 경계 반사 (최소 반사 속도만 보장해 누적 가속 방지)
    const [leftEdge, rightEdge] = trackEdges(roamer.y);
    const pad = roamer.radius + 9;
    const minBounceVx = roamer.baseSpeed * 0.55;
    if (roamer.x < leftEdge + pad) {
      roamer.x = leftEdge + pad;
      roamer.vx = Math.min(maxTargetSpeed, Math.max(Math.abs(roamer.vx) * 0.85, minBounceVx));
      roamer.targetVx = Math.min(maxTargetSpeed, Math.max(Math.abs(roamer.targetVx), minBounceVx));
    } else if (roamer.x > rightEdge - pad) {
      roamer.x = rightEdge - pad;
      roamer.vx = -Math.min(maxTargetSpeed, Math.max(Math.abs(roamer.vx) * 0.85, minBounceVx));
      roamer.targetVx = -Math.min(maxTargetSpeed, Math.max(Math.abs(roamer.targetVx), minBounceVx));
    }

    const postBounceTargetSpeed = Math.hypot(roamer.targetVx, roamer.targetVy);
    if (postBounceTargetSpeed > maxTargetSpeed) {
      const scale = maxTargetSpeed / postBounceTargetSpeed;
      roamer.targetVx *= scale;
      roamer.targetVy *= scale;
    }

    const maxActualSpeed = roamer.baseSpeed * ROAMER_CHARGE_SPEED_MULTIPLIER;
    const actualSpeed = Math.hypot(roamer.vx, roamer.vy);
    if (actualSpeed > maxActualSpeed) {
      const scale = maxActualSpeed / actualSpeed;
      roamer.vx *= scale;
      roamer.vy *= scale;
    }

    const moveSpeed = Math.hypot(roamer.vx, roamer.vy);
    roamer.stridePhase += (3.0 + moveSpeed * 0.038) * STEP;
    if (moveSpeed > 14) {
      const desired = Math.atan2(-roamer.vx, roamer.vy);
      const diff = Math.atan2(
        Math.sin(desired - roamer.heading),
        Math.cos(desired - roamer.heading),
      );
      roamer.heading += diff * (roamer.charging ? 0.32 : 0.17);
    }
  }

  // 고라니·킥라니 상호 겹침 방지
  for (let i = 0; i < roamers.length; i++) {
    for (let j = i + 1; j < roamers.length; j++) {
      const a = roamers[i];
      const b = roamers[j];
      if (Math.abs(a.y - b.y) > 46) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const minDist = a.radius + b.radius + 5;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist) continue;
      const d = Math.sqrt(d2) || 1;
      const push = (minDist - d) * 0.5;
      a.x += (dx / d) * push;
      a.y += (dy / d) * push;
      b.x -= (dx / d) * push;
      b.y -= (dy / d) * push;
    }
  }
}

export function stepRace(
  race: RaceState,
  onImpact: ImpactCallback = () => {},
  onEvent: RaceEventCallback = () => {},
): Racer[] {
  const { racers, roamers, time, phase } = race;
  resetStepCache();
  activeRacersBuffer.length = 0;
  previousYBuffer.length = 0;
  for (let i = 0; i < racers.length; i++) {
    const racer = racers[i];
    if (racer.time === null) {
      activeRacersBuffer.push(racer);
      previousYBuffer.push(racer.y);
    }
  }
  const active = activeRacersBuffer;
  const previousY = previousYBuffer;
  const current = fordFlow(time, phase);

  stepRoamers(roamers, active, onEvent);

  for (const racer of active) {
    const before = racer.y;
    const beforeRampY = gorgeRampY(clamp(racer.x, SNOW_GORGE.leftX, SNOW_GORGE.rightX));
    advanceRacer(racer, current);

    // 설산 -> 일반 산 경계 스키 점프대 도약 및 대각선 협곡 통과/추락 판정
    const afterRampY = gorgeRampY(clamp(racer.x, SNOW_GORGE.leftX, SNOW_GORGE.rightX));
    if (!racer.gorgeJumped && !racer.inGorge && before < beforeRampY && racer.y >= afterRampY) {
      racer.gorgeJumped = true;
      racer.lift = Math.max(racer.lift, 10);
      racer.liftSpeed = clamp(268 + (racer.vy - 506) * 0.88, 105, 415);
      onEvent({
        type: 'skiJump',
        x: racer.x,
        y: racer.y,
        power: clamp((racer.vy - 420) / 300, 0.2, 1),
      });
    }
    if (racer.gorgeJumped && !racer.clearedGorge && !racer.inGorge) {
      const cliffY = gorgeCliffY(clamp(racer.x, SNOW_GORGE.leftX, SNOW_GORGE.apexX));
      const rimCheckY = cliffY - 8;
      if (racer.y >= rimCheckY) {
        if (racer.lift >= SNOW_GORGE.clearLift) {
          racer.clearedGorge = true;
        } else {
          racer.inGorge = true;
          racer.lift = 0;
          racer.liftSpeed = 0;
          onEvent({ type: 'gorgeDrop', x: racer.x, y: racer.y });
        }
      } else if (racer.lift <= 0) {
        racer.inGorge = true;
        racer.lift = 0;
        racer.liftSpeed = 0;
        onEvent({ type: 'gorgeDrop', x: racer.x, y: racer.y });
      }
    }

    collideWalls(racer);

    if (racer.y > race.farthest) {
      race.farthest = racer.y;
    }
    if (race.tramTriggerTime === null && racer.y >= TRAM_CROSSING.triggerY) {
      race.tramTriggerTime = time;
    }
    if (race.duckTriggerTime === null && racer.y >= DUCK_CROSSWALK.triggerY) {
      race.duckTriggerTime = time;
    }

    // 공사장 우측 차로 과속방지턱 통과 시 덜컹거리는 바운스와 함께 실제 주행 속도 감속!
    const bumpCrestY = racer.split?.id === 'worksite' ? racer.split.ramp - 10 : 0;
    if (
      racer.split?.id === 'worksite' &&
      racer.side === racer.split.shortcut &&
      !racer.jumped &&
      before < bumpCrestY &&
      racer.y >= bumpCrestY
    ) {
      racer.jumped = true;
      racer.vy = Math.min(racer.vy, Math.max(205, racer.vy * 0.45));
      racer.liftSpeed = 126;
      onEvent({ type: 'speedBump', x: racer.x, y: racer.y });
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
        race.duckTriggerTime,
        race.farthest,
      );
      if (impact > 45 && time - racer.impact > 0.07) {
        racer.impact = time;
        onImpact(racer, obstacle, impact);
      }
    }

    // 근접 돌진 방해꾼(산길 고라니 / 도심 킥라니) 충돌 판정
    if (racer.lift < 16) {
      for (const roamer of roamers) {
        if (Math.abs(racer.y - roamer.y) > roamer.radius + racer.radius + 4) continue;
        const hit = collide(racer, roamer.x, roamer.y, roamer.radius, roamer.vx, roamer.vy, 0.66);
        if (hit > 0) {
          // 해당 레이서는 이미 타격 완료로 기록해 재돌격 영구 방지 + 돌격 종료 및 쿨타임(1.8초) 진입
          const dx = roamer.x - racer.x;
          const dy = roamer.y - racer.y;
          const len = Math.hypot(dx, dy) || 1;
          roamer.vx = (dx / len) * roamer.baseSpeed * 1.1;
          roamer.vy = (dy / len) * roamer.baseSpeed * 0.85;
          roamer.targetVx = roamer.vx;
          roamer.targetVy = roamer.vy;
          roamer.chargedTargets.add(racer.id);
          roamer.chargeTargetId = null;
          roamer.chargeTimer = 0;
          roamer.charging = false;
          roamer.aggroCooldown = 1.8;
          roamer.decisionTimer = 0.4;
          if (hit > 10 && time - racer.impact > 0.07) {
            racer.impact = time;
            onImpact(racer, roamer, Math.max(hit, 125));
          }
        }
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
        collideObstacle(
          racer,
          obstacle,
          time,
          phase,
          race.tramTriggerTime,
          race.duckTriggerTime,
          race.farthest,
        );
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
      if (racer.inGorge && racer.y < SNOW_GORGE.apexY + 12) {
        racer.vx = 285;
        racer.advancedAt = time;
        racer.vx = clamp(racer.vx, -650, 650);
        continue;
      }
      const [left, right] = racer.split
        ? laneEdges(racer.split, racer.y, racer.side)
        : racer.inGorge && racer.y >= SNOW_GORGE.apexY && racer.y <= SNOW_GORGE.mergeY
          ? gorgeDetourEdges(racer.y)
          : !racer.inGorge && racer.y >= SNOW_GORGE.widenFrom && racer.y <= SNOW_GORGE.mergeY
            ? mainTrackEdges(racer.y)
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
