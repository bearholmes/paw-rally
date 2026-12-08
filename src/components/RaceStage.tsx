import { useEffect, useRef } from 'react';
import type { PointerEvent, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { getBreedSpec } from '../engine';
import type { RaceHudSnapshot, RaceStatus } from '../engine';
import { formatTime } from '../utils/format';
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PauseIcon,
  PetIcon,
  PlayIcon,
  ResetIcon,
  SpeakerIcon,
} from './Icons';

const STATUS_LABELS: Record<RaceStatus, string> = {
  ready: '출발 대기',
  countdown: '출발 준비',
  running: '레이스 중',
  paused: '일시 정지',
  finished: '레이스 종료',
};

const ZONE_SEGMENTS = [
  { label: '설산', start: 0, end: 20 },
  { label: '숲길', start: 20, end: 60 },
  { label: '도심', start: 60, end: 100 },
] as const;

interface RaceStageProps {
  snapshot: RaceHudSnapshot;
  zoom: number;
  copied: boolean;
  stageRef: RefObject<HTMLElement | null>;
  trackCanvasRef: RefObject<HTMLCanvasElement | null>;
  minimapCanvasRef: RefObject<HTMLCanvasElement | null>;
  resetButtonRef: RefObject<HTMLButtonElement | null>;
  onTogglePause: () => void;
  onReset: () => void;
  onReplay: () => void;
  onWatchFinish: () => void;
  onCopyResults: () => void;
  onInspectMinimap: (localY: number, holding?: boolean) => void;
  onReleaseMinimap: () => void;
  onChangeZoom: (zoom: number) => void;
  onToggleSound: () => void;
}

export function RaceStage({
  snapshot,
  zoom,
  copied,
  stageRef,
  trackCanvasRef,
  minimapCanvasRef,
  resetButtonRef,
  onTogglePause,
  onReset,
  onReplay,
  onWatchFinish,
  onCopyResults,
  onInspectMinimap,
  onReleaseMinimap,
  onChangeZoom,
  onToggleSound,
}: RaceStageProps) {
  const {
    status,
    zoneIndex,
    clockSeconds,
    countdownDigit,
    showPodium,
    isInspecting,
    champion,
    rankings,
    progress,
    soundOn,
  } = snapshot;
  const pauseLabel = status === 'paused' ? '계속 진행' : '일시 정지';
  const canPause = status === 'running' || status === 'paused';
  const podiumVisible = showPodium && champion !== null;
  const runnersUp = rankings.slice(1);

  const replayButtonRef = useRef<HTMLButtonElement | null>(null);
  const draggingMapRef = useRef(false);

  const inspectFromPointer = (event: PointerEvent<HTMLCanvasElement>, holding: boolean) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onInspectMinimap(event.clientY - rect.top, holding);
  };

  const endMinimapDrag = (element?: HTMLCanvasElement, pointerId?: number) => {
    if (!draggingMapRef.current) return;
    draggingMapRef.current = false;
    if (element && pointerId !== undefined && element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture(pointerId);
    }
    onReleaseMinimap();
  };

  const handleMinimapPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    draggingMapRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    inspectFromPointer(event, true);
  };

  const handleMinimapPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!draggingMapRef.current) return;
    inspectFromPointer(event, true);
  };

  const handleMinimapPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    endMinimapDrag(event.currentTarget, event.pointerId);
  };

  const handleMinimapLostCapture = () => {
    endMinimapDrag();
  };

  useEffect(() => {
    const handleWindowBlur = () => {
      if (!draggingMapRef.current) return;
      draggingMapRef.current = false;
      onReleaseMinimap();
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [onReleaseMinimap]);

  useEffect(() => {
    if (!podiumVisible) return;
    replayButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onWatchFinish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [podiumVisible, onWatchFinish]);

  return (
    <section ref={stageRef} className="stage" aria-label="수직 다운힐 경기장">
      <div className="stage-header">
        <div className="stage-title">
          <span className={`status${status === 'running' ? ' live' : ''}`} id="status">
            <i />
            <span id="status-label">{STATUS_LABELS[status]}</span>
          </span>
        </div>
        <div className="stage-tools">
          <span id="clock" aria-label="경과 시간">
            {formatTime(clockSeconds)}
          </span>
          <select
            id="zoom"
            className="zoom-select"
            aria-label="화면 배율"
            value={String(zoom)}
            onChange={event => onChangeZoom(Number(event.target.value))}
          >
            <option value="1">100%</option>
            <option value="1.25">125%</option>
            <option value="1.5">150%</option>
          </select>
          <button
            id="pause"
            className="icon-button square"
            type="button"
            disabled={!canPause}
            aria-label={pauseLabel}
            title={pauseLabel}
            onClick={onTogglePause}
          >
            {status === 'paused' ? <PlayIcon /> : <PauseIcon />}
          </button>
          <button
            ref={resetButtonRef}
            id="reset"
            className="icon-button square"
            type="button"
            disabled={status === 'ready' && !isInspecting}
            aria-label="출발점으로 돌아가기"
            title="출발점으로 돌아가기"
            onClick={onReset}
          >
            <ResetIcon />
          </button>
          <button
            id="sound"
            className="icon-button square sound-button"
            type="button"
            aria-pressed={soundOn}
            aria-label={soundOn ? '사운드 끄기' : '사운드 켜기'}
            title={soundOn ? '사운드 끄기' : '사운드 켜기'}
            onClick={onToggleSound}
          >
            <SpeakerIcon muted={!soundOn} />
          </button>
        </div>
      </div>

      <div
        className="stage-progress"
        role="progressbar"
        aria-label="코스 하강 진행률"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        {ZONE_SEGMENTS.map((segment, index) => {
          const span = segment.end - segment.start;
          const fillRatio = Math.min(1, Math.max(0, (progress - segment.start) / span));
          const isCurrent = index === zoneIndex && status !== 'ready';
          return (
            <div
              key={segment.label}
              className={`stage-progress-seg${isCurrent ? ' current' : ''}`}
              title={segment.label}
            >
              <span className="stage-progress-fill" style={{ transform: `scaleX(${fillRatio})` }} />
            </div>
          );
        })}
      </div>

      <div className="arena">
        <canvas
          ref={trackCanvasRef}
          id="track"
          aria-label="개모차가 설산과 숲길 급류, 도심 트램 건널목과 회전교차로를 지나 결승선으로 달리는 레이스"
        />
        <aside className="minimap interactive" aria-label="코스 미니맵">
          <canvas
            ref={minimapCanvasRef}
            id="minimap"
            aria-label={
              status === 'running'
                ? '누르거나 드래그하는 동안 해당 구간을 비추고 떼면 선두로 복귀'
                : '클릭하거나 드래그해 해당 위치로 이동'
            }
            onPointerDown={handleMinimapPointerDown}
            onPointerMove={handleMinimapPointerMove}
            onPointerUp={handleMinimapPointerUp}
            onPointerCancel={handleMinimapPointerUp}
            onLostPointerCapture={handleMinimapLostCapture}
          />
        </aside>

        <div
          className="countdown"
          id="countdown"
          role="status"
          aria-live="polite"
          aria-label={countdownDigit ? `출발까지 ${countdownDigit}초` : undefined}
          hidden={!countdownDigit}
        >
          {countdownDigit}
        </div>
      </div>

      {podiumVisible &&
        champion &&
        createPortal(
          <div
            className="podium"
            id="podium"
            role="dialog"
            aria-modal="true"
            aria-labelledby="winner"
            onClick={event => {
              if (event.target === event.currentTarget) onWatchFinish();
            }}
          >
            <div className="podium-card">
              <button
                id="watch"
                type="button"
                className="podium-close"
                aria-label="닫기"
                title="닫기"
                onClick={onWatchFinish}
              >
                <CloseIcon />
              </button>
              <div className="podium-pet" id="podium-pet" aria-hidden="true">
                <PetIcon
                  pet={champion.pet}
                  breed={champion.breed}
                  color={champion.color}
                  size={76}
                />
              </div>
              <h2 id="winner">1위 {champion.name}</h2>
              <p id="winning-time">
                {getBreedSpec(champion.breed).label} · {formatTime(champion.time, 2)} ·{' '}
                {champion.totalRacers}명 완주
              </p>

              {runnersUp.length > 0 && (
                <ol className="podium-runners" aria-label="전체 순위">
                  {runnersUp.map(entry => (
                    <li key={entry.id}>
                      <span className={`podium-badge medal-${entry.position}`}>
                        {entry.position}위
                      </span>
                      <PetIcon pet={entry.pet} breed={entry.breed} color={entry.color} size={22} />
                      <span className="podium-runner-name" title={entry.name}>
                        {entry.name}
                      </span>
                      <span className="podium-runner-time">{entry.metaText}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="podium-actions">
                <button
                  ref={replayButtonRef}
                  id="replay"
                  type="button"
                  className="primary"
                  onClick={onReplay}
                >
                  한 번 더 달리기
                </button>
                <button
                  type="button"
                  className={`icon-button podium-copy${copied ? ' copied' : ''}`}
                  onClick={onCopyResults}
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                  <span>{copied ? '복사됨' : '결과 복사'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
