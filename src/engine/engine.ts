import { formatTime, progressAt } from '../utils/format';
import { SoundController } from './audio';
import {
  DUCK_CROSSWALK,
  FINISH,
  ICE_RUN,
  ROUNDABOUT,
  SNOW_GORGE,
  SPLITS,
  START,
  STEP,
  TRAM_CROSSING,
  WIDTH,
  clamp,
  duckCrosswalkState,
  fordDepth,
  gorgeStreamDepth,
  iceEdges,
  makeRacers,
  makeRoamers,
  stepRace,
  trackCenter,
  tramCrossingState,
  zoneAt,
} from './physics';
import { drawMinimap, drawTrack } from './renderer';
import { ensureStrollerAssetsLoaded, subscribeStrollerAssets } from './strollerSprites';
import type {
  CanvasSize,
  ImpactSource,
  RaceEvent,
  RaceHudSnapshot,
  RaceState,
  Racer,
  RankingEntry,
  ViewState,
} from './types';

const START_CAMERA = -48;
const BASE_VIEW_WIDTH = 720;
const UI_UPDATE_INTERVAL_MS = 90;

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RankTracker {
  position: number | null;
  upUntil: number;
}

type SnapshotListener = (snapshot: RaceHudSnapshot) => void;

export class PawRallyEngine {
  private trackCanvas: HTMLCanvasElement | null = null;
  private trackContext: CanvasRenderingContext2D | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapContext: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;

  private readonly sound = new SoundController();
  private readonly listeners = new Set<SnapshotListener>();

  private readonly race: RaceState = {
    state: 'ready',
    racers: [],
    arrivals: [],
    time: 0,
    phase: 0,
    leader: null,
    countdownLeft: 0,
    accumulator: 0,
    farthest: START,
    tramTriggerTime: null,
    duckTriggerTime: null,
    roamers: [],
  };

  private readonly view: ViewState = {
    width: 1,
    height: 1,
    scale: 1,
    baseScale: 1,
    ratio: 1,
    left: 0,
    camera: START_CAMERA,
  };

  private readonly mapSize: CanvasSize = {
    width: 1,
    height: 1,
    ratio: 1,
  };

  private rankTrackers = new Map<number, RankTracker>();
  private zoomMultiplier = 1.25;
  private lastTick = 0;
  private lastUiSync = 0;
  private needsPaint = true;
  private lastClick = -5;
  private lastGoraniCry = -5;
  private lastKickraniHorn = -5;
  private lastDuckImpact = -5;
  private lastAlert = -5;
  private lastBump = -5;
  private lastSkiJump = -5;
  private lastGorgeDrop = -5;
  private lastTramBell = -5;
  private lastDuckQuack = -5;
  private lastOvertake = -5;
  private tramPassPlayed = false;
  private previousLeaderId: number | null = null;
  private countdownDigit: string | null = null;
  private showPodium = false;
  private inspectY: number | null = null;
  private holdingMinimap = false;
  private previewSeed = Math.floor(Math.random() * 0xffffffff);
  private unsubscribeSprites: (() => void) | null = null;
  private snapshot: RaceHudSnapshot;

  constructor(initialNames: string[] = []) {
    ensureStrollerAssetsLoaded();
    this.setRacers(initialNames, false);
    this.snapshot = this.buildSnapshot();
  }

  attach(trackCanvas: HTMLCanvasElement, minimapCanvas: HTMLCanvasElement): void {
    this.detach();
    this.trackCanvas = trackCanvas;
    this.minimapCanvas = minimapCanvas;
    this.trackContext = trackCanvas.getContext('2d', { alpha: false });
    this.minimapContext = minimapCanvas.getContext('2d');

    this.unsubscribeSprites = subscribeStrollerAssets(() => {
      this.requestPaint();
      this.emitSnapshot();
    });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(trackCanvas);
    this.resizeObserver.observe(minimapCanvas);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.handleResize();
    this.requestPaint();
  }

  detach(): void {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTick = 0;
    this.holdingMinimap = false;
    this.unsubscribeSprites?.();
    this.unsubscribeSprites = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.trackCanvas = null;
    this.trackContext = null;
    this.minimapCanvas = null;
    this.minimapContext = null;
  }

  dispose(): void {
    this.detach();
    this.unsubscribeSprites?.();
    this.unsubscribeSprites = null;
    this.sound.dispose();
    this.listeners.clear();
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): RaceHudSnapshot {
    return this.snapshot;
  }

  setPreviewRacers(names: string[]): void {
    if (this.race.state !== 'ready') return;
    this.inspectY = null;
    this.setRacers(names, false);
    this.emitSnapshot();
  }

  start(names: string[]): void {
    if (
      this.race.state === 'countdown' ||
      this.race.state === 'running' ||
      this.race.state === 'paused'
    ) {
      return;
    }
    this.sound.unlock();
    this.sound.stopBgm(0.08);
    this.previewSeed = Math.floor(Math.random() * 0xffffffff);
    this.setRacers(names, true);
    this.race.phase = (Math.random() - 0.5) * 0.75;
    this.race.state = 'countdown';
    this.race.countdownLeft = 2.7;
    this.lastClick = -5;
    this.lastGoraniCry = -5;
    this.lastKickraniHorn = -5;
    this.lastDuckImpact = -5;
    this.lastAlert = -5;
    this.lastBump = -5;
    this.lastSkiJump = -5;
    this.lastGorgeDrop = -5;
    this.lastTramBell = -5;
    this.lastDuckQuack = -5;
    this.lastOvertake = -5;
    this.tramPassPlayed = false;
    this.previousLeaderId = null;
    this.showPodium = false;
    this.inspectY = null;
    this.holdingMinimap = false;
    this.countdownDigit = '3';
    this.sound.playCountdownTick(3);
    this.emitSnapshot();
    this.requestPaint();
  }

  reset(names: string[]): void {
    this.sound.stopBgm(0.18);
    this.race.state = 'ready';
    this.race.phase = 0;
    this.showPodium = false;
    this.inspectY = null;
    this.holdingMinimap = false;
    this.countdownDigit = null;
    this.previousLeaderId = null;
    this.previewSeed = Math.floor(Math.random() * 0xffffffff);
    this.setRacers(names, false);
    this.emitSnapshot();
  }

  togglePause(): void {
    if (this.race.state !== 'running' && this.race.state !== 'paused') return;
    this.race.state = this.race.state === 'running' ? 'paused' : 'running';
    if (this.race.state === 'running') {
      // 재개하면 리더 추적 카메라로 복귀하므로 정지 중 살펴본 위치는 버린다.
      this.inspectY = null;
      this.sound.unlock();
      this.sound.resumeBgm();
    } else {
      this.sound.pauseBgm();
    }
    this.race.accumulator = 0;
    this.emitSnapshot();
    this.requestPaint();
  }

  setZoom(multiplier: number): void {
    this.zoomMultiplier = multiplier;
    this.applyZoom();
  }

  dismissPodium(): void {
    if (!this.showPodium) return;
    this.showPodium = false;
    this.emitSnapshot();
  }

  inspectAtMinimapY(localY: number, holding = false): void {
    const wasInspecting = this.inspectY !== null;
    if (holding) {
      this.holdingMinimap = true;
    }
    const pad = 6;
    const usableHeight = Math.max(1, this.mapSize.height - pad * 2);
    const ratio = clamp((localY - pad) / usableHeight, 0, 1);
    this.inspectY = START + ratio * (FINISH - START);
    if (this.race.state === 'running' && !wasInspecting) {
      // 주행 중 미니맵을 처음 누른 순간 해당 구간을 즉시 비추고 이후 드래그는 부드럽게 추적한다.
      this.moveCamera(0, true);
    }
    if (this.showPodium || !wasInspecting) {
      this.showPodium = false;
      this.emitSnapshot();
    }
    this.requestPaint();
  }

  releaseMinimapInspect(): void {
    if (!this.holdingMinimap && !(this.race.state === 'running' && this.inspectY !== null)) {
      return;
    }
    this.holdingMinimap = false;
    if (this.race.state === 'running' && this.inspectY !== null) {
      this.inspectY = null;
      this.moveCamera(0, true);
      this.emitSnapshot();
      this.requestPaint();
    }
  }

  unlockSound(): void {
    this.sound.unlock();
  }

  async toggleSound(): Promise<void> {
    await this.sound.toggle();
    this.emitSnapshot();
  }

  private setRacers(names: string[], release: boolean): void {
    const rng = release ? Math.random : createSeededRandom(this.previewSeed);
    this.race.racers = makeRacers(names, rng, release);
    this.race.arrivals = [];
    this.race.leader = null;
    this.race.time = 0;
    this.race.accumulator = 0;
    this.race.farthest = START;
    this.race.tramTriggerTime = null;
    this.race.duckTriggerTime = null;
    this.race.roamers = makeRoamers(Math.random);
    this.rankTrackers = new Map(
      this.race.racers.map(racer => [racer.id, { position: null, upUntil: 0 }]),
    );
    this.positionSummit();
    this.requestPaint();
  }

  private scheduleFrame(): void {
    if (this.rafId !== null || !this.trackContext || !this.minimapContext) return;
    this.lastTick = 0;
    this.rafId = requestAnimationFrame(this.animate);
  }

  private requestPaint(): void {
    this.needsPaint = true;
    this.scheduleFrame();
  }

  private positionSummit(): boolean {
    const prevScale = this.view.scale;
    const prevLeft = this.view.left;
    const prevCamera = this.view.camera;
    this.view.scale = this.view.baseScale;
    this.view.left = clamp(
      trackCenter(START) - this.view.width / this.view.scale / 2,
      0,
      Math.max(0, WIDTH - this.view.width / this.view.scale),
    );
    this.view.camera = clamp(START - (this.view.height / this.view.scale) * 0.57, START_CAMERA, 70);
    return (
      this.view.scale !== prevScale ||
      this.view.left !== prevLeft ||
      this.view.camera !== prevCamera
    );
  }

  private applyZoom(): void {
    this.view.baseScale = (this.view.width / BASE_VIEW_WIDTH) * this.zoomMultiplier;
    this.moveCamera(0, true);
    this.requestPaint();
  }

  private resizeCanvas(element: HTMLCanvasElement, dimensions: CanvasSize): void {
    const { width, height } = element.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (element.width !== pixelWidth) element.width = pixelWidth;
    if (element.height !== pixelHeight) element.height = pixelHeight;
    dimensions.width = width;
    dimensions.height = height;
    dimensions.ratio = ratio;
  }

  private handleVisibilityChange = (): void => {
    if (this.race.state !== 'running') return;
    if (document.hidden) {
      this.sound.pauseBgm();
    } else {
      this.sound.resumeBgm();
    }
  };

  private handleResize(): void {
    if (!this.trackCanvas || !this.minimapCanvas) return;
    this.resizeCanvas(this.trackCanvas, this.view);
    this.resizeCanvas(this.minimapCanvas, this.mapSize);
    this.applyZoom();
  }

  private moveCamera(delta: number, snap = false): boolean {
    const inspecting = this.inspectY !== null;
    if (!snap && !inspecting && this.race.state !== 'running' && this.race.state !== 'finished') {
      return false;
    }
    if ((this.race.state === 'ready' || this.race.state === 'countdown') && !inspecting) {
      return this.positionSummit();
    }

    if (inspecting && this.inspectY !== null) {
      const y = this.inspectY;
      const liveHold = this.race.state === 'running';
      const atRoundabout = Math.abs(y - ROUNDABOUT.y + 38) < ROUNDABOUT.outerRadius + 55;
      const wideShot =
        atRoundabout ||
        (y >= SNOW_GORGE.from - 95 && y <= SNOW_GORGE.to + 24) ||
        SPLITS.some(split => y >= split.from - 105 && y <= split.to + 27);
      const desiredScale = wideShot
        ? Math.min(this.view.baseScale, this.view.width / 665)
        : this.view.baseScale;
      const currentScale = this.view.scale;
      this.view.scale =
        snap || Math.abs(desiredScale - currentScale) < 0.001
          ? desiredScale
          : currentScale +
            (desiredScale - currentScale) * (1 - Math.exp(-(liveHold ? 11 : 6.5) * delta));
      const viewSpan = this.view.height / this.view.scale;
      const viewWidth = this.view.width / this.view.scale;
      const targetX = clamp(
        (atRoundabout ? ROUNDABOUT.x : trackCenter(y)) - viewWidth / 2,
        0,
        Math.max(0, WIDTH - viewWidth),
      );
      const targetY = clamp(
        y - viewSpan * 0.5,
        START_CAMERA,
        Math.max(START_CAMERA, FINISH + 226 - viewSpan),
      );
      const previousX = this.view.left;
      const previousY = this.view.camera;
      const panRate = liveHold ? 16 : 9;
      const scrollRate = liveHold ? 18 : 10;
      this.view.left =
        snap || Math.abs(targetX - previousX) < 0.5
          ? targetX
          : previousX + (targetX - previousX) * (1 - Math.exp(-panRate * delta));
      this.view.camera =
        snap || Math.abs(targetY - previousY) < 0.5
          ? targetY
          : previousY + (targetY - previousY) * (1 - Math.exp(-scrollRate * delta));
      return (
        this.view.left !== previousX ||
        this.view.camera !== previousY ||
        this.view.scale !== currentScale
      );
    }

    const latest = this.race.arrivals.at(-1);
    const presentFinish =
      this.race.state === 'finished' ||
      (latest !== undefined && latest.time !== null && this.race.time - latest.time < 0.68);
    const racer = this.race.leader;
    const y = presentFinish ? FINISH : (racer?.y ?? START);
    const atRoundabout = Math.abs(y - ROUNDABOUT.y + 38) < ROUNDABOUT.outerRadius + 55;
    const wideShot =
      atRoundabout ||
      (y >= SNOW_GORGE.from - 95 && y <= SNOW_GORGE.to + 24) ||
      SPLITS.some(split => y >= split.from - 105 && y <= split.to + 27);
    const desiredScale = wideShot
      ? Math.min(this.view.baseScale, this.view.width / 665)
      : this.view.baseScale;
    const currentScale = this.view.scale;
    this.view.scale =
      snap || Math.abs(desiredScale - currentScale) < 0.001
        ? desiredScale
        : currentScale + (desiredScale - currentScale) * (1 - Math.exp(-4.8 * delta));

    const viewSpan = this.view.height / this.view.scale;
    const viewWidth = this.view.width / this.view.scale;
    const approach = atRoundabout
      ? ROUNDABOUT.x
      : trackCenter(y + Math.min(wideShot ? 86 : 135, viewSpan * 0.28));
    const racerX = racer?.x ?? approach;
    const balance = wideShot ? 0.78 : 0.5;
    const x = presentFinish
      ? trackCenter(FINISH)
      : clamp(
          racerX + (approach - racerX) * balance,
          racerX - viewWidth * 0.31,
          racerX + viewWidth * 0.31,
        );
    const leadPosition = presentFinish ? 0.61 : wideShot ? 0.45 : 0.39;
    const targetY = clamp(
      y - viewSpan * leadPosition,
      START_CAMERA,
      Math.max(START_CAMERA, FINISH + 226 - viewSpan),
    );
    const targetX = clamp(x - viewWidth / 2, 0, Math.max(0, WIDTH - viewWidth));
    const previousX = this.view.left;
    const previousY = this.view.camera;
    this.view.left =
      snap || Math.abs(targetX - previousX) < 0.5
        ? targetX
        : previousX + (targetX - previousX) * (1 - Math.exp(-5.4 * delta));
    this.view.camera =
      snap || Math.abs(targetY - previousY) < 0.5
        ? targetY
        : previousY + (targetY - previousY) * (1 - Math.exp(-8.6 * delta));

    return (
      this.view.left !== previousX ||
      this.view.camera !== previousY ||
      this.view.scale !== currentScale
    );
  }

  private isPointVisible(x: number, y: number, margin = 0): boolean {
    const viewWidth = this.view.width / this.view.scale;
    const viewHeight = this.view.height / this.view.scale;
    return (
      x >= this.view.left - margin &&
      x <= this.view.left + viewWidth + margin &&
      y >= this.view.camera - margin &&
      y <= this.view.camera + viewHeight + margin
    );
  }

  private panForX(x: number): number {
    const viewWidth = Math.max(1, this.view.width / this.view.scale);
    return clamp(((x - this.view.left) / viewWidth) * 2 - 1, -0.75, 0.75);
  }

  private handleImpact = (racer: Racer, obstacle: ImpactSource, strength: number): void => {
    if (obstacle.type === 'gorani') {
      if (this.isPointVisible(racer.x, racer.y, 44) && this.race.time - this.lastGoraniCry > 0.34) {
        this.lastGoraniCry = this.race.time;
        this.sound.playImpact(obstacle, zoneAt(racer.y), strength, this.panForX(racer.x));
      }
      return;
    }
    if (obstacle.type === 'kickrani') {
      if (
        this.isPointVisible(racer.x, racer.y, 44) &&
        this.race.time - this.lastKickraniHorn > 0.32
      ) {
        this.lastKickraniHorn = this.race.time;
        this.sound.playImpact(obstacle, zoneAt(racer.y), strength, this.panForX(racer.x));
      }
      return;
    }
    if (obstacle.type === 'duckCrosswalk') {
      if (
        this.isPointVisible(racer.x, racer.y, 44) &&
        this.race.time - this.lastDuckImpact > 0.28
      ) {
        this.lastDuckImpact = this.race.time;
        this.sound.playImpact(obstacle, zoneAt(racer.y), strength, this.panForX(racer.x));
      }
      return;
    }
    if (this.isPointVisible(racer.x, racer.y) && this.race.time - this.lastClick > 0.075) {
      this.lastClick = this.race.time;
      this.sound.playImpact(obstacle, zoneAt(racer.y), strength, this.panForX(racer.x));
    }
  };

  private handleEvent = (event: RaceEvent): void => {
    if (!this.isPointVisible(event.x, event.y, 48)) return;
    const pan = this.panForX(event.x);
    if (event.type === 'roamerCharge') {
      if (this.race.time - this.lastAlert > 0.28) {
        this.lastAlert = this.race.time;
        this.sound.playRoamerAlert(event.kind, pan);
      }
    } else if (event.type === 'speedBump') {
      if (this.race.time - this.lastBump > 0.14) {
        this.lastBump = this.race.time;
        this.sound.playSpeedBump(pan);
      }
    } else if (event.type === 'skiJump') {
      if (this.race.time - this.lastSkiJump > 0.11) {
        this.lastSkiJump = this.race.time;
        this.sound.playSkiJump(event.power, pan);
      }
    } else if (event.type === 'gorgeDrop') {
      if (this.race.time - this.lastGorgeDrop > 0.13) {
        this.lastGorgeDrop = this.race.time;
        this.sound.playGorgeDrop(pan);
      }
    }
  };

  private simulate(delta: number): void {
    this.race.accumulator += delta;
    while (this.race.accumulator >= STEP) {
      this.race.time += STEP;
      this.race.accumulator -= STEP;
      const results = stepRace(this.race, this.handleImpact, this.handleEvent);
      for (const result of results) {
        result.finishIndex = this.race.arrivals.length;
        this.race.arrivals.push(result);
        const position = this.race.arrivals.length;
        this.sound.playArrival(position);
      }
      if (this.race.arrivals.length === this.race.racers.length) {
        const lastArrival = this.race.arrivals.at(-1);
        this.race.state = 'finished';
        this.race.time = Math.max(this.race.time, (lastArrival?.time ?? this.race.time) + 0.56);
        this.inspectY = null;
        this.holdingMinimap = false;
        this.showPodium = true;
        this.sound.stopBgm(0.12);
        this.sound.playFinishFanfare();
        this.emitSnapshot();
        break;
      }
    }

    let leader: Racer | null = null;
    for (const racer of this.race.racers) {
      if (racer.time !== null) continue;
      if (leader === null || racer.y > leader.y || (racer.y === leader.y && racer.id < leader.id)) {
        leader = racer;
      }
    }
    this.race.leader = leader ?? this.race.arrivals[0] ?? null;
    const frontY = this.race.arrivals.length ? FINISH : (this.race.leader?.y ?? START);
    this.race.farthest = Math.max(this.race.farthest, frontY);

    if (this.race.state === 'running') {
      // 선두 역전 사운드 (출발 직후 혼전 구간 제외)
      if (leader && this.race.arrivals.length === 0) {
        if (
          this.previousLeaderId !== null &&
          this.previousLeaderId !== leader.id &&
          this.race.time > 1.4 &&
          this.race.time - this.lastOvertake > 0.9
        ) {
          this.lastOvertake = this.race.time;
          this.sound.playOvertake();
        }
        this.previousLeaderId = leader.id;
      }

      // 도심 트램 건널목 경고벨 & 열차 통과음
      const viewHeight = this.view.height / this.view.scale;
      const tramVisible =
        TRAM_CROSSING.y >= this.view.camera - 90 &&
        TRAM_CROSSING.y <= this.view.camera + viewHeight + 90;
      if (tramVisible) {
        const tramStatus = tramCrossingState(
          TRAM_CROSSING,
          this.race.time,
          this.race.phase,
          this.race.tramTriggerTime,
          this.race.farthest,
        );
        if (tramStatus.warning && this.race.time - this.lastTramBell >= 0.46) {
          this.lastTramBell = this.race.time;
          this.sound.playTramBell(this.panForX(TRAM_CROSSING.x));
        }
        if (tramStatus.tram) {
          if (!this.tramPassPlayed) {
            this.tramPassPlayed = true;
            this.sound.playTramPass(this.panForX(tramStatus.tram.x));
          }
        } else {
          this.tramPassPlayed = false;
        }
      }

      // 횡단보도 오리떼 꽥꽥/삐약 환경음
      const duckVisible =
        DUCK_CROSSWALK.y >= this.view.camera - 70 &&
        DUCK_CROSSWALK.y <= this.view.camera + viewHeight + 70;
      if (duckVisible && this.race.time - this.lastDuckQuack >= 0.62) {
        const duckStatus = duckCrosswalkState(
          DUCK_CROSSWALK,
          this.race.time,
          this.race.phase,
          this.race.duckTriggerTime,
          this.race.farthest,
        );
        if (duckStatus.marching && duckStatus.ducks.length > 0) {
          this.lastDuckQuack = this.race.time;
          const sample = duckStatus.ducks[Math.floor(Math.random() * duckStatus.ducks.length)];
          this.sound.playDuckQuack(this.panForX(sample.x), sample.kind === 'duckMom');
        }
      }

      // 다이나믹 BGM & 지형 주행 환경음 텔레메트리 동기화
      const focusRacer = leader ?? this.race.leader;
      let onIce = false;
      let inFord = false;
      if (focusRacer) {
        if (focusRacer.y > ICE_RUN.from && focusRacer.y < ICE_RUN.to) {
          const [iceLeft, iceRight] = iceEdges(focusRacer.y);
          onIce = focusRacer.x > iceLeft && focusRacer.x < iceRight;
        }
        inFord =
          fordDepth(focusRacer.x, focusRacer.y) > 0.08 ||
          (focusRacer.inGorge && gorgeStreamDepth(focusRacer.x, focusRacer.y) > 0.1);
      }
      this.sound.updateRaceTelemetry({
        active: true,
        zoneIndex: zoneAt(this.race.farthest),
        progress: progressAt(this.race.farthest),
        leaderSpeed: focusRacer ? Math.hypot(focusRacer.vx, focusRacer.vy) : 0,
        onIce,
        inFord,
      });
    }
  }

  private buildRankings(): RankingEntry[] {
    const active = this.race.racers.filter(racer => racer.time === null);
    const started = this.race.state !== 'ready' && this.race.state !== 'countdown';
    if (started) {
      active.sort((a, b) => b.y - a.y || b.vy - a.vy || a.id - b.id);
    }
    const ordered = this.race.arrivals.concat(active);

    return ordered.map((racer, index) => {
      const tracker = this.rankTrackers.get(racer.id) ?? { position: null, upUntil: 0 };
      const position = index + 1;
      if (
        started &&
        racer.time === null &&
        tracker.position !== null &&
        tracker.position > position
      ) {
        tracker.upUntil = this.race.time + 0.42;
      }
      const isMovingUp = racer.time === null && this.race.time < tracker.upUntil;
      tracker.position = started ? position : null;
      this.rankTrackers.set(racer.id, tracker);

      let metaText = '대기';
      if (racer.time !== null) {
        metaText = formatTime(racer.time, 2);
      } else if (started) {
        metaText = `${isMovingUp ? '↑ ' : ''}${progressAt(racer.y)}%`;
      }

      return {
        id: racer.id,
        name: racer.name,
        pet: racer.pet,
        breed: racer.breed,
        color: racer.color,
        position: started ? position : null,
        isLeading: started && index === 0,
        isMovingUp,
        isFinished: racer.time !== null,
        metaText,
      };
    });
  }

  private buildSnapshot(): RaceHudSnapshot {
    const zoneIndex = zoneAt(this.race.farthest);
    const lastArrival = this.race.arrivals.at(-1);
    const championRacer = this.race.arrivals[0];
    const champion =
      this.race.state === 'finished' && championRacer && championRacer.time !== null
        ? {
            name: championRacer.name,
            pet: championRacer.pet,
            breed: championRacer.breed,
            color: championRacer.color,
            time: championRacer.time,
            totalRacers: this.race.racers.length,
          }
        : null;

    return {
      status: this.race.state,
      zoneIndex,
      progress: progressAt(this.race.farthest),
      clockSeconds:
        this.race.state === 'finished' && lastArrival?.time != null
          ? lastArrival.time
          : this.race.time,
      countdownDigit: this.countdownDigit,
      rankings: this.buildRankings(),
      finishedCount: this.race.arrivals.length,
      totalCount: this.race.racers.length,
      champion,
      showPodium: this.showPodium,
      isInspecting: this.inspectY !== null,
      soundOn: this.sound.isEnabled,
    };
  }

  private emitSnapshot(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private animate = (now: number): void => {
    this.rafId = null;
    // on-demand 프레임의 첫 틱은 lastTick이 0이라 delta가 0이 되는데,
    // easing 기반 카메라 이동이 한 프레임도 진행되지 않아 루프가 바로
    // 멈추므로(미니맵 클릭 무반응) 공칭 델타로 시작한다.
    const delta = this.lastTick ? clamp((now - this.lastTick) / 1000, 0, 0.06) : 1 / 60;
    this.lastTick = now;

    if (this.race.state === 'countdown') {
      this.race.countdownLeft -= delta;
      if (this.race.countdownLeft <= 0) {
        this.race.state = 'running';
        this.countdownDigit = null;
        // 카운트다운 중 미니맵을 계속 누르고 있는 경우가 아니라면 출발과 함께 리더 추적 카메라로 전환한다.
        if (!this.holdingMinimap) {
          this.inspectY = null;
        }
        this.sound.playRaceStart();
        this.sound.startBgm();
        this.emitSnapshot();
      } else {
        const digit = String(Math.ceil(this.race.countdownLeft / 0.9));
        if (this.countdownDigit !== digit) {
          this.countdownDigit = digit;
          this.sound.playCountdownTick(Number(digit));
          this.emitSnapshot();
        }
      }
    }

    if (this.race.state === 'running') {
      this.simulate(delta);
      this.needsPaint = true;
      if (now - this.lastUiSync >= UI_UPDATE_INTERVAL_MS) {
        this.lastUiSync = now;
        this.emitSnapshot();
      }
    }

    const cameraMoved = this.moveCamera(delta);
    if (cameraMoved) {
      this.needsPaint = true;
    }

    if (this.needsPaint && this.trackContext && this.minimapContext) {
      drawTrack(this.trackContext, this.view, this.race);
      drawMinimap(this.minimapContext, this.mapSize, this.view, this.race);
      this.needsPaint = false;
    }

    const keepRunning =
      this.race.state === 'countdown' || this.race.state === 'running' || cameraMoved;
    if (keepRunning && this.trackContext && this.minimapContext) {
      this.rafId = requestAnimationFrame(this.animate);
    } else {
      this.lastTick = 0;
    }
  };
}
