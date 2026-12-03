import { formatTime, progressAt } from '../utils/format';
import { SoundController } from './audio';
import {
  FINISH,
  ROUNDABOUT,
  SPLITS,
  START,
  STEP,
  WIDTH,
  clamp,
  makeRacers,
  makeRoamers,
  stepRace,
  trackCenter,
  zoneAt,
} from './physics';
import { drawMinimap, drawTrack } from './renderer';
import { ensureStrollerAssetsLoaded, subscribeStrollerAssets } from './strollerSprites';
import type {
  CanvasSize,
  ImpactSource,
  RaceHudSnapshot,
  RaceState,
  Racer,
  RankingEntry,
  ViewState,
} from './types';

const START_CAMERA = -48;
const BASE_VIEW_WIDTH = 720;
const UI_UPDATE_INTERVAL_MS = 90;

const CHALLENGE_NAMES: Partial<Record<ImpactSource['type'], string>> = {
  snowball: '굴러오는 눈덩이',
  log: '움직이는 통나무',
  bridgeGate: '다리 차단기',
  crossing: '교대 차단기',
  tramCrossing: '달려오는 기차',
  truck: '공사 차량',
  roundabout: '회전 막대',
  duckCrosswalk: '횡단보도 오리떼',
  gorani: '야생 고라니',
  kickrani: '무법 킥라니',
};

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
  private lastChallengeNotice = -5;
  private eventMessage = '';
  private countdownDigit: string | null = null;
  private showPodium = false;
  private inspectY: number | null = null;
  private unsubscribeSprites: (() => void) | null = null;
  private snapshot: RaceHudSnapshot;

  constructor(initialNames: string[] = []) {
    ensureStrollerAssetsLoaded();
    this.unsubscribeSprites = subscribeStrollerAssets(() => {
      this.needsPaint = true;
      this.emitSnapshot();
    });
    this.setRacers(initialNames, false);
    this.snapshot = this.buildSnapshot();
  }

  attach(trackCanvas: HTMLCanvasElement, minimapCanvas: HTMLCanvasElement): void {
    this.detach();
    this.trackCanvas = trackCanvas;
    this.minimapCanvas = minimapCanvas;
    this.trackContext = trackCanvas.getContext('2d', { alpha: false });
    this.minimapContext = minimapCanvas.getContext('2d');

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(trackCanvas);
    this.resizeObserver.observe(minimapCanvas);

    this.handleResize();
    this.lastTick = 0;
    this.rafId = requestAnimationFrame(this.animate);
  }

  detach(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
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
    this.setRacers(names, true);
    this.race.phase = (Math.random() - 0.5) * 0.75;
    this.race.state = 'countdown';
    this.race.countdownLeft = 2.7;
    this.lastClick = -5;
    this.lastChallengeNotice = -5;
    this.showPodium = false;
    this.inspectY = null;
    this.countdownDigit = '3';
    this.eventMessage = '';
    this.sound.tone(440, 0.12, 0.05);
    this.emitSnapshot();
  }

  reset(names: string[]): void {
    this.race.state = 'ready';
    this.race.phase = 0;
    this.showPodium = false;
    this.inspectY = null;
    this.countdownDigit = null;
    this.eventMessage = '';
    this.setRacers(names, false);
    this.emitSnapshot();
  }

  togglePause(): void {
    if (this.race.state !== 'running' && this.race.state !== 'paused') return;
    this.race.state = this.race.state === 'running' ? 'paused' : 'running';
    this.race.accumulator = 0;
    this.emitSnapshot();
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

  inspectAtMinimapY(localY: number): void {
    if (this.race.state !== 'finished') return;
    const pad = 6;
    const usableHeight = Math.max(1, this.mapSize.height - pad * 2);
    const ratio = clamp((localY - pad) / usableHeight, 0, 1);
    this.inspectY = START + ratio * (FINISH - START);
    if (this.showPodium) {
      this.showPodium = false;
      this.emitSnapshot();
    }
    this.needsPaint = true;
  }

  async toggleSound(): Promise<void> {
    await this.sound.toggle();
    this.emitSnapshot();
  }

  private setRacers(names: string[], release: boolean): void {
    this.race.racers = makeRacers(names, Math.random, release);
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
    this.needsPaint = true;
  }

  private positionSummit(): void {
    this.view.scale = this.view.baseScale;
    this.view.left = clamp(
      trackCenter(START) - this.view.width / this.view.scale / 2,
      0,
      Math.max(0, WIDTH - this.view.width / this.view.scale),
    );
    this.view.camera = clamp(START - (this.view.height / this.view.scale) * 0.57, START_CAMERA, 70);
  }

  private applyZoom(): void {
    this.view.baseScale = (this.view.width / BASE_VIEW_WIDTH) * this.zoomMultiplier;
    this.moveCamera(0, true);
    this.needsPaint = true;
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

  private handleResize(): void {
    if (!this.trackCanvas || !this.minimapCanvas) return;
    this.resizeCanvas(this.trackCanvas, this.view);
    this.resizeCanvas(this.minimapCanvas, this.mapSize);
    this.applyZoom();
  }

  private moveCamera(delta: number, snap = false): boolean {
    if (!snap && this.race.state !== 'running' && this.race.state !== 'finished') return false;
    if (this.race.state === 'ready' || this.race.state === 'countdown') {
      this.positionSummit();
      return true;
    }

    if (this.race.state === 'finished' && this.inspectY !== null) {
      const y = this.inspectY;
      const atRoundabout = Math.abs(y - ROUNDABOUT.y + 38) < ROUNDABOUT.outerRadius + 55;
      const wideShot =
        atRoundabout || SPLITS.some(split => y >= split.from - 105 && y <= split.to + 27);
      const desiredScale = wideShot
        ? Math.min(this.view.baseScale, this.view.width / 665)
        : this.view.baseScale;
      const currentScale = this.view.scale;
      this.view.scale =
        snap || Math.abs(desiredScale - currentScale) < 0.001
          ? desiredScale
          : currentScale + (desiredScale - currentScale) * (1 - Math.exp(-6.5 * delta));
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
      this.view.left =
        snap || Math.abs(targetX - previousX) < 0.5
          ? targetX
          : previousX + (targetX - previousX) * (1 - Math.exp(-9 * delta));
      this.view.camera =
        snap || Math.abs(targetY - previousY) < 0.5
          ? targetY
          : previousY + (targetY - previousY) * (1 - Math.exp(-10 * delta));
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
      atRoundabout || SPLITS.some(split => y >= split.from - 105 && y <= split.to + 27);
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

  private handleImpact = (racer: Racer, obstacle: ImpactSource, strength: number): void => {
    const visible =
      racer.x >= this.view.left &&
      racer.x <= this.view.left + this.view.width / this.view.scale &&
      racer.y >= this.view.camera &&
      racer.y <= this.view.camera + this.view.height / this.view.scale;

    if (visible && this.race.time - this.lastClick > 0.1) {
      this.lastClick = this.race.time;
      if (obstacle.type === 'tramCrossing') {
        this.sound.tone(195, 0.14, 0.045);
        this.sound.tone(330, 0.11, 0.032, 0.04);
      } else if (obstacle.type === 'gorani') {
        this.sound.tone(380, 0.08, 0.036);
        this.sound.tone(260, 0.1, 0.03, 0.04);
      } else if (obstacle.type === 'kickrani') {
        this.sound.tone(660, 0.06, 0.032);
        this.sound.tone(520, 0.08, 0.03, 0.04);
      } else if (obstacle.type === 'duckCrosswalk') {
        // 오리 꽥꽥 리듬의 경쾌한 더블 톤
        this.sound.tone(540, 0.07, 0.034);
        this.sound.tone(485, 0.09, 0.032, 0.055);
      } else {
        this.sound.tone(
          obstacle.type === 'rock' ? 160 : 290,
          0.09,
          Math.min(0.035, strength * 0.00009),
        );
      }
    }

    const challengeName = CHALLENGE_NAMES[obstacle.type];
    const isDynamicHit =
      (obstacle.type === 'tramCrossing' ||
        obstacle.type === 'duckCrosswalk' ||
        obstacle.type === 'gorani' ||
        obstacle.type === 'kickrani') &&
      strength > 85;
    if (
      visible &&
      challengeName &&
      !this.race.arrivals.length &&
      strength > 85 &&
      (isDynamicHit || racer.vy < 90) &&
      this.race.time - this.lastChallengeNotice > (isDynamicHit ? 0.65 : 1.1)
    ) {
      this.lastChallengeNotice = this.race.time;
      this.eventMessage = isDynamicHit
        ? `${racer.name} · ${challengeName}와 충돌!`
        : `${racer.name} · ${challengeName}에 제동`;
    }
  };

  private simulate(delta: number): void {
    this.race.accumulator += delta;
    while (this.race.accumulator >= STEP) {
      this.race.time += STEP;
      this.race.accumulator -= STEP;
      const results = stepRace(this.race, this.handleImpact);
      for (const result of results) {
        this.race.arrivals.push(result);
        const position = this.race.arrivals.length;
        this.eventMessage = `${position}위 ${result.name} 완주`;
        this.sound.tone(position === 1 ? 720 : 490, 0.17, 0.055);
        if (position === 1) this.sound.tone(960, 0.22, 0.045, 0.13);
      }
      if (this.race.arrivals.length === this.race.racers.length) {
        const lastArrival = this.race.arrivals.at(-1);
        this.race.state = 'finished';
        this.race.time = Math.max(this.race.time, (lastArrival?.time ?? this.race.time) + 0.56);
        this.eventMessage = '';
        this.showPodium = true;
        this.emitSnapshot();
        break;
      }
    }

    const active = this.race.racers
      .filter(racer => racer.time === null)
      .sort((a, b) => b.y - a.y || a.id - b.id);
    this.race.leader = active[0] ?? this.race.arrivals[0] ?? null;
    const frontY = this.race.arrivals.length ? FINISH : (this.race.leader?.y ?? START);
    this.race.farthest = Math.max(this.race.farthest, frontY);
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
      eventMessage: this.eventMessage,
      countdownDigit: this.countdownDigit,
      rankings: this.buildRankings(),
      finishedCount: this.race.arrivals.length,
      totalCount: this.race.racers.length,
      champion,
      showPodium: this.showPodium,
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
    const delta = this.lastTick ? clamp((now - this.lastTick) / 1000, 0, 0.06) : 0;
    this.lastTick = now;

    if (this.race.state === 'countdown') {
      this.race.countdownLeft -= delta;
      if (this.race.countdownLeft <= 0) {
        this.race.state = 'running';
        this.countdownDigit = null;
        this.eventMessage = '빙판과 눈밭을 지나 계곡 갈림길로 내려갑니다.';
        this.sound.tone(840, 0.2, 0.05);
        this.emitSnapshot();
      } else {
        const digit = String(Math.ceil(this.race.countdownLeft / 0.9));
        if (this.countdownDigit !== digit) {
          this.countdownDigit = digit;
          this.sound.tone(440, 0.12, 0.05);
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

    if (this.moveCamera(delta)) {
      this.needsPaint = true;
    }

    if (this.needsPaint && this.trackContext && this.minimapContext) {
      drawTrack(this.trackContext, this.view, this.race);
      drawMinimap(this.minimapContext, this.mapSize, this.view, this.race);
      this.needsPaint = false;
    }

    this.rafId = requestAnimationFrame(this.animate);
  };
}
