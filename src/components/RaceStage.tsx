import type { RefObject } from 'react';
import type { PetKind, RaceHudSnapshot, RaceStatus } from '../engine';
import { formatTime } from '../utils/format';

const STATUS_LABELS: Record<RaceStatus, string> = {
  ready: '출발 대기',
  countdown: '출발 준비',
  running: '레이스 중',
  paused: '일시 정지',
  finished: '레이스 종료',
};

const PET_EMOJI: Record<PetKind, string> = {
  dog: '🐶',
  cat: '🐱',
};

interface RaceStageProps {
  snapshot: RaceHudSnapshot;
  zoom: number;
  stageRef: RefObject<HTMLElement | null>;
  trackCanvasRef: RefObject<HTMLCanvasElement | null>;
  minimapCanvasRef: RefObject<HTMLCanvasElement | null>;
  resetButtonRef: RefObject<HTMLButtonElement | null>;
  onTogglePause: () => void;
  onReset: () => void;
  onReplay: () => void;
  onWatchFinish: () => void;
  onChangeZoom: (zoom: number) => void;
}

export function RaceStage({
  snapshot,
  zoom,
  stageRef,
  trackCanvasRef,
  minimapCanvasRef,
  resetButtonRef,
  onTogglePause,
  onReset,
  onReplay,
  onWatchFinish,
  onChangeZoom,
}: RaceStageProps) {
  const {
    status,
    zoneName,
    clockSeconds,
    countdownDigit,
    showPodium,
    champion,
    cameraLabel,
    progress,
  } = snapshot;
  const pauseLabel = status === 'paused' ? '계속 진행' : '일시 정지';
  const canPause = status === 'running' || status === 'paused';

  return (
    <section ref={stageRef} className="stage" aria-label="수직 다운힐 경기장">
      <div className="stage-header">
        <div className="stage-title">
          <span className={`status${status === 'running' ? ' live' : ''}`} id="status">
            <i />
            <span id="status-label">{STATUS_LABELS[status]}</span>
          </span>
          <span id="zone">{zoneName}</span>
        </div>
        <div className="stage-tools">
          <span id="clock" aria-label="경과 시간">
            {formatTime(clockSeconds)}
          </span>
          <button
            id="pause"
            className="icon-button square"
            type="button"
            disabled={!canPause}
            aria-label={pauseLabel}
            title={pauseLabel}
            onClick={onTogglePause}
          >
            <span
              className={`pause-icon${status === 'paused' ? ' resume' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            ref={resetButtonRef}
            id="reset"
            className="icon-button square reset"
            type="button"
            disabled={status === 'ready'}
            aria-label="출발점으로 돌아가기"
            title="출발점으로 돌아가기"
            onClick={onReset}
          >
            <span aria-hidden="true">↻</span>
          </button>
        </div>
      </div>

      <div className="arena">
        <canvas
          ref={trackCanvasRef}
          id="track"
          aria-label="개모차가 설산과 숲길 급류, 도심 트램 건널목과 회전교차로를 지나 결승선으로 달리는 레이스"
        />
        <aside className="minimap" aria-label="코스 미니맵">
          <div className="minimap-heading">
            <strong>미니맵</strong>
            <span>정상</span>
          </div>
          <canvas
            ref={minimapCanvasRef}
            id="minimap"
            aria-label="전체 코스, 참가자 위치, 현재 카메라 범위"
          />
          <div className="minimap-finish">결승</div>
        </aside>

        <div className="countdown" id="countdown" aria-live="polite" hidden={!countdownDigit}>
          {countdownDigit}
        </div>

        <div className="podium" id="podium" hidden={!showPodium || !champion}>
          {champion && (
            <div className="podium-card">
              <div className="podium-kicker">레이스 종료</div>
              <div className="podium-pet" id="podium-pet" aria-hidden="true">
                {PET_EMOJI[champion.pet]}
              </div>
              <h2 id="winner">1위 {champion.name}</h2>
              <p id="winning-time">
                {formatTime(champion.time, 2)} · {champion.totalRacers}명 완주
              </p>
              <button id="replay" type="button" className="primary" onClick={onReplay}>
                한 번 더 달리기
              </button>
              <button id="watch" type="button" className="quiet" onClick={onWatchFinish}>
                결승선 보기
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="stage-footer">
        <span>
          <i /> <span id="camera-label">{cameraLabel}</span>
        </span>
        <div className="stage-display">
          <span id="distance">{progress}% 하강</span>
          <label className="zoom">
            배율
            <select
              id="zoom"
              value={String(zoom)}
              onChange={event => onChangeZoom(Number(event.target.value))}
            >
              <option value="1">100%</option>
              <option value="1.25">125%</option>
              <option value="1.5">150%</option>
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
