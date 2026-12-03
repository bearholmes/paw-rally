import {
  CHALLENGES,
  COURSE,
  FINISH,
  FOREST_FORD,
  FUNNEL_START,
  ICE_RUN,
  ROUNDABOUT,
  SPLITS,
  START,
  WIDTH,
  ZONES,
  bridgeArm,
  clamp,
  crossingArms,
  fordBanks,
  fordDepth,
  fordFlow,
  iceEdges,
  laneEdges,
  logMotion,
  roundaboutAngle,
  snowMotion,
  splitEdges,
  trackCenter,
  trackEdges,
  tramCrossingState,
  zoneAt,
} from './physics';
import type {
  BarrierObstacle,
  BridgeGateObstacle,
  CanvasSize,
  CrossingObstacle,
  FlagColor,
  Obstacle,
  PegObstacle,
  PetKind,
  RaceState,
  Racer,
  RavineSplit,
  RoadTruckObstacle,
  RockObstacle,
  RollingLogObstacle,
  RoundaboutObstacle,
  SnowballObstacle,
  TramCrossingObstacle,
  ViewState,
  WorksiteSplit,
} from './types';

type Point = [number, number];

interface ZonePalette {
  ground: string;
  floor: string;
  tint: string;
  line: string;
  forest: string;
}

const COLORS: readonly ZonePalette[] = [
  { ground: '#93b5c0', floor: '#eff7f8', tint: '#d4e8eb', line: '#aac7ce', forest: '#3e6877' },
  { ground: '#748c6d', floor: '#dddac1', tint: '#c6c4a9', line: '#a69f85', forest: '#2c5544' },
  { ground: '#82998c', floor: '#bdc6c3', tint: '#aebdb7', line: '#829795', forest: '#345d4e' },
];

const colorAt = (y: number): ZonePalette => COLORS[zoneAt(y)];

const salt = (x: number): number => {
  const sample = Math.sin(x * 97.63 + 2.17) * 47853.52;
  return sample - Math.floor(sample);
};

const FLAG_COLORS: Record<FlagColor, string> = {
  coral: '#cf5b47',
  blue: '#3c75a1',
};

function poly(ctx: CanvasRenderingContext2D, points: Point[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, points: Point[], color: string, width: number): void {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function pine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  snowy: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ellipse(ctx, 5, 4, 30, 7, '#244f493c');
  ctx.fillStyle = '#503e35';
  ctx.fillRect(-3, -15, 6, 18);
  poly(
    ctx,
    [
      [0, -69],
      [18, -43],
      [12, -43],
      [25, -21],
      [18, -21],
      [30, -3],
      [-28, -3],
      [-17, -20],
      [-24, -20],
      [-10, -43],
      [-17, -43],
    ],
    fill,
  );
  poly(
    ctx,
    [
      [0, -69],
      [18, -43],
      [12, -43],
      [25, -21],
      [18, -21],
      [30, -3],
      [2, -4],
      [11, -18],
      [4, -23],
      [9, -34],
      [1, -42],
    ],
    '#153e3a38',
  );
  if (snowy) {
    poly(
      ctx,
      [
        [0, -69],
        [15, -46],
        [6, -49],
        [-3, -45],
        [-12, -48],
      ],
      '#f0f9ee',
    );
    poly(
      ctx,
      [
        [-10, -42],
        [-19, -25],
        [-6, -29],
        [0, -28],
        [8, -32],
        [16, -29],
        [12, -42],
        [8, -37],
        [-2, -36],
      ],
      '#cfe7dd',
    );
  }
  ctx.restore();
}

function mountain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  face: string,
  snow: string,
): void {
  const peak = x + w * 0.47;
  poly(
    ctx,
    [
      [x, y],
      [peak, y - h],
      [x + w, y],
    ],
    base,
  );
  poly(
    ctx,
    [
      [peak, y - h],
      [x + w, y],
      [x + w * 0.61, y],
    ],
    face,
  );
  poly(
    ctx,
    [
      [peak, y - h],
      [x + w * 0.71, y - h * 0.55],
      [x + w * 0.56, y - h * 0.65],
      [x + w * 0.49, y - h * 0.55],
      [x + w * 0.39, y - h * 0.64],
      [x + w * 0.27, y - h * 0.58],
    ],
    snow,
  );
  poly(
    ctx,
    [
      [peak, y - h],
      [x + w * 0.71, y - h * 0.55],
      [x + w * 0.56, y - h * 0.65],
      [x + w * 0.49, y - h * 0.55],
    ],
    '#aacfd1',
  );
}

function lodge(ctx: CanvasRenderingContext2D, x: number, y: number, side: number, i: number): void {
  const w = 40 + salt(i * 4) * 25;
  const h = 47 + salt(i * 4 + 1) * 48;
  const wall = ['#b8cfd1', '#b4c7ab', '#d2b49b', '#9bb7b1'][i % 4];
  const dark = ['#668990', '#6d8873', '#a98268', '#5d8b84'][i % 4];
  let drawX = x;
  if (side < 0) drawX -= w / 2;
  poly(
    ctx,
    [
      [drawX + 5, y + 7],
      [drawX + w + 20, y + 7],
      [drawX + w + 27, y - 12],
      [drawX + 11, y - 17],
    ],
    '#30545255',
  );
  ctx.fillStyle = wall;
  ctx.fillRect(drawX, y - h, w, h);
  poly(
    ctx,
    [
      [drawX + w, y - h],
      [drawX + w + 10, y - h - 7],
      [drawX + w + 10, y - 9],
      [drawX + w, y],
    ],
    dark,
  );
  poly(
    ctx,
    [
      [drawX - 3, y - h],
      [drawX + 8, y - h - 10],
      [drawX + w + 14, y - h - 10],
      [drawX + w + 4, y - h],
    ],
    '#466972',
  );
  for (let row = y - h + 10; row < y - 6; row += 16) {
    for (let col = drawX + 7; col < drawX + w - 7; col += 14) {
      ctx.fillStyle = salt(col + row) > 0.71 ? '#f5db91' : '#547c80';
      ctx.fillRect(col, row, 7, 9);
    }
  }
}

function paintSky(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, -120, 0, 230);
  sky.addColorStop(0, '#7db8bb');
  sky.addColorStop(0.88, '#d5eae1');
  sky.addColorStop(1, '#87aaa0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, -160, WIDTH, 400);
  dot(ctx, 736, 9, 46, '#f9f3d6');
  mountain(ctx, -110, 205, 360, 243, '#83a9b4', '#658f9e', '#e3f2ee');
  mountain(ctx, 148, 213, 375, 206, '#9dbfc3', '#7aabad', '#edf6ed');
  mountain(ctx, 378, 202, 394, 252, '#85a8aa', '#6d9399', '#e6f4ed');
  mountain(ctx, -110, 251, 300, 177, '#6f989c', '#537f88', '#dfefe9');
  mountain(ctx, 629, 235, 280, 183, '#85a9b2', '#6d9399', '#e6f4ed');
  mountain(ctx, 760, 231, 423, 247, '#7b9faa', '#577d91', '#e8f3f1');
}

function paintLandscape(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  const first = Math.max(0, Math.floor(low / 100) * 100);
  for (let y = first; y < high + 100; y += 100) {
    ctx.fillStyle = colorAt(y).ground;
    ctx.fillRect(0, y, WIDTH, 101);
  }
  if (low < 220) paintSky(ctx);
  const firstBand = Math.max(0, Math.floor((low - 95) / 102));
  for (let i = firstBand; i * 102 < high + 90; i++) {
    const y = 160 + i * 102;
    const [left, right] = trackEdges(Math.min(y, FUNNEL_START));
    const zone = zoneAt(y);
    for (const side of [-1, 1]) {
      const edge = side < 0 ? left : right;
      const offset = 18 + 9 * salt(i + side);
      poly(
        ctx,
        [
          [edge, y - 69],
          [edge + side * offset, y - 38],
          [edge + side * (85 + salt(i) * 55), y + 5],
          [edge + side * 47, y + 36],
          [edge, y + 61],
        ],
        ['#c2dce3', '#89a485', '#a4ada0'][zone],
      );
      poly(
        ctx,
        [
          [edge + side * 42, y + 26],
          [edge + side * 85, y + 19],
          [edge + side * 155, y + 61],
          [edge + side * 63, y + 65],
        ],
        ['#7296b077', '#4a665c75', '#536d6670'][zone],
      );
      if (zone === 2) {
        if (i % 3 !== 0) {
          lodge(ctx, side < 0 ? edge - 53 : edge + 16, y + salt(i * side) * 26, side, i);
        } else {
          pine(ctx, side < 0 ? edge - 44 : edge + 41, y, 0.62, COLORS[zone].forest, false);
        }
      } else {
        const x = side < 0 ? edge - 44 - salt(i * 3) * 12 : edge + 36 + salt(i * 5) * 14;
        pine(ctx, x, y + 16, 0.67 + salt(i * side) * 0.41, COLORS[zone].forest, zone === 0);
        if (i % 2 || zone === 1) {
          pine(ctx, x + side * 39, y - 22, 0.53 + salt(i + side) * 0.36, '#52776c', zone === 0);
        }
        if (zone === 1) {
          pine(ctx, x + side * 83, y + 37, 0.74 + salt(i + 7) * 0.41, '#355d4b', false);
        }
      }
    }
  }
}

function courseSide(low: number, high: number, side: 0 | 1, offset = 0, step = 14): Point[] {
  const points: Point[] = [];
  for (let y = low; y < high; y += step) points.push([trackEdges(y)[side] + offset, y]);
  points.push([trackEdges(high)[side] + offset, high]);
  return points;
}

function paintSlope(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  const begin = Math.max(173, low);
  const end = Math.min(high, FINISH + 245);
  if (begin >= end) return;
  const left = courseSide(begin, end, 0);
  const right = courseSide(begin, end, 1);
  ctx.save();
  poly(
    ctx,
    courseSide(begin, end, 0, -23).concat(courseSide(begin, end, 1, 23).reverse()),
    '#46626957',
  );
  poly(
    ctx,
    courseSide(begin, end, 0, -11).concat(courseSide(begin, end, 1, 11).reverse()),
    '#c1d2cd',
  );
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (const point of left.slice(1).concat([...right].reverse())) {
    ctx.lineTo(point[0], point[1]);
  }
  ctx.closePath();
  ctx.clip();

  const gradient = ctx.createLinearGradient(0, 0, 0, FINISH + 245);
  const stops: [number, string][] = [
    [0, COLORS[0].floor],
    [1480, COLORS[0].floor],
    [1840, COLORS[1].floor],
    [3090, COLORS[1].floor],
    [3490, COLORS[2].floor],
    [FINISH + 245, COLORS[2].floor],
  ];
  for (const [at, color] of stops) {
    gradient.addColorStop(at / (FINISH + 245), color);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, begin, WIDTH, end - begin);

  for (let y = Math.floor(begin / 96) * 96; y < end; y += 96) {
    const [l, r] = trackEdges(y);
    const c = colorAt(y);
    const drift = 27 + salt(y) * 28;
    poly(
      ctx,
      [
        [l - 24, y + 9],
        [l + drift, y + 11],
        [l + drift + 37, y + 39],
        [l + drift - 13, y + 52],
        [l - 31, y + 73],
      ],
      c.tint + 'a2',
    );
    poly(
      ctx,
      [
        [r + 13, y + 19],
        [r - drift, y + 40],
        [r - drift - 29, y + 67],
        [r - 15, y + 62],
        [r + 8, y + 65],
      ],
      c.tint + 'a2',
    );
    for (let n = 0; n < 3; n++) {
      const x = l + 20 + salt(y * 5 + n) * (r - l - 40);
      const yy = y + salt(y + n) * 78;
      const driftX = trackCenter(yy + 12) - trackCenter(yy);
      line(
        ctx,
        [
          [x, yy],
          [x + driftX - 4, yy + 12 + salt(n + yy) * 13],
        ],
        c.line + '72',
        1.3,
      );
    }
  }

  const snowEnd = Math.min(end, ZONES[1].at + 70);
  if (snowEnd > begin) {
    for (const offset of [-54, -47, 34, 41]) {
      const grooves: Point[] = [];
      for (let y = Math.max(begin, 299); y < snowEnd; y += 12) {
        grooves.push([trackCenter(y) + offset + 16 * Math.sin(y / 112 + offset / 50), y]);
      }
      if (grooves.length > 1) line(ctx, grooves, '#b5d3de73', 1.45);
    }
  }

  if (end > ZONES[2].at) {
    for (
      let y = Math.max(3320, Math.ceil(begin / 74) * 74);
      y + 31 < Math.min(end, FUNNEL_START);
      y += 74
    ) {
      line(
        ctx,
        [
          [trackCenter(y), y],
          [trackCenter(y + 16), y + 16],
          [trackCenter(y + 31), y + 31],
        ],
        '#f6efd8bf',
        3.2,
      );
    }
  }
  ctx.restore();

  for (let zone = 0; zone < ZONES.length; zone++) {
    const from = Math.max(begin, ZONES[zone].at);
    const to = Math.min(end, ZONES[zone + 1]?.at ?? FINISH + 245);
    if (from >= to) continue;
    for (const side of [0, 1] as const) {
      line(
        ctx,
        courseSide(from, to, side),
        ['#fbffff', '#b6b49a', '#e6e6d5'][zone],
        [7, 5, 4][zone],
      );
      if (zone === 2) {
        const outside = side === 0 ? -9 : 9;
        line(ctx, courseSide(from, to, side, outside), '#a5aea7', 8);
      }
    }
  }
}

function checker(ctx: CanvasRenderingContext2D, y: number, height: number, count = 28): void {
  const [l, r] = trackEdges(y);
  const w = (r - l) / count;
  for (let i = 0; i < count; i++) {
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = (i + row) % 2 ? '#305451' : '#f2f6e4';
      ctx.fillRect(l + i * w, y + (row * height) / 2, w + 0.15, height / 2);
    }
  }
}

function spanPoints(
  start: number,
  end: number,
  sample: (y: number) => [number, number],
  step = 10,
): [Point[], Point[]] {
  const left: Point[] = [];
  const right: Point[] = [];
  for (let y = start; y <= end; y = Math.min(end, y + step)) {
    const [l, r] = sample(y);
    left.push([l, y]);
    right.push([r, y]);
    if (y === end) break;
  }
  return [left, right];
}

function fillSpan(
  ctx: CanvasRenderingContext2D,
  start: number,
  end: number,
  sample: (y: number) => [number, number],
  fill: string,
): void {
  const [left, right] = spanPoints(start, end, sample);
  poly(ctx, left.concat(right.reverse()), fill);
}

function riverSpan(y: number): [number, number] {
  const { left, right } = fordBanks(y);
  return [left, right];
}

function drawForestFord(
  ctx: CanvasRenderingContext2D,
  low: number,
  high: number,
  time: number,
  phase: number,
): void {
  const { from, to, skew } = FOREST_FORD;
  if (from > high || to < low) return;
  fillSpan(ctx, from, to, riverSpan, '#59818b');
  fillSpan(
    ctx,
    from,
    to,
    y => {
      const { shallowLeft, shallowRight } = fordBanks(y);
      return [shallowLeft, shallowRight];
    },
    '#8ab8b1',
  );
  const leadingBank = spanPoints(from, from + skew, riverSpan)[1];
  const trailingBank = spanPoints(to - skew, to, riverSpan)[0];
  for (const bank of [leadingBank, trailingBank]) {
    line(ctx, bank, '#e1d9b3', 7);
    line(ctx, bank, '#d9e9d0', 2.5);
  }
  const flow = fordFlow(time, phase);
  for (let y = from + 8; y < to - 5; y += 11) {
    if (y < low - 8 || y > high + 8) continue;
    const { left, right, shallowLeft, shallowRight } = fordBanks(y);
    const width = right - left;
    if (width < 32) continue;
    for (let ripple = 0; ripple < 3; ripple++) {
      const advance = salt(y * 3 + ripple) + ripple / 3 - time * 0.63;
      const x = left + 13 + (advance - Math.floor(advance)) * (width - 26);
      const span = (8 + salt(y - ripple) * 16) * flow;
      line(
        ctx,
        [
          [x - span * 0.44, y + 1],
          [x, y - 1.6],
          [x + span * 0.56, y],
        ],
        '#e8f5e3a8',
        1.65,
      );
    }
    const center = (shallowLeft + shallowRight) / 2;
    if (shallowRight - shallowLeft > 21 && Math.floor(y / 11) % 2) {
      const x = center + (salt(y + 5) - 0.5) * (shallowRight - shallowLeft) * 0.74;
      ellipse(ctx, x, y + 4, 3.4 + salt(y - 4) * 4, 2.1, '#d9d6ad8a');
    }
  }
}

function drawIceRun(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  const start = Math.max(low, ICE_RUN.from);
  const end = Math.min(high, ICE_RUN.to);
  if (start >= end) return;
  fillSpan(ctx, start, end, iceEdges, '#adcfdd');
  const [edgeA, edgeB] = spanPoints(start, end, iceEdges);
  for (const edge of [edgeA, edgeB]) line(ctx, edge, '#d9eef4', 3.2);
  for (let y = Math.max(ICE_RUN.from + 35, Math.ceil(start / 27) * 27); y < end; y += 27) {
    const [l, r] = iceEdges(y);
    const shimmer = (r - l) * (0.2 + 0.22 * salt(y));
    const x = l + (r - l) * (0.16 + 0.44 * salt(y + 11));
    line(
      ctx,
      [
        [x, y],
        [x + shimmer, y + 11],
      ],
      '#e5f5f8a1',
      2.4,
    );
    const [left, right] = trackEdges(y);
    for (const driftX of [(left + l) / 2, (right + r) / 2]) {
      ellipse(ctx, driftX, y, 8 + 11 * salt(driftX), 4 + 3 * salt(y), '#fffdfb');
    }
  }
}

function drawRavine(
  ctx: CanvasRenderingContext2D,
  split: RavineSplit,
  start: number,
  end: number,
): void {
  const bridge = (y: number): [number, number] => laneEdges(split, y, -1);
  const dirt = (y: number): [number, number] => laneEdges(split, y, 1);
  const river = (y: number): [number, number] => splitEdges(split, y);
  fillSpan(ctx, start, end, dirt, '#b3a583');
  fillSpan(ctx, start, end, river, '#416f78');
  fillSpan(
    ctx,
    start,
    end,
    y => {
      const [l, r] = river(y);
      const inset = (r - l) * 0.09;
      return [l + inset, r - inset];
    },
    '#78aeb6',
  );
  fillSpan(ctx, start, end, bridge, '#ae8a5c');
  const [railLeft, railRight] = spanPoints(start, end, bridge);
  for (const rail of [railLeft, railRight]) {
    line(ctx, rail, '#544f3c', 6);
    line(ctx, rail, '#d5b57c', 2.1);
  }
  for (let y = split.from + 17; y < split.to - 10; y += 16) {
    if (y < start - 15 || y > end + 15) continue;
    const [l, r] = bridge(y);
    line(
      ctx,
      [
        [l + 4, y],
        [r - 4, y],
      ],
      '#735e476c',
      1.5,
    );
    if (y % 3 === 0) {
      for (const x of [l, r]) box(ctx, x - 3, y - 6, 6, 12, 2, '#61523d');
    }
    const [shoreA, shoreB] = river(y);
    const wave = (shoreB - shoreA) * 0.16;
    const center = shoreA + (shoreB - shoreA) * (0.29 + 0.37 * salt(y));
    if (wave > 6) {
      line(
        ctx,
        [
          [center - wave, y],
          [center, y + 2],
          [center + wave, y],
        ],
        '#cae2dd92',
        1.9,
      );
    }
    const [near, far] = dirt(y);
    const x = near + (far - near) * (0.2 + 0.65 * salt(y + 67));
    ellipse(ctx, x, y, 2.5 + salt(y + 1) * 3, 1.9, '#7d775f4f');
  }
}

function drawWorksite(
  ctx: CanvasRenderingContext2D,
  split: WorksiteSplit,
  start: number,
  end: number,
): void {
  const sideRoad = (y: number): [number, number] => laneEdges(split, y, -1);
  const rampRoad = (y: number): [number, number] => laneEdges(split, y, 1);
  const work = (y: number): [number, number] => splitEdges(split, y);
  fillSpan(ctx, start, end, sideRoad, '#cfc2a8');
  fillSpan(ctx, start, end, work, '#807d68');
  fillSpan(ctx, start, end, rampRoad, '#99a7a4');
  for (let y = split.from + 14; y < split.to - 10; y += 16) {
    if (y < start - 15 || y > end + 15) continue;
    const [l, r] = sideRoad(y);
    line(
      ctx,
      [
        [l + 3, y],
        [r - 3, y],
      ],
      '#776c5a43',
      1.2,
    );
    for (let x = l + 13 + (y % 3) * 7; x < r - 7; x += 27) {
      line(
        ctx,
        [
          [x, y],
          [x + 2, y + 9],
        ],
        '#776c5a43',
        1,
      );
    }
    if ((y - split.from - 14) % 48 === 0) {
      const [insideA, insideB] = work(y);
      if (insideB - insideA > 42) {
        const center = (insideA + insideB) / 2;
        box(ctx, center - 18, y - 7, 36, 15, 3, '#4c5952');
        box(ctx, center - 15, y - 9, 28, 13, 3, '#a49e84');
      }
    }
  }
  if (end >= split.ramp - 50 && start <= split.ditchTo) {
    fillSpan(ctx, split.ditchFrom, split.ditchTo, rampRoad, '#4a6e73');
    fillSpan(ctx, split.ditchFrom + 7, split.ditchTo - 6, rampRoad, '#67939a');
    for (let y = split.ditchFrom + 11; y < split.ditchTo - 6; y += 12) {
      const [l, r] = rampRoad(y);
      line(
        ctx,
        [
          [l + 7, y],
          [l + (r - l) * 0.52, y + 3],
          [r - 5, y],
        ],
        '#93bbbd7d',
        2,
      );
    }
    fillSpan(ctx, split.ramp - 47, split.ramp, rampRoad, '#716a59');
    fillSpan(
      ctx,
      split.ramp - 43,
      split.ramp - 4,
      y => {
        const [l, r] = rampRoad(y);
        return [l + 4, r - 5];
      },
      '#cfb47c',
    );
    const [l, r] = rampRoad(split.ramp);
    line(
      ctx,
      [
        [l, split.ramp],
        [r, split.ramp],
      ],
      '#3f4f4d',
      5,
    );
    for (const ratio of [0.24, 0.51, 0.77]) {
      const x = l + (r - l) * ratio;
      line(
        ctx,
        [
          [x - 7, split.ramp - 23],
          [x, split.ramp - 30],
          [x + 7, split.ramp - 23],
        ],
        '#fff1c5',
        3,
      );
    }
  }
  const [fenceA, fenceB] = spanPoints(start, end, work);
  for (const edge of [fenceA, fenceB]) line(ctx, edge, '#dfd6b2', 3.3);
}

function drawSplits(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  for (const split of SPLITS) {
    const start = Math.max(low, split.from);
    const end = Math.min(high, split.to);
    if (start >= end) continue;
    if (split.id === 'ravine') drawRavine(ctx, split, start, end);
    else drawWorksite(ctx, split, start, end);
  }
}

function letter(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  size: number,
  weight = 800,
  align: CanvasTextAlign = 'center',
): void {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawStart(ctx: CanvasRenderingContext2D, open: boolean): void {
  const [left, right] = trackEdges(START);
  const center = (left + right) / 2;
  const signY = 96;
  for (const x of [left + 5, right - 5]) {
    line(
      ctx,
      [
        [x, 168],
        [x, signY - 11],
      ],
      '#264e48',
      12,
    );
    line(
      ctx,
      [
        [x - 2, 164],
        [x - 2, signY - 6],
      ],
      '#cfe5d5',
      3,
    );
    poly(
      ctx,
      [
        [x - 9, 91],
        [x + 26, 83],
        [x + 18, 97],
        [x + 23, 110],
        [x - 9, 113],
      ],
      '#ef8066',
    );
  }
  box(ctx, left - 10, signY - 17, right - left + 20, 45, 7, '#2f534b');
  box(ctx, left - 7, signY - 15, right - left + 14, 37, 6, '#274637');
  box(ctx, left + 3, signY - 11, right - left - 6, 29, 4, '#3b6050');
  letter(ctx, 'S U M M I T   S T A R T', center, signY + 4, '#eff9d8', 17, 900);
  line(
    ctx,
    [
      [left, 174],
      [right, 174],
    ],
    '#f0f6ed',
    5,
  );
  checker(ctx, START + 23, 18);
  if (!open) {
    line(
      ctx,
      [
        [left + 18, START + 25],
        [right - 18, START + 25],
      ],
      '#ed8168',
      5,
    );
    dot(ctx, left + 15, START + 25, 7, '#d45649');
    dot(ctx, right - 15, START + 25, 7, '#d45649');
  }
  for (const x of [center - 134, center, center + 134]) {
    line(
      ctx,
      [
        [x - 10, 326],
        [x, 335],
        [x + 10, 326],
      ],
      '#8ab7ad',
      3,
    );
    line(
      ctx,
      [
        [x - 10, 335],
        [x, 344],
        [x + 10, 335],
      ],
      '#8ab7ad',
      3,
    );
  }
}

function drawFinish(ctx: CanvasRenderingContext2D): void {
  for (const side of [0, 1] as const) {
    const direction = side ? 1 : -1;
    const guardrail = courseSide(FUNNEL_START, FINISH + 27, side, direction * 7);
    line(ctx, guardrail, '#254946', 19);
    line(ctx, guardrail, '#e2b965', 12);
    const edgeAt = (y: number): number => trackEdges(y)[side] + direction * 7;
    for (let y = FUNNEL_START + 12; y + 12 < FINISH; y += 33) {
      line(
        ctx,
        [
          [edgeAt(y), y],
          [edgeAt(y + 12), y + 12],
        ],
        '#f9e0a0',
        3,
      );
    }
  }
  const center = WIDTH / 2;
  for (const y of [FINISH - 183, FINISH - 134, FINISH - 85]) {
    line(
      ctx,
      [
        [center - 12, y],
        [center, y + 8],
        [center + 12, y],
      ],
      '#6eaaa0',
      3,
    );
  }

  const [left, right] = trackEdges(FINISH);
  for (const x of [left - 10, right + 10]) {
    line(
      ctx,
      [
        [x, FINISH + 24],
        [x, FINISH - 35],
      ],
      '#24463f',
      8,
    );
    dot(ctx, x, FINISH + 20, 3, '#f0f8ba');
  }
  box(ctx, center - 53, FINISH - 51, 106, 28, 5, '#203c39');
  box(ctx, center - 49, FINISH - 48, 98, 20, 4, '#dcf676');
  letter(ctx, 'FINISH', center, FINISH - 38, '#233a24', 14, 900);
  checker(ctx, FINISH, 16, 7);
  letter(ctx, '완주 구역', center, FINISH + 221, '#52756c', 15, 700);
}

function drawZone(ctx: CanvasRenderingContext2D, index: number): void {
  const y = ZONES[index].at;
  const [left, right] = trackEdges(y);
  const center = (left + right) / 2;
  line(
    ctx,
    [
      [left + 16, y],
      [right - 16, y],
    ],
    '#597f7380',
    2,
  );
  box(ctx, center - 58, y - 12, 116, 23, 5, '#2b544cdf');
  letter(ctx, ZONES[index].name, center, y, '#f2f7e7', 13);
}

function drawPost(ctx: CanvasRenderingContext2D, item: PegObstacle, zone: number): void {
  const { x, y, radius, color } = item;
  ellipse(ctx, x + 4, y + 5, radius + 4, radius * 0.7, '#314d543b');
  if (zone === 0) {
    ellipse(ctx, x, y + 1, radius, radius * 0.5, '#a6c6cb');
    line(
      ctx,
      [
        [x, y + 2],
        [x - 4, y - 37],
      ],
      '#526872',
      3,
    );
    const fill = FLAG_COLORS[color];
    poly(
      ctx,
      [
        [x - 5, y - 38],
        [x + 24, y - 35],
        [x + 15, y - 28],
        [x + 23, y - 20],
        [x - 3, y - 23],
      ],
      fill,
    );
    line(
      ctx,
      [
        [x, y - 35],
        [x + 17, y - 33],
      ],
      '#fff7e193',
      1.3,
    );
    return;
  }
  if (zone === 1) {
    ellipse(ctx, x, y + 2, radius, radius * 0.78, '#745d46');
    ellipse(ctx, x, y - 3, radius, radius * 0.72, '#ba9769');
    ellipse(ctx, x - 1, y - 3, radius * 0.62, radius * 0.43, '#9b7851');
    ellipse(ctx, x - 1, y - 3, radius * 0.49, radius * 0.31, '#c6a474');
    return;
  }
  box(ctx, x - radius, y - 5, radius * 2, 11, 2, '#4b5751');
  poly(
    ctx,
    [
      [x - radius + 2, y],
      [x - 3, y - 22],
      [x + 3, y - 22],
      [x + radius - 2, y],
    ],
    '#d68153',
  );
  poly(
    ctx,
    [
      [x - 4, y - 12],
      [x + 4, y - 12],
      [x + 6, y - 8],
      [x - 6, y - 8],
    ],
    '#f1e3bd',
  );
}

function drawRock(ctx: CanvasRenderingContext2D, item: RockObstacle, zone: number): void {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.radius / 30, item.radius / 30);
  ellipse(ctx, 6, 10, 33, 23, '#34495042');
  if (zone === 2) {
    const outline: Point[] = [
      [-28, -12],
      [-14, -26],
      [14, -26],
      [29, -10],
      [29, 12],
      [14, 27],
      [-17, 26],
      [-30, 9],
    ];
    poly(ctx, outline, '#717a70');
    poly(
      ctx,
      [
        [-25, -12],
        [-13, -23],
        [13, -23],
        [26, -9],
        [25, 9],
        [13, 23],
        [-15, 22],
        [-26, 8],
      ],
      '#d8d7c4',
    );
    poly(
      ctx,
      [
        [-21, -10],
        [-10, -19],
        [11, -19],
        [21, -8],
        [21, 8],
        [9, 18],
        [-13, 17],
        [-22, 6],
      ],
      '#746b52',
    );
    for (const [x, y, r] of [
      [-10, 4, 9],
      [5, -7, 11],
      [11, 7, 8],
      [-10, -7, 6],
    ]) {
      dot(ctx, x, y, r, '#4e6d50');
      dot(ctx, x - 2, y - 3, r * 0.66, '#719263');
    }
    dot(ctx, -5, 1, 2, '#e0af7c');
    dot(ctx, 7, -10, 2, '#e4c497');
  } else {
    poly(
      ctx,
      [
        [-31, 6],
        [-20, -17],
        [-7, -27],
        [14, -24],
        [30, -8],
        [25, 14],
        [9, 26],
        [-18, 21],
      ],
      zone === 0 ? '#7d9daf' : '#716d61',
    );
    poly(
      ctx,
      [
        [-31, 6],
        [-7, 8],
        [7, 3],
        [25, 14],
        [9, 26],
        [-18, 21],
      ],
      zone === 0 ? '#678492' : '#58594f',
    );
    if (zone === 0) {
      poly(
        ctx,
        [
          [-28, -2],
          [-19, -17],
          [-7, -27],
          [14, -24],
          [26, -12],
          [18, -8],
          [10, -8],
          [-1, 3],
          [-14, -3],
          [-22, 3],
        ],
        '#fbffff',
      );
      poly(
        ctx,
        [
          [-8, -25],
          [14, -24],
          [26, -12],
          [18, -8],
          [10, -8],
          [-1, 3],
          [-7, -8],
        ],
        '#dcecf1',
      );
    } else {
      poly(
        ctx,
        [
          [-27, 3],
          [-20, -17],
          [-7, -27],
          [14, -24],
          [8, -14],
          [-5, -11],
          [-10, 1],
        ],
        '#8a9070',
      );
      line(
        ctx,
        [
          [-13, -8],
          [-4, -5],
          [7, 3],
        ],
        '#5b6255',
        2,
      );
    }
  }
  ctx.restore();
}

interface BarrierShape {
  x: number;
  y: number;
  length: number;
  radius: number;
  angle: number;
}

function drawBarrier(ctx: CanvasRenderingContext2D, item: BarrierShape, zone: number): void {
  const { x, y, length, radius, angle } = item;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  line(
    ctx,
    [
      [-length + 3, 5],
      [length + 3, 5],
    ],
    '#38534e40',
    radius * 2 + 4,
  );
  if (zone === 0) {
    line(
      ctx,
      [
        [-length, 0],
        [length, 0],
      ],
      '#9fbbc6',
      radius * 2,
    );
    line(
      ctx,
      [
        [-length, -2],
        [length, -2],
      ],
      '#f2faf8',
      radius * 2 - 4,
    );
    line(
      ctx,
      [
        [-length + 1, 3],
        [-length * 0.3, 3],
        [0, 1],
        [length * 0.38, 3],
        [length - 2, 3],
      ],
      '#d2e6e9',
      2,
    );
  } else if (zone === 1) {
    line(
      ctx,
      [
        [-length, 0],
        [length, 0],
      ],
      '#63503c',
      radius * 2,
    );
    line(
      ctx,
      [
        [-length + 1, -2],
        [length - 1, -2],
      ],
      '#8f6c46',
      radius * 2 - 5,
    );
    line(
      ctx,
      [
        [-length, -1],
        [-length * 0.4, -3],
        [length * 0.2, -1],
        [length, 0],
      ],
      '#a8865e',
      2,
    );
    for (const end of [-length, length]) {
      ellipse(ctx, end, 0, 5, radius - 1, '#b28e61');
      ellipse(ctx, end, 0, 2.5, radius - 4, '#896744');
    }
  } else {
    line(
      ctx,
      [
        [-length, 0],
        [length, 0],
      ],
      '#5e6158',
      radius * 2,
    );
    line(
      ctx,
      [
        [-length, 0],
        [length, 0],
      ],
      '#e8dfc6',
      radius * 2 - 4,
    );
    for (let stripeX = -length + 5; stripeX + 8 < length; stripeX += 23) {
      poly(
        ctx,
        [
          [stripeX, -5],
          [stripeX + 10, -5],
          [stripeX + 5, 5],
          [stripeX - 5, 5],
        ],
        '#b97650',
      );
    }
  }
  ctx.restore();
}

function drawSnowball(
  ctx: CanvasRenderingContext2D,
  item: SnowballObstacle,
  time: number,
  phase: number,
): void {
  const { x, y, vx } = snowMotion(item, time, phase);
  const r = item.radius;
  ellipse(ctx, x + 8, y + 12, r + 10, r * 0.78, '#395c743f');
  for (let i = 1; i <= 6; i++) {
    const trailX = x - vx * 0.025 * i;
    const trailY = y + (salt(i + Math.floor(time * 14)) - 0.5) * (r + 19);
    dot(ctx, trailX, trailY, 5.7 - i * 0.49, '#fdffffb0');
  }
  ctx.save();
  ctx.translate(x, y);
  dot(ctx, 0, 0, r, '#9ebdcb');
  dot(ctx, -2, -3, r - 3, '#eef8fc');
  ctx.rotate(x / r);
  for (const slope of [-0.39, 0.16, 0.53]) {
    line(
      ctx,
      [
        [-r * 0.68, r * slope],
        [-r * 0.25, r * (slope - 0.13)],
        [r * 0.31, r * (slope - 0.05)],
        [r * 0.68, r * slope],
      ],
      '#d1e8f0',
      2.2,
    );
  }
  ctx.restore();
}

function drawTruck(ctx: CanvasRenderingContext2D, item: RoadTruckObstacle): void {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.angle);
  const { length, radius } = item;
  box(ctx, -length - radius + 4, -radius + 4, 2 * (length + radius), 2 * radius, 11, '#3444435e');
  for (const x of [-length + 4, length - 3]) {
    for (const side of [-1, 1]) box(ctx, x - 6, side * 10 - 4, 12, 8, 3, '#303835');
  }
  box(ctx, -length - 9, -radius + 1, 2 * length + 22, 2 * radius - 2, 8, '#564d3b');
  box(ctx, -length - 7, -radius + 3, 2 * length + 18, 2 * radius - 6, 7, '#c48b4a');
  box(ctx, -length - 3, -radius + 5, 2 * length - 19, 2 * radius - 10, 4, '#d4ad65');
  for (let x = -length + 2; x < length - 15; x += 8) {
    line(
      ctx,
      [
        [x, -radius + 7],
        [x, radius - 7],
      ],
      '#ad824f',
      1.5,
    );
  }
  box(ctx, length - 12, -radius + 5, 13, 2 * radius - 10, 4, '#525f5b');
  box(ctx, length + 4, -8, 6, 16, 2, '#e2b86f');
  ctx.restore();
}

function drawRollingLog(
  ctx: CanvasRenderingContext2D,
  log: RollingLogObstacle,
  time: number,
  phase: number,
): void {
  const { x } = logMotion(log, time, phase);
  const [left, right] = trackEdges(log.y);
  for (const offset of [-17, 17]) {
    line(
      ctx,
      [
        [left + 5, log.y + offset],
        [right - 5, log.y + offset],
      ],
      '#8c866a8c',
      2,
    );
  }
  drawBarrier(ctx, { x, y: log.y, length: log.length, radius: log.radius, angle: 0 }, 1);
  for (const sideX of [left - 10, right + 10]) {
    box(ctx, sideX - 8, log.y - 22, 16, 44, 4, '#6d614b');
    line(
      ctx,
      [
        [sideX - 5, log.y - 11],
        [sideX + 5, log.y - 11],
      ],
      '#c5ad76',
      3,
    );
    line(
      ctx,
      [
        [sideX - 5, log.y + 11],
        [sideX + 5, log.y + 11],
      ],
      '#c5ad76',
      3,
    );
  }
}

function drawCrossing(
  ctx: CanvasRenderingContext2D,
  gate: CrossingObstacle,
  time: number,
  phase: number,
): void {
  const { x, y, island } = gate;
  const [left, right] = trackEdges(y - 32);
  for (let stripe = left + 16; stripe < right - 16; stripe += 24) {
    if (Math.abs(stripe - x) > 20) box(ctx, stripe, y - 35, 13, 8, 1, '#f2eddaa0');
  }
  line(
    ctx,
    [
      [x, y - island],
      [x, y + island],
    ],
    '#677269',
    26,
  );
  line(
    ctx,
    [
      [x, y - island + 3],
      [x, y + island - 4],
    ],
    '#d5d4bd',
    17,
  );
  line(
    ctx,
    [
      [x, y - island + 7],
      [x, y + island - 9],
    ],
    '#817a64',
    7,
  );
  for (const { post, tip, open } of crossingArms(gate, time, phase)) {
    const direction = Math.sign(x - post);
    if (open < 1) {
      line(
        ctx,
        [
          [post, y + 4],
          [tip, y + 4],
        ],
        '#38464149',
        19,
      );
      line(
        ctx,
        [
          [post, y],
          [tip, y],
        ],
        '#47534e',
        16,
      );
      line(
        ctx,
        [
          [post, y],
          [tip, y],
        ],
        '#e6a36f',
        11,
      );
      for (
        let stripe = post + direction * 13;
        Math.abs(stripe - post) + 10 < Math.abs(tip - post);
        stripe += direction * 23
      ) {
        line(
          ctx,
          [
            [stripe, y],
            [stripe + direction * 8, y],
          ],
          '#fff0d5',
          5,
        );
      }
    }
    box(ctx, post - 9, y - 26, 18, 39, 5, '#35423b');
    dot(ctx, post, y - 16, 5, open > 0.85 ? '#b7e18e' : '#f98468');
  }
}

function drawTramCrossing(
  ctx: CanvasRenderingContext2D,
  gate: TramCrossingObstacle,
  time: number,
  phase: number,
): void {
  const { y, railY, left, right, tramLength, tramRadius } = gate;
  const { arms, tram, open } = tramCrossingState(gate, time, phase);
  const railLeft = left - 165;
  const railRight = right + 165;
  box(ctx, railLeft, railY - 20, railRight - railLeft, 40, 5, '#81877a');
  for (let x = railLeft + 6; x < railRight; x += 17) {
    line(
      ctx,
      [
        [x, railY - 17],
        [x, railY + 17],
      ],
      '#565e52',
      5,
    );
  }
  for (const offset of [-9, 9]) {
    line(
      ctx,
      [
        [railLeft, railY + offset],
        [railRight, railY + offset],
      ],
      '#505f5c',
      5,
    );
    line(
      ctx,
      [
        [railLeft, railY + offset - 1],
        [railRight, railY + offset - 1],
      ],
      '#c6cfc3',
      1.8,
    );
  }
  const [stopLeft, stopRight] = trackEdges(y - 21);
  line(
    ctx,
    [
      [stopLeft + 12, y - 21],
      [stopRight - 12, y - 21],
    ],
    '#f1ecd6',
    5,
  );
  if (tram) {
    const span = tramLength + tramRadius;
    const x = tram.x;
    box(ctx, x - span + 6, railY - tramRadius + 7, span * 2, tramRadius * 2, 14, '#3d4c4962');
    box(ctx, x - span, railY - tramRadius, span * 2, tramRadius * 2, 13, '#514e40');
    box(ctx, x - span + 3, railY - tramRadius + 3, span * 2 - 6, tramRadius * 2 - 6, 11, '#b26652');
    box(ctx, x - tramLength + 5, railY - 11, tramLength * 2 - 9, 22, 5, '#e3ce99');
    for (let pane = x - tramLength + 10; pane + 12 < x + tramLength - 8; pane += 16) {
      box(ctx, pane, railY - 7, 11, 14, 2, '#567671');
      line(
        ctx,
        [
          [pane + 3, railY - 5],
          [pane + 8, railY - 5],
        ],
        '#97b7aa',
        1,
      );
    }
    box(ctx, x + tramLength + 3, railY - 10, 8, 20, 3, '#496358');
    for (const offset of [-8, 8]) dot(ctx, x + span - 6, railY + offset, 2.8, '#f6dc93');
  }
  for (const { post, tip } of arms) {
    const direction = Math.sign(gate.x - post);
    if (open < 1) {
      line(
        ctx,
        [
          [post, y + 4],
          [tip, y + 4],
        ],
        '#344b475d',
        gate.radius * 2 + 3,
      );
      line(
        ctx,
        [
          [post, y],
          [tip, y],
        ],
        '#524e49',
        gate.radius * 2,
      );
      line(
        ctx,
        [
          [post, y],
          [tip, y],
        ],
        '#f5ead5',
        gate.radius * 2 - 5,
      );
      for (
        let x = post + direction * 13;
        Math.abs(x - post) + 11 < Math.abs(tip - post);
        x += direction * 23
      ) {
        line(
          ctx,
          [
            [x, y],
            [x + direction * 9, y],
          ],
          '#c95d4e',
          7,
        );
      }
    }
    box(ctx, post - 10, y - 30, 20, 43, 5, '#3c4b46');
    dot(ctx, post, y - 17, 6, open > 0.88 ? '#b6e694' : '#f97865');
    dot(ctx, post - 2, y - 19, 2, open > 0.88 ? '#e7f4c0' : '#ffc29e');
  }
}

function drawBridgeGate(
  ctx: CanvasRenderingContext2D,
  gate: BridgeGateObstacle,
  time: number,
  phase: number,
): void {
  const { open, tip } = bridgeArm(gate, time, phase);
  if (open < 1) {
    line(
      ctx,
      [
        [gate.post, gate.y + 3],
        [tip, gate.y + 3],
      ],
      '#513f30',
      17,
    );
    line(
      ctx,
      [
        [gate.post, gate.y],
        [tip, gate.y],
      ],
      '#92704e',
      13,
    );
    line(
      ctx,
      [
        [gate.post, gate.y - 2],
        [tip, gate.y - 2],
      ],
      '#c3a173',
      2,
    );
  }
  box(ctx, gate.post - 7, gate.y - 14, 15, 27, 4, '#4c554a');
  dot(ctx, gate.post, gate.y - 6, 3, open > 0.82 ? '#cddd98' : '#e69869');
}

function drawRoundabout(
  ctx: CanvasRenderingContext2D,
  junction: RoundaboutObstacle,
  time: number,
  phase: number,
): void {
  const { x, y, outerRadius, islandRadius, length, radius } = junction;
  const top = y - outerRadius - 15;
  const bottom = y + outerRadius + 15;
  fillSpan(ctx, top, bottom, trackEdges, '#a5b2af');
  const edges = spanPoints(top, bottom, trackEdges);
  for (const edge of edges) {
    line(ctx, edge, '#6f827d', 8);
    line(ctx, edge, '#d0d4c9', 4);
  }
  for (const crossingY of [y - 164, y + 163]) {
    const [left, right] = trackEdges(crossingY);
    for (let stripe = left + 15; stripe + 13 < right - 8; stripe += 22) {
      box(ctx, stripe, crossingY - 5, 12, 12, 1, '#eeebd8');
    }
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 125, 0, Math.PI * 2);
  ctx.setLineDash([13, 12]);
  ctx.strokeStyle = '#e9e8d1';
  ctx.lineWidth = 2.7;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const angle of [-0.13, Math.PI - 0.13]) {
    ctx.save();
    ctx.rotate(angle);
    const outward = 160;
    line(
      ctx,
      [
        [outward, -11],
        [outward, 11],
      ],
      '#f5ecd1',
      3.3,
    );
    line(
      ctx,
      [
        [outward - 8, 3],
        [outward, 11],
        [outward + 8, 3],
      ],
      '#f5ecd1',
      3.3,
    );
    ctx.restore();
  }
  ellipse(ctx, 5, 8, islandRadius + 6, islandRadius + 3, '#4d666152');
  dot(ctx, 0, 0, islandRadius, '#dfdfc9');
  dot(ctx, 0, 0, islandRadius - 7, '#7c9e79');
  for (const [px, py, r] of [
    [-25, -11, 13],
    [16, -22, 11],
    [24, 12, 13],
    [-19, 24, 12],
  ]) {
    dot(ctx, px + 2, py + 4, r, '#5b7759');
    dot(ctx, px, py, r - 1, '#8dac77');
    dot(ctx, px - 3, py - 3, r * 0.58, '#a6bd85');
  }
  for (const [px, py] of [
    [-35, -6],
    [-15, -22],
    [31, -17],
    [12, 24],
    [-22, 32],
  ]) {
    dot(ctx, px, py, 2.4, '#f2d88c');
  }

  ctx.rotate(roundaboutAngle(time, phase));
  line(
    ctx,
    [
      [-length + 4, 6],
      [length + 5, 6],
    ],
    '#394e4c55',
    radius * 2 + 5,
  );
  line(
    ctx,
    [
      [-length, 0],
      [length, 0],
    ],
    '#364d4c',
    radius * 2 + 2,
  );
  line(
    ctx,
    [
      [-length, 0],
      [length, 0],
    ],
    '#e3b46a',
    radius * 2 - 3,
  );
  for (const end of [-1, 1]) {
    const endColor = end === 1 ? '#c96b51' : '#5c9392';
    line(
      ctx,
      [
        [end * islandRadius, 0],
        [end * (length - 2), 0],
      ],
      endColor,
      radius * 2 - 4,
    );
    for (let distance = islandRadius + 13; distance < length - 9; distance += 25) {
      line(
        ctx,
        [
          [end * distance, 0],
          [end * (distance + 10), 0],
        ],
        '#faf0cc',
        4,
      );
    }
    dot(ctx, end * length, 0, 6, '#3a504c');
    dot(ctx, end * length, 0, 3.3, '#f9d58e');
  }
  dot(ctx, 0, 0, 18, '#435a4b');
  dot(ctx, 0, 0, 13, '#dedbc5');
  dot(ctx, 0, 0, 6, '#6b8574');
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  item: Obstacle,
  time: number,
  phase: number,
): void {
  const zone = zoneAt(item.y);
  if (item.type === 'peg') drawPost(ctx, item, zone);
  else if (item.type === 'rock') drawRock(ctx, item, zone);
  else if (item.type === 'snowball') drawSnowball(ctx, item, time, phase);
  else if (item.type === 'log') drawRollingLog(ctx, item, time, phase);
  else if (item.type === 'crossing') drawCrossing(ctx, item, time, phase);
  else if (item.type === 'tramCrossing') drawTramCrossing(ctx, item, time, phase);
  else if (item.type === 'bridgeGate') drawBridgeGate(ctx, item, time, phase);
  else if (item.type === 'truck') drawTruck(ctx, item);
  else if (item.type === 'roundabout') drawRoundabout(ctx, item, time, phase);
  else drawBarrier(ctx, item, zone);
}

function drawPet(ctx: CanvasRenderingContext2D, pet: PetKind): void {
  ctx.save();
  ctx.translate(0, -8.5);
  if (pet === 'dog') {
    ellipse(ctx, -8, -4, 5.5, 8, '#985a41');
    ellipse(ctx, 8, -4, 5.5, 8, '#985a41');
    dot(ctx, 0, -4, 9, '#f5c684');
    ellipse(ctx, 0, -0.5, 5, 4, '#ffe9b9');
  } else {
    poly(
      ctx,
      [
        [-10, -4],
        [-10, -16],
        [-2, -10],
        [2, -10],
        [10, -16],
        [10, -3],
      ],
      '#a9b9d3',
    );
    poly(
      ctx,
      [
        [-8, -8],
        [-8, -13],
        [-4, -9],
        [4, -9],
        [8, -13],
        [8, -8],
      ],
      '#ed9b9f',
    );
    dot(ctx, 0, -4, 9, '#d7dce7');
    line(
      ctx,
      [
        [-3, -11],
        [-2, -8],
      ],
      '#8797b6',
      1.4,
    );
    line(
      ctx,
      [
        [2, -11],
        [2, -8],
      ],
      '#8797b6',
      1.4,
    );
  }
  dot(ctx, -3.5, -4.7, 1.05, '#252723');
  dot(ctx, 3.5, -4.7, 1.05, '#252723');
  dot(ctx, 0, -1.5, 1.5, '#593b40');
  ctx.restore();
}

function drawRacer(
  ctx: CanvasRenderingContext2D,
  racer: Racer,
  x: number,
  y: number,
  time: number,
  showName: boolean,
  leading: boolean,
): void {
  const sinceImpact = time - racer.impact;
  const splashing =
    fordDepth(x, y) > 0.13 ||
    (racer.split?.id === 'worksite' &&
      racer.side === racer.split.shortcut &&
      y >= racer.split.ditchFrom &&
      y <= racer.split.ditchTo &&
      racer.lift < 15);
  if (racer.time === null && (splashing || Math.abs(racer.vy) > 310 || sinceImpact < 0.22)) {
    const dust = splashing ? '#ceeef2be' : ['#f9ffffa6', '#eee8d1a6', '#dae4dba6'][zoneAt(y)];
    const burst = splashing || sinceImpact < 0.22;
    for (let i = 0; i < (burst ? 7 : 4); i++) {
      const seed = i * 47 + Math.floor(time * 13) + racer.id * 17;
      const trail = 0.026 + salt(seed) * 0.036;
      const scatter = (salt(seed + 4) - 0.5) * (burst ? 45 : 23);
      dot(
        ctx,
        x - racer.vx * trail + scatter,
        y - racer.vy * trail,
        1.2 + salt(seed + 7) * 1.8,
        dust,
      );
    }
  }
  if (racer.lift)
    ellipse(ctx, x + racer.lift * 0.16, y + 7, 15 + racer.lift * 0.04, 8, '#203d3f55');
  const drawY = y - racer.lift * 0.78;
  ctx.save();
  ctx.translate(x, drawY);
  const tilt = racer.time === null ? clamp(racer.vx / 580, -0.43, 0.43) : 0;
  ctx.rotate(tilt);
  if (!racer.lift) ellipse(ctx, 2, 10, 16, 8, '#24494469');
  if (leading) ellipse(ctx, 0, 1, 20, 18, '#f8ff94a9');
  for (const side of [-1, 1]) {
    dot(ctx, side * 10, 9, 5, '#243a37');
    dot(ctx, side * 10, 9, 2.1, '#cfdfd1');
  }
  box(ctx, -14, -11, 28, 22, 8, '#263b34');
  box(ctx, -12, -9, 24, 16, 5, racer.color);
  drawPet(ctx, racer.pet);
  box(ctx, -12, 0, 24, 7, 3, racer.color);
  line(
    ctx,
    [
      [-8, 1],
      [8, 1],
    ],
    '#fff8d6ad',
    1.4,
  );
  ctx.restore();
  if (showName) {
    ctx.font = '700 13px system-ui, sans-serif';
    const chars = Array.from(racer.name);
    let label = chars.length > 13 ? chars.slice(0, 12).join('') + '…' : racer.name;
    for (
      let count = Math.min(chars.length, 13) - 1;
      count > 0 && ctx.measureText(label).width > 100;
      count--
    ) {
      label = chars.slice(0, count - 1).join('') + '…';
    }
    const w = ctx.measureText(label).width + 12;
    const labelX = clamp(x, w / 2 + 3, WIDTH - w / 2 - 3);
    box(ctx, labelX - w / 2, drawY + 16, w, 18, 5, '#24443ef0');
    letter(ctx, label, labelX, drawY + 25, '#fff9e8', 13, 700);
  }
}

function finishSpot(index: number): Point {
  return [WIDTH / 2 + ((index % 8) - 3.5) * 38, FINISH + 91 + Math.floor(index / 8) * 33];
}

export function drawTrack(ctx: CanvasRenderingContext2D, view: ViewState, race: RaceState): void {
  const { scale, ratio, height, camera, left } = view;
  const low = camera - 18;
  const high = camera + height / scale + 20;
  ctx.setTransform(
    scale * ratio,
    0,
    0,
    scale * ratio,
    -left * scale * ratio,
    -camera * scale * ratio,
  );
  ctx.fillStyle = colorAt(high).ground;
  ctx.fillRect(0, camera, WIDTH, height / scale + 1);
  paintLandscape(ctx, low, high);
  paintSlope(ctx, low, high);
  drawIceRun(ctx, low, high);
  drawSplits(ctx, low, high);
  drawForestFord(ctx, low, high, race.time, race.phase);
  if (low < 360) {
    drawStart(
      ctx,
      race.state === 'running' || race.state === 'paused' || race.state === 'finished',
    );
  }
  for (let index = 1; index < ZONES.length; index++) {
    if (ZONES[index].at > low - 30 && ZONES[index].at < high + 30) drawZone(ctx, index);
  }
  if (high >= FUNNEL_START && low <= FINISH + 245) drawFinish(ctx);
  for (const item of COURSE) {
    const extent = item.type === 'roundabout' ? item.outerRadius + 15 : item.reach;
    if (item.y + extent < low || item.y - extent - 40 > high) continue;
    drawObstacle(ctx, item, race.time, race.phase);
  }
  for (const racer of [...race.racers].sort((a, b) => a.y - b.y)) {
    const finishIndex = race.arrivals.indexOf(racer);
    let { x, y } = racer;
    if (finishIndex >= 0 && racer.time !== null) {
      const [targetX, targetY] = finishSpot(finishIndex);
      const age = clamp((race.time - racer.time) / 0.54, 0, 1);
      const blend = 1 - (1 - age) ** 2;
      y += (targetY - y) * blend;
      const [leftEdge, rightEdge] = trackEdges(y);
      x = clamp(x + (targetX - x) * blend, leftEdge + racer.radius, rightEdge - racer.radius);
    }
    if (y < low - 25 || y > high + 25) continue;
    const leading = race.leader === racer && race.state !== 'ready' && race.state !== 'countdown';
    const spacing = race.racers.every(
      other => other === racer || Math.abs(other.x - x) > 49 || Math.abs(other.y - y) > 29,
    );
    const showName = leading || (finishIndex < 0 && (race.racers.length < 8 || spacing));
    drawRacer(ctx, racer, x, y, race.time, showName, leading);
  }
}

const mapSections = ZONES.map(({ at }, index) => {
  const top = Math.max(START, at);
  const bottom = ZONES[index + 1]?.at ?? FUNNEL_START;
  return courseSide(top, bottom, 0, 0, 48).concat(courseSide(top, bottom, 1, 0, 48).reverse());
});
const mapFunnel = courseSide(FUNNEL_START, FINISH, 0, 0, 16).concat(
  courseSide(FUNNEL_START, FINISH, 1, 0, 16).reverse(),
);
const [mapFordLeft, mapFordRight] = spanPoints(FOREST_FORD.from, FOREST_FORD.to, riverSpan, 12);
const mapFord = mapFordLeft.concat(mapFordRight.reverse());

export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  view: ViewState,
  race: RaceState,
): void {
  const { width, height, ratio } = size;
  const pad = 6;
  const mapX = (x: number): number => 2 + (x / WIDTH) * (width - 4);
  const mapY = (y: number): number =>
    pad + ((clamp(y, START, FINISH) - START) / (FINISH - START)) * (height - pad * 2);

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  mapSections.forEach((section, index) => {
    poly(
      ctx,
      section.map(([x, y]) => [mapX(x), mapY(y)]),
      COLORS[index].ground,
    );
  });
  poly(
    ctx,
    mapFunnel.map(([x, y]) => [mapX(x), mapY(y)]),
    '#d3b569',
  );
  poly(
    ctx,
    mapFord.map(([x, y]) => [mapX(x), mapY(y)]),
    '#83b7c4',
  );
  for (const split of SPLITS) {
    const [first, second] = spanPoints(split.from, split.to, y => splitEdges(split, y), 20);
    poly(
      ctx,
      first.concat(second.reverse()).map(([x, y]) => [mapX(x), mapY(y)]),
      '#233b36',
    );
  }
  for (const obstacle of CHALLENGES) {
    if (obstacle.type === 'roundabout') continue;
    const center = trackCenter(obstacle.y);
    const fill =
      obstacle.type === 'tramCrossing'
        ? tramCrossingState(obstacle, race.time, race.phase).open > 0.88
          ? '#bee790'
          : '#ff8a75'
        : '#f3d083';
    line(
      ctx,
      [
        [mapX(center - 21), mapY(obstacle.y)],
        [mapX(center + 21), mapY(obstacle.y)],
      ],
      fill,
      1.3,
    );
  }
  const { x, y, islandRadius, length } = ROUNDABOUT;
  const angle = roundaboutAngle(race.time, race.phase);
  const dx = Math.cos(angle) * length;
  const dy = Math.sin(angle) * length;
  ellipse(
    ctx,
    mapX(x),
    mapY(y),
    mapX(x + islandRadius) - mapX(x),
    mapY(y + islandRadius) - mapY(y),
    '#233b36',
  );
  line(
    ctx,
    [
      [mapX(x - dx), mapY(y - dy)],
      [mapX(x + dx), mapY(y + dy)],
    ],
    '#f3d083',
    1.2,
  );
  for (const markerY of [...ZONES.slice(1).map(zone => zone.at), START, FINISH]) {
    const [left, right] = trackEdges(markerY);
    line(
      ctx,
      [
        [mapX(left), mapY(markerY)],
        [mapX(right), mapY(markerY)],
      ],
      '#e3f3e2a0',
      1,
    );
  }

  const left = mapX(view.left);
  const right = mapX(view.left + view.width / view.scale);
  const top = mapY(view.camera);
  const bottom = mapY(view.camera + view.height / view.scale);
  ctx.fillStyle = '#e1fb8333';
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.strokeStyle = '#e1fb83';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(left, top, right - left, bottom - top);

  for (const racer of race.racers) {
    if (racer === race.leader) continue;
    const arrived = racer.time !== null;
    const rx = mapX(racer.x);
    const ry = mapY(racer.y);
    dot(ctx, rx, ry, arrived ? 2.75 : 3.15, '#172b23');
    dot(ctx, rx, ry, arrived ? 1.9 : 2.25, racer.color);
  }
  if (race.leader) {
    const lx = mapX(race.leader.x);
    const ly = mapY(race.leader.y);
    dot(ctx, lx, ly, 4.5, '#172b23');
    dot(ctx, lx, ly, 3.5, '#f3ffe4');
    dot(ctx, lx, ly, 2.2, race.leader.color);
  }
}

export type { BarrierObstacle };
