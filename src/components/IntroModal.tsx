import { useEffect, useRef } from 'react';
import introImageUrl from '../assets/intro.jpg';
import { HERO_PET_BREEDS } from '../engine';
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
      aria-labelledby="intro-title"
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

        <div className="intro-media">
          <img
            src={introImageUrl}
            alt="개모차 다운힐 — 주인공 밍키, 몽실, 소풍이, 루피가 설산과 알프스 언덕길을 질주하는 인트로 일러스트"
            className="intro-image"
          />
        </div>

        <div className="intro-footer">
          <div className="intro-copy">
            <h2 id="intro-title" className="sr-only">
              개모차 다운힐
            </h2>
            <div className="intro-heroes" aria-label="주인공 캐릭터">
              {HERO_PET_BREEDS.map(hero => (
                <span key={hero.id} className="intro-hero-chip">
                  <i style={{ backgroundColor: hero.defaultColor }} aria-hidden="true" />
                  {hero.label}
                </span>
              ))}
            </div>
            <p className="intro-desc">
              설산 슬로프와 침엽수 숲길, 도심 언덕길을 가르며 결승선으로 달리는 추첨 다운힐 레이스
            </p>
          </div>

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
    </div>
  );
}
