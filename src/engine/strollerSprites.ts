import bichonUrl from '../assets/strollers/bichon.png';
import calicoCatUrl from '../assets/strollers/calicoCat.png';
import cheeseCatUrl from '../assets/strollers/cheeseCat.png';
import corgiUrl from '../assets/strollers/corgi.png';
import goldenUrl from '../assets/strollers/golden.png';
import hazardDuckMomUrl from '../assets/strollers/hazard_duck_mom.png';
import hazardDucklingUrl from '../assets/strollers/hazard_duckling.png';
import hazardGoraniUrl from '../assets/strollers/hazard_gorani.png';
import hazardKickraniUrl from '../assets/strollers/hazard_kickrani.png';
import huskyUrl from '../assets/strollers/husky.png';
import loopyUrl from '../assets/strollers/loopy.png';
import minkyUrl from '../assets/strollers/minky.png';
import mongsilUrl from '../assets/strollers/mongsil.png';
import pugUrl from '../assets/strollers/pug.png';
import russianBlueUrl from '../assets/strollers/russianBlue.png';
import scottishFoldUrl from '../assets/strollers/scottishFold.png';
import shibaUrl from '../assets/strollers/shiba.png';
import siameseCatUrl from '../assets/strollers/siameseCat.png';
import sopungUrl from '../assets/strollers/sopung.png';
import strollerChassisUrl from '../assets/strollers/stroller_chassis.png';
import strollerFabricUrl from '../assets/strollers/stroller_fabric.png';
import trainCoachUrl from '../assets/strollers/train_coach.png';
import trainLocoUrl from '../assets/strollers/train_loco.png';
import tuxedoCatUrl from '../assets/strollers/tuxedoCat.png';
import worksiteTruckUrl from '../assets/strollers/worksite_truck.png';
import type { HazardSpriteKind, PetBreed } from './types';

// 고정 정규화 볼륨 규격 (scripts/build_stroller_stacks.py와 동일)
export const SLICE_W = 34;
export const SLICE_H = 46;
export const SLICE_COUNT = 42;

// 기차 슬라이스 볼륨 규격 (scripts/build_train_stacks.py와 동일)
const TRAIN_LOCO_W = 112;
const TRAIN_COACH_W = 104;
const TRAIN_L = 36;
const TRAIN_H = 38;

// 공사장 덤프트럭 슬라이스 볼륨 규격 (scripts/build_truck_stack.py와 동일)
const TRUCK_W = 40;
const TRUCK_L = 86;
const TRUCK_H = 42;
const TRUCK_TILE_W = 116;
const TRUCK_TILE_H = 132;
const TRUCK_ANCHOR_X = TRUCK_TILE_W * 0.5;
const TRUCK_ANCHOR_Y = 84;
const TRUCK_WORLD_SCALE = 1.08;

// 배회 방해꾼(고라니·킥라니) 볼륨 규격 (scripts/build_hazard_stacks.py와 동일)
const HAZ_W = 32;
const HAZ_L = 42;
const HAZ_H = 40;

// Sprite-stacking 렌더링 상수 (SKILL.md Step 3 규격 준수)
const SQUASH = 0.66;
const SPACING = 1.15;
const ANGLE_STEPS = 32;
const SWAY_FRAMES = 2;

export const TILE_W = 58;
export const TILE_H = 78;
export const TILE_ANCHOR_X = TILE_W * 0.5;
export const TILE_ANCHOR_Y = 56; // 바퀴 바닥 접지 중심점

// 월드 좌표계 스케일 (유모차 바퀴 폭 ≈ 30 월드 유닛으로 물리 반경 RADIUS=15와 일치)
export const WORLD_PER_ART_PX = 0.88;
// 방해꾼 종류별 월드 스케일 (고라니·킥라니는 큼직하게, 어미 오리와 아기 오리는 사진 속 실제 비율 약 2:1 재현)
const HAZARD_WORLD_SCALES: Record<HazardSpriteKind, number> = {
  gorani: WORLD_PER_ART_PX * 1.24,
  kickrani: WORLD_PER_ART_PX * 1.24,
  duckMom: WORLD_PER_ART_PX * 1.16,
  duckling: WORLD_PER_ART_PX * 0.86,
};

const BREED_URLS: Record<PetBreed, string> = {
  minky: minkyUrl,
  mongsil: mongsilUrl,
  sopung: sopungUrl,
  loopy: loopyUrl,
  corgi: corgiUrl,
  tuxedoCat: tuxedoCatUrl,
  shiba: shibaUrl,
  calicoCat: calicoCatUrl,
  golden: goldenUrl,
  cheeseCat: cheeseCatUrl,
  bichon: bichonUrl,
  siameseCat: siameseCatUrl,
  husky: huskyUrl,
  russianBlue: russianBlueUrl,
  pug: pugUrl,
  scottishFold: scottishFoldUrl,
};

interface LoadedAssets {
  fabricData: ImageData;
  chassis: HTMLImageElement;
  riders: Record<PetBreed, HTMLImageElement>;
  trainLoco: HTMLImageElement;
  trainCoach: HTMLImageElement;
  worksiteTruck: HTMLImageElement;
  hazards: Record<HazardSpriteKind, HTMLImageElement>;
}

interface BakedTrainSprites {
  loco: HTMLCanvasElement;
  coach: HTMLCanvasElement;
  anchorY: number;
}

interface VariantAtlas {
  strip: HTMLCanvasElement;
  atlas: HTMLCanvasElement; // (TILE_W * ANGLE_STEPS) x (TILE_H * SWAY_FRAMES)
}

const MAX_VARIANT_CACHE = 48;
const MAX_PORTRAIT_CACHE = 96;

let loadedAssets: LoadedAssets | null = null;
let bakedTrain: BakedTrainSprites | null = null;
const bakedTruckCache = new Map<number, HTMLCanvasElement>();
const roamerAtlasCache = new Map<HazardSpriteKind, HTMLCanvasElement>();
let loadStarted = false;
const readyListeners = new Set<() => void>();
const variantCache = new Map<string, VariantAtlas>();
const portraitCache = new Map<string, string>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load sprite strip: ${src}`));
    img.src = src;
  });
}

function validateStrip(img: HTMLImageElement, label: string): void {
  if (
    img.width % SLICE_COUNT !== 0 ||
    img.width / SLICE_COUNT !== SLICE_W ||
    img.height !== SLICE_H
  ) {
    throw new Error(
      `Invalid slice strip dimensions for ${label}: ${img.width}x${img.height} (expected ${SLICE_W * SLICE_COUNT}x${SLICE_H})`,
    );
  }
}

export function ensureStrollerAssetsLoaded(): void {
  if (loadStarted || typeof document === 'undefined') return;
  loadStarted = true;

  const breedEntries = Object.entries(BREED_URLS) as [PetBreed, string][];
  void Promise.all([
    loadImage(strollerFabricUrl),
    loadImage(strollerChassisUrl),
    loadImage(trainLocoUrl),
    loadImage(trainCoachUrl),
    loadImage(worksiteTruckUrl),
    loadImage(hazardGoraniUrl),
    loadImage(hazardKickraniUrl),
    loadImage(hazardDuckMomUrl),
    loadImage(hazardDucklingUrl),
    ...breedEntries.map(([, url]) => loadImage(url)),
  ])
    .then(
      ([
        fabricImg,
        chassisImg,
        trainLocoImg,
        trainCoachImg,
        worksiteTruckImg,
        goraniImg,
        kickraniImg,
        duckMomImg,
        ducklingImg,
        ...riderImgs
      ]) => {
        validateStrip(fabricImg, 'stroller_fabric');
        validateStrip(chassisImg, 'stroller_chassis');
        if (
          trainLocoImg.width !== TRAIN_LOCO_W * TRAIN_H ||
          trainLocoImg.height !== TRAIN_L ||
          trainCoachImg.width !== TRAIN_COACH_W * TRAIN_H ||
          trainCoachImg.height !== TRAIN_L ||
          worksiteTruckImg.width !== TRUCK_W * TRUCK_H ||
          worksiteTruckImg.height !== TRUCK_L ||
          goraniImg.width !== HAZ_W * HAZ_H ||
          goraniImg.height !== HAZ_L ||
          kickraniImg.width !== HAZ_W * HAZ_H ||
          kickraniImg.height !== HAZ_L ||
          duckMomImg.width !== HAZ_W * HAZ_H ||
          duckMomImg.height !== HAZ_L ||
          ducklingImg.width !== HAZ_W * HAZ_H ||
          ducklingImg.height !== HAZ_L
        ) {
          throw new Error('Invalid auxiliary slice strip dimensions');
        }

        const fabCanvas = document.createElement('canvas');
        fabCanvas.width = fabricImg.width;
        fabCanvas.height = fabricImg.height;
        const fabCtx = fabCanvas.getContext('2d', { willReadFrequently: true });
        if (!fabCtx) return;
        fabCtx.drawImage(fabricImg, 0, 0);
        const fabricData = fabCtx.getImageData(0, 0, fabCanvas.width, fabCanvas.height);

        const riders = {} as Record<PetBreed, HTMLImageElement>;
        breedEntries.forEach(([breed], index) => {
          const img = riderImgs[index];
          validateStrip(img, breed);
          riders[breed] = img;
        });

        loadedAssets = {
          fabricData,
          chassis: chassisImg,
          riders,
          trainLoco: trainLocoImg,
          trainCoach: trainCoachImg,
          worksiteTruck: worksiteTruckImg,
          hazards: {
            gorani: goraniImg,
            kickrani: kickraniImg,
            duckMom: duckMomImg,
            duckling: ducklingImg,
          },
        };
        for (const listener of readyListeners) {
          listener();
        }
      },
    )
    .catch(() => {
      // 이미지 디코딩 실패 시 재시도 가능하도록 플래그 해제 후 폴백 렌더러 유지
      loadStarted = false;
    });
}

export function isStrollerAssetsReady(): boolean {
  return loadedAssets !== null;
}

export function subscribeStrollerAssets(listener: () => void): () => void {
  ensureStrollerAssetsLoaded();
  readyListeners.add(listener);
  return () => {
    readyListeners.delete(listener);
  };
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [39, 176, 162];
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * 3-레이어 슬라이스 스트립(패브릭 틴팅 + 섀시 + 품종 라이더)을 합성한다.
 */
function buildCompositeStrip(
  assets: LoadedAssets,
  breed: PetBreed,
  color: string,
): HTMLCanvasElement {
  const width = SLICE_W * SLICE_COUNT;
  const height = SLICE_H;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const [cr, cg, cb] = parseHexColor(color);
  const src = assets.fabricData.data;
  const tinted = ctx.createImageData(width, height);
  const dst = tinted.data;

  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a === 0) continue;
    const lum = src[i] / 205;
    dst[i] = Math.min(255, Math.round(cr * lum));
    dst[i + 1] = Math.min(255, Math.round(cg * lum));
    dst[i + 2] = Math.min(255, Math.round(cb * lum));
    dst[i + 3] = a;
  }

  ctx.putImageData(tinted, 0, 0);
  ctx.drawImage(assets.chassis, 0, 0);
  ctx.drawImage(assets.riders[breed], 0, 0);
  return canvas;
}

/**
 * 완성된 스택 알파 바깥에 단 1회 1px 다크 아웃라인을 입힌다 (SKILL.md: Outline once, never per slice).
 */
function applyOuterOutline(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  reusableOut?: ImageData,
): void {
  const srcImage = ctx.getImageData(0, 0, width, height);
  const src = srcImage.data;
  const outImage = reusableOut ?? ctx.createImageData(width, height);
  const dst = outImage.data;
  if (reusableOut) {
    dst.fill(0);
  }

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (row + x) * 4;
      if (src[idx + 3] > 128) {
        dst[idx] = src[idx];
        dst[idx + 1] = src[idx + 1];
        dst[idx + 2] = src[idx + 2];
        dst[idx + 3] = 255;
      } else {
        const up = y > 0 && src[((y - 1) * width + x) * 4 + 3] > 128;
        const dn = y < height - 1 && src[((y + 1) * width + x) * 4 + 3] > 128;
        const lt = x > 0 && src[(row + x - 1) * 4 + 3] > 128;
        const rt = x < width - 1 && src[(row + x + 1) * 4 + 3] > 128;
        if (up || dn || lt || rt) {
          dst[idx] = 26;
          dst[idx + 1] = 32;
          dst[idx + 2] = 38;
          dst[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(outImage, 0, 0);
}

function drawRawStackToBuffer(
  ctx: CanvasRenderingContext2D,
  strip: HTMLCanvasElement,
  cx: number,
  cyBase: number,
  turnRad: number,
  swayPhase: number,
  pitchTilt = 0,
): void {
  // 대칭 회전 중심 (SKILL.md: -(w - 1) * 0.5)
  const ox = -(SLICE_W - 1) * 0.5;
  const oy = -(SLICE_H - 1) * 0.5;
  ctx.imageSmoothingEnabled = false;

  for (let z = 0; z < SLICE_COUNT; z++) {
    const windX =
      swayPhase !== 0 && z > 19 ? Math.sin(swayPhase - z * 0.36) * ((z - 19) / 20) * 0.95 : 0;
    const pitchY = pitchTilt !== 0 ? (z - 14) * Math.sin(pitchTilt) * 0.72 : 0;

    ctx.save();
    ctx.translate(Math.round(cx + windX), Math.round(cyBase - z * SPACING - pitchY));
    ctx.scale(1, SQUASH);
    ctx.rotate(turnRad);
    ctx.drawImage(strip, z * SLICE_W, 0, SLICE_W, SLICE_H, ox, oy, SLICE_W, SLICE_H);
    ctx.restore();
  }
}

let portraitBuffer: HTMLCanvasElement | null = null;
let portraitCtx: CanvasRenderingContext2D | null = null;
let portraitOutImage: ImageData | null = null;

function buildPortraitDataUrl(strip: HTMLCanvasElement): string {
  const size = 64;
  if (!portraitBuffer && typeof document !== 'undefined') {
    portraitBuffer = document.createElement('canvas');
    portraitBuffer.width = size;
    portraitBuffer.height = size;
    portraitCtx = portraitBuffer.getContext('2d', { willReadFrequently: true });
    if (portraitCtx) {
      portraitOutImage = portraitCtx.createImageData(size, size);
    }
  }
  if (!portraitBuffer || !portraitCtx) return '';

  portraitCtx.clearRect(0, 0, size, size);
  // 대표 3/4 컨셉뷰 각도(-36°)로 개모차 옆면·앞발·스카프·얼굴·큰 귀까지 잘림 없이 담아낸다.
  drawRawStackToBuffer(portraitCtx, strip, size * 0.5, 52, (-36 * Math.PI) / 180, 0.8, 0);
  applyOuterOutline(portraitCtx, size, size, portraitOutImage ?? undefined);
  return portraitBuffer.toDataURL('image/png');
}

function evictOldestVariantIfNeeded(): void {
  while (variantCache.size >= MAX_VARIANT_CACHE) {
    const oldestKey = variantCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = variantCache.get(oldestKey);
    if (oldest) {
      oldest.atlas.width = 0;
      oldest.atlas.height = 0;
      oldest.strip.width = 0;
      oldest.strip.height = 0;
    }
    variantCache.delete(oldestKey);
  }
}

function getOrBakeVariant(breed: PetBreed, color: string): VariantAtlas | null {
  if (!loadedAssets) {
    ensureStrollerAssetsLoaded();
    return null;
  }
  const key = `${breed}:${color.toLowerCase()}`;
  const cached = variantCache.get(key);
  if (cached) {
    // LRU 갱신
    variantCache.delete(key);
    variantCache.set(key, cached);
    return cached;
  }

  evictOldestVariantIfNeeded();

  const strip = buildCompositeStrip(loadedAssets, breed, color);
  const atlasW = TILE_W * ANGLE_STEPS;
  const atlasH = TILE_H * SWAY_FRAMES;
  const atlas = document.createElement('canvas');
  atlas.width = atlasW;
  atlas.height = atlasH;
  const ctx = atlas.getContext('2d', { willReadFrequently: true });

  if (ctx) {
    for (let row = 0; row < SWAY_FRAMES; row++) {
      const swayPhase = row === 0 ? 0.9 : -0.9;
      const baseY = row * TILE_H + TILE_ANCHOR_Y;
      for (let step = 0; step < ANGLE_STEPS; step++) {
        const turnRad = (step / ANGLE_STEPS) * Math.PI * 2;
        const baseX = step * TILE_W + TILE_ANCHOR_X;
        drawRawStackToBuffer(ctx, strip, baseX, baseY, turnRad, swayPhase, 0);
      }
    }
    // 64개 프레임 전체를 단 1번의 패스로 아웃라인 처리해 초고속 베이킹 달성
    applyOuterOutline(ctx, atlasW, atlasH);
  }

  const variant: VariantAtlas = {
    strip,
    atlas,
  };
  variantCache.set(key, variant);
  return variant;
}

export function getStrollerPortraitUrl(breed: PetBreed, color: string): string | null {
  if (!loadedAssets) {
    ensureStrollerAssetsLoaded();
    return null;
  }
  const key = `${breed}:${color.toLowerCase()}`;
  const cachedUrl = portraitCache.get(key);
  if (cachedUrl !== undefined) {
    portraitCache.delete(key);
    portraitCache.set(key, cachedUrl);
    return cachedUrl;
  }

  // 아틀라스 전체(64프레임)를 굽지 않고 초상화 1프레임만 경량 생성
  const existingVariant = variantCache.get(key);
  const strip = existingVariant
    ? existingVariant.strip
    : buildCompositeStrip(loadedAssets, breed, color);
  const url = buildPortraitDataUrl(strip);
  if (!existingVariant) {
    strip.width = 0;
    strip.height = 0;
  }

  if (portraitCache.size >= MAX_PORTRAIT_CACHE) {
    const oldestKey = portraitCache.keys().next().value;
    if (oldestKey !== undefined) portraitCache.delete(oldestKey);
  }
  portraitCache.set(key, url);
  return url;
}

// 점프 중인 레이서를 위한 재사용 오프스크린 버퍼
let airborneBuffer: HTMLCanvasElement | null = null;
let airborneCtx: CanvasRenderingContext2D | null = null;
let airborneOutImage: ImageData | null = null;

function getAirborneBuffer(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  outImage: ImageData;
} | null {
  if (!airborneBuffer && typeof document !== 'undefined') {
    airborneBuffer = document.createElement('canvas');
    airborneBuffer.width = TILE_W;
    airborneBuffer.height = TILE_H;
    airborneCtx = airborneBuffer.getContext('2d', { willReadFrequently: true });
    if (airborneCtx) {
      airborneOutImage = airborneCtx.createImageData(TILE_W, TILE_H);
    }
  }
  return airborneBuffer && airborneCtx && airborneOutImage
    ? { canvas: airborneBuffer, ctx: airborneCtx, outImage: airborneOutImage }
    : null;
}

/**
 * 트랙 캔버스 위에 개모차 스택을 렌더링한다.
 * - 평상시에는 32방향 × 2프레임 프리베이킹 아틀라스에서 O(1) drawImage로 즉시 블리팅한다.
 * - 점프 램프 체공 시에는 3D 피치 오프셋을 실시간 적용해 앞바퀴가 들리는 입체 점프를 표현한다.
 */
export function drawStackedStroller(
  ctx: CanvasRenderingContext2D,
  breed: PetBreed,
  color: string,
  x: number,
  y: number,
  turnRad: number,
  time: number,
  racerId: number,
  moving: boolean,
  lift: number,
  liftSpeed: number,
): boolean {
  const variant = getOrBakeVariant(breed, color);
  if (!variant) return false;

  const drawW = TILE_W * WORLD_PER_ART_PX;
  const drawH = TILE_H * WORLD_PER_ART_PX;
  const destX = x - TILE_ANCHOR_X * WORLD_PER_ART_PX;
  const destY = y - TILE_ANCHOR_Y * WORLD_PER_ART_PX;

  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  if (lift > 2) {
    const air = getAirborneBuffer();
    if (air) {
      air.ctx.clearRect(0, 0, TILE_W, TILE_H);
      const pitchTilt = Math.max(-0.38, Math.min(0.42, liftSpeed / 360));
      const sway = Math.sin(time * 14 + racerId) * 1.2;
      drawRawStackToBuffer(
        air.ctx,
        variant.strip,
        TILE_ANCHOR_X,
        TILE_ANCHOR_Y,
        turnRad,
        sway,
        pitchTilt,
      );
      applyOuterOutline(air.ctx, TILE_W, TILE_H, air.outImage);
      ctx.drawImage(air.canvas, destX, destY, drawW, drawH);
      ctx.imageSmoothingEnabled = prevSmoothing;
      return true;
    }
  }

  const twoPi = Math.PI * 2;
  const normalized = ((turnRad % twoPi) + twoPi) % twoPi;
  const angleIndex = Math.round((normalized / twoPi) * ANGLE_STEPS) % ANGLE_STEPS;
  const swayFrame = moving ? Math.floor(time * 9 + racerId * 0.7) % SWAY_FRAMES : 0;

  ctx.drawImage(
    variant.atlas,
    angleIndex * TILE_W,
    swayFrame * TILE_H,
    TILE_W,
    TILE_H,
    destX,
    destY,
    drawW,
    drawH,
  );

  ctx.imageSmoothingEnabled = prevSmoothing;
  return true;
}

function bakeHorizontalTrainCar(
  strip: HTMLImageElement,
  sliceW: number,
  sliceL: number,
  sliceCount: number,
): { canvas: HTMLCanvasElement; anchorY: number } {
  const padX = 3;
  const slHScaled = Math.max(1, Math.round(sliceL * SQUASH));
  const bw = sliceW + padX * 2;
  const bh = Math.ceil(sliceL * SQUASH + sliceCount * SPACING) + 10;
  const cyBase = bh - slHScaled - 3;

  const canvas = document.createElement('canvas');
  canvas.width = bw;
  canvas.height = bh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    for (let z = 0; z < sliceCount; z++) {
      const destY = Math.round(cyBase - z * SPACING);
      ctx.drawImage(strip, z * sliceW, 0, sliceW, sliceL, padX, destY, sliceW, slHScaled);
    }
    applyOuterOutline(ctx, bw, bh);
  }
  return { canvas, anchorY: cyBase + slHScaled * 0.5 };
}

function getOrBakeTrainSprites(): BakedTrainSprites | null {
  if (!loadedAssets) {
    ensureStrollerAssetsLoaded();
    return null;
  }
  if (bakedTrain) return bakedTrain;

  const loco = bakeHorizontalTrainCar(loadedAssets.trainLoco, TRAIN_LOCO_W, TRAIN_L, TRAIN_H);
  const coach = bakeHorizontalTrainCar(loadedAssets.trainCoach, TRAIN_COACH_W, TRAIN_L, TRAIN_H);
  bakedTrain = {
    loco: loco.canvas,
    coach: coach.canvas,
    anchorY: loco.anchorY,
  };
  return bakedTrain;
}

/**
 * 3량 편성(객차 2량 + 선두 유선형 기관차 1량) Sprite-Stacked 산악 특급열차를 렌더링한다.
 */
export function drawStackedTrain(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  railY: number,
  moving: boolean,
  time: number,
): boolean {
  const sprites = getOrBakeTrainSprites();
  if (!sprites) return false;

  const scale = WORLD_PER_ART_PX;
  const coachBodyW = TRAIN_COACH_W * scale;
  const locoBodyW = TRAIN_LOCO_W * scale;
  const overlap = 4 * scale;
  const totalW = coachBodyW * 2 + locoBodyW - overlap * 2;
  const startLeft = centerX - totalW * 0.5;

  // 열차 하부 통합 지면 그림자
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(startLeft + 4, railY - 11, totalW + 4, 31, 10);
  ctx.fillStyle = 'rgba(24, 38, 35, 0.38)';
  ctx.fill();

  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  const padWorld = 3 * scale;
  const cars: Array<{ canvas: HTMLCanvasElement; bodyX: number; phase: number }> = [
    { canvas: sprites.coach, bodyX: startLeft, phase: 0 },
    { canvas: sprites.coach, bodyX: startLeft + coachBodyW - overlap, phase: 1.4 },
    { canvas: sprites.loco, bodyX: startLeft + (coachBodyW - overlap) * 2, phase: 2.8 },
  ];

  for (const car of cars) {
    // 주행 중일 때 레일 이음새를 타는 미세한 서스펜션 리듬 표현
    const rumbleY = moving ? Math.sin(time * 26 + car.phase) * 0.45 : 0;
    const drawW = car.canvas.width * scale;
    const drawH = car.canvas.height * scale;
    const destX = car.bodyX - padWorld;
    const destY = railY - sprites.anchorY * scale + rumbleY;
    ctx.drawImage(car.canvas, destX, destY, drawW, drawH);
  }

  ctx.imageSmoothingEnabled = prevSmoothing;
  ctx.restore();
  return true;
}

function getOrBakeRoamerAtlas(kind: HazardSpriteKind): HTMLCanvasElement | null {
  if (!loadedAssets) {
    ensureStrollerAssetsLoaded();
    return null;
  }
  const cached = roamerAtlasCache.get(kind);
  if (cached) return cached;

  const strip = loadedAssets.hazards[kind];
  const atlasW = TILE_W * ANGLE_STEPS;
  const atlasH = TILE_H * SWAY_FRAMES;
  const atlas = document.createElement('canvas');
  atlas.width = atlasW;
  atlas.height = atlasH;
  const ctx = atlas.getContext('2d', { willReadFrequently: true });

  if (ctx) {
    const ox = -(HAZ_W - 1) * 0.5;
    const oy = -(HAZ_L - 1) * 0.5;
    const isDuck = kind === 'duckMom' || kind === 'duckling';
    ctx.imageSmoothingEnabled = false;

    for (let row = 0; row < SWAY_FRAMES; row++) {
      const swaySign = row === 0 ? 1 : -1;
      const baseY = row * TILE_H + TILE_ANCHOR_Y;
      for (let step = 0; step < ANGLE_STEPS; step++) {
        const turnRad = (step / ANGLE_STEPS) * Math.PI * 2;
        const baseX = step * TILE_W + TILE_ANCHOR_X;
        for (let z = 0; z < HAZ_H; z++) {
          // 오리는 뒤뚱뒤뚱(좌우 엉덩이·머리 흔들림), 고라니·킥라니는 상부 흔들림 표현
          const swayX = isDuck
            ? z > 5
              ? swaySign * ((z - 5) / 22) * 0.85
              : 0
            : z > 15
              ? Math.sin(swaySign * 0.9 - z * 0.32) * 0.7
              : 0;
          ctx.save();
          ctx.translate(Math.round(baseX + swayX), Math.round(baseY - z * SPACING));
          ctx.scale(1, SQUASH);
          ctx.rotate(turnRad);
          ctx.drawImage(strip, z * HAZ_W, 0, HAZ_W, HAZ_L, ox, oy, HAZ_W, HAZ_L);
          ctx.restore();
        }
      }
    }
    applyOuterOutline(ctx, atlasW, atlasH);
  }

  roamerAtlasCache.set(kind, atlas);
  return atlas;
}

/**
 * 방해꾼 캐릭터(산길 고라니 / 도심 킥라니 / 횡단보도 어미·아기 오리)를 32방향 아틀라스로 렌더링한다.
 */
export function drawStackedRoamer(
  ctx: CanvasRenderingContext2D,
  kind: HazardSpriteKind,
  x: number,
  y: number,
  turnRad: number,
  time: number,
  roamerId: number,
  hopLift: number,
): boolean {
  const atlas = getOrBakeRoamerAtlas(kind);
  if (!atlas) return false;

  const worldScale = HAZARD_WORLD_SCALES[kind];
  const drawW = TILE_W * worldScale;
  const drawH = TILE_H * worldScale;
  const destX = x - TILE_ANCHOR_X * worldScale;
  const destY = y - hopLift - TILE_ANCHOR_Y * worldScale;

  const twoPi = Math.PI * 2;
  const normalized = ((turnRad % twoPi) + twoPi) % twoPi;
  const angleIndex = Math.round((normalized / twoPi) * ANGLE_STEPS) % ANGLE_STEPS;
  const swayRate = kind === 'duckling' ? 9.5 : kind === 'duckMom' ? 7.5 : 6.5;
  const swayFrame = Math.floor(time * swayRate + roamerId * 1.3) % SWAY_FRAMES;

  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlas,
    angleIndex * TILE_W,
    swayFrame * TILE_H,
    TILE_W,
    TILE_H,
    destX,
    destY,
    drawW,
    drawH,
  );
  ctx.imageSmoothingEnabled = prevSmoothing;
  return true;
}

function getOrBakeWorksiteTruck(angleRad: number): HTMLCanvasElement | null {
  if (!loadedAssets) {
    ensureStrollerAssetsLoaded();
    return null;
  }
  const key = Math.round(angleRad * 1000);
  const cached = bakedTruckCache.get(key);
  if (cached) return cached;

  const strip = loadedAssets.worksiteTruck;
  const canvas = document.createElement('canvas');
  canvas.width = TRUCK_TILE_W;
  canvas.height = TRUCK_TILE_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx) {
    const ox = -(TRUCK_W - 1) * 0.5;
    const oy = -(TRUCK_L - 1) * 0.5;
    // 슬라이스의 정면(+y)이 월드 축 (cos(angleRad), sin(angleRad))를 향하도록 회전각 변환
    const turnRad = angleRad - Math.PI * 0.5;
    ctx.imageSmoothingEnabled = false;
    for (let z = 0; z < TRUCK_H; z++) {
      ctx.save();
      ctx.translate(TRUCK_ANCHOR_X, Math.round(TRUCK_ANCHOR_Y - z * SPACING));
      ctx.scale(1, SQUASH);
      ctx.rotate(turnRad);
      ctx.drawImage(strip, z * TRUCK_W, 0, TRUCK_W, TRUCK_L, ox, oy, TRUCK_W, TRUCK_L);
      ctx.restore();
    }
    applyOuterOutline(ctx, TRUCK_TILE_W, TRUCK_TILE_H);
  }

  bakedTruckCache.set(key, canvas);
  return canvas;
}

/**
 * 공사장 갈림길의 6륜 중장비 덤프트럭을 프리베이킹된 Sprite-Stacking 3D 스프라이트로 렌더링한다.
 */
export function drawStackedTruck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
): boolean {
  const sprite = getOrBakeWorksiteTruck(angleRad);
  if (!sprite) return false;

  const drawW = TRUCK_TILE_W * TRUCK_WORLD_SCALE;
  const drawH = TRUCK_TILE_H * TRUCK_WORLD_SCALE;
  const destX = x - TRUCK_ANCHOR_X * TRUCK_WORLD_SCALE;
  const destY = y - TRUCK_ANCHOR_Y * TRUCK_WORLD_SCALE;

  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, destX, destY, drawW, drawH);
  ctx.imageSmoothingEnabled = prevSmoothing;
  return true;
}
