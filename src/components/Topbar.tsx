import { SpeakerIcon } from './Icons';

interface TopbarProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenIntro?: () => void;
}

export function Topbar({ soundOn, onToggleSound, onOpenIntro }: TopbarProps) {
  return (
    <header className="topbar">
      <button
        type="button"
        className="brand brand-button"
        onClick={onOpenIntro}
        title="인트로 화면 보기"
      >
        <span className="brand-mark" aria-hidden="true">
          <i />
        </span>
        <div>
          <span className="brand-en">PAW RALLY</span>
          <span className="brand-ko">개모차 다운힐</span>
        </div>
      </button>
      <div className="bar-right">
        <button
          id="sound"
          className="icon-button sound-button"
          type="button"
          aria-pressed={soundOn}
          aria-label={soundOn ? '효과음 끄기' : '효과음 켜기'}
          title={soundOn ? '효과음 끄기' : '효과음 켜기'}
          onClick={onToggleSound}
        >
          <SpeakerIcon muted={!soundOn} />
          <span id="sound-label">{soundOn ? '켜짐' : '꺼짐'}</span>
        </button>
      </div>
    </header>
  );
}
