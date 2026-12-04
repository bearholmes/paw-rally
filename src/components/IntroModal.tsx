import { useEffect, useRef } from 'react';
import introImageUrl from '../assets/intro.jpg';
import { CloseIcon, PlayIcon } from './Icons';

interface IntroModalProps {
  open: boolean;
  onEnter: () => void;
}

export function IntroModal({ open, onEnter }: IntroModalProps) {
  const enterButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    enterButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onEnter]);

  if (!open) return null;

  return (
    <div
      className="intro-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="개모차 다운힐 인트로"
      onClick={event => {
        if (event.target === event.currentTarget) onEnter();
      }}
    >
      <div className="intro-card">
        <button
          type="button"
          className="intro-close"
          aria-label="인트로 닫기"
          title="닫기"
          onClick={onEnter}
        >
          <CloseIcon />
        </button>

        <img src={introImageUrl} alt="개모차 다운힐" className="intro-image" onClick={onEnter} />

        <button
          ref={enterButtonRef}
          type="button"
          className="primary intro-enter"
          onClick={onEnter}
        >
          <PlayIcon />
          <span>경기장 입장</span>
        </button>
      </div>
    </div>
  );
}
