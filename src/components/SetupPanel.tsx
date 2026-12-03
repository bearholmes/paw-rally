import type { RefObject } from 'react';
import type { RaceStatus } from '../engine';

const ROUTE_STEPS = [
  { label: '설산', detail: '빙판과 눈덩이', iconClass: 'snow-mark' },
  { label: '숲길', detail: '계곡 다리·급류 여울', iconClass: 'forest-mark' },
  { label: '도심', detail: '트램·회전교차로', iconClass: 'city-mark' },
] as const;

interface SetupPanelProps {
  entryText: string;
  entryCount: number;
  entryError: string;
  status: RaceStatus;
  zoneIndex: number;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onChangeEntry: (value: string) => void;
  onStart: () => void;
}

export function SetupPanel({
  entryText,
  entryCount,
  entryError,
  status,
  zoneIndex,
  textareaRef,
  onChangeEntry,
  onStart,
}: SetupPanelProps) {
  const isActive = status === 'running' || status === 'paused' || status === 'countdown';
  const startLabel =
    status === 'finished' ? '다시 시작' : isActive ? '레이스 진행 중' : '레이스 시작';

  return (
    <section className="panel setup" aria-labelledby="setup-heading">
      <h1 id="setup-heading">참가자 명단</h1>
      <label htmlFor="entry">이름을 한 줄에 하나씩 입력</label>
      <textarea
        ref={textareaRef}
        id="entry"
        rows={8}
        spellCheck={false}
        maxLength={2400}
        readOnly={isActive}
        aria-describedby="entry-info entry-error"
        aria-invalid={Boolean(entryError)}
        value={entryText}
        onChange={event => onChangeEntry(event.target.value)}
      />
      <div className="entry-meta">
        <span id="entry-info">2–32명</span>
        <span id="entry-count">{entryCount}명</span>
      </div>
      <p className="entry-error" id="entry-error" role="status" hidden={!entryError}>
        {entryError}
      </p>
      <button id="start" type="button" className="primary" disabled={isActive} onClick={onStart}>
        <span className="play-icon" aria-hidden="true" />
        <span id="start-label">{startLabel}</span>
      </button>
      <p className="setup-note">결승선을 통과한 순서가 추첨 결과예요.</p>
      <div className="route">
        <h2>코스</h2>
        <ol id="route-list">
          {ROUTE_STEPS.map((step, index) => (
            <li key={step.label} className={index === zoneIndex ? 'current' : undefined}>
              <span className={`route-icon ${step.iconClass}`} aria-hidden="true" />
              <span>{step.label}</span>
              <small>{step.detail}</small>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
