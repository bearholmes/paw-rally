import {
  CHALLENGES,
  COURSE,
  DUCK_CROSSWALK,
  FINISH,
  FOREST_FORD,
  FUNNEL_START,
  ICE_RUN,
  ROUNDABOUT,
  SNOW_GORGE,
  SPLITS,
  START,
  TRAM_CROSSING,
  WIDTH,
  ZONES,
  bridgeArm,
  clamp,
  crossingArms,
  duckCrosswalkState,
  fordBanks,
  fordDepth,
  fordFlow,
  gorgeCliffY,
  gorgeDetourEdges,
  gorgeRampY,
  gorgeStreamCenterY,
  gorgeStreamDepth,
  gorgeStreamHalfWidth,
  iceEdges,
  laneEdges,
  logMotion,
  mainTrackEdges,
  roundaboutAngle,
  snowMotion,
  splitEdges,
  trackCenter,
  trackEdges,
  tramCrossingState,
  zoneAt,
} from './physics';
import {
  drawStackedRoamer,
  drawStackedStroller,
  drawStackedTrain,
  drawStackedTruck,
} from './strollerSprites';
import type {
  BarrierObstacle,
  BridgeGateObstacle,
  CanvasSize,
  CrossingObstacle,
  DuckCrosswalkObstacle,
  FlagColor,
  Obstacle,
  PegObstacle,
  PetKind,
  RaceState,
  Racer,
  RavineSplit,
  RoadTruckObstacle,
  RoamingHazard,
  RockObstacle,
  RollingLogObstacle,
  RoundaboutObstacle,
  SnowballObstacle,
  TramCrossingObstacle,
  ViewState,
  WorksiteSplit,
} from './types';
import type { DuckParadeMember } from './physics';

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

function poly(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string | CanvasGradient,
): void {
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
  // 입체 투영 그림자 (우하단 방향)
  ellipse(ctx, 9, 5, 32, 9, '#1c3f3b48');
  ellipse(ctx, 2, 2, 14, 5, '#17363254');

  // 원통형 기둥 입체 명암
  box(ctx, -4.5, -16, 9, 19, 2, '#3d2e27');
  box(ctx, -4.5, -16, 4.5, 18, 1.5, '#664e42');

  // 3단 원뿔 레이어 (각 단의 하단 두께 그림자 -> 본체 -> 좌측 빛 -> 우측 음영)
  const tiers: readonly [number, number, number][] = [
    [-2, -26, 30],
    [-20, -47, 24],
    [-39, -71, 18],
  ];
  for (const [baseY, tipY, halfW] of tiers) {
    // 단차 하단 어두운 스커트 두께
    poly(
      ctx,
      [
        [0, tipY + 4],
        [halfW + 1, baseY + 4],
        [0, baseY + 7],
        [-halfW - 1, baseY + 4],
      ],
      '#183831',
    );
    // 메인 솔잎 원뿔
    poly(
      ctx,
      [
        [0, tipY],
        [halfW, baseY],
        [halfW * 0.42, baseY + 3],
        [0, baseY + 4],
        [-halfW * 0.42, baseY + 3],
        [-halfW, baseY],
      ],
      fill,
    );
    // 좌상단 태양광 하이라이트 면
    poly(
      ctx,
      [
        [0, tipY],
        [-2, baseY + 3],
        [-halfW * 0.48, baseY + 2],
        [-halfW + 1.5, baseY - 0.5],
      ],
      '#ffffff1c',
    );
    // 우측 입체 음영 면
    poly(
      ctx,
      [
        [0, tipY],
        [halfW, baseY],
        [halfW * 0.42, baseY + 3],
        [1, baseY + 4],
      ],
      '#0e2b2748',
    );
  }

  if (snowy) {
    // 도톰한 눈 모자 (아랫면 하늘빛 두께 + 윗면 순백 하이라이트)
    poly(
      ctx,
      [
        [0, -71],
        [14, -49],
        [5, -47],
        [-3, -46],
        [-13, -49],
      ],
      '#bedbe2',
    );
    poly(
      ctx,
      [
        [0, -71],
        [12, -51],
        [4, -50],
        [-3, -48],
        [-12, -51],
      ],
      '#f6fcfd',
    );
    poly(
      ctx,
      [
        [-11, -43],
        [-19, -27],
        [-6, -29],
        [2, -28],
        [14, -30],
        [10, -42],
        [2, -38],
      ],
      '#d5eaee',
    );
    poly(
      ctx,
      [
        [-11, -43],
        [-17, -30],
        [-6, -31],
        [2, -30],
        [11, -32],
        [8, -41],
      ],
      '#f4fbfb',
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
  const w = 42 + salt(i * 4) * 24;
  const h = 46 + salt(i * 4 + 1) * 44;
  const depthX = 13;
  const depthY = 9;
  const wall = ['#c4d9db', '#bfd1b6', '#dcc0a8', '#a8c4be'][i % 4];
  const sideWall = ['#6e9097', '#738e79', '#a88167', '#618d86'][i % 4];
  const roofTop = ['#4d727c', '#536f5d', '#865848', '#446864'][i % 4];
  const roofEdge = ['#324d55', '#374c3f', '#5d3b30', '#2c4744'][i % 4];
  let drawX = x;
  if (side < 0) drawX -= w / 2;

  // 지면 입체 투영 그림자
  poly(
    ctx,
    [
      [drawX + 4, y + 6],
      [drawX + w + depthX + 12, y + 6],
      [drawX + w + depthX + 18, y - depthY - 4],
      [drawX + 12, y - depthY - 6],
    ],
    '#24423f58',
  );

  // 석재 기단(Foundation plinth)
  ctx.fillStyle = '#4f5d5a';
  ctx.fillRect(drawX - 1, y - 6, w + 2, 7);
  poly(
    ctx,
    [
      [drawX + w, y - 6],
      [drawX + w + depthX, y - 6 - depthY],
      [drawX + w + depthX, y + 1 - depthY],
      [drawX + w, y + 1],
    ],
    '#394543',
  );

  // 정면 벽 & 우측 깊이 벽
  ctx.fillStyle = wall;
  ctx.fillRect(drawX, y - h, w, h - 5);
  poly(
    ctx,
    [
      [drawX + w, y - h],
      [drawX + w + depthX, y - h - depthY],
      [drawX + w + depthX, y - 5 - depthY],
      [drawX + w, y - 5],
    ],
    sideWall,
  );
  // 처마 바로 아래 벽면 그림자
  ctx.fillStyle = '#1e35382e';
  ctx.fillRect(drawX, y - h, w, 5);

  // 입체 굴뚝
  const chimX = drawX + w * 0.68;
  box(ctx, chimX, y - h - 19, 8, 12, 1, sideWall);
  box(ctx, chimX, y - h - 19, 5, 12, 1, wall);
  box(ctx, chimX - 1, y - h - 20, 10, 3, 1, roofEdge);

  // 두께감이 살아있는 2.5D 경사 지붕 (처마 아랫면 두께 + 윗면 지붕)
  poly(
    ctx,
    [
      [drawX - 4, y - h + 3],
      [drawX + depthX - 1, y - h - depthY - 9],
      [drawX + w + depthX + 4, y - h - depthY - 9],
      [drawX + w + 4, y - h + 3],
    ],
    roofEdge,
  );
  poly(
    ctx,
    [
      [drawX - 4, y - h],
      [drawX + depthX - 1, y - h - depthY - 11],
      [drawX + w + depthX + 4, y - h - depthY - 11],
      [drawX + w + 4, y - h],
    ],
    roofTop,
  );
  line(
    ctx,
    [
      [drawX - 3, y - h],
      [drawX + w + 3, y - h],
    ],
    '#e5f0ee66',
    1.5,
  );

  // 깊이감 있는 창틀 + 유리 하이라이트
  for (let row = y - h + 10; row < y - 10; row += 16) {
    for (let col = drawX + 7; col < drawX + w - 9; col += 14) {
      const lit = salt(col + row) > 0.68;
      ctx.fillStyle = '#364f53';
      ctx.fillRect(col - 1, row - 1, 9, 11);
      ctx.fillStyle = lit ? '#fae094' : '#588287';
      ctx.fillRect(col, row, 7, 9);
      ctx.fillStyle = lit ? '#fff6d1' : '#8cb5b8';
      ctx.fillRect(col, row, 7, 2);
    }
  }
}

function paintSky(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, -120, 0, 230);
  sky.addColorStop(0, '#74b2b7');
  sky.addColorStop(0.84, '#d7ece4');
  sky.addColorStop(1, '#89aca2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, -160, WIDTH, 400);
  dot(ctx, 736, 9, 68, '#fcf7df38');
  dot(ctx, 736, 9, 46, '#faf4d8');
  mountain(ctx, -110, 205, 360, 243, '#83a9b4', '#608a99', '#e6f5f1');
  mountain(ctx, 148, 213, 375, 206, '#9dbfc3', '#75a6a9', '#eff8f0');
  mountain(ctx, 378, 202, 394, 252, '#85a8aa', '#668d94', '#eaf7f0');
  mountain(ctx, -110, 251, 300, 177, '#6f989c', '#4e7982', '#e2f2ec');
  mountain(ctx, 629, 235, 280, 183, '#85a9b2', '#668d94', '#e8f6f0');
  mountain(ctx, 760, 231, 423, 247, '#7b9faa', '#52778b', '#ecf6f4');
  // 산맥 하단 원근 안개층으로 원경과 슬로프 정상 분리
  const mist = ctx.createLinearGradient(0, 145, 0, 255);
  mist.addColorStop(0, '#e6f4f000');
  mist.addColorStop(0.65, '#dceee96b');
  mist.addColorStop(1, '#93b5c000');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 145, WIDTH, 110);
}

const GORGE_STREAM_EXIT_X = (() => {
  for (let x = SNOW_GORGE.rightX; x <= WIDTH - 30; x += 2) {
    const cy = gorgeStreamCenterY(x);
    if (x >= trackEdges(cy)[1]) return x;
  }
  return 872;
})();

function fillStreamBand(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  toX: number,
  halfScale: number,
  extraPad: number,
  offsetY: number,
  fill: string,
  step = 10,
): void {
  const topPts: Point[] = [];
  const botPts: Point[] = [];
  for (let x = fromX; x <= toX; x = Math.min(toX, x + step)) {
    const cy = gorgeStreamCenterY(x) + offsetY;
    const hw = gorgeStreamHalfWidth(x) * halfScale + extraPad;
    topPts.push([x, cy - hw]);
    botPts.push([x, cy + hw]);
    if (x === toX) break;
  }
  poly(ctx, topPts.concat(botPts.reverse()), fill);
}

function paintHillsideBrook(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  if (high < 1680 || low > 2040) return;
  for (const [fromX, toX, bankColor] of [
    [-14, SNOW_GORGE.leftX + 6, '#b7ccd0'],
    [GORGE_STREAM_EXIT_X - 6, WIDTH + 14, '#a6b394'],
  ] as const) {
    fillStreamBand(ctx, fromX, toX, 1.0, 5.5, 0, bankColor, 12);
    fillStreamBand(ctx, fromX, toX, 0.96, 0, 0, '#44727c', 12);
    fillStreamBand(ctx, fromX, toX, 0.66, 0, 0, '#69a2ac', 12);
    fillStreamBand(ctx, fromX, toX, 0.34, 0, -1, '#92cad1', 12);
    for (let rx = fromX + 20; rx < toX - 18; rx += 34) {
      const ry = gorgeStreamCenterY(rx) + (salt(rx) - 0.5) * 6;
      line(
        ctx,
        [
          [rx - 8, ry - 1.5],
          [rx + 1, ry - 3],
          [rx + 9, ry + 0.5],
        ],
        '#e8f8f998',
        1.5,
      );
    }
  }
}

function safeBrookPineY(x: number, y: number): number {
  if (y < 1690 || y > 2045) return y;
  const cy = gorgeStreamCenterY(x);
  const clear = gorgeStreamHalfWidth(x) + 12;
  if (Math.abs(y - cy) >= clear) return y;
  return y < cy ? cy - clear : cy + clear + 4;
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
      const reach = 88 + salt(i) * 56;
      // 등고선 단차의 어두운 하단 비탈 두께 면
      poly(
        ctx,
        [
          [edge, y - 58],
          [edge + side * offset, y - 28],
          [edge + side * reach, y + 16],
          [edge + side * 49, y + 48],
          [edge, y + 71],
        ],
        ['#698fa388', '#455f5288', '#50666085'][zone],
      );
      // 등고선 상단 밝은 둔턱 면
      poly(
        ctx,
        [
          [edge, y - 69],
          [edge + side * offset, y - 38],
          [edge + side * reach, y + 5],
          [edge + side * 47, y + 36],
          [edge, y + 61],
        ],
        ['#c6e1e8', '#8da888', '#a8b2a4'][zone],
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
    }
  }
  paintHillsideBrook(ctx, low, high);
  for (let i = firstBand; i * 102 < high + 90; i++) {
    const y = 160 + i * 102;
    const [left, right] = trackEdges(Math.min(y, FUNNEL_START));
    const zone = zoneAt(y);
    for (const side of [-1, 1]) {
      const edge = side < 0 ? left : right;
      if (zone === 2) {
        if (i % 3 !== 0) {
          lodge(ctx, side < 0 ? edge - 53 : edge + 16, y + salt(i * side) * 26, side, i);
        } else {
          pine(ctx, side < 0 ? edge - 44 : edge + 41, y, 0.62, COLORS[zone].forest, false);
        }
      } else {
        const x = side < 0 ? edge - 44 - salt(i * 3) * 12 : edge + 36 + salt(i * 5) * 14;
        pine(
          ctx,
          x,
          safeBrookPineY(x, y + 16),
          0.67 + salt(i * side) * 0.41,
          COLORS[zone].forest,
          zone === 0,
        );
        if (i % 2 || zone === 1) {
          const x2 = x + side * 39;
          pine(
            ctx,
            x2,
            safeBrookPineY(x2, y - 22),
            0.53 + salt(i + side) * 0.36,
            '#52776c',
            zone === 0,
          );
        }
        if (zone === 1) {
          const x3 = x + side * 83;
          pine(ctx, x3, safeBrookPineY(x3, y + 37), 0.74 + salt(i + 7) * 0.41, '#355d4b', false);
        }
      }
    }
  }
}

function courseSide(low: number, high: number, side: 0 | 1, offset = 0, step = 8): Point[] {
  const points: Point[] = [];
  for (let y = low; y < high; y += step) points.push([trackEdges(y)[side] + offset, y]);
  points.push([trackEdges(high)[side] + offset, high]);
  return points;
}

function offsetPoints(points: Point[], dx: number): Point[] {
  return points.map(([x, y]) => [x + dx, y]);
}

function paintSlope(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  const begin = Math.max(173, low);
  const end = Math.min(high, FINISH + 245);
  if (begin >= end) return;
  const left = courseSide(begin, end, 0);
  const right = courseSide(begin, end, 1);
  const rightReversed = [...right].reverse();
  ctx.save();
  // 슬로프 외곽 제방(Embankment) 3단 입체 경사면 & 그림자
  poly(ctx, offsetPoints(left, -28).concat(offsetPoints(rightReversed, 28)), '#2f4b505c');
  poly(ctx, offsetPoints(left, -18).concat(offsetPoints(rightReversed, 18)), '#5e7b7b88');
  poly(ctx, offsetPoints(left, -11).concat(offsetPoints(rightReversed, 11)), '#c6d7d2');
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) {
    ctx.lineTo(left[i][0], left[i][1]);
  }
  for (let i = 0; i < rightReversed.length; i++) {
    ctx.lineTo(rightReversed[i][0], rightReversed[i][1]);
  }
  ctx.closePath();
  ctx.clip();

  const gradient = ctx.createLinearGradient(0, 0, 0, FINISH + 245);
  const stops: [number, string][] = [
    [0, COLORS[0].floor],
    [1640, COLORS[0].floor],
    [2000, COLORS[1].floor],
    [4810, COLORS[1].floor],
    [5190, COLORS[2].floor],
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

  // 산·숲길 고라니 출몰 초원 구간: 야생 풀포기 및 발자국 오솔길 질감
  for (const [meadowFrom, meadowTo] of [
    [1520, 1740],
    [2560, 3510],
    [4480, 4810],
  ] as const) {
    const mStart = Math.max(begin, meadowFrom);
    const mEnd = Math.min(end, meadowTo);
    if (mStart >= mEnd) continue;
    for (let y = Math.ceil(mStart / 46) * 46; y < mEnd; y += 46) {
      const [l, r] = trackEdges(y);
      const span = r - l;
      for (let k = 0; k < 3; k++) {
        const gx = l + 28 + salt(y * 3 + k * 17) * Math.max(40, span - 56);
        const gy = y + salt(y + k * 9) * 30;
        const tuftCol = y < ZONES[1].at ? '#7da39e85' : '#6f8e5d8c';
        line(
          ctx,
          [
            [gx - 4, gy + 2],
            [gx - 6, gy - 4],
          ],
          tuftCol,
          1.5,
        );
        line(
          ctx,
          [
            [gx, gy + 2],
            [gx + 1, gy - 5],
          ],
          tuftCol,
          1.6,
        );
        line(
          ctx,
          [
            [gx + 4, gy + 2],
            [gx + 7, gy - 3],
          ],
          tuftCol,
          1.4,
        );
      }
    }
  }

  if (end > ZONES[2].at) {
    for (
      let y = Math.max(ZONES[2].at + 48, Math.ceil(begin / 74) * 74);
      y + 31 < Math.min(end, FUNNEL_START);
      y += 74
    ) {
      if (
        y + 31 > ROUNDABOUT.y - ROUNDABOUT.outerRadius - 24 &&
        y < ROUNDABOUT.y + ROUNDABOUT.outerRadius + 24
      ) {
        continue;
      }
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

    // 도심 킥라니 공유킥보드 혼잡 대로 구간: 횡단보도 & 퍼스널 모빌리티 주의 다이아몬드 노면 표시
    for (const crosswalkY of [5055, 5535, 6275]) {
      if (crosswalkY + 26 < begin || crosswalkY - 10 > end) continue;
      const [cl, cr] = trackEdges(crosswalkY);
      for (let sx = cl + 18; sx + 14 < cr - 14; sx += 26) {
        box(ctx, sx, crosswalkY - 9, 14, 22, 2, '#f4f2e6c8');
      }
    }
    for (const [blockFrom, blockTo] of [
      [5110, 5310],
      [5585, 6235],
    ] as const) {
      const aveStart = Math.max(begin, blockFrom);
      const aveEnd = Math.min(end, blockTo);
      if (aveStart >= aveEnd) continue;
      for (let y = Math.ceil(aveStart / 148) * 148; y < aveEnd; y += 148) {
        const [al, ar] = trackEdges(y);
        for (const laneX of [al + (ar - al) * 0.25, al + (ar - al) * 0.75]) {
          poly(
            ctx,
            [
              [laneX, y - 13],
              [laneX + 9, y],
              [laneX, y + 13],
              [laneX - 9, y],
            ],
            '#f2dc7888',
          );
          poly(
            ctx,
            [
              [laneX, y - 7],
              [laneX + 4.5, y],
              [laneX, y + 7],
              [laneX - 4.5, y],
            ],
            '#aeb9b5',
          );
        }
      }
    }
  }
  // 트랙 양쪽 벽 안쪽으로 드리워지는 부드러운 내측 입체 음영(Inner rim AO)
  line(ctx, offsetPoints(left, 5), '#36585c29', 10);
  line(ctx, offsetPoints(right, -5), '#36585c22', 10);
  ctx.restore();

  // 3개 구간별 2.5D 입체 가드레일·설벽·연석 및 포스트 기둥
  for (let zone = 0; zone < ZONES.length; zone++) {
    const from = Math.max(begin, ZONES[zone].at);
    const to = Math.min(end, ZONES[zone + 1]?.at ?? FINISH + 245);
    if (from >= to) continue;
    for (const side of [0, 1] as const) {
      const dir = side === 0 ? -1 : 1;
      if (zone === 0) {
        // 설산: 도톰한 3톤 입체 설벽(Snowbank) + 슬라럼 안전 포스트 캡
        line(ctx, courseSide(from, to, side, dir * 4), '#6c95a694', 12);
        line(ctx, courseSide(from, to, side, dir * 2), '#cbe2ea', 9);
        line(ctx, courseSide(from, to, side, 0), '#ffffff', 5.5);
        for (let py = Math.ceil(from / 68) * 68; py < to - 8; py += 68) {
          const px = trackEdges(py)[side] + dir * 2;
          const capCol = Math.floor(py / 68) % 2 === 0 ? '#d8614c' : '#417ca8';
          dot(ctx, px + 1.5, py + 2, 4.2, '#4f738288');
          box(ctx, px - 3, py - 5, 6, 7, 2, capCol);
          dot(ctx, px - 0.8, py - 3.5, 1.4, '#fff6eb99');
        }
      } else if (zone === 1) {
        // 숲길: 수직 목재 두께가 살아있는 통나무 난간 + 말뚝 기둥
        line(ctx, courseSide(from, to, side, dir * 2.5), '#4e3f2f', 10);
        line(ctx, courseSide(from, to, side, 0), '#9b7950', 6.5);
        line(ctx, courseSide(from, to, side, -dir * 1), '#cfa978', 2.2);
        for (let py = Math.ceil(from / 52) * 52; py < to - 8; py += 52) {
          const px = trackEdges(py)[side] + dir * 1.5;
          ellipse(ctx, px + 2, py + 3, 5, 3, '#2b3d3255');
          box(ctx, px - 3.5, py - 6, 7, 9, 2, '#5c4632');
          ellipse(ctx, px, py - 5, 3.2, 2.1, '#c8a271');
        }
      } else {
        // 도심: 바깥 보도블록 단차 + 입체 화강암 연석(수직 암부 + 밝은 상단 면) + 볼라드
        line(ctx, courseSide(from, to, side, dir * 10), '#97a29b', 11);
        line(ctx, courseSide(from, to, side, dir * 2), '#525f5a', 8.5);
        line(ctx, courseSide(from, to, side, 0), '#ecebe0', 4.8);
        for (let py = Math.ceil(from / 64) * 64; py < to - 8; py += 64) {
          if (py >= FUNNEL_START) break;
          const px = trackEdges(py)[side] + dir * 8;
          ellipse(ctx, px + 2, py + 2.5, 4.2, 2.5, '#2b3d3855');
          box(ctx, px - 2.8, py - 7, 5.6, 9, 2, '#3d4d48');
          dot(ctx, px, py - 6, 2.2, '#e8d89c');
        }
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
  fill: string | CanvasGradient,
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

function drawSnowGorge(ctx: CanvasRenderingContext2D, low: number, high: number): void {
  const {
    leftX,
    rightX,
    rampBaseY,
    rampLength,
    cliffBaseY,
    apexX,
    apexY,
    widenFrom,
    mergeY,
    widenTo,
  } = SNOW_GORGE;
  if (high < rampBaseY - 90 || low > widenTo + 30) return;

  const rampRightY = gorgeRampY(rightX);
  const cliffRightMainY = gorgeCliffY(rightX);

  // 1) 우측 계곡 우회 산길 바닥 (저지대 습윤 흙·자갈 노면)
  const detourStart = Math.max(low - 20, widenFrom);
  const detourEnd = Math.min(high + 20, widenTo);
  if (detourStart < detourEnd) {
    const valleySample = (y: number): [number, number] => {
      const [, outerR] = trackEdges(y);
      if (y < apexY) {
        const t = clamp((y - widenFrom) / (apexY - widenFrom), 0, 1);
        return [rightX + (apexX - rightX) * t - 6, outerR];
      }
      if (y <= mergeY) return gorgeDetourEdges(y);
      const [, mainR] = mainTrackEdges(y);
      const fade = clamp((y - mergeY) / (widenTo - mergeY), 0, 1);
      return [mainR - 14 * Math.sin(Math.PI * fade), outerR];
    };
    fillSpan(ctx, detourStart, detourEnd, valleySample, '#a89a7b');
    fillSpan(
      ctx,
      detourStart,
      detourEnd,
      y => {
        const [l, r] = valleySample(y);
        const pad = Math.min(11, (r - l) * 0.14);
        return [l + pad, r - pad];
      },
      '#b6a889',
    );

    // 우회로 바퀴 자국, 자갈 및 본선 합류 유도 노면 화살표
    for (
      let y = Math.max(Math.ceil(detourStart / 20) * 20, widenFrom + 16);
      y < detourEnd - 8;
      y += 20
    ) {
      const [l, r] = valleySample(y);
      const span = r - l;
      if (span < 28) continue;
      const px = l + 14 + salt(y * 3 + 7) * (span - 28);
      ellipse(ctx, px, y, 2.4 + salt(y) * 2.8, 1.7, '#7568506b');
      if (y % 40 === 0 && y >= apexY + 10 && y <= mergeY - 12) {
        const [nl, nr] = valleySample(y + 18);
        line(
          ctx,
          [
            [l + span * 0.48, y],
            [nl + (nr - nl) * 0.48, y + 18],
          ],
          '#86785d54',
          2.2,
        );
      }
    }
    for (const guideY of [mergeY - 58, mergeY - 26, mergeY + 8]) {
      if (guideY < low - 20 || guideY > high + 20) continue;
      const [l, r] = valleySample(guideY);
      const cx = (l + r) / 2;
      line(
        ctx,
        [
          [cx + 9, guideY - 7],
          [cx - 3, guideY + 3],
          [cx + 11, guideY + 5],
        ],
        '#efe8ce9e',
        2.6,
      );
    }
  }

  // 2) 대각선(↘) 해빙 협곡 바닥 & 수직 북벽 절개면 & 해빙 물길
  if (high >= rampBaseY - 8 && low <= apexY + 52) {
    const chasmSouthEastY = apexY + 34;
    const eastRim: Point[] = [];
    for (let y = rampRightY; y <= chasmSouthEastY; y += 12) {
      eastRim.push([trackEdges(y)[1] - 3, y]);
    }
    eastRim.push([trackEdges(chasmSouthEastY)[1] - 3, chasmSouthEastY]);

    const chasmPoly: Point[] = [
      [leftX, rampBaseY],
      [rightX, rampRightY],
      ...eastRim,
      [gorgeDetourEdges(chasmSouthEastY)[0], chasmSouthEastY],
      [apexX, apexY],
      [leftX, cliffBaseY],
    ];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(chasmPoly[0][0], chasmPoly[0][1]);
    for (let i = 1; i < chasmPoly.length; i++) {
      ctx.lineTo(chasmPoly[i][0], chasmPoly[i][1]);
    }
    ctx.closePath();
    ctx.clip();

    const chasmGrad = ctx.createLinearGradient(0, rampBaseY, 120, apexY);
    chasmGrad.addColorStop(0, '#445558');
    chasmGrad.addColorStop(0.45, '#6c7568');
    chasmGrad.addColorStop(1, '#9b8f74');
    ctx.fillStyle = chasmGrad;
    ctx.fillRect(leftX - 8, rampBaseY - 4, WIDTH - leftX + 12, apexY - rampBaseY + 20);

    // 점프대 직하방 깊은 협곡 투영 그림자 + 2.5D 북쪽 빙하·암벽 수직 단차(높이 24px)
    const wallDepth = 23;
    poly(
      ctx,
      [
        [leftX, rampBaseY],
        [rightX + 8, rampRightY + 2],
        [rightX + 26, rampRightY + wallDepth + 15],
        [leftX, rampBaseY + wallDepth + 14],
      ],
      '#1a2b306e',
    );
    poly(
      ctx,
      [
        [leftX, rampBaseY],
        [rightX + 4, rampRightY + 1],
        [rightX + 4, rampRightY + wallDepth],
        [leftX, rampBaseY + wallDepth],
      ],
      '#2c3f46',
    );
    poly(
      ctx,
      [
        [leftX, rampBaseY],
        [rightX + 4, rampRightY + 1],
        [rightX + 4, rampRightY + 9],
        [leftX, rampBaseY + 9],
      ],
      '#46636d',
    );
    // 북벽 암반 절리 & 고드름 해빙 줄기
    for (let sx = leftX + 22; sx < rightX - 10; sx += 34) {
      const sy = gorgeRampY(sx);
      const icicleH = 8 + salt(sx) * 9;
      poly(
        ctx,
        [
          [sx - 3, sy + 1],
          [sx + 3, sy + 2],
          [sx, sy + icicleH],
        ],
        '#cbe8efbf',
      );
      line(
        ctx,
        [
          [sx + 13, sy + 5],
          [sx + 11, sy + wallDepth - 2],
        ],
        '#1d2c3199',
        1.6,
      );
    }

    // 자연스럽게 굽이치며 왼쪽 산기슭에서 오른쪽 숲으로 흘러가는 해빙 급류 시냇물 바닥 & 자갈 물가
    const streamToX = GORGE_STREAM_EXIT_X + 6;
    fillStreamBand(ctx, leftX - 4, streamToX, 1.0, 7.5, 0, '#786f589c', 9);
    fillStreamBand(ctx, leftX - 4, streamToX, 1.0, 3.5, 0, '#cfc7a6', 9);
    fillStreamBand(ctx, leftX - 4, streamToX, 0.98, 0, 0, '#416f7a', 9);
    fillStreamBand(ctx, leftX - 4, streamToX, 0.72, 0, 0.5, '#649ea8', 9);
    fillStreamBand(ctx, leftX - 4, streamToX, 0.4, 0, -1.2, '#8fc9d1', 9);

    // 물가 양안의 자연 자갈·이끼 바위 디테일 (직선 테이프 느낌을 없애는 유기적 수변)
    for (let px = leftX + 16; px < streamToX - 18; px += 23) {
      const cy = gorgeStreamCenterY(px);
      const hw = gorgeStreamHalfWidth(px);
      const side = Math.floor(px / 23) % 2 === 0 ? -1 : 1;
      const py = cy + side * (hw + 1.5 + salt(px) * 3.5);
      const rx = 2.4 + salt(px + 3) * 3.4;
      const ry = 1.6 + salt(px + 9) * 1.8;
      ellipse(ctx, px + 0.8, py + 1, rx, ry, '#2d413e54');
      ellipse(ctx, px, py, rx, ry, side < 0 ? '#8c9282' : '#afa88d');
    }

    // 협곡 좌측 암벽: 시냇물이 쏟아져 들어오는 바위 협곡 유입구(Cleft)를 열어 둠
    const inletY = gorgeStreamCenterY(leftX);
    const inletHW = gorgeStreamHalfWidth(leftX);
    for (const [segTop, segBot] of [
      [rampBaseY - 2, inletY - inletHW - 2],
      [inletY + inletHW + 2, cliffBaseY + 2],
    ] as const) {
      if (segBot <= segTop) continue;
      poly(
        ctx,
        [
          [leftX - 6, segTop],
          [leftX + 9, segTop + 4],
          [leftX + 9, segBot - 2],
          [leftX - 6, segBot],
        ],
        '#464d49',
      );
      line(
        ctx,
        [
          [leftX, segTop],
          [leftX, segBot],
        ],
        '#7d8478',
        3.5,
      );
    }
    ctx.restore();

    // 좌측 설벽·제방 위로 산기슭 시냇물이 끊김 없이 협곡 유입구로 쏟아져 들어오도록 연결
    fillStreamBand(ctx, leftX - 32, leftX + 10, 1.0, 3.2, 0, '#b9cdd0', 8);
    fillStreamBand(ctx, leftX - 32, leftX + 10, 0.96, 0, 0, '#42707a', 8);
    fillStreamBand(ctx, leftX - 32, leftX + 10, 0.68, 0, 0.4, '#659fa9', 8);
    fillStreamBand(ctx, leftX - 32, leftX + 10, 0.36, 0, -1, '#90cad2', 8);
    for (const dir of [-1, 1]) {
      const by = inletY + dir * (inletHW + 3);
      ellipse(ctx, leftX + 2, by + 1.5, 8.5, 6, '#27383866');
      ellipse(ctx, leftX + 1, by, 7.5, 5.2, '#5a635c');
      ellipse(ctx, leftX, by - 1, 4.8, 3.1, '#8d9689');
    }
    ellipse(ctx, leftX + 6, inletY, 7.5, inletHW * 0.72, '#c8f0f4ad');

    // 우측 외곽 제방(paintSlope) 위로 시냇물을 이어 준 뒤 그 위에 통나무 교량(목재 암거 다리) 배치
    fillStreamBand(
      ctx,
      GORGE_STREAM_EXIT_X - 6,
      GORGE_STREAM_EXIT_X + 34,
      1.0,
      4.5,
      0,
      '#a6b394',
      8,
    );
    fillStreamBand(
      ctx,
      GORGE_STREAM_EXIT_X - 6,
      GORGE_STREAM_EXIT_X + 34,
      0.96,
      0,
      0,
      '#44727c',
      8,
    );
    fillStreamBand(
      ctx,
      GORGE_STREAM_EXIT_X - 6,
      GORGE_STREAM_EXIT_X + 34,
      0.66,
      0,
      0,
      '#69a2ac',
      8,
    );
    fillStreamBand(
      ctx,
      GORGE_STREAM_EXIT_X - 6,
      GORGE_STREAM_EXIT_X + 34,
      0.34,
      0,
      -1,
      '#92cad1',
      8,
    );

    const exitY = gorgeStreamCenterY(GORGE_STREAM_EXIT_X);
    const exitHW = gorgeStreamHalfWidth(GORGE_STREAM_EXIT_X);
    const topBridgeY = exitY - exitHW - 5;
    const botBridgeY = exitY + exitHW + 5;
    const topBridgeX = trackEdges(topBridgeY)[1];
    const botBridgeX = trackEdges(botBridgeY)[1];
    line(
      ctx,
      [
        [topBridgeX + 2, topBridgeY + 2],
        [botBridgeX + 2, botBridgeY + 2],
      ],
      '#1d2e2b70',
      14,
    );
    line(
      ctx,
      [
        [topBridgeX, topBridgeY],
        [botBridgeX, botBridgeY],
      ],
      '#4f3e2d',
      12,
    );
    line(
      ctx,
      [
        [topBridgeX, topBridgeY],
        [botBridgeX, botBridgeY],
      ],
      '#a68256',
      7.5,
    );
    for (const [ax, ay] of [
      [topBridgeX, topBridgeY],
      [botBridgeX, botBridgeY],
    ]) {
      box(ctx, ax - 5, ay - 5, 10, 10, 2.5, '#595246');
      dot(ctx, ax, ay - 1, 3.2, '#b5ad96');
    }
  }

  // 3) 본선 고원과 우측 저지대 우회로 사이의 2.5D 암벽 단차 분리대 (cliffRightMainY ~ mergeY)
  const divStart = Math.max(low - 20, cliffRightMainY);
  const divEnd = Math.min(high + 20, mergeY);
  if (divStart < divEnd) {
    const dividerOuterAt = (y: number): number => {
      if (y < apexY) {
        const t = clamp((y - cliffRightMainY) / Math.max(0.1, apexY - cliffRightMainY), 0, 1);
        return rightX + (apexX - rightX) * t;
      }
      return gorgeDetourEdges(y)[0];
    };
    // 저지대 우회로 위로 드리워지는 고원 절벽 그림자
    fillSpan(
      ctx,
      divStart,
      divEnd,
      y => {
        const [, mainR] = mainTrackEdges(y);
        const detourL = dividerOuterAt(y);
        return [mainR + 4, detourL + 9];
      },
      '#24332c5c',
    );
    fillSpan(ctx, divStart, divEnd, y => [mainTrackEdges(y)[1], dividerOuterAt(y)], '#4a4438');
    fillSpan(
      ctx,
      divStart,
      divEnd,
      y => {
        const [, mainR] = mainTrackEdges(y);
        const detourL = dividerOuterAt(y);
        return [mainR, mainR + (detourL - mainR) * 0.62];
      },
      '#736b58',
    );
    const [divInner, divOuter] = spanPoints(divStart, divEnd, y => [
      mainTrackEdges(y)[1],
      dividerOuterAt(y),
    ]);
    line(ctx, divOuter, '#383329', 2.8);
    // 본선 고원 우측 가장자리 통나무 안전 난간 (대각선 남벽 끝단에서 끊김 없이 이어짐)
    line(ctx, divInner, '#4e3f2f', 8);
    line(ctx, divInner, '#9b7950', 5);
    line(ctx, divInner, '#d4af7d', 1.8);
    for (let py = Math.ceil((divStart + 6) / 46) * 46; py < divEnd - 8; py += 46) {
      const px = mainTrackEdges(py)[1];
      box(ctx, px - 3.5, py - 5, 7, 8, 2, '#5c4632');
      ellipse(ctx, px, py - 4, 3, 2, '#cfa774');
    }
  }
  if (mergeY >= low - 12 && mergeY <= high + 12) {
    const [, mergeX] = mainTrackEdges(mergeY);
    ellipse(ctx, mergeX + 2, mergeY + 2, 7, 5, '#2b3a325c');
    dot(ctx, mergeX, mergeY, 5.5, '#595141');
    dot(ctx, mergeX - 1, mergeY - 1, 3.2, '#a3987d');
  }

  // 4) 건너편 대각선(↘) 착지 고원 절벽 옹벽 (추락 개모차를 우회로로 유도하는 핵심 대각선 벽)
  if (high >= cliffBaseY - 16 && low <= apexY + 24) {
    line(
      ctx,
      [
        [leftX + 1, cliffBaseY - 3],
        [apexX + 2, apexY - 3],
      ],
      '#1e2d2b7a',
      11,
    );
    line(
      ctx,
      [
        [leftX, cliffBaseY],
        [apexX, apexY],
      ],
      '#474034',
      9.5,
    );
    line(
      ctx,
      [
        [leftX, cliffBaseY + 1.5],
        [apexX - 1, apexY + 1.5],
      ],
      '#8d836b',
      5,
    );
    line(
      ctx,
      [
        [leftX + 2, cliffBaseY + 2.8],
        [rightX, cliffRightMainY + 2.8],
      ],
      '#dfd8c0',
      2.2,
    );
    // 착지 사면 쿠션 더스트 라인
    for (let lx = leftX + 34; lx < rightX - 24; lx += 54) {
      const ly = gorgeCliffY(lx) + 16;
      line(
        ctx,
        [
          [lx - 8, ly],
          [lx, ly + 7],
          [lx + 8, ly],
        ],
        '#8f8a7078',
        2.2,
      );
    }
  }

  // 5) 설산 끝자락 대각선 2.5D 목재·설판 스키 점프대 (gorgeRampY(x) - rampLength ~ gorgeRampY(x))
  if (high >= rampBaseY - 85 && low <= rampRightY + 26) {
    // 점프대 진입 전 설면 가속 유도 쉐브론 마킹
    for (const laneRatio of [0.24, 0.5, 0.76]) {
      const ax = leftX + (rightX - leftX) * laneRatio;
      const ay = gorgeRampY(ax) - rampLength - 24;
      for (const dy of [-13, 0]) {
        line(
          ctx,
          [
            [ax - 11, ay + dy - 5],
            [ax, ay + dy + 4],
            [ax + 11, ay + dy - 5],
          ],
          '#4a8ba396',
          2.8,
        );
      }
    }

    // 점프대 리프 하부 목재 트러스 기둥 (북벽 위로 돌출된 캔틸레버 구조물)
    for (let tx = leftX + 22; tx <= rightX - 18; tx += 46) {
      const ty = gorgeRampY(tx);
      box(ctx, tx - 4, ty - 1, 8, 13, 1.5, '#3b2c20');
      box(ctx, tx - 3, ty - 1, 4, 11, 1, '#6f533b');
    }

    const deckL = leftX + 3;
    const deckR = rightX - 3;
    const deckTopL = gorgeRampY(deckL) - rampLength;
    const deckTopR = gorgeRampY(deckR) - rampLength;
    const deckBotL = gorgeRampY(deckL);
    const deckBotR = gorgeRampY(deckR);

    // 점프대 목재 프레임 테두리
    poly(
      ctx,
      [
        [deckL - 2, deckTopL - 1],
        [deckR + 2, deckTopR - 1],
        [deckR + 2, deckBotR + 4],
        [deckL - 2, deckBotL + 4],
      ],
      '#3a2d22',
    );
    // 점프대 경사 설판 데크 (도약 끝단으로 갈수록 밝게 솟아오르는 2.5D 명암)
    const rampGrad = ctx.createLinearGradient(0, deckTopL, 0, deckBotR);
    rampGrad.addColorStop(0, '#c3dfe7');
    rampGrad.addColorStop(0.68, '#eaf7fa');
    rampGrad.addColorStop(1, '#ffffff');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(deckL, deckTopL);
    ctx.lineTo(deckR, deckTopR);
    ctx.lineTo(deckR, deckBotR + 1);
    ctx.lineTo(deckL, deckBotL + 1);
    ctx.closePath();
    ctx.fillStyle = rampGrad;
    ctx.fill();
    ctx.clip();

    // 스키 점프 트랙 세로 그루브 & 도약 끝단 오렌지·골드 세이프티 스트라이프
    for (let gx = deckL + 22; gx < deckR - 14; gx += 28) {
      const gy = gorgeRampY(gx);
      line(
        ctx,
        [
          [gx, gy - rampLength + 2],
          [gx, gy - 8],
        ],
        '#8db8c775',
        1.6,
      );
    }
    poly(
      ctx,
      [
        [deckL - 4, deckBotL - 9],
        [deckR + 4, deckBotR - 9],
        [deckR + 4, deckBotR + 2],
        [deckL - 4, deckBotL + 2],
      ],
      '#cf5b47',
    );
    for (let sx = deckL + 6; sx < deckR + 16; sx += 26) {
      const sy = gorgeRampY(sx);
      poly(
        ctx,
        [
          [sx, sy - 9],
          [sx + 12, sy - 9 + 12 * SNOW_GORGE.slope],
          [sx + 5, sy + 2 + 5 * SNOW_GORGE.slope],
          [sx - 7, sy + 2 - 7 * SNOW_GORGE.slope],
        ],
        '#f6cf57',
      );
    }
    ctx.restore();

    // 도약 리프 하이라이트 엣지 및 양끝 스키 점프 기문 깃발
    line(
      ctx,
      [
        [deckL, deckBotL + 1.5],
        [deckR, deckBotR + 1.5],
      ],
      '#fffef5',
      2.4,
    );
    for (const [fx, fy, col, shade] of [
      [leftX + 6, rampBaseY, '#cf5b47', '#963828'],
      [rightX - 6, rampRightY, '#3c75a1', '#254f72'],
    ] as const) {
      ellipse(ctx, fx + 2, fy + 2, 6, 3.5, '#243a4052');
      line(
        ctx,
        [
          [fx, fy],
          [fx - 2, fy - 28],
        ],
        '#364b54',
        3.2,
      );
      poly(
        ctx,
        [
          [fx - 2, fy - 27],
          [fx + 17, fy - 24],
          [fx + 11, fy - 19],
          [fx + 16, fy - 14],
          [fx - 1, fy - 16],
        ],
        shade,
      );
      poly(
        ctx,
        [
          [fx - 2.5, fy - 28.5],
          [fx + 16, fy - 25.5],
          [fx + 10, fy - 20.5],
          [fx + 15, fy - 15.5],
          [fx - 1.5, fy - 17.5],
        ],
        col,
      );
    }
  }
}

function drawGorgeStreamFlow(
  ctx: CanvasRenderingContext2D,
  low: number,
  high: number,
  time: number,
  phase: number,
): void {
  if (high < SNOW_GORGE.rampBaseY + 12 || low > SNOW_GORGE.apexY + 36) return;
  const startX = SNOW_GORGE.leftX + 3;
  const endX = GORGE_STREAM_EXIT_X - 10;
  const spanX = Math.max(1, endX - startX);
  const flow = fordFlow(time, phase);

  // 좌측 바위 협곡 유입구 실시간 물보라 거품
  const inletY = gorgeStreamCenterY(SNOW_GORGE.leftX + 4);
  const inletHW = gorgeStreamHalfWidth(SNOW_GORGE.leftX);
  for (let k = 0; k < 4; k++) {
    const pulse = (time * 2.1 + k * 0.25) % 1;
    const fx = SNOW_GORGE.leftX + 4 + pulse * 18;
    const fy = inletY + (k % 2 === 0 ? -1 : 1) * (2.5 + salt(k * 9) * (inletHW * 0.45));
    ellipse(ctx, fx, fy, (4.5 - pulse * 2.2) * flow, 2.2 - pulse * 0.8, '#effcfdc4');
  }

  // 왼쪽 -> 오른쪽(+x, +y)으로 빠르게 흘러가는 실시간 물살 파문 & 포말 리본
  const laneOffsets = [-0.46, -0.14, 0.2, 0.5];
  for (let laneIdx = 0; laneIdx < laneOffsets.length; laneIdx++) {
    const laneRatio = laneOffsets[laneIdx];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const progress =
        (i / count +
          salt(laneIdx * 13 + i * 7) * 0.08 +
          time * (0.42 + (1 - Math.abs(laneRatio)) * 0.16)) %
        1;
      const x = startX + progress * spanX;
      const cy = gorgeStreamCenterY(x);
      if (cy < low - 16 || cy > high + 16) continue;
      const hw = gorgeStreamHalfWidth(x);
      const y = cy + laneRatio * hw * 0.92;
      const nextX = x + (13 + salt(i + laneIdx * 5) * 11) * flow;
      const midX = (x + nextX) * 0.5;
      const nextY = gorgeStreamCenterY(nextX) + laneRatio * gorgeStreamHalfWidth(nextX) * 0.92;
      const arch = (laneIdx % 2 === 0 ? -1.5 : 1.5) * flow;
      const edgeFade = Math.min(1, progress * 8, (1 - progress) * 8);
      ctx.globalAlpha = edgeFade;
      line(
        ctx,
        [
          [x, y],
          [midX, (y + nextY) * 0.5 + arch],
          [nextX, nextY],
        ],
        Math.abs(laneRatio) < 0.25 ? '#eefcfdcf' : '#cdeff39e',
        Math.abs(laneRatio) < 0.25 ? 2.0 : 1.45,
      );
    }
  }
  ctx.globalAlpha = 1;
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
  // 협곡 암벽 수직 절벽 단차 (강물이 아래쪽 깊은 골짜기에 흐르는 입체 고도차 표현)
  fillSpan(ctx, start, end, river, '#4b4539');
  fillSpan(
    ctx,
    start,
    end,
    y => {
      const [l, r] = river(y);
      const bank = Math.min(10, (r - l) * 0.14);
      return [l + bank, r - bank];
    },
    '#39656e',
  );
  fillSpan(
    ctx,
    start,
    end,
    y => {
      const [l, r] = river(y);
      const inset = Math.min(18, (r - l) * 0.22);
      return [l + inset, r - inset];
    },
    '#78aeb6',
  );
  const [cliffLeft, cliffRight] = spanPoints(start, end, river);
  line(ctx, cliffLeft, '#6d624f', 3.5);
  line(ctx, cliffRight, '#8c8067', 3.5);

  // 강물 위로 떨어지는 깊은 나무다리 그림자 & 하부 목재 거더 두께
  fillSpan(
    ctx,
    start,
    end,
    y => {
      const [l, r] = bridge(y);
      return [l + 7, r + 11];
    },
    '#1c3c425e',
  );
  fillSpan(
    ctx,
    start,
    end,
    y => {
      const [l, r] = bridge(y);
      return [l - 1, r + 4];
    },
    '#664d34',
  );
  fillSpan(ctx, start, end, bridge, '#b58f60');

  const [railLeft, railRight] = spanPoints(start, end, bridge);
  for (const rail of [railLeft, railRight]) {
    line(ctx, rail, '#493b2a', 8);
    line(ctx, rail, '#9e7a4e', 4.5);
    line(ctx, rail, '#e0c28b', 1.8);
  }
  for (let y = split.from + 17; y < split.to - 10; y += 16) {
    if (y < start - 15 || y > end + 15) continue;
    const [l, r] = bridge(y);
    line(
      ctx,
      [
        [l + 5, y],
        [r - 5, y],
      ],
      '#6d553c78',
      1.6,
    );
    line(
      ctx,
      [
        [l + 5, y + 1.5],
        [r - 5, y + 1.5],
      ],
      '#d9ba8652',
      1.1,
    );
    if (y % 3 === 0) {
      for (const x of [l, r]) {
        box(ctx, x - 4, y - 7, 8, 13, 2, '#4a3b2a');
        box(ctx, x - 3, y - 8, 6, 4, 1.5, '#dfb980');
      }
    }
    const [shoreA, shoreB] = river(y);
    const wave = (shoreB - shoreA) * 0.14;
    const center = shoreA + (shoreB - shoreA) * (0.31 + 0.34 * salt(y));
    if (wave > 6) {
      line(
        ctx,
        [
          [center - wave, y],
          [center, y + 2],
          [center + wave, y],
        ],
        '#d6ece89c',
        1.9,
      );
    }
    const [near, far] = dirt(y);
    const x = near + (far - near) * (0.2 + 0.65 * salt(y + 67));
    ellipse(ctx, x, y, 2.5 + salt(y + 1) * 3, 1.9, '#7d775f59');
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
  // 중앙 공사 구역 입체 굴착 단차
  fillSpan(ctx, start, end, work, '#5c5a4b');
  fillSpan(
    ctx,
    start,
    end,
    y => {
      const [l, r] = work(y);
      const inset = Math.min(6, (r - l) * 0.1);
      return [l + inset, r - inset];
    },
    '#827f69',
  );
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
        // 입체 자재 팔레트/콘크리트 블록 더미 (그림자 + 옆면 두께 + 윗면)
        box(ctx, center - 17, y - 4, 38, 16, 3, '#2d38335c');
        box(ctx, center - 18, y - 6, 36, 15, 3, '#46524b');
        box(ctx, center - 16, y - 11, 31, 13, 3, '#b8b094');
        box(ctx, center - 12, y - 15, 22, 8, 2, '#d1c8aa');
      }
    }
  }
  if (end >= split.ramp - 54 && start <= split.ditchTo + 32) {
    // 도로 굴착 비포장 파쇄 노반 + 바퀴 빗물 웅덩이 + 임시 철제 복공판 구간
    const cutTop = split.ditchFrom;
    const cutBot = split.ditchTo;
    const cutInset = (y: number): [number, number] => {
      const [l, r] = rampRoad(y);
      return [l + 2.5, r - 2.5];
    };

    // 굴착 구간 아래쪽 아스팔트로 이어지는 진흙·모래 타이어 흔적
    for (const trackRatio of [0.32, 0.68]) {
      const rutPts: Point[] = [];
      for (let ry = cutBot + 1; ry <= cutBot + 24; ry += 6) {
        const [rl, rr] = cutInset(ry);
        rutPts.push([rl + (rr - rl) * trackRatio, ry]);
      }
      line(ctx, rutPts, '#82765f4a', 5.5);
    }

    // 아스팔트 절단부 외곽 타르 실링(Cold-patch) 테두리
    fillSpan(
      ctx,
      cutTop - 2,
      cutBot + 2.5,
      y => {
        const [l, r] = rampRoad(y);
        return [l + 1.5, r - 1.5];
      },
      '#28302f',
    );

    const [cutLeftPts, cutRightPts] = spanPoints(cutTop, cutBot, cutInset, 4);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cutLeftPts[0][0], cutLeftPts[0][1]);
    for (const pt of cutLeftPts.slice(1).concat([...cutRightPts].reverse())) {
      ctx.lineTo(pt[0], pt[1]);
    }
    ctx.closePath();
    ctx.clip();

    const cutMinX = Math.min(...cutLeftPts.map(([x]) => x)) - 20;
    const cutMaxX = Math.max(...cutRightPts.map(([x]) => x)) + 20;

    // 1) 파쇄 자갈·모래 굴착 노반 베이스
    const bedGrad = ctx.createLinearGradient(0, cutTop, 0, cutBot);
    bedGrad.addColorStop(0, '#625746');
    bedGrad.addColorStop(0.18, '#7d705a');
    bedGrad.addColorStop(0.85, '#887a63');
    bedGrad.addColorStop(1, '#6c614e');
    ctx.fillStyle = bedGrad;
    ctx.fillRect(cutMinX, cutTop - 2, cutMaxX - cutMinX, cutBot - cutTop + 4);

    // 아스팔트 절삭기 세로 홈(Milling grooves) 및 자갈 알갱이 질감
    for (let y = cutTop + 6; y < cutBot - 3; y += 7) {
      const [l, r] = cutInset(y);
      const span = r - l;
      for (let k = 0; k < 5; k++) {
        const px = l + 8 + salt(y * 7 + k * 13) * Math.max(16, span - 16);
        const py = y + (salt(y + k * 5) - 0.5) * 4;
        ellipse(
          ctx,
          px,
          py,
          1.8 + salt(px) * 2.1,
          1.2 + salt(py) * 1.1,
          k % 2 === 0 ? '#a6998088' : '#5248387a',
        );
      }
    }
    for (const ratio of [0.14, 0.26, 0.42, 0.58, 0.74, 0.87]) {
      const groove: Point[] = [];
      for (let gy = cutTop + 3; gy <= cutBot - 2; gy += 10) {
        const [gl, gr] = cutInset(gy);
        groove.push([gl + (gr - gl) * ratio, gy]);
      }
      line(ctx, groove, '#574c3b48', 1.4);
    }

    // 2) 우측 바퀴 패임 자리에 고인 자연스러운 흙탕물·빗물 웅덩이
    const puddleY = cutTop + (cutBot - cutTop) * 0.56;
    const [pLeft, pRight] = cutInset(puddleY);
    const puddleX = pLeft + (pRight - pLeft) * 0.73;
    const puddleRx = Math.min(31, (pRight - pLeft) * 0.21);
    ellipse(ctx, puddleX, puddleY + 1, puddleRx + 6, 17.5, '#594e3d9e');
    ellipse(ctx, puddleX - 1, puddleY, puddleRx + 1.5, 14, '#3d5558');
    ellipse(ctx, puddleX + 1, puddleY - 0.5, puddleRx - 3, 10.5, '#5b8187');
    ellipse(ctx, puddleX - 4, puddleY - 3, puddleRx * 0.48, 4.2, '#9ec4c978');
    line(
      ctx,
      [
        [puddleX - puddleRx * 0.42, puddleY - 3.5],
        [puddleX + puddleRx * 0.16, puddleY - 4.5],
      ],
      '#dff4f596',
      1.6,
    );

    // 3) 상단 아스팔트 수직 절단 단차 벽(2.5D 깊이감) & 하단 경사 복귀턱
    fillSpan(ctx, cutTop - 1, cutTop + 5.5, cutInset, '#2f3836');
    fillSpan(ctx, cutTop + 5.5, cutTop + 10, cutInset, '#18201e54');
    fillSpan(ctx, cutBot - 3.5, cutBot + 1, cutInset, '#46504e');
    ctx.restore();

    // 절단선 상·하단 밝은 콘크리트/아스팔트 절삭 엣지 라인
    const [topEdgeL, topEdgeR] = cutInset(cutTop);
    line(
      ctx,
      [
        [topEdgeL, cutTop],
        [topEdgeR, cutTop],
      ],
      '#bac5c275',
      1.6,
    );
    const [botEdgeL, botEdgeR] = cutInset(cutBot);
    line(
      ctx,
      [
        [botEdgeL, cutBot],
        [botEdgeR, cutBot],
      ],
      '#c3cecb80',
      1.8,
    );

    // 4) 굴착 구간 좌반부를 덮어 연결한 임시 철제 복공판(Steel Trench Plates) 2매
    for (const [r0, r1] of [
      [0.08, 0.29],
      [0.305, 0.515],
    ] as const) {
      const plateTop = cutTop - 3;
      const plateBot = cutBot + 3;
      const [tl, tr] = cutInset(plateTop);
      const [bl, br] = cutInset(plateBot);
      const pTL: Point = [tl + (tr - tl) * r0, plateTop];
      const pTR: Point = [tl + (tr - tl) * r1, plateTop];
      const pBR: Point = [bl + (br - bl) * r1, plateBot];
      const pBL: Point = [bl + (br - bl) * r0, plateBot];

      // 복공판 지면 그림자 & 두꺼운 강판 옆면 베벨
      poly(
        ctx,
        [
          [pTL[0] + 2, pTL[1] + 2.5],
          [pTR[0] + 2.5, pTR[1] + 2.5],
          [pBR[0] + 2.5, pBR[1] + 2.5],
          [pBL[0] + 2, pBL[1] + 2.5],
        ],
        '#1a222170',
      );
      poly(
        ctx,
        [
          [pTL[0] - 0.8, pTL[1] - 0.5],
          [pTR[0] + 0.8, pTR[1] - 0.5],
          [pBR[0] + 0.8, pBR[1] + 1.5],
          [pBL[0] - 0.8, pBL[1] + 1.5],
        ],
        '#2f393c',
      );
      // 복공판 상판 스틸 면
      poly(ctx, [pTL, pTR, pBR, pBL], '#627176');
      poly(
        ctx,
        [
          [pTL[0] + 1.5, pTL[1] + 1.5],
          [pTR[0] - 1.5, pTR[1] + 1.5],
          [(pTR[0] + pBR[0]) / 2 - 1.5, (plateTop + plateBot) / 2],
          [(pTL[0] + pBL[0]) / 2 + 1.5, (plateTop + plateBot) / 2],
        ],
        '#6e7e84',
      );
      // 미끄럼 방지 체크무늬 사선 리브 & 네 모서리 인양 볼트 홀
      for (const frac of [0.24, 0.5, 0.76]) {
        const sy = plateTop + (plateBot - plateTop) * frac;
        const sxL = pTL[0] + (pBL[0] - pTL[0]) * frac + 4;
        const sxR = pTR[0] + (pBR[0] - pTR[0]) * frac - 4;
        line(
          ctx,
          [
            [sxL, sy - 2],
            [sxR, sy + 2],
          ],
          '#8b9ca25c',
          1.3,
        );
      }
      for (const [cornerX, cornerY] of [
        [pTL[0] + 4.5, pTL[1] + 4.5],
        [pTR[0] - 4.5, pTR[1] + 4.5],
        [pBR[0] - 4.5, pBR[1] - 4.5],
        [pBL[0] + 4.5, pBL[1] - 4.5],
      ]) {
        dot(ctx, cornerX, cornerY, 1.7, '#293235');
        dot(ctx, cornerX - 0.4, cornerY - 0.4, 0.8, '#a6b7bd');
      }
    }

    // 도심형 2.5D 볼록 과속방지턱 (도로 곡률에 맞춰 좌우 연석 안쪽으로 정확히 클리핑된 노란·검정 사선 허프)
    const bumpTop = split.ramp - 22;
    const bumpBot = split.ramp + 4;
    const bumpInset = (y: number): [number, number] => {
      const [l, r] = rampRoad(y);
      return [l + 3, r - 3];
    };

    // 방지턱 하단 아스팔트 접지 그림자 및 고무 베이스 테두리
    fillSpan(
      ctx,
      bumpBot - 1,
      bumpBot + 7,
      y => {
        const [l, r] = rampRoad(y);
        return [l + 2, r - 2];
      },
      '#1e2e2d66',
    );
    fillSpan(
      ctx,
      bumpTop - 1.5,
      bumpBot + 1.5,
      y => {
        const [l, r] = rampRoad(y);
        return [l + 1.5, r - 1.5];
      },
      '#232b2a',
    );

    const [bumpLeftPts, bumpRightPts] = spanPoints(bumpTop, bumpBot, bumpInset, 3);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bumpLeftPts[0][0], bumpLeftPts[0][1]);
    for (const pt of bumpLeftPts.slice(1).concat([...bumpRightPts].reverse())) {
      ctx.lineTo(pt[0], pt[1]);
    }
    ctx.closePath();
    ctx.clip();

    // 어두운 아스팔트·고무 본체 바탕
    ctx.fillStyle = '#2b3433';
    const minX = Math.min(...bumpLeftPts.map(([x]) => x)) - 30;
    const maxX = Math.max(...bumpRightPts.map(([x]) => x)) + 30;
    ctx.fillRect(minX, bumpTop - 4, maxX - minX, bumpBot - bumpTop + 8);

    // 한국 도심 표준 노란색·검정색 사선 반사 줄무늬
    const stripeW = 13;
    const stripeStep = 26;
    const slant = 12;
    ctx.fillStyle = '#f2c12e';
    for (let sx = Math.floor(minX / stripeStep) * stripeStep; sx < maxX + 24; sx += stripeStep) {
      ctx.beginPath();
      ctx.moveTo(sx, bumpTop - 2);
      ctx.lineTo(sx + stripeW, bumpTop - 2);
      ctx.lineTo(sx + stripeW - slant, bumpBot + 2);
      ctx.lineTo(sx - slant, bumpBot + 2);
      ctx.closePath();
      ctx.fill();
    }

    // 둥글게 솟은 원통형 방지턱 입체 명암 (상단 빛 반사 능선 -> 하단 수직 두께 음영)
    const humpShade = ctx.createLinearGradient(0, bumpTop, 0, bumpBot);
    humpShade.addColorStop(0, '#ffffff38');
    humpShade.addColorStop(0.32, '#fff9d842');
    humpShade.addColorStop(0.55, '#00000000');
    humpShade.addColorStop(0.82, '#141e1d4a');
    humpShade.addColorStop(1, '#10181778');
    ctx.fillStyle = humpShade;
    ctx.fillRect(minX, bumpTop - 2, maxX - minX, bumpBot - bumpTop + 4);

    // 방지턱 정상부(Crest) 하이라이트 라인
    const crestY = bumpTop + 8.5;
    const [crestL, crestR] = bumpInset(crestY);
    line(
      ctx,
      [
        [crestL, crestY],
        [crestR, crestY],
      ],
      '#fffbe070',
      2.2,
    );
    ctx.restore();

    // 방지턱 고정 볼트·반사 표지병 디테일 (해당 y의 실제 도로 폭 내부에만 정렬)
    const studY = bumpTop + 13;
    const [studL, studR] = bumpInset(studY);
    for (const ratio of [0.18, 0.39, 0.61, 0.82]) {
      const sx = studL + (studR - studL) * ratio;
      dot(ctx, sx, studY + 0.8, 2.3, '#1d2524a8');
      dot(ctx, sx, studY, 1.7, '#fff3b0');
    }
  }
  const [fenceA, fenceB] = spanPoints(start, end, work);
  for (const edge of [fenceA, fenceB]) {
    line(ctx, edge, '#514d3f', 6);
    line(ctx, edge, '#e3dab6', 3);
  }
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

  // 슬로프 바닥에 길게 드리워지는 출발 아치 입체 투영 그림자
  for (const x of [left + 5, right - 5]) {
    line(
      ctx,
      [
        [x + 3, 168],
        [x + 18, 179],
      ],
      '#284d523a',
      14,
    );
  }
  box(ctx, left - 2, 170, right - left + 22, 10, 5, '#2b4f5228');

  for (const x of [left + 5, right - 5]) {
    // 기둥 베이스 받침대(Plinth)
    ellipse(ctx, x + 2, 170, 12, 5.5, '#22444066');
    box(ctx, x - 9, 160, 18, 11, 3, '#1e3d38');
    box(ctx, x - 8, 158, 16, 4, 2, '#628c80');

    // 원통형 입체 기둥
    line(
      ctx,
      [
        [x, 164],
        [x, signY - 11],
      ],
      '#1e3f3a',
      13,
    );
    line(
      ctx,
      [
        [x - 2.2, 162],
        [x - 2.2, signY - 6],
      ],
      '#cfe5d5',
      3.2,
    );
    poly(
      ctx,
      [
        [x - 9, 93],
        [x + 27, 85],
        [x + 19, 99],
        [x + 24, 112],
        [x - 9, 115],
      ],
      '#a84836',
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

  // 상단 아치 보드 (하단 3D 두께 베벨 -> 메인 보드 -> 상단 림 하이라이트)
  box(ctx, left - 10, signY - 11, right - left + 20, 46, 8, '#19312b');
  box(ctx, left - 10, signY - 17, right - left + 20, 45, 7, '#2f534b');
  box(ctx, left - 7, signY - 15, right - left + 14, 37, 6, '#274637');
  box(ctx, left + 3, signY - 11, right - left - 6, 29, 4, '#3b6050');
  line(
    ctx,
    [
      [left - 5, signY - 15],
      [right + 5, signY - 15],
    ],
    '#8ab5a06e',
    1.8,
  );
  letter(ctx, 'S U M M I T   S T A R T', center, signY + 4, '#eff9d8', 17, 900);

  line(
    ctx,
    [
      [left, 174],
      [right, 174],
    ],
    '#d0e3df',
    6,
  );
  line(
    ctx,
    [
      [left, 173],
      [right, 173],
    ],
    '#f6fbf8',
    3,
  );
  checker(ctx, START + 23, 18);
  if (!open) {
    // 입체 출발 게이트 바 & 포스트
    line(
      ctx,
      [
        [left + 18, START + 29],
        [right - 18, START + 29],
      ],
      '#2849494a',
      6,
    );
    line(
      ctx,
      [
        [left + 18, START + 25],
        [right - 18, START + 25],
      ],
      '#b84735',
      6.5,
    );
    line(
      ctx,
      [
        [left + 18, START + 23.8],
        [right - 18, START + 23.8],
      ],
      '#f58e76',
      3.5,
    );
    for (const gx of [left + 15, right - 15]) {
      box(ctx, gx - 6, START + 19, 12, 13, 4, '#8f3328');
      dot(ctx, gx, START + 22, 6.5, '#df5c4d');
      dot(ctx, gx - 1.8, START + 20.5, 2, '#ffd0c2');
    }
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
    const guardrailShadow = courseSide(FUNNEL_START, FINISH + 27, side, direction * 10);
    const guardrail = courseSide(FUNNEL_START, FINISH + 27, side, direction * 7);
    line(ctx, guardrailShadow, '#18333080', 21);
    line(ctx, guardrail, '#234643', 19);
    line(ctx, guardrail, '#cfa34e', 13);
    line(ctx, courseSide(FUNNEL_START, FINISH + 27, side, direction * 5.5), '#f5d27d', 5);
    const edgeAt = (y: number): number => trackEdges(y)[side] + direction * 7;
    for (let y = FUNNEL_START + 12; y + 12 < FINISH; y += 33) {
      line(
        ctx,
        [
          [edgeAt(y), y],
          [edgeAt(y + 12), y + 12],
        ],
        '#fff0bd',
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
  checker(ctx, FINISH, 16, 7);
  // 결승 아치 지면 투영 그림자
  box(ctx, center - 49, FINISH + 12, 108, 10, 5, '#1d363242');
  for (const x of [left - 10, right + 10]) {
    ellipse(ctx, x + 2, FINISH + 25, 8, 4, '#1b353066');
    box(ctx, x - 6, FINISH + 17, 12, 9, 2.5, '#1b3631');
    line(
      ctx,
      [
        [x, FINISH + 22],
        [x, FINISH - 36],
      ],
      '#20403a',
      9,
    );
    line(
      ctx,
      [
        [x - 1.8, FINISH + 20],
        [x - 1.8, FINISH - 34],
      ],
      '#7ba89b',
      2.2,
    );
    dot(ctx, x, FINISH + 19, 3, '#f0f8ba');
  }
  // 결승 현수막 하단 3D 두께 베벨 + 상판
  box(ctx, center - 53, FINISH - 46, 106, 28, 5, '#142926');
  box(ctx, center - 53, FINISH - 51, 106, 28, 5, '#203c39');
  box(ctx, center - 49, FINISH - 48, 98, 20, 4, '#dcf676');
  letter(ctx, 'FINISH', center, FINISH - 38, '#233a24', 14, 900);
}

function drawPost(ctx: CanvasRenderingContext2D, item: PegObstacle, zone: number): void {
  const { x, y, radius, color } = item;
  ellipse(ctx, x + 5, y + 5, radius + 5, radius * 0.72, '#2843494a');
  if (zone === 0) {
    // 설산 기문: 입체 눈 둔덕 베이스 + 원통 폴대 + 2톤 휘날리는 기문 깃발
    ellipse(ctx, x, y + 2, radius + 1, radius * 0.58, '#8eb3bd');
    ellipse(ctx, x, y, radius, radius * 0.5, '#e8f6f8');
    line(
      ctx,
      [
        [x, y + 1],
        [x - 4, y - 38],
      ],
      '#3c525c',
      3.8,
    );
    line(
      ctx,
      [
        [x - 0.9, y],
        [x - 4.9, y - 38],
      ],
      '#adc7d1',
      1.3,
    );
    const fill = FLAG_COLORS[color];
    const shade = color === 'coral' ? '#9e3b2b' : '#265378';
    poly(
      ctx,
      [
        [x - 4, y - 36],
        [x + 25, y - 33],
        [x + 16, y - 26],
        [x + 24, y - 18],
        [x - 2, y - 21],
      ],
      shade,
    );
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
        [x - 1, y - 35],
        [x + 17, y - 33],
      ],
      '#fff7e1a8',
      1.5,
    );
    return;
  }
  if (zone === 1) {
    // 숲길 나무 그루터기: 수직 나무껍질 원통 두께 + 뿌리 돌기 + 상단 나이테 절단면
    const h = 9;
    poly(
      ctx,
      [
        [x - radius - 2, y + 3],
        [x - radius, y - h],
        [x + radius, y - h],
        [x + radius + 2, y + 3],
      ],
      '#59432f',
    );
    ellipse(ctx, x, y + 3, radius + 1.5, radius * 0.72, '#59432f');
    poly(
      ctx,
      [
        [x - radius, y + 2],
        [x - radius, y - h],
        [x - 1, y - h],
        [x - 1, y + 3],
      ],
      '#75593f',
    );
    ellipse(ctx, x, y - h, radius, radius * 0.68, '#cfa874');
    ellipse(ctx, x - 0.5, y - h, radius * 0.66, radius * 0.44, '#a67f54');
    ellipse(ctx, x - 0.5, y - h, radius * 0.42, radius * 0.27, '#d5b282');
    return;
  }
  // 도심 라바콘: 두께 있는 고무 베이스 + 좌우 명암이 분리된 입체 원뿔 + 반사띠
  box(ctx, x - radius - 1, y - 2, (radius + 1) * 2, 9, 2.5, '#343e3a');
  box(ctx, x - radius - 1, y - 5, (radius + 1) * 2, 8, 2.5, '#54625b');
  poly(
    ctx,
    [
      [x - radius + 2, y - 1],
      [x - 3, y - 24],
      [x + 3, y - 24],
      [x + radius - 2, y - 1],
    ],
    '#df8452',
  );
  poly(
    ctx,
    [
      [x, y - 24],
      [x + 3, y - 24],
      [x + radius - 2, y - 1],
      [x + 1, y - 1],
    ],
    '#b56137',
  );
  poly(
    ctx,
    [
      [x - 4.3, y - 14],
      [x + 4.3, y - 14],
      [x + 6.2, y - 9],
      [x - 6.2, y - 9],
    ],
    '#f6ebd0',
  );
  ellipse(ctx, x, y - 24, 3, 1.4, '#f5a576');
}

function drawRock(ctx: CanvasRenderingContext2D, item: RockObstacle, zone: number): void {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(item.radius / 30, item.radius / 30);
  ellipse(ctx, 8, 12, 35, 24, '#283d424d');
  if (zone === 2) {
    // 도심 석재 화단: 수직 돌담 하단 두께(Extrusion) + 상단 밝은 테두리 + 볼륨감 있는 관목 돔
    const baseWall: Point[] = [
      [-30, 15],
      [-28, -5],
      [-14, -19],
      [14, -19],
      [29, -3],
      [29, 18],
      [14, 33],
      [-17, 32],
    ];
    poly(ctx, baseWall, '#4c544d');
    const topRim: Point[] = [
      [-28, -12],
      [-14, -26],
      [14, -26],
      [29, -10],
      [29, 12],
      [14, 27],
      [-17, 26],
      [-30, 9],
    ];
    poly(ctx, topRim, '#838c81');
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
      '#e0dfd0',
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
      '#685f48',
    );
    for (const [x, y, r] of [
      [-10, 4, 10],
      [5, -8, 12],
      [11, 7, 9],
      [-10, -8, 7],
    ]) {
      dot(ctx, x + 1.5, y + 3, r, '#354f38');
      dot(ctx, x, y, r, '#517353');
      dot(ctx, x - 2.5, y - 3, r * 0.62, '#7ba16b');
    }
    dot(ctx, -5, 0, 2.3, '#f0b884');
    dot(ctx, 7, -11, 2.3, '#f5d49e');
    dot(ctx, 12, 5, 2, '#f29e8e');
  } else {
    // 설산·숲길 바위: 묵직한 암반 하단 수직 절벽면 + 다면체 암석 능선 분할
    poly(
      ctx,
      [
        [-31, 11],
        [-20, -12],
        [14, -18],
        [30, -2],
        [26, 19],
        [9, 30],
        [-19, 26],
      ],
      zone === 0 ? '#4d6a7a' : '#434239',
    );
    poly(
      ctx,
      [
        [-31, 6],
        [-20, -17],
        [-7, -28],
        [14, -25],
        [30, -8],
        [25, 14],
        [9, 26],
        [-18, 21],
      ],
      zone === 0 ? '#81a3b5' : '#747063',
    );
    poly(
      ctx,
      [
        [-31, 6],
        [-6, 7],
        [8, 1],
        [30, -8],
        [25, 14],
        [9, 26],
        [-18, 21],
      ],
      zone === 0 ? '#607f8f' : '#57584d',
    );
    if (zone === 0) {
      poly(
        ctx,
        [
          [-28, -2],
          [-19, -17],
          [-7, -28],
          [14, -25],
          [26, -12],
          [18, -8],
          [10, -8],
          [-1, 3],
          [-14, -3],
          [-22, 3],
        ],
        '#ffffff',
      );
      poly(
        ctx,
        [
          [-7, -26],
          [14, -25],
          [26, -12],
          [18, -8],
          [10, -8],
          [-1, 3],
          [-6, -9],
        ],
        '#d7ebf1',
      );
    } else {
      poly(
        ctx,
        [
          [-27, 3],
          [-20, -17],
          [-7, -28],
          [14, -25],
          [8, -13],
          [-5, -10],
          [-10, 2],
        ],
        '#949b79',
      );
      line(
        ctx,
        [
          [-14, -9],
          [-4, -5],
          [8, 2],
        ],
        '#4b5145',
        2.2,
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

function drawTruck(ctx: CanvasRenderingContext2D, item: RoadTruckObstacle, time = 0): void {
  const { length, radius, angle } = item;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // 전방 노면 헤드라이트 조사광 & 부감 투영률(SQUASH=0.66)에 맞춘 차체 하부 접지 그림자
  ctx.save();
  ctx.translate(item.x + 2, item.y + 4);
  ctx.rotate(angle);
  poly(
    ctx,
    [
      [length * 0.78 + 4, -12],
      [length * 0.78 + 40, -23],
      [length * 0.78 + 40, 23],
      [length * 0.78 + 4, 12],
    ],
    '#fff6bc30',
  );
  box(
    ctx,
    -(length * 0.76 + radius * 0.7),
    -radius + 1,
    2 * (length * 0.76 + radius * 0.7),
    2 * radius - 1,
    11,
    '#24333066',
  );
  ctx.restore();

  const drewStacked = drawStackedTruck(ctx, item.x, item.y + 4, angle);
  if (drewStacked) {
    // 지붕 경광등 오렌지 발광 글로우 연출
    const pulse = 0.55 + 0.45 * Math.sin(time * 7.5);
    const cabX = item.x + cos * 14;
    const cabY = item.y + sin * 14 * 0.66 - 37;
    dot(ctx, cabX, cabY, 9.5 * pulse + 4, `rgba(255, 162, 42, ${(0.22 * pulse).toFixed(3)})`);
    return;
  }

  // 에셋 로딩 전 폴백 렌더러
  const liftLocalX = -6 * sin;
  const liftLocalY = -6 * cos;
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(angle);
  for (const x of [-length + 4, length - 3]) {
    for (const side of [-1, 1]) box(ctx, x - 6, side * 10 - 4, 12, 8, 3, '#28302e');
  }
  box(ctx, -length - 9, -radius + 1, 2 * length + 22, 2 * radius - 2, 8, '#4a4131');
  box(ctx, -length - 7, -radius + 3, 2 * length + 18, 2 * radius - 6, 7, '#bd8342');
  ctx.save();
  ctx.translate(liftLocalX, liftLocalY);
  box(ctx, -length - 4, -radius + 4, 2 * length - 16, 2 * radius - 8, 5, '#8a5d2e');
  box(ctx, -length - 2, -radius + 6, 2 * length - 20, 2 * radius - 12, 4, '#ddb66c');
  box(ctx, length - 15, -radius + 4, 21, 2 * radius - 8, 5, '#d49a52');
  box(ctx, length - 6, -radius + 6, 10, 2 * radius - 12, 3, '#476163');
  ctx.restore();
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
  // 중앙 교통섬 수직 연석 두께 + 상판
  line(
    ctx,
    [
      [x + 2, y - island + 4],
      [x + 2, y + island + 4],
    ],
    '#34443e52',
    28,
  );
  line(
    ctx,
    [
      [x, y - island + 3],
      [x, y + island + 3],
    ],
    '#4d5850',
    26,
  );
  line(
    ctx,
    [
      [x, y - island],
      [x, y + island - 2],
    ],
    '#dcdbc7',
    19,
  );
  line(
    ctx,
    [
      [x, y - island + 6],
      [x, y + island - 8],
    ],
    '#7c876e',
    8,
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
    ellipse(ctx, post + 3, y + 14, 11, 5, '#25363159');
    box(ctx, post - 10, y - 24, 20, 39, 5, '#26322d');
    box(ctx, post - 9, y - 28, 18, 39, 5, '#3b4942');
    box(ctx, post - 8, y - 29, 16, 5, 2.5, '#687b72');
    dot(ctx, post, y - 16, 5.2, open > 0.85 ? '#b7e18e' : '#f98468');
    dot(ctx, post - 1.5, y - 17.5, 1.8, open > 0.85 ? '#ebfad4' : '#ffd0bd');
  }
}

function drawTrainCar(
  ctx: CanvasRenderingContext2D,
  carX: number,
  railY: number,
  carHalfLen: number,
  tramRadius: number,
  isLocomotive: boolean,
): void {
  const w = carHalfLen * 2;
  // 지면 그림자
  box(ctx, carX - carHalfLen + 5, railY - tramRadius + 9, w, tramRadius * 2, 10, '#23333066');
  // 하부 대차(Bogie) 및 차체 측면 스커트 두께
  box(ctx, carX - carHalfLen, railY - tramRadius + 2, w, tramRadius * 2, 9, '#3d3930');
  box(ctx, carX - carHalfLen + 2, railY - tramRadius, w - 4, tramRadius * 2 - 2, 8, '#a64d3b');
  // 중간 창문 벨트 라인 (2.5D 부감 오프셋 dy = -4)
  box(ctx, carX - carHalfLen + 3, railY - tramRadius - 4, w - 6, tramRadius * 2 - 5, 7, '#c96852');
  box(ctx, carX - carHalfLen + 6, railY - 16, w - (isLocomotive ? 16 : 12), 25, 5, '#ebdab0');

  const paneEnd = isLocomotive ? carX + carHalfLen - 20 : carX + carHalfLen - 10;
  for (let pane = carX - carHalfLen + 10; pane + 11 <= paneEnd; pane += 15) {
    box(ctx, pane, railY - 13, 10, 17, 2, '#476965');
    line(
      ctx,
      [
        [pane + 2, railY - 10],
        [pane + 8, railY - 10],
      ],
      '#a8cec2',
      1.3,
    );
  }

  // 상단 볼록 루프 및 공조기 유닛 (dy = -7)
  box(ctx, carX - carHalfLen + 9, railY - 19, w - (isLocomotive ? 22 : 18), 19, 5, '#f6ebd0');
  box(ctx, carX - 9, railY - 16, 18, 12, 3, '#88948c');
  line(
    ctx,
    [
      [carX - 5, railY - 13],
      [carX + 5, railY - 13],
    ],
    '#b8c4bc',
    1.4,
  );

  if (isLocomotive) {
    // 선두 기관차 운전석 전면 유리창 & 노란 경계 스트라이프 & 트윈 헤드라이트
    box(ctx, carX + carHalfLen - 13, railY - 14, 9, 22, 3, '#3c5957');
    line(
      ctx,
      [
        [carX + carHalfLen - 7, railY - 11],
        [carX + carHalfLen - 7, railY - 3],
      ],
      '#a8d4ce',
      1.5,
    );
    box(ctx, carX + carHalfLen - 3, railY - 12, 3, 20, 1.5, '#f3c65f');
    for (const offset of [-8.5, 8.5]) {
      dot(ctx, carX + carHalfLen - 1, railY + offset - 1, 3.2, '#fff0a8');
    }
  }
}

function drawTramCrossing(
  ctx: CanvasRenderingContext2D,
  gate: TramCrossingObstacle,
  time: number,
  phase: number,
  tramTriggerTime: number | null,
  farthestY: number,
): void {
  const { railY } = gate;
  const { warning } = tramCrossingState(gate, time, phase, tramTriggerTime, farthestY);

  // 맵 좌우 끝 너머까지 시원하게 관통하는 장거리 철도 노반(Ballast embankment)
  const railLeft = -280;
  const railRight = WIDTH + 280;
  const spanW = railRight - railLeft;

  ctx.fillStyle = '#33443f54';
  ctx.fillRect(railLeft, railY - 22, spanW, 50);
  ctx.fillStyle = '#585e53';
  ctx.fillRect(railLeft, railY - 22, spanW, 45);
  ctx.fillStyle = '#878d7f';
  ctx.fillRect(railLeft, railY - 19, spanW, 38);

  // 트랙 위 평면 건널목 포장 매트 & 정지선
  const [crossLeft, crossRight] = trackEdges(railY);
  box(ctx, crossLeft - 8, railY - 23, crossRight - crossLeft + 16, 46, 4, '#525b57');
  box(ctx, crossLeft - 4, railY - 20, crossRight - crossLeft + 8, 40, 3, '#6e7873');
  for (const edgeY of [railY - 20, railY + 20]) {
    line(
      ctx,
      [
        [crossLeft - 2, edgeY],
        [crossRight + 2, edgeY],
      ],
      '#ebcf78',
      2.2,
    );
  }

  // 장거리 목재 침목(Sleepers)
  for (let x = railLeft + 8; x < railRight; x += 16) {
    ctx.fillStyle = '#433a30';
    ctx.fillRect(x - 2.5, railY - 17, 5.5, 35);
    ctx.fillStyle = '#6c5c4a';
    ctx.fillRect(x - 2.5, railY - 17, 4, 33);
  }

  // 장거리 강철 레일 2줄
  for (const offset of [-9.5, 9.5]) {
    line(
      ctx,
      [
        [railLeft, railY + offset + 1],
        [railRight, railY + offset + 1],
      ],
      '#394745',
      5.2,
    );
    line(
      ctx,
      [
        [railLeft, railY + offset - 0.8],
        [railRight, railY + offset - 0.8],
      ],
      '#d8dfd4',
      2,
    );
  }

  // 트랙 바깥 긴 철길 연변의 철도 가선 기둥(Catenary poles)
  for (const poleX of [crossLeft - 210, crossLeft - 105, crossRight + 105, crossRight + 215]) {
    if (poleX < -240 || poleX > WIDTH + 240) continue;
    const py = railY - 23;
    ellipse(ctx, poleX + 3, py + 2, 7, 3.5, '#26383252');
    box(ctx, poleX - 3, py - 34, 6, 36, 2, '#41504b');
    line(
      ctx,
      [
        [poleX, py - 31],
        [poleX + 16, py - 26],
      ],
      '#687872',
      2.5,
    );
  }

  // 건널목 전방 정지선
  const stopY = railY - 36;
  const [stopLeft, stopRight] = trackEdges(stopY);
  ctx.save();
  ctx.setLineDash([12, 9]);
  ctx.strokeStyle = '#f5efe0d8';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(stopLeft + 14, stopY);
  ctx.lineTo(stopRight - 14, stopY);
  ctx.stroke();
  ctx.restore();

  // 트랙 양옆 입체 철도 건널목 신호기 & X자 크로스벅 표지판 & 교차 점멸 경광등
  const blinkPhase = Math.floor(time * 7.5) % 2;
  for (const postX of [stopLeft - 14, stopRight + 14]) {
    const postY = railY - 28;
    ellipse(ctx, postX + 3, postY + 12, 11, 5, '#23342f5c');
    box(ctx, postX - 8, postY - 3, 16, 15, 3, '#2b3833');
    line(
      ctx,
      [
        [postX, postY + 4],
        [postX, postY - 36],
      ],
      '#465650',
      6,
    );
    line(
      ctx,
      [
        [postX - 1.2, postY + 2],
        [postX - 1.2, postY - 35],
      ],
      '#9eb0a8',
      1.6,
    );

    // X자 크로스벅(Crossbuck) 건널목 표지판
    for (const slope of [-1, 1]) {
      line(
        ctx,
        [
          [postX - 11, postY - 28 - slope * 6],
          [postX + 11, postY - 28 + slope * 6],
        ],
        '#32403b',
        6.2,
      );
      line(
        ctx,
        [
          [postX - 10, postY - 28 - slope * 5.5],
          [postX + 10, postY - 28 + slope * 5.5],
        ],
        '#f7f4e8',
        3.6,
      );
    }

    // 쌍둥이 교차 점멸 경광등
    box(ctx, postX - 12, postY - 18, 24, 10, 4, '#26332f');
    for (const [lampIdx, lx] of [
      [0, postX - 6],
      [1, postX + 6],
    ] as const) {
      const lit = warning && blinkPhase === lampIdx;
      if (lit) dot(ctx, lx, postY - 13, 7.5, '#ff594752');
      dot(ctx, lx, postY - 13, 3.6, lit ? '#ff6452' : '#633835');
      if (lit) dot(ctx, lx - 1, postY - 14, 1.3, '#ffd9cf');
    }
  }
}

function drawTramTrain(
  ctx: CanvasRenderingContext2D,
  gate: TramCrossingObstacle,
  time: number,
  phase: number,
  tramTriggerTime: number | null,
  farthestY: number,
): void {
  const { railY, tramLength, tramRadius } = gate;
  const { tram, warning } = tramCrossingState(gate, time, phase, tramTriggerTime, farthestY);
  if (!tram) return;

  const x = tram.x;
  const moving = Math.abs(tram.vx) > 1;
  const frontTip = x + tramLength + tramRadius;
  if (moving || warning) {
    poly(
      ctx,
      [
        [frontTip - 4, railY - 12],
        [frontTip + 76, railY - 26],
        [frontTip + 76, railY + 24],
        [frontTip - 4, railY + 10],
      ],
      moving ? '#fff5be42' : '#fff5be28',
    );
  }

  const drewStacked = drawStackedTrain(ctx, x, railY, moving, time);
  if (!drewStacked) {
    const carHalf = 42;
    const gap = 8;
    const step = carHalf * 2 + gap;
    for (const [idx, dx] of [
      [0, -step],
      [1, 0],
      [2, step],
    ] as const) {
      drawTrainCar(ctx, x + dx, railY, carHalf, tramRadius, idx === 2);
    }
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
  ellipse(ctx, gate.post + 2, gate.y + 13, 9, 4, '#24362e55');
  box(ctx, gate.post - 8, gate.y - 12, 16, 26, 4, '#333b32');
  box(ctx, gate.post - 7, gate.y - 16, 15, 27, 4, '#505a4d');
  box(ctx, gate.post - 6, gate.y - 17, 13, 4, 2, '#7d8a78');
  dot(ctx, gate.post, gate.y - 6, 3.2, open > 0.82 ? '#cddd98' : '#e69869');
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
  const fade = 30 / (bottom - top);
  const surface = ctx.createLinearGradient(0, top, 0, bottom);
  surface.addColorStop(0, 'rgba(165, 178, 175, 0)');
  surface.addColorStop(fade, '#a5b2af');
  surface.addColorStop(1 - fade, '#a5b2af');
  surface.addColorStop(1, 'rgba(165, 178, 175, 0)');
  fillSpan(
    ctx,
    top,
    bottom,
    sampleY => {
      const [l, r] = trackEdges(sampleY);
      return [l + 2.5, r - 2.5];
    },
    surface,
  );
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
  // 회전교차로 중앙 화단 원통형 석재 연석 두께(Extrusion) + 입체 정원
  ellipse(ctx, 6, 10, islandRadius + 7, islandRadius + 4, '#39524e5c');
  dot(ctx, 0, 5, islandRadius, '#666b60');
  dot(ctx, 0, 0, islandRadius, '#e5e5d2');
  dot(ctx, 0, 0, islandRadius - 7, '#769973');
  for (const [px, py, r] of [
    [-25, -11, 13],
    [16, -22, 11],
    [24, 12, 13],
    [-19, 24, 12],
  ]) {
    dot(ctx, px + 2, py + 4, r, '#4c684a');
    dot(ctx, px, py, r - 1, '#8dac77');
    dot(ctx, px - 3, py - 3, r * 0.58, '#b0c88e');
  }
  for (const [px, py] of [
    [-35, -6],
    [-15, -22],
    [31, -17],
    [12, 24],
    [-22, 32],
  ]) {
    dot(ctx, px, py, 2.5, '#f5dc90');
  }

  ctx.save();
  ctx.rotate(roundaboutAngle(time, phase));
  line(
    ctx,
    [
      [-length + 4, 8],
      [length + 5, 8],
    ],
    '#2c403e5c',
    radius * 2 + 5,
  );
  line(
    ctx,
    [
      [-length, 2],
      [length, 2],
    ],
    '#273b3a',
    radius * 2 + 2,
  );
  line(
    ctx,
    [
      [-length, -1],
      [length, -1],
    ],
    '#e3b46a',
    radius * 2 - 2,
  );
  for (const end of [-1, 1]) {
    const endColor = end === 1 ? '#c96b51' : '#5c9392';
    line(
      ctx,
      [
        [end * islandRadius, -1],
        [end * (length - 2), -1],
      ],
      endColor,
      radius * 2 - 4,
    );
    for (let distance = islandRadius + 13; distance < length - 9; distance += 25) {
      line(
        ctx,
        [
          [end * distance, -1],
          [end * (distance + 10), -1],
        ],
        '#faf0cc',
        4,
      );
    }
    dot(ctx, end * length, -1, 6.2, '#3a504c');
    dot(ctx, end * length, -2, 3.4, '#f9d58e');
  }
  ctx.restore();

  // 중앙 회전 허브 타워 기둥 (수직 두께 + 윗면 캡)
  dot(ctx, 0, 3, 19, '#2d4036');
  dot(ctx, 0, -3, 18, '#465e4e');
  dot(ctx, 0, -4, 13, '#e6e3ce');
  dot(ctx, 0, -5, 6, '#6b8574');
  ctx.restore();
}

function drawDuckCrosswalk(ctx: CanvasRenderingContext2D, crosswalk: DuckCrosswalkObstacle): void {
  const { left, right, y } = crosswalk;

  // 양쪽 보도블록 대기 광장 & 화강암 연석 단차 (사진 속 인도 연석 분위기 재현)
  for (const [padX0, padX1, tactileX] of [
    [left - 142, left - 2, left - 16],
    [right + 2, right + 142, right + 6],
  ] as const) {
    const padW = padX1 - padX0;
    // 지면 그림자 및 석재 연석 하단 두께
    box(ctx, padX0 - 2, y - 28, padW + 4, 62, 6, '#394b4766');
    box(ctx, padX0, y - 31, padW, 62, 5, '#687470');
    box(ctx, padX0, y - 34, padW, 59, 5, '#c6ccc6');
    // 보도블록 줄눈 디테일
    for (let gx = padX0 + 16; gx < padX1 - 8; gx += 18) {
      line(
        ctx,
        [
          [gx, y - 32],
          [gx, y + 23],
        ],
        '#9ea8a288',
        1,
      );
    }
    line(
      ctx,
      [
        [padX0 + 4, y - 6],
        [padX1 - 4, y - 6],
      ],
      '#9ea8a288',
      1,
    );
    // 노란 시각장애인 유도 점자블록 포인트
    box(ctx, tactileX, y - 24, 9, 44, 2, '#dfb93b');
    for (let ty = y - 20; ty <= y + 16; ty += 6) {
      dot(ctx, tactileX + 3, ty, 1, '#fff0a6');
      dot(ctx, tactileX + 6, ty, 1, '#fff0a6');
    }
  }

  // 도로 위 상·하단 정지선
  line(
    ctx,
    [
      [left + 10, y - 31],
      [right - 10, y - 31],
    ],
    '#f2efe0cf',
    3.2,
  );
  line(
    ctx,
    [
      [left + 10, y + 31],
      [right - 10, y + 31],
    ],
    '#f2efe0a8',
    2.6,
  );

  // 선명하고 도톰한 흰색 횡단보도 지브라 스트라이프
  for (let sx = left + 14; sx + 15 <= right - 10; sx += 26) {
    box(ctx, sx + 1, y - 18, 15, 38, 2, '#5c6b6752');
    box(ctx, sx, y - 20, 15, 38, 2, '#f7f5e8eb');
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  item: Obstacle,
  time: number,
  phase: number,
  tramTriggerTime: number | null,
  farthestY: number,
): void {
  const zone = zoneAt(item.y);
  if (item.type === 'peg') drawPost(ctx, item, zone);
  else if (item.type === 'rock') drawRock(ctx, item, zone);
  else if (item.type === 'snowball') drawSnowball(ctx, item, time, phase);
  else if (item.type === 'log') drawRollingLog(ctx, item, time, phase);
  else if (item.type === 'crossing') drawCrossing(ctx, item, time, phase);
  else if (item.type === 'tramCrossing')
    drawTramCrossing(ctx, item, time, phase, tramTriggerTime, farthestY);
  else if (item.type === 'bridgeGate') drawBridgeGate(ctx, item, time, phase);
  else if (item.type === 'truck') drawTruck(ctx, item, time);
  else if (item.type === 'roundabout') drawRoundabout(ctx, item, time, phase);
  else if (item.type === 'duckCrosswalk') drawDuckCrosswalk(ctx, item);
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
  leading: boolean,
): void {
  const sinceImpact = time - racer.impact;
  const inBoostStream = racer.inGorge && gorgeStreamDepth(x, y) > 0.08;
  const splashing =
    fordDepth(x, y) > 0.13 ||
    inBoostStream ||
    (racer.split?.id === 'worksite' &&
      racer.side === racer.split.shortcut &&
      y >= racer.split.ditchFrom &&
      y <= racer.split.ditchTo &&
      racer.lift < 15);
  if (racer.time === null && (splashing || Math.abs(racer.vy) > 310 || sinceImpact < 0.22)) {
    const dust = inBoostStream
      ? '#e6fcffd8'
      : splashing
        ? '#ceeef2be'
        : ['#f9ffffa6', '#eee8d1a6', '#dae4dba6'][zoneAt(y)];
    const burst = splashing || sinceImpact < 0.22;
    for (let i = 0; i < (inBoostStream ? 9 : burst ? 7 : 4); i++) {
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
  if (racer.lift) {
    const overGorgeChasm =
      !racer.inGorge &&
      x >= SNOW_GORGE.leftX - 8 &&
      x <= SNOW_GORGE.rightX + 24 &&
      y > gorgeRampY(clamp(x, SNOW_GORGE.leftX, SNOW_GORGE.rightX)) &&
      y < gorgeCliffY(clamp(x, SNOW_GORGE.leftX, SNOW_GORGE.apexX));
    const chasmDrop = overGorgeChasm ? 13 : 0;
    ellipse(
      ctx,
      x + racer.lift * 0.16,
      y + 8 + chasmDrop,
      16 + racer.lift * 0.05,
      8.5,
      overGorgeChasm ? '#182f323d' : '#203d3f55',
    );
  }
  const drawY = y - racer.lift * 0.78;
  const impactWobble =
    sinceImpact >= 0 && sinceImpact < 0.24
      ? Math.sin(sinceImpact * 42) * (0.24 - sinceImpact) * 1.15
      : 0;
  const finishedPose = racer.id % 2 === 0 ? -0.48 : 0.48;
  const turnRad = (racer.time === null ? racer.heading : finishedPose) + impactWobble;
  const moving = racer.time === null && (Math.abs(racer.vy) > 25 || Math.abs(racer.vx) > 25);

  if (!racer.lift) ellipse(ctx, x + 2, drawY + 8, 16.5, 8.5, '#24494469');
  if (leading) {
    ellipse(ctx, x, drawY + 5, 23, 13, '#f8ff94a8');
    ellipse(ctx, x, drawY + 5, 19, 10, '#e1fb8355');
  }

  const drewStack = drawStackedStroller(
    ctx,
    racer.breed,
    racer.color,
    x,
    drawY + 4,
    turnRad,
    time,
    racer.id,
    moving,
    racer.lift,
    racer.liftSpeed,
  );

  if (!drewStack) {
    ctx.save();
    ctx.translate(x, drawY);
    const tilt = racer.time === null ? clamp(racer.vx / 580, -0.43, 0.43) : 0;
    ctx.rotate(tilt);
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
  }
}

function drawRoadsideWarningSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'gorani' | 'kickrani' | 'duck' | 'jump',
): void {
  // 표지판 기둥 및 지면 그림자
  ellipse(ctx, x + 2, y + 3, 7, 3.2, '#1d38345c');
  box(ctx, x - 2, y - 22, 4, 24, 1.5, '#55625e');
  box(ctx, x - 1.2, y - 22, 1.8, 23, 1, '#8b9994');

  // 노란 다이아몬드 주의 표지판 (입체 뒷면 두께 + 앞면)
  const cy = y - 28;
  poly(
    ctx,
    [
      [x + 1.5, cy - 11],
      [x + 12.5, cy],
      [x + 1.5, cy + 11],
      [x - 9.5, cy],
    ],
    '#7c591a',
  );
  poly(
    ctx,
    [
      [x, cy - 11],
      [x + 11, cy],
      [x, cy + 11],
      [x - 11, cy],
    ],
    '#f4c430',
  );
  poly(
    ctx,
    [
      [x, cy - 8.5],
      [x + 8.5, cy],
      [x, cy + 8.5],
      [x - 8.5, cy],
    ],
    '#28332e',
  );
  poly(
    ctx,
    [
      [x, cy - 7.2],
      [x + 7.2, cy],
      [x, cy + 7.2],
      [x - 7.2, cy],
    ],
    '#f7cf46',
  );

  // 심볼 픽토그램
  if (kind === 'gorani') {
    line(
      ctx,
      [
        [x - 3, cy + 2.5],
        [x + 1.5, cy - 0.5],
        [x + 3.2, cy - 3.8],
      ],
      '#232b27',
      2,
    );
    dot(ctx, x + 3.6, cy - 4, 1.4, '#232b27');
  } else if (kind === 'duck') {
    // 어미 오리 + 뒤따르는 아기 오리 픽토그램
    ellipse(ctx, x + 1.2, cy + 1.4, 2.8, 1.9, '#232b27');
    dot(ctx, x + 3.2, cy - 1.5, 1.6, '#232b27');
    dot(ctx, x - 3.4, cy + 2.2, 1.3, '#232b27');
  } else if (kind === 'jump') {
    // 스키 점프대 도약 경사로 + 상승 화살표 픽토그램
    poly(
      ctx,
      [
        [x - 4.8, cy + 3.6],
        [x + 1.6, cy + 3.6],
        [x + 1.6, cy + 0.2],
      ],
      '#232b27',
    );
    line(
      ctx,
      [
        [x - 3.6, cy + 1.2],
        [x + 3.6, cy - 3.6],
      ],
      '#232b27',
      1.8,
    );
    line(
      ctx,
      [
        [x + 1.1, cy - 3.8],
        [x + 3.8, cy - 3.8],
        [x + 3.5, cy - 1.1],
      ],
      '#232b27',
      1.6,
    );
  } else {
    line(
      ctx,
      [
        [x - 3.5, cy + 3],
        [x + 2.8, cy + 3],
        [x + 2.2, cy - 3.8],
      ],
      '#232b27',
      1.9,
    );
    dot(ctx, x - 3.2, cy + 3.6, 1.5, '#232b27');
    dot(ctx, x + 3, cy + 3.6, 1.5, '#232b27');
  }
}

function drawRoamer(ctx: CanvasRenderingContext2D, roamer: RoamingHazard, time: number): void {
  const isGorani = roamer.type === 'gorani';
  const speed = Math.hypot(roamer.vx, roamer.vy);
  const hopAmp = roamer.charging ? 7.6 : 5.8;
  const hopLift =
    isGorani && speed > 30 ? Math.abs(Math.sin(roamer.stridePhase * 1.3)) * hopAmp : 0;

  // 돌격 중이거나 일반 속도의 1.45배 이상으로 질주할 때 흙먼지 / 스키드 파티클
  if (roamer.charging || speed > roamer.baseSpeed * 1.45) {
    const dustColor = isGorani ? '#bfa47299' : '#f2df6d94';
    const count = roamer.charging ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const seed = Math.floor(time * 18) + i * 11 + roamer.id * 17;
      const lag = 0.028 + salt(seed) * 0.04;
      const spread = (salt(seed + 5) - 0.5) * 18;
      dot(
        ctx,
        roamer.x - roamer.vx * lag + spread,
        roamer.y - roamer.vy * lag + 5,
        1.6 + salt(seed + 9) * 2.0,
        dustColor,
      );
    }
  }

  // 레이서 감지 돌진 중일 때 발밑 타겟 오라 링 표시
  if (roamer.charging) {
    ellipse(ctx, roamer.x, roamer.y + 7, 22, 11.5, '#ff6a4d45');
  }

  // 킥라니 전방 LED 헤드라이트 노면 조사광
  if (!isGorani) {
    const fx = -Math.sin(roamer.heading);
    const fy = Math.cos(roamer.heading);
    const px = -fy;
    const py = fx;
    poly(
      ctx,
      [
        [roamer.x + fx * 10, roamer.y + fy * 10 + 5],
        [roamer.x + fx * 42 + px * 14, roamer.y + fy * 42 + py * 14 + 5],
        [roamer.x + fx * 42 - px * 14, roamer.y + fy * 42 - py * 14 + 5],
      ],
      roamer.charging ? '#fff39458' : '#fff7a836',
    );
  }

  // 지면 투영 그림자 (덩치 확대 반영, 고라니 점프 시 약간 작아짐)
  const shadowScale = 1 - hopLift * 0.03;
  ellipse(
    ctx,
    roamer.x + 2,
    roamer.y + 9,
    (isGorani ? 18 : 16.8) * shadowScale,
    (isGorani ? 9.2 : 8.6) * shadowScale,
    '#1f3d3866',
  );

  const drew = drawStackedRoamer(
    ctx,
    roamer.type,
    roamer.x,
    roamer.y + 5,
    roamer.heading,
    time,
    roamer.id,
    hopLift,
  );

  if (!drew) {
    ctx.save();
    ctx.translate(roamer.x, roamer.y - hopLift);
    ctx.rotate(roamer.heading);
    if (isGorani) {
      ellipse(ctx, 0, 0, 10, 16, '#9d6b3b');
      dot(ctx, 0, 12, 6, '#b6804c');
    } else {
      box(ctx, -5, -15, 10, 30, 3.5, '#f2c318');
      dot(ctx, 0, -2, 7.5, '#e05d44');
    }
    ctx.restore();
  }

  // 반경 내 개모차 포착 돌진('!') 경고 배지
  if (roamer.charging) {
    const badgeY = roamer.y - 47 - hopLift;
    dot(ctx, roamer.x, badgeY + 1, 8.2, '#241b1bcc');
    dot(ctx, roamer.x, badgeY, 7, '#ff5c47');
    box(ctx, roamer.x - 1.3, badgeY - 4.4, 2.6, 5.4, 1, '#fff9ec');
    dot(ctx, roamer.x, badgeY + 3.1, 1.35, '#fff9ec');
  }
}

function drawDuckMember(ctx: CanvasRenderingContext2D, duck: DuckParadeMember, time: number): void {
  const isMom = duck.kind === 'duckMom';
  const shadowScale = 1 - duck.bobLift * 0.04;
  ellipse(
    ctx,
    duck.x + 1.4,
    duck.y + (isMom ? 7.2 : 5.6),
    (isMom ? 14.2 : 9.4) * shadowScale,
    (isMom ? 7.2 : 5.0) * shadowScale,
    '#1f3d3862',
  );

  const drew = drawStackedRoamer(
    ctx,
    duck.kind,
    duck.x,
    duck.y + 4,
    duck.heading,
    time,
    duck.id,
    duck.bobLift,
  );

  if (!drew) {
    ctx.save();
    ctx.translate(duck.x, duck.y - duck.bobLift);
    ctx.rotate(duck.heading);
    if (isMom) {
      ellipse(ctx, 0, 0, 9, 13, '#9e764c');
      dot(ctx, 0, 9, 5.5, '#c29a68');
    } else {
      ellipse(ctx, 0, 0, 6, 8, '#f4d25c');
      dot(ctx, 0, 5.5, 4, '#5a4226');
    }
    ctx.restore();
  }
}

const LABEL_FONT = '700 13px system-ui, sans-serif';
const MAX_LABEL_CACHE = 256;
const labelMetricsCache = new Map<string, { label: string; width: number }>();

function getRacerLabelMetrics(
  ctx: CanvasRenderingContext2D,
  name: string,
): { label: string; width: number } {
  const cached = labelMetricsCache.get(name);
  if (cached) return cached;

  ctx.font = LABEL_FONT;
  const chars = Array.from(name);
  let label = chars.length > 13 ? chars.slice(0, 12).join('') + '…' : name;
  for (
    let count = Math.min(chars.length, 13) - 1;
    count > 0 && ctx.measureText(label).width > 100;
    count--
  ) {
    label = chars.slice(0, count - 1).join('') + '…';
  }
  const metrics = { label, width: ctx.measureText(label).width + 12 };
  if (labelMetricsCache.size >= MAX_LABEL_CACHE) {
    const oldestKey = labelMetricsCache.keys().next().value;
    if (oldestKey !== undefined) labelMetricsCache.delete(oldestKey);
  }
  labelMetricsCache.set(name, metrics);
  return metrics;
}

function drawRacerLabel(ctx: CanvasRenderingContext2D, racer: Racer, x: number, y: number): void {
  const drawY = y - racer.lift * 0.78;
  const { label, width: w } = getRacerLabelMetrics(ctx, racer.name);
  const labelX = clamp(x, w / 2 + 3, WIDTH - w / 2 - 3);
  box(ctx, labelX - w / 2, drawY + 19, w, 18, 5, '#24443ef0');
  letter(ctx, label, labelX, drawY + 28, '#fff9e8', 13, 700);
}

const ROADSIDE_SIGNS = [
  [1525, 0, 'gorani'],
  [1718, 0, 'jump'],
  [1718, 1, 'jump'],
  [2640, 0, 'gorani'],
  [4505, 1, 'gorani'],
  [5035, 0, 'kickrani'],
  [5565, 1, 'kickrani'],
  [7115, 0, 'kickrani'],
  [7735, 0, 'duck'],
  [7735, 1, 'duck'],
] as const;

const isStaticCourseObstacle = (item: Obstacle): boolean =>
  (item.type === 'peg' || item.type === 'rock' || item.type === 'barrier') &&
  !(item.y >= FOREST_FORD.from - 40 && item.y <= FOREST_FORD.to + 40);

const STATIC_COURSE_OBSTACLES = COURSE.filter(isStaticCourseObstacle);
const DYNAMIC_COURSE_OBSTACLES = COURSE.filter(
  item => item.type !== 'truck' && !isStaticCourseObstacle(item),
);
const TRUCK_OBSTACLES = COURSE.filter((item): item is RoadTruckObstacle => item.type === 'truck');

const TRACK_CHUNK_HEIGHT = 512;
const TRACK_CHUNK_PAD = 180;
const MAX_TRACK_CHUNKS = 12;
let cachedChunkScale = 0;
const trackChunkCache = new Map<number, HTMLCanvasElement>();

function clearTrackChunks(): void {
  for (const canvas of trackChunkCache.values()) {
    canvas.width = 0;
    canvas.height = 0;
  }
  trackChunkCache.clear();
}

function getOrBakeTrackChunk(chunkIndex: number, chunkScale: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedChunkScale !== chunkScale) {
    clearTrackChunks();
    cachedChunkScale = chunkScale;
  }
  const cached = trackChunkCache.get(chunkIndex);
  if (cached) {
    trackChunkCache.delete(chunkIndex);
    trackChunkCache.set(chunkIndex, cached);
    return cached;
  }
  while (trackChunkCache.size >= MAX_TRACK_CHUNKS) {
    const oldestKey = trackChunkCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = trackChunkCache.get(oldestKey);
    if (oldest) {
      oldest.width = 0;
      oldest.height = 0;
    }
    trackChunkCache.delete(oldestKey);
  }

  const chunkTop = chunkIndex * TRACK_CHUNK_HEIGHT;
  const chunkBottom = chunkTop + TRACK_CHUNK_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WIDTH * chunkScale);
  canvas.height = Math.round(TRACK_CHUNK_HEIGHT * chunkScale);
  const chunkCtx = canvas.getContext('2d', { alpha: false });
  if (!chunkCtx) return null;

  chunkCtx.setTransform(chunkScale, 0, 0, chunkScale, 0, -chunkTop * chunkScale);
  const bakeLow = chunkTop - TRACK_CHUNK_PAD;
  const bakeHigh = chunkBottom + TRACK_CHUNK_PAD;

  chunkCtx.fillStyle = colorAt(chunkBottom).ground;
  chunkCtx.fillRect(0, chunkTop, WIDTH, TRACK_CHUNK_HEIGHT + 1);
  paintLandscape(chunkCtx, bakeLow, bakeHigh);
  paintSlope(chunkCtx, bakeLow, bakeHigh);
  drawIceRun(chunkCtx, bakeLow, bakeHigh);
  drawSnowGorge(chunkCtx, bakeLow, bakeHigh);
  drawSplits(chunkCtx, bakeLow, bakeHigh);

  if (bakeHigh >= FUNNEL_START && bakeLow <= FINISH + 245) {
    drawFinish(chunkCtx);
  }
  for (const item of STATIC_COURSE_OBSTACLES) {
    if (item.y + item.reach < bakeLow || item.y - item.reach - 40 > bakeHigh) continue;
    drawObstacle(chunkCtx, item, 0, 0, null, START);
  }
  for (const [signY, side, kind] of ROADSIDE_SIGNS) {
    if (signY < bakeLow - 25 || signY > bakeHigh + 40) continue;
    const edge = trackEdges(signY)[side];
    const signX = side === 0 ? edge - 14 : edge + 14;
    drawRoadsideWarningSign(chunkCtx, signX, signY, kind);
  }

  trackChunkCache.set(chunkIndex, canvas);
  return canvas;
}

function finishSpot(index: number): Point {
  return [WIDTH / 2 + ((index % 8) - 3.5) * 38, FINISH + 91 + Math.floor(index / 8) * 33];
}

export function drawTrack(ctx: CanvasRenderingContext2D, view: ViewState, race: RaceState): void {
  const { scale, baseScale, ratio, height, camera, left } = view;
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

  // 정적 배경·도로·구간선·정적 장애물은 오프스크린 청크 캐시에서 블리팅
  const chunkScale = Math.min(2, Math.max(1, Math.ceil(baseScale * ratio * 2) / 2));
  const firstChunk = Math.floor(camera / TRACK_CHUNK_HEIGHT);
  const lastChunk = Math.floor((camera + height / scale + 1) / TRACK_CHUNK_HEIGHT);
  for (let chunkIndex = firstChunk; chunkIndex <= lastChunk; chunkIndex++) {
    const chunk = getOrBakeTrackChunk(chunkIndex, chunkScale);
    if (chunk) {
      ctx.drawImage(chunk, 0, chunkIndex * TRACK_CHUNK_HEIGHT, WIDTH, TRACK_CHUNK_HEIGHT);
    }
  }

  drawForestFord(ctx, low, high, race.time, race.phase);
  drawGorgeStreamFlow(ctx, low, high, race.time, race.phase);
  if (low < 360) {
    drawStart(
      ctx,
      race.state === 'running' || race.state === 'paused' || race.state === 'finished',
    );
  }
  for (const item of DYNAMIC_COURSE_OBSTACLES) {
    const extent = item.type === 'roundabout' ? item.outerRadius + 15 : item.reach;
    if (item.y + extent < low || item.y - extent - 40 > high) continue;
    drawObstacle(ctx, item, race.time, race.phase, race.tramTriggerTime, race.farthest);
  }
  const trainVisible = TRAM_CROSSING.railY + 40 >= low && TRAM_CROSSING.railY - 75 <= high;
  let trainDrawn = !trainVisible;
  const visibleLabels: Array<{ racer: Racer; x: number; y: number }> = [];

  type DynamicRenderItem =
    | { kind: 'racer'; y: number; x: number; racer: Racer; finishIndex: number }
    | { kind: 'roamer'; y: number; roamer: RoamingHazard }
    | { kind: 'duck'; y: number; duck: DuckParadeMember }
    | { kind: 'truck'; y: number; truck: RoadTruckObstacle };

  const dynamicItems: DynamicRenderItem[] = [];
  for (const item of TRUCK_OBSTACLES) {
    if (item.y + 70 >= low && item.y - 95 <= high) {
      dynamicItems.push({ kind: 'truck', y: item.y, truck: item });
    }
  }
  for (const racer of race.racers) {
    const finishIndex = racer.finishIndex;
    let { x, y } = racer;
    if (finishIndex >= 0 && racer.time !== null) {
      const [targetX, targetY] = finishSpot(finishIndex);
      const age = clamp((race.time - racer.time) / 0.54, 0, 1);
      const blend = 1 - (1 - age) ** 2;
      y += (targetY - y) * blend;
      const [leftEdge, rightEdge] = trackEdges(y);
      x = clamp(x + (targetX - x) * blend, leftEdge + racer.radius, rightEdge - racer.radius);
    }
    dynamicItems.push({ kind: 'racer', y, x, racer, finishIndex });
  }
  for (const roamer of race.roamers) {
    if (roamer.y >= low - 48 && roamer.y <= high + 68) {
      dynamicItems.push({ kind: 'roamer', y: roamer.y, roamer });
    }
  }
  if (DUCK_CROSSWALK.y + 52 >= low && DUCK_CROSSWALK.y - 68 <= high) {
    const { ducks } = duckCrosswalkState(
      DUCK_CROSSWALK,
      race.time,
      race.phase,
      race.duckTriggerTime,
      race.farthest,
    );
    for (const duck of ducks) {
      if (duck.x >= DUCK_CROSSWALK.left - 135 && duck.x <= DUCK_CROSSWALK.right + 135) {
        dynamicItems.push({ kind: 'duck', y: duck.y, duck });
      }
    }
  }
  dynamicItems.sort((a, b) => {
    if (
      a.kind === 'racer' &&
      b.kind === 'racer' &&
      a.racer.inGorge !== b.racer.inGorge &&
      Math.min(a.y, b.y) < SNOW_GORGE.apexY + 24 &&
      Math.max(a.y, b.y) > SNOW_GORGE.rampBaseY - 12
    ) {
      return a.racer.inGorge ? -1 : 1;
    }
    return a.y - b.y;
  });

  for (const entry of dynamicItems) {
    if (!trainDrawn && entry.y >= TRAM_CROSSING.railY) {
      drawTramTrain(ctx, TRAM_CROSSING, race.time, race.phase, race.tramTriggerTime, race.farthest);
      trainDrawn = true;
    }
    if (entry.kind === 'roamer') {
      drawRoamer(ctx, entry.roamer, race.time);
      continue;
    }
    if (entry.kind === 'duck') {
      drawDuckMember(ctx, entry.duck, race.time);
      continue;
    }
    if (entry.kind === 'truck') {
      drawTruck(ctx, entry.truck, race.time);
      continue;
    }
    const { racer, x, y } = entry;
    if (y < low - 36 || y > high + 54) continue;
    const leading = race.leader === racer && race.state !== 'ready' && race.state !== 'countdown';
    drawRacer(ctx, racer, x, y, race.time, leading);
    visibleLabels.push({ racer, x, y });
  }
  if (!trainDrawn) {
    drawTramTrain(ctx, TRAM_CROSSING, race.time, race.phase, race.tramTriggerTime, race.farthest);
  }
  for (const item of visibleLabels) {
    drawRacerLabel(ctx, item.racer, item.x, item.y);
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

const [mapGorgeDivLeft, mapGorgeDivRight] = spanPoints(
  SNOW_GORGE.apexY,
  SNOW_GORGE.mergeY,
  y => [mainTrackEdges(y)[1], gorgeDetourEdges(y)[0]],
  16,
);
const mapGorgeDivider = mapGorgeDivLeft.concat(mapGorgeDivRight.reverse());
const mapGorgeChasm: Point[] = [
  [SNOW_GORGE.leftX, SNOW_GORGE.rampBaseY],
  [SNOW_GORGE.rightX, gorgeRampY(SNOW_GORGE.rightX)],
  [SNOW_GORGE.apexX, SNOW_GORGE.apexY],
  [SNOW_GORGE.leftX, SNOW_GORGE.cliffBaseY],
];
const mapGorgeStream: Point[] = (() => {
  const pts: Point[] = [];
  for (let x = SNOW_GORGE.leftX; x <= GORGE_STREAM_EXIT_X; x += 24) {
    pts.push([x, gorgeStreamCenterY(x)]);
  }
  pts.push([GORGE_STREAM_EXIT_X, gorgeStreamCenterY(GORGE_STREAM_EXIT_X)]);
  return pts;
})();

const mapSplits = SPLITS.map(split => {
  const [first, second] = spanPoints(split.from, split.to, y => splitEdges(split, y), 20);
  return first.concat(second.reverse());
});
const mapMarkerYs = [...ZONES.slice(1).map(zone => zone.at), START, FINISH];

let minimapStaticCache: {
  width: number;
  height: number;
  ratio: number;
  canvas: HTMLCanvasElement;
} | null = null;

function getOrBakeMinimapStatic(size: CanvasSize): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const { width, height, ratio } = size;
  if (
    minimapStaticCache &&
    minimapStaticCache.width === width &&
    minimapStaticCache.height === height &&
    minimapStaticCache.ratio === ratio
  ) {
    return minimapStaticCache.canvas;
  }

  const canvas = minimapStaticCache?.canvas ?? document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const mctx = canvas.getContext('2d');
  if (!mctx) return null;

  const pad = 6;
  const mapX = (x: number): number => 2 + (x / WIDTH) * (width - 4);
  const mapY = (y: number): number =>
    pad + ((clamp(y, START, FINISH) - START) / (FINISH - START)) * (height - pad * 2);

  mctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  mctx.clearRect(0, 0, width, height);

  mapSections.forEach((section, index) => {
    poly(
      mctx,
      section.map(([x, y]) => [mapX(x), mapY(y)]),
      COLORS[index].ground,
    );
  });
  poly(
    mctx,
    mapFunnel.map(([x, y]) => [mapX(x), mapY(y)]),
    '#d3b569',
  );
  poly(
    mctx,
    mapFord.map(([x, y]) => [mapX(x), mapY(y)]),
    '#83b7c4',
  );
  poly(
    mctx,
    mapGorgeChasm.map(([x, y]) => [mapX(x), mapY(y)]),
    '#2c555c',
  );
  line(
    mctx,
    mapGorgeStream.map(([x, y]) => [mapX(x), mapY(y)]),
    '#83b7c4',
    1.6,
  );
  poly(
    mctx,
    mapGorgeDivider.map(([x, y]) => [mapX(x), mapY(y)]),
    '#233b36',
  );
  line(
    mctx,
    [
      [mapX(SNOW_GORGE.leftX + 8), mapY(SNOW_GORGE.rampBaseY)],
      [mapX(SNOW_GORGE.rightX - 8), mapY(gorgeRampY(SNOW_GORGE.rightX))],
    ],
    '#f3d083',
    1.5,
  );
  for (const splitPoly of mapSplits) {
    poly(
      mctx,
      splitPoly.map(([x, y]) => [mapX(x), mapY(y)]),
      '#233b36',
    );
  }
  for (const obstacle of CHALLENGES) {
    if (obstacle.type === 'roundabout') continue;
    if (obstacle.type === 'tramCrossing') {
      const ry = mapY(obstacle.railY);
      line(
        mctx,
        [
          [2, ry],
          [width - 2, ry],
        ],
        '#95a39988',
        1.2,
      );
      continue;
    }
    if (obstacle.type === 'duckCrosswalk') {
      const dy = mapY(obstacle.y);
      line(
        mctx,
        [
          [mapX(obstacle.left), dy],
          [mapX(obstacle.right), dy],
        ],
        '#f4f2e2b8',
        1.4,
      );
      continue;
    }
    const center = trackCenter(obstacle.y);
    line(
      mctx,
      [
        [mapX(center - 21), mapY(obstacle.y)],
        [mapX(center + 21), mapY(obstacle.y)],
      ],
      '#f3d083',
      1.3,
    );
  }
  ellipse(
    mctx,
    mapX(ROUNDABOUT.x),
    mapY(ROUNDABOUT.y),
    mapX(ROUNDABOUT.x + ROUNDABOUT.islandRadius) - mapX(ROUNDABOUT.x),
    mapY(ROUNDABOUT.y + ROUNDABOUT.islandRadius) - mapY(ROUNDABOUT.y),
    '#233b36',
  );
  for (const markerY of mapMarkerYs) {
    const [left, right] = trackEdges(markerY);
    line(
      mctx,
      [
        [mapX(left), mapY(markerY)],
        [mapX(right), mapY(markerY)],
      ],
      '#e3f3e2a0',
      1,
    );
  }

  minimapStaticCache = { width, height, ratio, canvas };
  return canvas;
}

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

  const staticLayer = getOrBakeMinimapStatic(size);
  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, width, height);
  }

  // 동적 기차 위치
  const tramStatus = tramCrossingState(
    TRAM_CROSSING,
    race.time,
    race.phase,
    race.tramTriggerTime,
    race.farthest,
  );
  if (tramStatus.tram) {
    const ry = mapY(TRAM_CROSSING.railY);
    const tx0 = clamp(mapX(tramStatus.tram.x - TRAM_CROSSING.tramLength), 2, width - 2);
    const tx1 = clamp(mapX(tramStatus.tram.x + TRAM_CROSSING.tramLength), 2, width - 2);
    if (tx1 > tx0) {
      line(
        ctx,
        [
          [tx0, ry],
          [tx1, ry],
        ],
        '#ff8a75',
        2.2,
      );
    }
  }

  // 동적 오리 행렬 위치
  const duckDy = mapY(DUCK_CROSSWALK.y);
  const { ducks } = duckCrosswalkState(
    DUCK_CROSSWALK,
    race.time,
    race.phase,
    race.duckTriggerTime,
    race.farthest,
  );
  for (const duck of ducks) {
    if (duck.x < DUCK_CROSSWALK.left - 18 || duck.x > DUCK_CROSSWALK.right + 18) continue;
    dot(ctx, mapX(duck.x), duckDy, duck.kind === 'duckMom' ? 2.1 : 1.5, '#f6d458');
  }

  // 회전교차로 회전 팔
  const { x, y, length } = ROUNDABOUT;
  const angle = roundaboutAngle(race.time, race.phase);
  const dx = Math.cos(angle) * length;
  const dy = Math.sin(angle) * length;
  line(
    ctx,
    [
      [mapX(x - dx), mapY(y - dy)],
      [mapX(x + dx), mapY(y + dy)],
    ],
    '#f3d083',
    1.2,
  );

  const left = mapX(view.left);
  const right = mapX(view.left + view.width / view.scale);
  const top = mapY(view.camera);
  const bottom = mapY(view.camera + view.height / view.scale);
  ctx.fillStyle = '#e1fb8333';
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.strokeStyle = '#e1fb83';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(left, top, right - left, bottom - top);

  for (const roamer of race.roamers) {
    const hx = mapX(roamer.x);
    const hy = mapY(roamer.y);
    dot(ctx, hx, hy, 2.65, '#172b23');
    dot(ctx, hx, hy, 1.85, roamer.type === 'gorani' ? '#d98b48' : '#f5cf27');
  }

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
