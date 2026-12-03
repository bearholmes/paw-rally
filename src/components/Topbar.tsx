interface TopbarProps {
  soundOn: boolean;
  onToggleSound: () => void;
}

export function Topbar({ soundOn, onToggleSound }: TopbarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <i />
        </span>
        <div>
          <span className="brand-en">PAW RALLY</span>
          <span className="brand-ko">개모차 다운힐</span>
        </div>
      </div>
      <div className="bar-right">
        <span className="course-name">
          설산 정상 <b>↓</b> 도심 결승
        </span>
        <button
          id="sound"
          className="icon-button sound-button"
          type="button"
          aria-pressed={soundOn}
          aria-label="효과음"
          title="효과음"
          onClick={onToggleSound}
        >
          <span className="speaker" aria-hidden="true" />
          <span id="sound-label">{soundOn ? '켜짐' : '꺼짐'}</span>
        </button>
      </div>
    </header>
  );
}
