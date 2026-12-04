import { memo } from 'react';
import type { RefObject } from 'react';
import type { RaceStatus } from '../engine';
import { PlayIcon, ShuffleIcon, TrashIcon } from './Icons';

interface SetupPanelProps {
  entryText: string;
  entryCount: number;
  entryError: string;
  status: RaceStatus;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onChangeEntry: (value: string) => void;
  onShuffleEntries: () => void;
  onFillSampleEntries: () => void;
  onClearEntries: () => void;
  onStart: () => void;
}

export const SetupPanel = memo(function SetupPanel({
  entryText,
  entryCount,
  entryError,
  status,
  textareaRef,
  onChangeEntry,
  onShuffleEntries,
  onFillSampleEntries,
  onClearEntries,
  onStart,
}: SetupPanelProps) {
  const isActive = status === 'running' || status === 'paused' || status === 'countdown';
  const startLabel =
    status === 'finished' ? '다시 시작' : isActive ? '레이스 진행 중' : '레이스 시작';

  return (
    <section className="panel setup" aria-labelledby="setup-heading">
      <div className="setup-heading">
        <h1 id="setup-heading">참가자 명단</h1>
        <label htmlFor="entry" className="sr-only">
          참가자 이름 입력 (한 줄에 한 명씩)
        </label>
        <div className="entry-actions" role="group" aria-label="명단 편집 도구">
          <button
            type="button"
            className="mini-action"
            disabled={isActive || entryCount < 2}
            onClick={onShuffleEntries}
            title="참가자 순서 섞기"
          >
            <ShuffleIcon />
            섞기
          </button>
          <button
            type="button"
            className="mini-action"
            disabled={isActive}
            onClick={onFillSampleEntries}
            title="기본 예시 명단 채우기"
          >
            예시
          </button>
          <button
            type="button"
            className="mini-action danger"
            disabled={isActive || entryText.length === 0}
            onClick={onClearEntries}
            aria-label="명단 비우기"
            title="명단 비우기"
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      <textarea
        ref={textareaRef}
        id="entry"
        rows={8}
        spellCheck={false}
        maxLength={2400}
        readOnly={isActive}
        aria-describedby="entry-info entry-error"
        aria-invalid={Boolean(entryError)}
        placeholder="입력 (줄바꿈으로 구분)"
        value={entryText}
        onChange={event => onChangeEntry(event.target.value)}
      />

      <div className="entry-meta">
        <span id="entry-info">2–32명</span>
        <span id="entry-count">{entryCount}명</span>
      </div>

      <p className="entry-error" id="entry-error" role="alert" hidden={!entryError}>
        {entryError}
      </p>

      <button id="start" type="button" className="primary" disabled={isActive} onClick={onStart}>
        <PlayIcon />
        <span id="start-label">{startLabel}</span>
      </button>
    </section>
  );
});
