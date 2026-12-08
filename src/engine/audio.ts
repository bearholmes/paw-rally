import type { ImpactSource, RoamerKind } from './types';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export interface RaceTelemetry {
  active: boolean;
  zoneIndex: number;
  progress: number;
  leaderSpeed: number;
  onIce: boolean;
  inFord: boolean;
}

interface BarHarmony {
  root: number;
  chord: readonly [number, number, number, number];
  lead: readonly (number | null)[];
  fill?: 'soft' | 'big';
}

// D 단조 기반 16마디 긴박한 다운힐 레이싱 BGM 스코어 (각 마디 = 16분음표 16스텝)
const BGM_BARS: readonly BarHarmony[] = [
  // Section A: 질주 테마 (Dm - Dm - Bb - C - Gm - Dm - Bb - A7)
  {
    root: 38, // D2
    chord: [50, 53, 57, 62],
    lead: [74, null, null, 77, 76, null, 74, null, 69, null, null, 72, 74, null, null, null],
  },
  {
    root: 38,
    chord: [50, 53, 57, 62],
    lead: [74, null, 77, null, 79, null, 77, 76, 74, null, 72, null, 69, null, null, null],
  },
  {
    root: 34, // Bb1
    chord: [46, 50, 53, 58],
    lead: [70, null, null, 74, 77, null, 76, 74, 72, null, 70, null, 69, null, 67, null],
  },
  {
    root: 36, // C2
    chord: [48, 52, 55, 60],
    lead: [72, null, null, 76, 79, null, 77, 76, 74, null, 72, null, 76, null, null, null],
    fill: 'soft',
  },
  {
    root: 43, // G2
    chord: [55, 58, 62, 67],
    lead: [79, null, null, 77, 76, null, 74, null, 70, null, 74, null, 79, null, null, null],
  },
  {
    root: 38,
    chord: [50, 53, 57, 62],
    lead: [77, null, null, 76, 74, null, 69, null, 74, null, 77, null, 81, null, null, null],
  },
  {
    root: 34,
    chord: [46, 50, 53, 58],
    lead: [82, null, null, 81, 79, null, 77, null, 74, null, 77, null, 79, null, null, null],
  },
  {
    root: 45, // A2
    chord: [52, 55, 57, 61],
    lead: [81, null, 79, 77, 76, null, 74, 73, 76, null, null, null, 81, null, null, null],
    fill: 'big',
  },
  // Section B: 클라이맥스 추격 (Bb - C - Dm - Dm/C - Gm - Bb - C - A7)
  {
    root: 34,
    chord: [46, 50, 53, 58],
    lead: [77, null, 77, null, 79, null, 77, 74, 70, null, 74, null, 77, null, 79, null],
  },
  {
    root: 36,
    chord: [48, 52, 55, 60],
    lead: [79, null, 79, null, 81, null, 79, 76, 72, null, 76, null, 79, null, 81, null],
  },
  {
    root: 38,
    chord: [50, 53, 57, 62],
    lead: [81, null, null, 82, 81, null, 79, null, 77, null, 76, null, 74, null, null, null],
  },
  {
    root: 36, // Dm/C 페달 하강
    chord: [50, 53, 57, 62],
    lead: [74, null, 76, null, 77, null, 79, null, 81, null, 77, null, 74, null, null, null],
    fill: 'soft',
  },
  {
    root: 43,
    chord: [55, 58, 62, 67],
    lead: [82, null, null, 81, 79, null, 77, 74, 79, null, null, 77, 74, null, 70, null],
  },
  {
    root: 34,
    chord: [46, 50, 53, 58],
    lead: [77, null, 79, null, 81, null, 82, null, 81, null, 79, null, 77, null, null, null],
  },
  {
    root: 36,
    chord: [48, 52, 55, 60],
    lead: [79, null, 81, null, 84, null, 83, null, 81, null, 79, null, 76, null, 79, null],
  },
  {
    root: 45,
    chord: [52, 55, 57, 61],
    lead: [81, null, 81, null, 85, null, 81, null, 79, null, 76, null, 73, null, 76, null],
    fill: 'big',
  },
];

const ARP_INDEX = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 3, 2, 1, 2, 3, 1] as const;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function jitter(amount = 0.06): number {
  return 1 + (Math.random() * 2 - 1) * amount;
}

export class SoundController {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  private whiteBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private vocalDriveCurve: Float32Array<ArrayBuffer> | null = null;

  // 연속 지형 주행 환경음 노드
  private rumbleSource: AudioBufferSourceNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;
  private surfaceSource: AudioBufferSourceNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;

  // BGM 시퀀서 상태
  private enabled = true;
  private bgmPlaying = false;
  private bgmPaused = false;
  private bgmTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private transpose = 0;
  private finalSpurtTriggered = false;

  private telemetry: RaceTelemetry = {
    active: false,
    zoneIndex: 0,
    progress: 0,
    leaderSpeed: 0,
    onIce: false,
    inFord: false,
  };

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** 첫 사용자 제스처(입장·출발 등) 시 사운드가 켜진 상태라면 AudioContext를 초기화/재개한다. */
  unlock(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (this.bgmPlaying && !this.bgmPaused && this.bgmTimer === null) {
            this.startSchedulerLoop();
          }
        })
        .catch(() => {});
    } else if (this.bgmPlaying && !this.bgmPaused && this.bgmTimer === null) {
      this.startSchedulerLoop();
    }
  }

  async toggle(): Promise<boolean> {
    this.enabled = !this.enabled;
    if (this.enabled) {
      const ctx = this.ensureContext();
      if (ctx) {
        try {
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          if (this.masterGain) {
            const now = ctx.currentTime;
            this.masterGain.gain.cancelScheduledValues(now);
            this.masterGain.gain.setTargetAtTime(0.92, now, 0.02);
          }
          if (this.bgmPlaying && !this.bgmPaused && this.bgmTimer === null) {
            this.startSchedulerLoop();
          }
          this.playToggleConfirm();
        } catch {
          this.enabled = false;
        }
      } else {
        this.enabled = false;
      }
    } else {
      this.stopSchedulerLoop();
      if (this.context && this.masterGain) {
        const now = this.context.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }
      this.silenceAmbience();
    }
    return this.enabled;
  }

  startBgm(): void {
    this.bgmPlaying = true;
    this.bgmPaused = false;
    this.stepIndex = 0;
    this.transpose = 0;
    this.finalSpurtTriggered = false;

    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.bgmGain) {
      const now = ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(0.001, now);
      this.bgmGain.gain.linearRampToValueAtTime(0.28, now + 0.22);
    }
    if (ctx.state === 'running') {
      this.startSchedulerLoop();
    }
  }

  pauseBgm(): void {
    if (!this.bgmPlaying) return;
    this.bgmPaused = true;
    this.stopSchedulerLoop();
    if (this.context && this.bgmGain) {
      const now = this.context.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    this.silenceAmbience();
  }

  resumeBgm(): void {
    if (!this.bgmPlaying) return;
    this.bgmPaused = false;
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.bgmGain) {
      const now = ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.28, now, 0.05);
    }
    if (ctx.state === 'running') {
      this.startSchedulerLoop();
    }
  }

  stopBgm(fadeSeconds = 0.25): void {
    this.bgmPlaying = false;
    this.bgmPaused = false;
    this.stopSchedulerLoop();
    if (this.context && this.bgmGain) {
      const now = this.context.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0001, now, Math.max(0.02, fadeSeconds * 0.35));
    }
    this.silenceAmbience();
  }

  updateRaceTelemetry(next: RaceTelemetry): void {
    this.telemetry = next;
    if (!this.enabled || !this.context || this.context.state !== 'running') return;
    if (!next.active || this.bgmPaused) {
      this.silenceAmbience();
      return;
    }

    this.ensureAmbienceNodes();
    const now = this.context.currentTime;
    const speedRatio = clamp(next.leaderSpeed / 430, 0, 1.3);

    // 1. 바퀴 구르는 저역 럼블 (도심 아스팔트에서 가장 또렷, 설산에서 부드러움)
    if (this.rumbleFilter && this.rumbleGain) {
      const targetFreq =
        next.zoneIndex === 2
          ? 155 + speedRatio * 130
          : next.zoneIndex === 1
            ? 130 + speedRatio * 95
            : 105 + speedRatio * 70;
      const targetGain =
        (next.zoneIndex === 2 ? 0.14 : next.zoneIndex === 1 ? 0.105 : 0.075) *
        clamp(speedRatio, 0.15, 1.2);
      this.rumbleFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.rumbleGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }

    // 2. 지형별 표면 텍스처 (급류 물보라 > 빙판 슈이익 > 설산 눈바람 > 숲길/도심 바람)
    if (this.surfaceFilter && this.surfaceGain) {
      if (next.inFord) {
        this.surfaceFilter.type = 'bandpass';
        this.surfaceFilter.Q.setTargetAtTime(1.1, now, 0.08);
        this.surfaceFilter.frequency.setTargetAtTime(980 + speedRatio * 420, now, 0.07);
        this.surfaceGain.gain.setTargetAtTime(0.24 * clamp(speedRatio, 0.35, 1.15), now, 0.06);
      } else if (next.onIce) {
        this.surfaceFilter.type = 'bandpass';
        this.surfaceFilter.Q.setTargetAtTime(3.6, now, 0.08);
        this.surfaceFilter.frequency.setTargetAtTime(2400 + speedRatio * 1100, now, 0.07);
        this.surfaceGain.gain.setTargetAtTime(0.11 * clamp(speedRatio, 0.25, 1.2), now, 0.06);
      } else if (next.zoneIndex === 0) {
        // 설산: 눈 위 미끄러짐 + 차가운 산바람
        this.surfaceFilter.type = 'bandpass';
        this.surfaceFilter.Q.setTargetAtTime(1.4, now, 0.1);
        this.surfaceFilter.frequency.setTargetAtTime(1150 + speedRatio * 550, now, 0.09);
        this.surfaceGain.gain.setTargetAtTime(0.085 * clamp(speedRatio, 0.2, 1.1), now, 0.09);
      } else {
        // 숲길/도심: 속도감 있는 바람 스침
        this.surfaceFilter.type = 'bandpass';
        this.surfaceFilter.Q.setTargetAtTime(1.0, now, 0.1);
        this.surfaceFilter.frequency.setTargetAtTime(720 + speedRatio * 520, now, 0.09);
        this.surfaceGain.gain.setTargetAtTime(0.055 * clamp(speedRatio, 0.2, 1.1), now, 0.09);
      }
    }
  }

  /** 사운드 켜기 확인용 경쾌한 2음 차임 */
  playToggleConfirm(): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    this.playToneVoice(ctx, this.sfxGain, 587.33, 'triangle', now, 0.09, 0.11);
    this.playToneVoice(ctx, this.sfxGain, 880, 'triangle', now + 0.055, 0.13, 0.12);
  }

  /** F1/레이스 출발 카운트다운 3, 2, 1 */
  playCountdownTick(step: number): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const baseFreq = step <= 1 ? 523.25 : 440;

    // 1. 묵직한 스타디움 신호 톤
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(baseFreq * 0.5, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.26);
    sub.stop(now + 0.26);

    // 2. 심장 박동 느낌의 저역 팀파니/킥 펄스
    this.triggerKick(ctx, this.sfxGain, now, 0.34, 128, 44);
  }

  /** 출발 신호 (에어혼 파워코드 + 바퀴 일제 출발 우쉬) */
  playRaceStart(): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // 브라이트 스타팅 혼 (D5 + A5 + D6)
    const freqs = [587.33, 880, 1174.66];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.015, now + 0.06);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, now);
      filter.frequency.exponentialRampToValueAtTime(1200, now + 0.42);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.46);
    }

    // 출발 크래시 심벌 + 눈길 일제 가속 우쉬
    this.triggerCrash(ctx, this.sfxGain, now, 0.22, 0.65);
    this.playNoiseBurst(ctx, this.sfxGain, this.pinkBuffer, now, 0.36, {
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 2200,
      q: 1.2,
      volume: 0.24,
    });
  }

  /** 장애물/방해꾼 충돌 폴리 효과음 (재질·구간·강도·좌우 패닝 반영) */
  playImpact(source: ImpactSource, zone: number, strength: number, pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const intensity = clamp(strength / 260, 0.28, 1.0);
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    switch (source.type) {
      case 'rock': {
        // 단단한 바위 충돌: 묵직한 저역 쿵 + 거친 자갈 크런치
        this.playPitchBody(ctx, out, 128 * jitter(), 46, 'triangle', now, 0.14, 0.34 * intensity);
        this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.11, {
          filterType: 'bandpass',
          freqStart: 1350 * jitter(),
          freqEnd: 520,
          q: 1.6,
          volume: 0.28 * intensity,
        });
        break;
      }
      case 'snowball': {
        // 눈덩이 충돌: 푹신하고 묵직한 눈 퍼프 + 눈가루 산란
        this.playPitchBody(ctx, out, 98 * jitter(), 42, 'sine', now, 0.16, 0.32 * intensity);
        this.playNoiseBurst(ctx, out, this.brownBuffer, now, 0.16, {
          filterType: 'lowpass',
          freqStart: 560,
          freqEnd: 180,
          q: 0.9,
          volume: 0.32 * intensity,
        });
        this.playNoiseBurst(ctx, out, this.whiteBuffer, now + 0.015, 0.13, {
          filterType: 'bandpass',
          freqStart: 2800 * jitter(),
          freqEnd: 1400,
          q: 1.4,
          volume: 0.14 * intensity,
        });
        break;
      }
      case 'log': {
        // 굵은 통나무: 속 찬 목재 공명 '둥-턱!'
        this.playPitchBody(ctx, out, 195 * jitter(), 105, 'triangle', now, 0.15, 0.3 * intensity);
        this.playPitchBody(ctx, out, 370 * jitter(), 240, 'sine', now, 0.08, 0.18 * intensity);
        this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.08, {
          filterType: 'bandpass',
          freqStart: 780,
          freqEnd: 340,
          q: 2.2,
          volume: 0.22 * intensity,
        });
        break;
      }
      case 'peg': {
        if (zone === 0) {
          // 설산 플라스틱 스키 기문 '탁! 핑!'
          this.playPitchBody(
            ctx,
            out,
            520 * jitter(),
            210,
            'triangle',
            now,
            0.075,
            0.19 * intensity,
          );
          this.playNoiseBurst(ctx, out, this.whiteBuffer, now, 0.055, {
            filterType: 'bandpass',
            freqStart: 2400 * jitter(),
            freqEnd: 1200,
            q: 2.6,
            volume: 0.18 * intensity,
          });
        } else if (zone === 1) {
          // 숲길 나무 말뚝 '딱!'
          this.playPitchBody(
            ctx,
            out,
            410 * jitter(),
            220,
            'triangle',
            now,
            0.07,
            0.22 * intensity,
          );
          this.playPitchBody(ctx, out, 890 * jitter(), 620, 'sine', now, 0.045, 0.13 * intensity);
          this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.05, {
            filterType: 'bandpass',
            freqStart: 1300,
            freqEnd: 650,
            q: 2.8,
            volume: 0.16 * intensity,
          });
        } else {
          // 도심 라바콘/볼라드 '통!'
          this.playPitchBody(ctx, out, 280 * jitter(), 125, 'sine', now, 0.09, 0.25 * intensity);
          this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.06, {
            filterType: 'bandpass',
            freqStart: 950,
            freqEnd: 420,
            q: 1.8,
            volume: 0.16 * intensity,
          });
        }
        break;
      }
      case 'barrier': {
        if (zone === 2) {
          // 도심 철제 바리케이드 쨍그랑!
          this.playMetallicClang(ctx, out, now, 0.24 * intensity, 1.0);
        } else {
          // 설산/숲길 목재 울타리 덜컥!
          this.playPitchBody(ctx, out, 210 * jitter(), 88, 'triangle', now, 0.11, 0.26 * intensity);
          this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.09, {
            filterType: 'bandpass',
            freqStart: 1050 * jitter(),
            freqEnd: 460,
            q: 1.9,
            volume: 0.24 * intensity,
          });
        }
        break;
      }
      case 'bridgeGate':
      case 'crossing': {
        // 차단기 금속 바 팅-텅!
        this.playMetallicClang(ctx, out, now, 0.22 * intensity, 1.25);
        this.playPitchBody(ctx, out, 165 * jitter(), 80, 'triangle', now, 0.1, 0.2 * intensity);
        break;
      }
      case 'roundabout': {
        // 회전교차로 금속 범퍼 팅! + 회전 스윙 우쉬
        this.playMetallicClang(ctx, out, now, 0.22 * intensity, 1.45);
        this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.14, {
          filterType: 'bandpass',
          freqStart: 620,
          freqEnd: 1650,
          q: 2.0,
          volume: 0.16 * intensity,
        });
        break;
      }
      case 'tramCrossing': {
        // 전차 차체 쾅! + 트램 경적 화음
        this.playMetallicClang(ctx, out, now, 0.28 * intensity, 0.78);
        this.playPitchBody(ctx, out, 110, 38, 'triangle', now, 0.2, 0.36 * intensity);
        this.playHorn(ctx, out, now + 0.015, [293.66, 369.99], 0.26, 0.15 * intensity);
        break;
      }
      case 'truck': {
        // 공사장 덤프트럭 철판 쾅! + 중저음 트럭 에어혼 빵!
        this.playPitchBody(ctx, out, 105, 42, 'triangle', now, 0.18, 0.36 * intensity);
        this.playMetallicClang(ctx, out, now, 0.22 * intensity, 0.68);
        this.playHorn(ctx, out, now + 0.02, [185, 233.08], 0.24, 0.17 * intensity);
        break;
      }
      case 'gorani': {
        // 야생 고라니 몸통 충돌 '퍽!' + 특유의 우렁찬 고라니 비명 울음소리 '끄아아아악!!'
        this.playPitchBody(ctx, out, 145 * jitter(), 52, 'triangle', now, 0.13, 0.32 * intensity);
        this.playGoraniCry(ctx, out, now + 0.012, 0.44 * clamp(intensity + 0.25, 0.65, 1.0));
        break;
      }
      case 'kickrani': {
        // 무법 킥라니 충돌: 철제 '쨍!' + 확실한 크락션 '빵-빠아앙!' + 짧은 스키드
        const hornVol = 0.28 * clamp(intensity + 0.25, 0.65, 1.0);
        this.playMetallicClang(ctx, out, now, 0.2 * intensity, 1.55);
        this.playKickraniKlaxon(ctx, out, now + 0.01, hornVol, 'impact');
        this.playTireSkid(ctx, out, now + 0.02, 0.16, 0.14 * intensity);
        break;
      }
      case 'duckCrosswalk': {
        // 오리떼 부딪힘: 확실한 '꽥! 꽥!' 더블 울음 + 아기오리 꽥 + 푸드덕
        const duckVol = 0.42 * clamp(intensity + 0.22, 0.65, 1.0);
        this.playDuckQuackInternal(ctx, out, now, duckVol, true);
        this.playDuckQuackInternal(ctx, out, now + 0.165, duckVol * 0.92, true);
        this.playDuckQuackInternal(ctx, out, now + 0.29, duckVol * 0.62, false);
        this.playNoiseBurst(ctx, out, this.pinkBuffer, now, 0.18, {
          filterType: 'bandpass',
          freqStart: 950,
          freqEnd: 420,
          q: 1.5,
          volume: 0.16 * intensity,
        });
        break;
      }
    }
  }

  /** 고라니/킥라니가 개모차를 포착해 돌진 시작할 때의 리얼 경고음 */
  playRoamerAlert(kind: RoamerKind, pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    if (kind === 'gorani') {
      // 야생 고라니 포착: 특유의 날카롭고 거친 짖는 소리 '깍!' + 흙 차는 소리
      this.playGoraniBark(ctx, out, now, 0.24, 1.0);
      this.playNoiseBurst(ctx, out, this.brownBuffer, now + 0.02, 0.12, {
        filterType: 'bandpass',
        freqStart: 620,
        freqEnd: 280,
        q: 1.4,
        volume: 0.18,
      });
    } else {
      // 킥라니 돌진: 얄미운 2연타 크락션 '빵-빵!' + 전기모터 급가속 '위이잉-'
      this.playKickraniKlaxon(ctx, out, now, 0.24, 'double');
      const motor = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      motor.type = 'sawtooth';
      motor.frequency.setValueAtTime(240 * jitter(0.04), now);
      motor.frequency.exponentialRampToValueAtTime(760 * jitter(0.04), now + 0.34);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + 0.34);
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      motor.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      motor.start(now);
      motor.stop(now + 0.38);
    }
  }

  /** 도심 트램 건널목 경고벨 '땡! 땡!' */
  playTramBell(pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    // 실제 철도 건널목 종소리에 가까운 비조화 배음 3개
    const partials: readonly [number, number][] = [
      [1180, 0.12],
      [2395, 0.065],
      [3520, 0.035],
    ];
    for (const [freq, vol] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  /** 트램 통과 시 철로 위 묵직한 질주음 + 경적 */
  playTramPass(pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    this.playNoiseBurst(ctx, out, this.brownBuffer, now, 0.75, {
      filterType: 'bandpass',
      freqStart: 220,
      freqEnd: 460,
      q: 1.3,
      volume: 0.28,
    });
    this.playHorn(ctx, out, now + 0.04, [311.13, 392], 0.32, 0.13);
  }

  /** 오리떼 횡단 중 꽥꽥 / 삐약 소리 */
  playDuckQuack(pan = 0, isMom = true): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.createPanOutput(ctx, this.sfxGain, pan);
    if (isMom) {
      this.playDuckQuackInternal(ctx, out, now, 0.28, true);
      if (Math.random() < 0.65) {
        this.playDuckQuackInternal(ctx, out, now + 0.155, 0.24, true);
      }
    } else {
      this.playDuckQuackInternal(ctx, out, now, 0.2, false);
    }
  }

  /** 공사장 과속방지턱 통과 덜컹 바운스 */
  playSpeedBump(pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    // 앞바퀴 덜컹 -> 뒷바퀴 툭!
    this.playPitchBody(ctx, out, 155, 62, 'triangle', now, 0.08, 0.24);
    this.playPitchBody(ctx, out, 132, 54, 'triangle', now + 0.065, 0.09, 0.2);
    this.playNoiseBurst(ctx, out, this.brownBuffer, now, 0.11, {
      filterType: 'lowpass',
      freqStart: 480,
      freqEnd: 160,
      q: 1.0,
      volume: 0.18,
    });
  }

  /** 설산 경계 스키 점프대 도약 (목재 상판 구름 + 고공 산바람 우쉬) */
  playSkiJump(power = 0.7, pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const p = clamp(power, 0.25, 1.0);
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    this.playPitchBody(ctx, out, 185 * jitter(0.04), 92, 'triangle', now, 0.085, 0.22 * p);
    this.playNoiseBurst(ctx, out, this.pinkBuffer, now + 0.01, 0.2 + p * 0.08, {
      filterType: 'bandpass',
      freqStart: 640,
      freqEnd: 1850 + p * 850,
      q: 1.5,
      volume: 0.14 + p * 0.08,
    });
  }

  /** 스키 점프 비거리 부족으로 해빙 협곡 바닥에 추락 착지 */
  playGorgeDrop(pan = 0): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const out = this.createPanOutput(ctx, this.sfxGain, pan);

    this.playPitchBody(ctx, out, 126 * jitter(0.05), 44, 'triangle', now, 0.15, 0.26);
    this.playNoiseBurst(ctx, out, this.pinkBuffer, now + 0.01, 0.15, {
      filterType: 'bandpass',
      freqStart: 1380,
      freqEnd: 520,
      q: 1.3,
      volume: 0.2,
    });
  }

  /** 선두 역전 순간의 짜릿한 스파크/스우쉬 */
  playOvertake(): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);

    this.playNoiseBurst(ctx, this.sfxGain, this.pinkBuffer, now, 0.17, {
      filterType: 'bandpass',
      freqStart: 900,
      freqEnd: 3100,
      q: 1.8,
      volume: 0.12,
    });
  }

  /** 결승선 통과 (1위: 체커기 통과 브라스 히트 + 차임, 후속: 포토피니시 차임) */
  playArrival(position: number): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (position === 1) {
      // 1위 결승선 통과: 경쾌한 상승 브라스 히트 + 심벌 스파클
      this.playBrassNote(ctx, this.sfxGain, 587.33, now, 0.16, 0.14);
      this.playBrassNote(ctx, this.sfxGain, 880.0, now + 0.08, 0.24, 0.15);
      this.playBrassNote(ctx, this.sfxGain, 1174.66, now + 0.16, 0.36, 0.16);
      this.triggerCrash(ctx, this.sfxGain, now + 0.15, 0.18, 0.55);
    } else {
      // 후속 완주 포토피니시 맑은 2음 차임
      const base = position === 2 ? 659.25 : position === 3 ? 587.33 : 523.25;
      this.playToneVoice(ctx, this.sfxGain, base, 'triangle', now, 0.12, 0.13);
      this.playToneVoice(ctx, this.sfxGain, base * 1.25, 'sine', now + 0.05, 0.16, 0.1);
    }
  }

  /** 레이스 종료 시상식 빵빠레 (정통 브라스 팡파르 + 폭죽 + 벨 스파클 + 관중 환호) */
  playFinishFanfare(): void {
    const ctx = this.readyContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // 1. 시작 폭죽 캐논 '팡!' + 스네어 플램
    this.playConfettiPop(ctx, this.sfxGain, now, 0.28);
    this.triggerSnare(ctx, this.sfxGain, now, 0.24);
    this.triggerSnare(ctx, this.sfxGain, now + 0.13, 0.2);
    this.triggerSnare(ctx, this.sfxGain, now + 0.26, 0.22);

    // 2. 정통 빵빠레 브라스 멜로디: '빠-빠-빠- 빠-빠- 빠아아아앙!!' (D Major)
    const leadPhrase: readonly [number, number, number, number][] = [
      [587.33, 0.0, 0.11, 0.18], // D5
      [587.33, 0.13, 0.11, 0.18], // D5
      [587.33, 0.26, 0.11, 0.19], // D5
      [739.99, 0.39, 0.16, 0.2], // F#5
      [880.0, 0.57, 0.18, 0.21], // A5
      [1174.66, 0.77, 1.25, 0.22], // D6 그랜드 피날레!
    ];
    for (const [freq, delay, dur, vol] of leadPhrase) {
      this.playBrassNote(ctx, this.sfxGain, freq, now + delay, dur, vol);
    }

    // 풍성한 호른·트롬본 내성부 화음
    const harmonyPhrase: readonly [number, number, number, number][] = [
      [440.0, 0.0, 0.11, 0.11], // A4
      [440.0, 0.13, 0.11, 0.11], // A4
      [440.0, 0.26, 0.11, 0.12], // A4
      [587.33, 0.39, 0.16, 0.13], // D5
      [739.99, 0.57, 0.18, 0.14], // F#5
      // 피날레 D Major 풀 오케스트라 화음 (D4 + A4 + D5 + F#5 + A5)
      [293.66, 0.77, 1.28, 0.15],
      [440.0, 0.77, 1.26, 0.13],
      [587.33, 0.77, 1.25, 0.14],
      [739.99, 0.77, 1.25, 0.13],
      [880.0, 0.77, 1.25, 0.14],
    ];
    for (const [freq, delay, dur, vol] of harmonyPhrase) {
      this.playBrassNote(ctx, this.sfxGain, freq, now + delay, dur, vol);
    }

    // 3. 피날레 박자: 팀파니 둥! + 크래시 심벌 폭발 + 2차 폭죽 '팡!'
    this.triggerKick(ctx, this.sfxGain, now + 0.77, 0.42, 118, 42);
    this.triggerCrash(ctx, this.sfxGain, now + 0.77, 0.3, 1.35);
    this.playConfettiPop(ctx, this.sfxGain, now + 0.78, 0.26);

    // 4. 반짝이는 축하 벨 아르페지오 (D6 - F#6 - A6 - D7)
    const bells: readonly [number, number][] = [
      [1174.66, 0.82],
      [1479.98, 0.91],
      [1760.0, 1.0],
      [2349.32, 1.1],
    ];
    for (const [freq, delay] of bells) {
      this.playToneVoice(ctx, this.sfxGain, freq, 'sine', now + delay, 0.55, 0.085);
      this.playToneVoice(ctx, this.sfxGain, freq * 2, 'sine', now + delay, 0.24, 0.025);
    }

    // 5. 경기장 관중 함성 & 환호!
    this.playCrowdCheer(ctx, this.sfxGain, now + 0.15, 2.05, 0.26);
  }

  dispose(): void {
    this.stopSchedulerLoop();
    this.stopAmbienceNodes();
    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch(() => {});
    }
    this.context = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.whiteBuffer = null;
    this.pinkBuffer = null;
    this.brownBuffer = null;
    this.vocalDriveCurve = null;
    this.bgmPlaying = false;
    this.bgmPaused = false;
  }

  // ─────────────────────────────────────────────────────────────
  // 내부 오디오 그래프 & 노이즈 버퍼 관리
  // ─────────────────────────────────────────────────────────────

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    const AudioCtor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      const ctx = new AudioCtor();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      const master = ctx.createGain();
      master.gain.value = this.enabled ? 0.92 : 0.0001;

      const bgm = ctx.createGain();
      bgm.gain.value = 0.28;

      const sfx = ctx.createGain();
      sfx.gain.value = 0.78;

      const ambience = ctx.createGain();
      ambience.gain.value = 0.34;

      bgm.connect(master);
      sfx.connect(master);
      ambience.connect(master);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.context = ctx;
      this.masterGain = master;
      this.bgmGain = bgm;
      this.sfxGain = sfx;
      this.ambienceGain = ambience;

      this.initNoiseBuffers(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  private readyContext(): AudioContext | null {
    if (!this.enabled) return null;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return null;
    return ctx;
  }

  private initNoiseBuffers(ctx: AudioContext): void {
    const length = Math.floor(ctx.sampleRate * 2);

    const white = ctx.createBuffer(1, length, ctx.sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    const pink = ctx.createBuffer(1, length, ctx.sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.969 * b2 + wn * 0.153852;
      b3 = 0.8665 * b3 + wn * 0.3104856;
      b4 = 0.55 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.016898;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.11;
      b6 = wn * 0.115926;
    }

    const brown = ctx.createBuffer(1, length, ctx.sampleRate);
    const brData = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const wn = Math.random() * 2 - 1;
      last = (last + 0.02 * wn) / 1.02;
      brData[i] = clamp(last * 3.5, -1, 1);
    }

    this.whiteBuffer = white;
    this.pinkBuffer = pink;
    this.brownBuffer = brown;

    // 고라니 성대 왜곡용 비대칭 클리핑 커브 (생물학적 쉰 비명 배음 생성)
    const curveLen = 256;
    const curve = new Float32Array(new ArrayBuffer(curveLen * 4));
    for (let i = 0; i < curveLen; i++) {
      const x = (i * 2) / (curveLen - 1) - 1;
      const drive = x >= 0 ? 4.2 : 3.2;
      curve[i] = Math.tanh(x * drive);
    }
    this.vocalDriveCurve = curve;
  }

  private ensureAmbienceNodes(): void {
    if (!this.context || !this.ambienceGain || this.rumbleSource) return;
    if (!this.brownBuffer || !this.pinkBuffer) return;

    const ctx = this.context;
    const rumbleSource = ctx.createBufferSource();
    rumbleSource.buffer = this.brownBuffer;
    rumbleSource.loop = true;

    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 130;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.0001;

    rumbleSource.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(this.ambienceGain);
    rumbleSource.start();

    const surfaceSource = ctx.createBufferSource();
    surfaceSource.buffer = this.pinkBuffer;
    surfaceSource.loop = true;

    const surfaceFilter = ctx.createBiquadFilter();
    surfaceFilter.type = 'bandpass';
    surfaceFilter.frequency.value = 1100;
    surfaceFilter.Q.value = 1.4;

    const surfaceGain = ctx.createGain();
    surfaceGain.gain.value = 0.0001;

    surfaceSource.connect(surfaceFilter);
    surfaceFilter.connect(surfaceGain);
    surfaceGain.connect(this.ambienceGain);
    surfaceSource.start();

    this.rumbleSource = rumbleSource;
    this.rumbleFilter = rumbleFilter;
    this.rumbleGain = rumbleGain;
    this.surfaceSource = surfaceSource;
    this.surfaceFilter = surfaceFilter;
    this.surfaceGain = surfaceGain;
  }

  private silenceAmbience(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    if (this.rumbleGain) {
      this.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
    if (this.surfaceGain) {
      this.surfaceGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
  }

  private stopAmbienceNodes(): void {
    try {
      this.rumbleSource?.stop();
    } catch {
      // 이미 종료됨
    }
    try {
      this.surfaceSource?.stop();
    } catch {
      // 이미 종료됨
    }
    this.rumbleSource = null;
    this.rumbleFilter = null;
    this.rumbleGain = null;
    this.surfaceSource = null;
    this.surfaceFilter = null;
    this.surfaceGain = null;
  }

  // ─────────────────────────────────────────────────────────────
  // 다이나믹 레이스 BGM 룩어헤드 시퀀서
  // ─────────────────────────────────────────────────────────────

  private startSchedulerLoop(): void {
    if (!this.context || this.bgmTimer !== null) return;
    this.nextStepTime = this.context.currentTime + 0.04;
    this.bgmTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);
  }

  private stopSchedulerLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private currentBpm(): number {
    const { progress, zoneIndex } = this.telemetry;
    if (progress >= 80) return 174; // 파이널 스퍼트: 심장 터지는 가속!
    if (zoneIndex >= 2) return 162; // 도심 언덕길: 팽팽한 도심 추격전
    if (zoneIndex === 1) return 154; // 침엽수 숲길: 속도감 고조
    return 146; // 설산 슬로프: 질주 스타트
  }

  private scheduleAhead(): void {
    if (!this.enabled || !this.bgmPlaying || this.bgmPaused) return;
    const ctx = this.context;
    const dest = this.bgmGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const scheduleHorizon = ctx.currentTime + 0.13;
    while (this.nextStepTime < scheduleHorizon) {
      this.scheduleStep(ctx, dest, this.stepIndex, this.nextStepTime);
      const stepDuration = 60 / this.currentBpm() / 4; // 16분음표 길이
      this.nextStepTime += stepDuration;
      this.stepIndex = (this.stepIndex + 1) % (BGM_BARS.length * 16);
    }
  }

  private scheduleStep(ctx: AudioContext, dest: AudioNode, globalStep: number, when: number): void {
    const barIdx = Math.floor(globalStep / 16);
    const step = globalStep % 16;
    const bar = BGM_BARS[barIdx];
    const stepLen = 60 / this.currentBpm() / 4;
    const isFinalSpurt = this.telemetry.progress >= 80;

    // 마디 경계에서 파이널 스퍼트 반음 전조(+1 semitone) 및 크래시 폭발!
    if (step === 0 && isFinalSpurt && !this.finalSpurtTriggered) {
      this.finalSpurtTriggered = true;
      this.transpose = 1;
      this.triggerCrash(ctx, dest, when, 0.34, 0.9);
    }

    const tr = this.transpose;
    const energy = clamp(0.45 + this.telemetry.progress * 0.0065, 0.45, 1.1);

    // 1. 드럼 트랙 (Kick / Snare / 16th Hi-hat / Fill / Crash)
    if (step === 0 && (barIdx === 0 || barIdx === 8)) {
      this.triggerCrash(ctx, dest, when, 0.22 * energy, 0.75);
    }

    const isBigFill = bar.fill === 'big' && step >= 12;
    const isSoftFill = bar.fill === 'soft' && step >= 14;

    if (isBigFill) {
      // 8마디/16마디 끝: 긴박한 16분음표 스네어 + 로우탐 롤!
      this.triggerSnare(ctx, dest, when, (0.2 + (step - 12) * 0.065) * energy);
      if (step === 12 || step === 14) {
        this.triggerKick(ctx, dest, when, 0.45, 155, 50);
      }
    } else if (isSoftFill) {
      this.triggerSnare(ctx, dest, when, 0.25 * energy);
      if (step === 14) this.triggerKick(ctx, dest, when, 0.38, 150, 48);
    } else {
      // 추진력 있는 레이싱 킥 패턴 (4박 + 10번 스텝 싱코페이션)
      if (step === 0 || step === 4 || step === 8 || step === 10 || step === 12) {
        const kickVol = step === 10 ? 0.34 : 0.46;
        this.triggerKick(ctx, dest, when, kickVol, 154, 46);
      }
      // 스네어 백비트 (4, 12) + 파이널 스퍼트 고스트 스네어
      if (step === 4 || step === 12) {
        this.triggerSnare(ctx, dest, when, 0.32 * energy);
      } else if (isFinalSpurt && step === 15) {
        this.triggerSnare(ctx, dest, when, 0.16);
      }
    }

    // 16분음표 하이햇 (오프비트 강세로 멈추지 않는 질주감)
    const isOpenHat = step === 2 || step === 10 || (isFinalSpurt && step === 6);
    const hatVol = step % 4 === 2 ? 0.16 : step % 2 === 0 ? 0.095 : 0.06;
    this.triggerHiHat(ctx, dest, when, hatVol * energy, isOpenHat ? 0.09 : 0.032);

    // 2. 드라이빙 옥타브 베이스 (매 16분음표 펌핑!)
    const bassOctave = step % 2 === 1 ? 12 : 0;
    const bassMidi = bar.root + bassOctave + tr;
    const bassAccent = step % 4 === 0 ? 1.0 : step % 2 === 1 ? 0.85 : 0.65;
    this.triggerBass(ctx, dest, midiToFreq(bassMidi), when, stepLen * 0.88, 0.25 * bassAccent);

    // 3. 긴장감 16분음표 아르페지오 오스티나토 (진행률에 따라 필터가 점점 날카롭게 열림)
    const arpNote = bar.chord[ARP_INDEX[step]] + 12 + tr;
    const arpCutoff = 1100 + this.telemetry.progress * 26 + (isFinalSpurt ? 700 : 0);
    const arpVol = (step % 4 === 0 ? 0.095 : 0.068) * clamp(energy, 0.55, 1.05);
    this.triggerArp(ctx, dest, midiToFreq(arpNote), when, stepLen * 0.78, arpVol, arpCutoff);

    // 4. 박진감 있는 브라스/신스 스탭 코드 (1박·7박 싱코페이션)
    if (step === 0 || step === 6 || (isFinalSpurt && step === 12)) {
      const stabVol = step === 0 ? 0.055 : 0.042;
      for (let i = 0; i < 3; i++) {
        this.triggerStab(
          ctx,
          dest,
          midiToFreq(bar.chord[i] + 12 + tr),
          when,
          stepLen * 1.6,
          stabVol * energy,
        );
      }
    }

    // 5. 히로익 긴박 리드 멜로디
    const leadMidi = bar.lead[step];
    if (leadMidi !== null) {
      // 다음 음까지 지속 길이 계산
      let sustainSteps = 1;
      for (let look = 1; look <= 4 && step + look < 16; look++) {
        if (bar.lead[step + look] !== null) break;
        sustainSteps++;
      }
      const dur = Math.min(stepLen * sustainSteps * 0.92, 0.42);
      this.triggerLead(ctx, dest, midiToFreq(leadMidi + tr), when, dur, 0.145 * energy);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // BGM 신스 악기 보이스
  // ─────────────────────────────────────────────────────────────

  private triggerKick(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    startFreq: number,
    endFreq: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, when);
    osc.frequency.exponentialRampToValueAtTime(endFreq, when + 0.065);
    osc.frequency.exponentialRampToValueAtTime(34, when + 0.16);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.17);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  private triggerSnare(ctx: AudioContext, dest: AudioNode, when: number, volume: number): void {
    // 스네어 바디
    const osc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, when);
    osc.frequency.exponentialRampToValueAtTime(118, when + 0.06);
    bodyGain.gain.setValueAtTime(volume * 0.55, when);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, when + 0.095);
    osc.connect(bodyGain);
    bodyGain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.11);

    // 스네어 스냅 노이즈
    if (!this.whiteBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, when);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(volume * 0.72, when);
    nGain.gain.exponentialRampToValueAtTime(0.001, when + 0.125);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    src.start(when, Math.random() * 1.4, 0.14);
  }

  private triggerHiHat(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    length: number,
  ): void {
    if (!this.whiteBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7600, when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0008, when + length);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(when, Math.random() * 1.5, length + 0.01);
  }

  private triggerCrash(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    length: number,
  ): void {
    if (!this.whiteBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(6400, when);
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, when + length);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(when, Math.random() * 0.8, length + 0.02);
  }

  private triggerBass(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    length: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(1150, when);
    filter.frequency.exponentialRampToValueAtTime(240, when + length);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + length + 0.015);
  }

  private triggerArp(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    length: number,
    volume: number,
    cutoff: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(cutoff, when);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.42, when + length);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + length + 0.015);
  }

  private triggerStab(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    length: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, when);
    filter.frequency.exponentialRampToValueAtTime(680, when + length);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + length + 0.015);
  }

  private triggerLead(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    length: number,
    volume: number,
  ): void {
    // 디튠 듀얼 오실레이터로 두텁고 긴장감 넘치는 리드 신스
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq * 1.003, when);
    osc2.frequency.setValueAtTime(freq * 0.997, when);

    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(3600, when);
    filter.frequency.exponentialRampToValueAtTime(1450, when + length);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.012);
    gain.gain.setValueAtTime(volume * 0.84, when + Math.max(0.02, length * 0.72));
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(when);
    osc2.start(when);
    osc1.stop(when + length + 0.02);
    osc2.stop(when + length + 0.02);
  }

  // ─────────────────────────────────────────────────────────────
  // 폴리(Foley) 효과음 빌딩 블록
  // ─────────────────────────────────────────────────────────────

  private createPanOutput(ctx: AudioContext, dest: AudioNode, pan: number): AudioNode {
    if (typeof ctx.createStereoPanner !== 'function') return dest;
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -0.78, 0.78);
    panner.connect(dest);
    return panner;
  }

  private playToneVoice(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    type: OscillatorType,
    when: number,
    length: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + length + 0.015);
  }

  private playPitchBody(
    ctx: AudioContext,
    dest: AudioNode,
    freqStart: number,
    freqEnd: number,
    type: OscillatorType,
    when: number,
    length: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), when + length);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + length + 0.015);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    dest: AudioNode,
    buffer: AudioBuffer | null,
    when: number,
    length: number,
    opts: {
      filterType: BiquadFilterType;
      freqStart: number;
      freqEnd: number;
      q: number;
      volume: number;
    },
  ): void {
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.Q.value = opts.q;
    filter.frequency.setValueAtTime(opts.freqStart, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), when + length);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(opts.volume, when + Math.min(0.012, length * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(when, Math.random() * 1.1, length + 0.02);
  }

  private playMetallicClang(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    pitchScale: number,
  ): void {
    const ratios = [1, 1.57, 2.38, 3.19];
    const base = 420 * pitchScale * jitter(0.05);
    for (let i = 0; i < ratios.length; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(base * ratios[i], when);
      const decay = 0.14 / (1 + i * 0.35);
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime((volume * 0.42) / (i + 1), when + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, when + decay);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + decay + 0.015);
    }
    this.playNoiseBurst(ctx, dest, this.whiteBuffer, when, 0.075, {
      filterType: 'bandpass',
      freqStart: 3200 * pitchScale,
      freqEnd: 1400 * pitchScale,
      q: 2.0,
      volume: volume * 0.55,
    });
  }

  private playHorn(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    freqs: readonly number[],
    length: number,
    volume: number,
  ): void {
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, when);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, when);
      filter.Q.value = 2.2;
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime(volume, when + 0.018);
      gain.gain.setValueAtTime(volume * 0.9, when + length * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.001, when + length);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + length + 0.02);
    }
  }

  private playGoraniCry(ctx: AudioContext, dest: AudioNode, when: number, volume: number): void {
    // 35% 확률로 놀란 2단 비명('깩-! 끄아아악!!'), 65% 확률로 우렁찬 단발 비명('끄아아아악!!')
    if (Math.random() < 0.35) {
      this.playGoraniVocalBurst(ctx, dest, when, 0.12, volume * 0.78, 1.12);
      this.playGoraniVocalBurst(ctx, dest, when + 0.155, 0.44, volume, 0.98 * jitter(0.06));
    } else {
      this.playGoraniVocalBurst(ctx, dest, when, 0.54, volume, jitter(0.07));
    }
  }

  private playGoraniVocalBurst(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    duration: number,
    volume: number,
    pitchMul: number,
  ): void {
    // 1. 이중 성대 오실레이터 + 거친 성대 떨림(FM 그로울)
    const vocal1 = ctx.createOscillator();
    const vocal2 = ctx.createOscillator();
    vocal1.type = 'sawtooth';
    vocal2.type = 'sawtooth';

    const startF = 275 * pitchMul;
    const attackF = 615 * pitchMul;
    const peakF = 655 * pitchMul;
    const holdF = 515 * pitchMul;
    const endF = 215 * pitchMul;

    const tAttack = when + Math.min(0.048, duration * 0.14);
    const tPeak = when + duration * 0.32;
    const tHold = when + duration * 0.66;
    const tEnd = when + duration;

    for (const [osc, detune] of [
      [vocal1, 1.0],
      [vocal2, 1.012],
    ] as const) {
      osc.frequency.setValueAtTime(startF * detune, when);
      osc.frequency.exponentialRampToValueAtTime(attackF * detune, tAttack);
      osc.frequency.exponentialRampToValueAtTime(peakF * detune, tPeak);
      osc.frequency.exponentialRampToValueAtTime(holdF * detune, tHold);
      osc.frequency.exponentialRampToValueAtTime(endF * detune, tEnd);
    }

    // 34~42Hz 거친 성대 진동(글로탈 긁힘 질감)
    const raspLfo = ctx.createOscillator();
    const raspDepth = ctx.createGain();
    raspLfo.type = 'triangle';
    raspLfo.frequency.setValueAtTime(36 * jitter(0.1), when);
    raspLfo.frequency.linearRampToValueAtTime(27, tEnd);
    raspDepth.gain.setValueAtTime(48 * pitchMul, when);
    raspDepth.gain.exponentialRampToValueAtTime(18 * pitchMul, tEnd);
    raspLfo.connect(raspDepth);
    raspDepth.connect(vocal1.frequency);
    raspDepth.connect(vocal2.frequency);

    // 2. 성대 혼합 + 비선형 왜곡(WaveShaper)으로 찢어지는 고라니 쇳소리 배음 생성
    const sourceMix = ctx.createGain();
    sourceMix.gain.value = 0.65;
    vocal1.connect(sourceMix);
    vocal2.connect(sourceMix);

    let breathSrc: AudioBufferSourceNode | null = null;
    if (this.pinkBuffer) {
      breathSrc = ctx.createBufferSource();
      breathSrc.buffer = this.pinkBuffer;
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.45, when);
      breathGain.gain.exponentialRampToValueAtTime(0.22, tEnd);
      breathSrc.connect(breathGain);
      breathGain.connect(sourceMix);
    }

    let vocalOut: AudioNode = sourceMix;
    if (typeof ctx.createWaveShaper === 'function' && this.vocalDriveCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.vocalDriveCurve;
      shaper.oversample = '2x';
      sourceMix.connect(shaper);
      vocalOut = shaper;
    }

    // 3. 3중 병렬 포만트 필터('끄-아아아-애-엑!' 모음 공명 & 비강 쇳소리)
    const masterEnv = ctx.createGain();
    masterEnv.gain.setValueAtTime(0.001, when);
    masterEnv.gain.linearRampToValueAtTime(volume, when + 0.018);
    masterEnv.gain.setValueAtTime(volume * 0.94, tHold);
    masterEnv.gain.exponentialRampToValueAtTime(0.001, tEnd);

    const formants: readonly {
      fStart: number;
      fPeak: number;
      fEnd: number;
      q: number;
      gain: number;
    }[] = [
      // F1: 입/목구멍 '아/애' 모음 공명
      { fStart: 740, fPeak: 1040, fEnd: 620, q: 4.0, gain: 0.88 },
      // F2: 고라니 시그니처 찢어지는 비강 쇳소리
      { fStart: 1650, fPeak: 2280, fEnd: 1360, q: 5.0, gain: 1.0 },
      // F3: 날카로운 고역 긁힘
      { fStart: 3050, fPeak: 3550, fEnd: 2450, q: 3.6, gain: 0.38 },
    ];

    for (const f of formants) {
      const bp = ctx.createBiquadFilter();
      const fg = ctx.createGain();
      bp.type = 'bandpass';
      bp.Q.value = f.q;
      bp.frequency.setValueAtTime(f.fStart * pitchMul, when);
      bp.frequency.exponentialRampToValueAtTime(f.fPeak * pitchMul, tPeak);
      bp.frequency.exponentialRampToValueAtTime(f.fEnd * pitchMul, tEnd);
      fg.gain.value = f.gain;
      vocalOut.connect(bp);
      bp.connect(fg);
      fg.connect(masterEnv);
    }

    masterEnv.connect(dest);

    vocal1.start(when);
    vocal2.start(when);
    raspLfo.start(when);
    breathSrc?.start(when, Math.random() * 1.0, duration + 0.03);

    const stopAt = tEnd + 0.025;
    vocal1.stop(stopAt);
    vocal2.stop(stopAt);
    raspLfo.stop(stopAt);
  }

  private playGoraniBark(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    pitchMul: number,
  ): void {
    // 고라니 특유의 거칠고 짧은 짖는 소리(포만트 스윕 + 거친 배음)
    const osc = ctx.createOscillator();
    const formant = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340 * pitchMul * jitter(0.05), when);
    osc.frequency.exponentialRampToValueAtTime(590 * pitchMul, when + 0.04);
    osc.frequency.exponentialRampToValueAtTime(240 * pitchMul, when + 0.18);

    formant.type = 'bandpass';
    formant.Q.value = 3.8;
    formant.frequency.setValueAtTime(1250 * pitchMul, when);
    formant.frequency.exponentialRampToValueAtTime(760 * pitchMul, when + 0.18);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.19);

    osc.connect(formant);
    formant.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.21);

    this.playNoiseBurst(ctx, dest, this.pinkBuffer, when, 0.14, {
      filterType: 'bandpass',
      freqStart: 1550,
      freqEnd: 820,
      q: 2.5,
      volume: volume * 0.45,
    });
  }

  private playKickraniKlaxon(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    mode: 'double' | 'impact',
  ): void {
    // 도심 스쿠터/소형차 특유의 날카로운 듀얼톤 크락션('빵-빵!' / '빵! 빠아앙-!')
    const pitchShift = jitter(0.03);
    const freqs: readonly [number, number] = [415.3 * pitchShift, 523.25 * pitchShift];
    const bursts: readonly [number, number][] =
      mode === 'impact'
        ? Math.random() < 0.5
          ? [
              [0, 0.11],
              [0.145, 0.28],
            ]
          : [[0, 0.34]]
        : [
            [0, 0.095],
            [0.135, 0.125],
          ];

    for (const [offset, dur] of bursts) {
      this.playKlaxonBurst(ctx, dest, when + offset, dur, freqs, volume);
    }
  }

  private playKlaxonBurst(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    duration: number,
    freqs: readonly [number, number],
    volume: number,
  ): void {
    const mix = ctx.createGain();
    mix.gain.value = 0.55;

    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'square';
      // 혼 압력이 차오르는 극초반 미세 피치 상승
      osc.frequency.setValueAtTime(freqs[i] * 0.985, when);
      osc.frequency.exponentialRampToValueAtTime(freqs[i], when + 0.018);
      osc.connect(mix);
      oscs.push(osc);
    }

    // 얇은 금속 진동판 배음을 살리는 약한 클리핑 + 크락션 공명 필터
    let stage: AudioNode = mix;
    if (typeof ctx.createWaveShaper === 'function' && this.vocalDriveCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.vocalDriveCurve;
      mix.connect(shaper);
      stage = shaper;
    }

    const bodyBand = ctx.createBiquadFilter();
    bodyBand.type = 'bandpass';
    bodyBand.frequency.setValueAtTime(1250, when);
    bodyBand.Q.value = 1.25;

    const nasalPeak = ctx.createBiquadFilter();
    nasalPeak.type = 'peaking';
    nasalPeak.frequency.setValueAtTime(2150, when);
    nasalPeak.Q.value = 2.6;
    nasalPeak.gain.value = 5.5;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(volume, when + 0.01);
    env.gain.setValueAtTime(volume * 0.92, when + Math.max(0.02, duration - 0.03));
    env.gain.exponentialRampToValueAtTime(0.001, when + duration);

    stage.connect(bodyBand);
    bodyBand.connect(nasalPeak);
    nasalPeak.connect(env);
    env.connect(dest);

    for (const osc of oscs) {
      osc.start(when);
      osc.stop(when + duration + 0.02);
    }
  }

  private playTireSkid(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    length: number,
    volume: number,
  ): void {
    // 급정거 타이어 마찰음 '끼이이익!'
    this.playNoiseBurst(ctx, dest, this.whiteBuffer, when, length, {
      filterType: 'bandpass',
      freqStart: 2750 * jitter(0.05),
      freqEnd: 1850,
      q: 9.5,
      volume,
    });
    this.playNoiseBurst(ctx, dest, this.pinkBuffer, when, length * 0.9, {
      filterType: 'bandpass',
      freqStart: 1450,
      freqEnd: 920,
      q: 5.0,
      volume: volume * 0.55,
    });
  }

  private playDuckQuackInternal(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
    isMom: boolean,
  ): void {
    // 진짜 오리 부리 비음('꽥!') 합성: 성대 펄스 + 까끌한 FM 떨림 + 이중 포만트 스윕('왜-액!')
    const dur = isMom ? 0.155 : 0.105;
    const pitchMul = jitter(0.06);
    const base = (isMom ? 205 : 440) * pitchMul;
    const tMid = when + dur * 0.36;
    const tEnd = when + dur;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 1.16, when);
    osc.frequency.exponentialRampToValueAtTime(base * 1.24, when + dur * 0.22);
    osc.frequency.exponentialRampToValueAtTime(base * 0.74, tEnd);

    // 오리 목구멍 특유의 까끌까끌한 비음 진동(48Hz FM)
    const rattleLfo = ctx.createOscillator();
    const rattleDepth = ctx.createGain();
    rattleLfo.type = 'triangle';
    rattleLfo.frequency.setValueAtTime(isMom ? 48 : 64, when);
    rattleDepth.gain.setValueAtTime(isMom ? 26 : 32, when);
    rattleLfo.connect(rattleDepth);
    rattleDepth.connect(osc.frequency);

    let sourceOut: AudioNode = osc;
    if (typeof ctx.createWaveShaper === 'function' && this.vocalDriveCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.vocalDriveCurve;
      osc.connect(shaper);
      sourceOut = shaper;
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(volume, when + 0.01);
    env.gain.setValueAtTime(volume * 0.88, when + dur * 0.62);
    env.gain.exponentialRampToValueAtTime(0.001, tEnd);

    // 이중 포만트: 부리가 열렸다 닫히는 '왜-액' 공명 + 코맹맹이 배음
    const formants: readonly {
      fStart: number;
      fPeak: number;
      fEnd: number;
      q: number;
      gain: number;
    }[] = isMom
      ? [
          { fStart: 690, fPeak: 1220, fEnd: 620, q: 4.2, gain: 0.92 },
          { fStart: 1480, fPeak: 2350, fEnd: 1280, q: 5.0, gain: 0.98 },
        ]
      : [
          { fStart: 1450, fPeak: 2300, fEnd: 1320, q: 3.8, gain: 0.85 },
          { fStart: 2650, fPeak: 3550, fEnd: 2350, q: 4.5, gain: 0.78 },
        ];

    for (const f of formants) {
      const bp = ctx.createBiquadFilter();
      const fg = ctx.createGain();
      bp.type = 'bandpass';
      bp.Q.value = f.q;
      bp.frequency.setValueAtTime(f.fStart * pitchMul, when);
      bp.frequency.exponentialRampToValueAtTime(f.fPeak * pitchMul, tMid);
      bp.frequency.exponentialRampToValueAtTime(f.fEnd * pitchMul, tEnd);
      fg.gain.value = f.gain;
      sourceOut.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    }

    env.connect(dest);
    osc.start(when);
    rattleLfo.start(when);
    osc.stop(tEnd + 0.02);
    rattleLfo.stop(tEnd + 0.02);
  }

  private playBrassNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    length: number,
    volume: number,
  ): void {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq * 0.996, when);
    osc2.frequency.setValueAtTime(freq * 1.004, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, when);
    filter.frequency.exponentialRampToValueAtTime(3400, when + 0.045);
    filter.frequency.exponentialRampToValueAtTime(1600, when + length);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.02);
    gain.gain.setValueAtTime(volume * 0.85, when + length * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(when);
    osc2.start(when);
    osc1.stop(when + length + 0.025);
    osc2.stop(when + length + 0.025);
  }

  private playConfettiPop(ctx: AudioContext, dest: AudioNode, when: number, volume: number): void {
    // 폭죽 캐논 '팡!' + 반짝이는 종이가루 흩날림
    this.playPitchBody(ctx, dest, 185, 48, 'sine', when, 0.11, volume * 0.95);
    this.playNoiseBurst(ctx, dest, this.whiteBuffer, when, 0.075, {
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 780,
      q: 1.2,
      volume: volume * 0.75,
    });
    this.playNoiseBurst(ctx, dest, this.whiteBuffer, when + 0.035, 0.34, {
      filterType: 'highpass',
      freqStart: 4200,
      freqEnd: 6500,
      q: 0.7,
      volume: volume * 0.28,
    });
  }

  private playCrowdCheer(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    length: number,
    volume: number,
  ): void {
    if (!this.pinkBuffer) return;
    // 2개의 포만트 대역(850Hz, 1950Hz) 핑크 노이즈로 경기장 관중 환호성 합성
    const bands: readonly [number, number, number][] = [
      [850, 1.3, 0.72],
      [1950, 1.8, 0.52],
    ];
    for (const [freq, q, scale] of bands) {
      const src = ctx.createBufferSource();
      src.buffer = this.pinkBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 0.85, when);
      filter.frequency.linearRampToValueAtTime(freq * 1.12, when + length * 0.35);
      filter.frequency.linearRampToValueAtTime(freq * 0.95, when + length);
      filter.Q.value = q;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime(volume * scale, when + 0.18);
      gain.gain.setValueAtTime(volume * scale * 0.88, when + length * 0.62);
      gain.gain.exponentialRampToValueAtTime(0.001, when + length);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(when, Math.random() * 0.5, length + 0.03);
    }
  }
}
